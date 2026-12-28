"""One local, resumable SFT run. Invoked by Studio inside Ubuntu."""
import fcntl
import hashlib
import json
import math
import os
from pathlib import Path
import random
import sys
import time
import uuid

ROOT = Path(__file__).resolve().parents[1] / "data" / "trainer"


def encode(tok, messages):
    for idx in range(1, len(messages), 2):
        chat = tok.apply_chat_template(messages[:idx], tokenize=False,
                                       add_generation_prompt=True, enable_thinking=False)
        prompt = tok.encode(chat, add_special_tokens=False)
        reply = tok.encode(messages[idx]["content"] + "<|im_end|>", add_special_tokens=False)
        if len(prompt) + len(reply) > 512:
            raise ValueError(f"Lượt {idx//2+1} vượt 512 token. Rút gọn trong Studio trước khi chạy lại.")
        yield prompt + reply, [-100] * len(prompt) + reply


def dataset(folder, name, tok, limit):
    rows = (folder / (name+".jsonl")).read_text(encoding="utf-8").splitlines()
    rng = random.Random(23)
    rng.shuffle(rows)
    pairs = []
    for i, line in enumerate(rows[:limit]):
        turns = json.loads(line)["messages"]
        if any("<|" in t["content"] or "<think>" in t["content"] for t in turns):
            raise ValueError(f"{name} có ký hiệu điều khiển trong lời thoại.")
        try:
            pairs.extend(encode(tok, turns))
        except ValueError as exc:
            raise ValueError(f"{name} · mẫu sau xáo trộn {i+1} · {exc}") from exc
    if not pairs:
        raise ValueError(f"Tập {name} trống.")
    rng.shuffle(pairs)
    return pairs


def load_model():
    from unsloth import FastLanguageModel
    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name="unsloth/Qwen3.5-4B-GGUF", gguf_file="Qwen3.5-4B-Q4_K_M.gguf",
        gguf_packed=True, max_seq_length=512)
    model = FastLanguageModel.get_peft_model(
        model, r=8, target_modules=["q_proj", "v_proj"], lora_alpha=16, lora_dropout=0,
        bias="none", use_gradient_checkpointing="unsloth", random_state=23)
    model.config.use_cache = False
    tok = getattr(tokenizer, "tokenizer", tokenizer)
    return model, tok


def run(folder, report):
    report(stage="loading")
    from unsloth import FastLanguageModel
    import torch
    if not torch.cuda.is_available() or not torch.cuda.is_bf16_supported():
        raise RuntimeError("Cần CUDA và BF16.")
    config = json.loads((folder/"run.json").read_text())
    pilot = config["mode"] == "pilot"
    gpu = torch.cuda.get_device_name(0)
    report(gpu=gpu, totalVRAM=round(torch.cuda.mem_get_info()[1]/2**30, 2),
           ram=round(os.sysconf("SC_PAGE_SIZE")*os.sysconf("SC_PHYS_PAGES")/2**30, 1))
    model, tok = load_model()
    train = dataset(folder, "train", tok, 50 if pilot else None)
    valid = dataset(folder, "validation", tok, 5 if pilot else None)
    signature = hashlib.sha256(json.dumps([train, valid]).encode()).hexdigest()
    named = {k: p for k, p in model.named_parameters() if p.requires_grad}
    if not named or any("lora_" not in k for k in named):
        raise RuntimeError("Kiểm tra tham số LoRA.")
    params = list(named.values())
    optimizer = torch.optim.AdamW(params, lr=5e-5, foreach=False)
    step = 0
    checkpoint = folder/"checkpoint.pt"
    before = None
    if checkpoint.exists():
        saved = torch.load(checkpoint, map_location="cpu", weights_only=True)
        if saved["signature"] != signature or saved["weights"].keys() != named.keys():
            raise RuntimeError("Checkpoint không khớp dữ liệu hoặc adapter.")
        with torch.no_grad():
            for k,p in named.items():
                p.copy_(saved["weights"][k])
        optimizer.load_state_dict(saved["optimizer"])
        step, before = saved["step"], saved["before"]
        del saved

    def save():
        tmp = folder/"checkpoint.tmp"
        torch.save(dict(weights={k:p.detach().cpu() for k,p in named.items()},
                        step=step, before=before, optimizer=optimizer.state_dict(),
                        signature=signature), tmp)
        tmp.replace(checkpoint)

    def loss(pair):
        ids, labels = (torch.tensor([v], device="cuda") for v in pair)
        with torch.autocast("cuda", dtype=torch.bfloat16):
            value = model(input_ids=ids, attention_mask=torch.ones_like(ids),
                          labels=labels, use_cache=False).loss
        if not torch.isfinite(value):
            raise ValueError("Loss không hữu hạn.")
        return value

    @torch.no_grad()
    def evaluate():
        model.eval()
        mean = sum(loss(item).item() for item in valid)/len(valid)
        model.train()
        return mean

    def pause():
        if (folder/"pause").exists():
            save()
            report(stage="paused", step=step)
            return True
        return False

    total = math.ceil(len(train)/8)
    report(stage="validation", step=step, total=total, examples=len(train))
    if pause():
        return
    if before is None:
        before = evaluate()
    report(stage="training", before=before)
    model.train()
    torch.cuda.reset_peak_memory_stats()
    start, first, tokens = time.monotonic(), step, 0
    while step < total:
        if pause():
            return
        batch = train[step*8:step*8+8]
        optimizer.zero_grad(set_to_none=True)
        mean = 0
        for pair in batch:
            value = loss(pair)/len(batch)
            mean += value.item()
            value.backward()
            tokens += len(pair[0])
        torch.nn.utils.clip_grad_norm_(params, 1.0, error_if_nonfinite=True)
        optimizer.step()
        torch.cuda.synchronize()
        step += 1
        elapsed = time.monotonic()-start
        if step % 25 == 0 or step == total or step == 1:
            save()
        report(step=step, loss=round(mean, 4), speed=round(tokens/elapsed, 1),
               free=round(torch.cuda.mem_get_info()[0]/2**30, 2),
               peak=round(torch.cuda.max_memory_allocated()/2**30, 2),
               eta=round(elapsed*(total-step)/(step-first)))
    if pause():
        return
    report(stage="validation")
    after = evaluate()
    target = folder/"adapter"
    model.save_pretrained(str(target), safe_serialization=True)
    from safetensors import safe_open
    with safe_open(str(target/"adapter_model.safetensors"), framework="pt", device="cpu") as f:
        keys = f.keys()
        if not keys or not all(torch.isfinite(f.get_tensor(k)).all() for k in keys):
            raise RuntimeError("Adapter rỗng hoặc có giá trị không hợp lệ.")
    if json.loads((target/"adapter_config.json").read_text())["peft_type"] != "LORA":
        raise RuntimeError("Sai định dạng adapter.")
    report(stage="done", after=after, checked=True)


if __name__ == "__main__":
    folder = ROOT / str(uuid.UUID(sys.argv[1]))
    state = {}

    def report(**kwargs):
        state.update(kwargs)
        tmp = folder/"status.tmp"
        tmp.write_text(json.dumps(state), encoding="utf-8")
        tmp.replace(folder/"status.json")

    with (ROOT/"gpu.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        try:
            run(folder, report)
        except Exception as error:
            report(stage="failed", error=str(error)[-500:])
            raise
