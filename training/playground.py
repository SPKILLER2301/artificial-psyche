"""Serve one checked adapter, using the exact SFT prompt and base weights."""
import fcntl
import json
import signal
import sys
import uuid
from local import ROOT, load_model

NEW = 96


def context(tok, messages):
    for start in range(0, len(messages), 2):
        text = tok.apply_chat_template(messages[start:], tokenize=False,
                                       add_generation_prompt=True, enable_thinking=False)
        ids = tok.encode(text, add_special_tokens=False)
        if len(ids) + NEW <= 512:
            return ids, start // 2
    raise ValueError("Tin cuối vượt 416 token kể cả định dạng. Hãy viết ngắn hơn.")


def load(folder):
    status = json.loads((folder/"status.json").read_text())
    target = folder/"adapter"
    cfg = json.loads((target/"adapter_config.json").read_text())
    if (status.get("stage") != "done" or status.get("checked") is not True
            or cfg.get("peft_type") != "LORA" or cfg.get("r") != 8
            or cfg.get("lora_alpha") != 16 or set(cfg["target_modules"]) != {"q_proj", "v_proj"}):
        raise RuntimeError("Adapter chưa hoàn tất hoặc sai cấu hình.")
    model, tok = load_model()
    import torch
    from safetensors.torch import load_file
    from peft import get_peft_model_state_dict, set_peft_model_state_dict
    weights = load_file(str(target/"adapter_model.safetensors"), device="cpu")
    expected = get_peft_model_state_dict(model, save_embedding_layers=False)
    if (not weights or weights.keys() != expected.keys()
            or any(v.shape != expected[k].shape or not torch.isfinite(v).all()
                   for k, v in weights.items())):
        raise RuntimeError("Trọng số LoRA không khớp.")
    result = set_peft_model_state_dict(model, weights)
    if result.unexpected_keys or any("lora_" in k for k in result.missing_keys):
        raise RuntimeError("Nạp thiếu trọng số LoRA.")
    model.eval()
    return model, tok


def compare(model, tok, messages):
    import torch
    ids, dropped = context(tok, messages)
    x = torch.tensor([ids], device="cuda")
    stop = tok.encode("<|im_end|>", add_special_tokens=False)
    if len(stop) != 1:
        raise RuntimeError("Sai tokenizer.")

    def reply():
        out = model.generate(input_ids=x, attention_mask=torch.ones_like(x),
                             do_sample=False, num_beams=1, max_new_tokens=NEW,
                             pad_token_id=stop[0], eos_token_id=stop[0], use_cache=True)
        tokens = out[0, len(ids):].tolist()
        return tok.decode(tokens, skip_special_tokens=True).strip(), tokens[-1] != stop[0]

    with torch.inference_mode(), torch.autocast("cuda", dtype=torch.bfloat16):
        with model.disable_adapter():
            base, short_base = reply()
        tuned, short_tuned = reply()
    return dict(base=base, tuned=tuned, dropped=dropped, tokens=len(ids),
                truncated=short_base or short_tuned)


def send(data):
    print("\n@@MAY@@" + json.dumps(data), flush=True)


def main():
    folder = ROOT / str(uuid.UUID(sys.argv[1]))
    with (ROOT/"gpu.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        model = None
        for line in sys.stdin:
            signal.alarm(290)
            if model is None:
                model, tok = load(folder)
            try:
                send(compare(model, tok, json.loads(line)))
            except ValueError as exc:
                if not str(exc).startswith("Tin cuối"):
                    raise
                send(dict(error=str(exc)))
            signal.alarm(200)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        send(dict(error=f"{type(exc).__name__} · Kiểm tra adapter, môi trường WSL và VRAM."))
        raise
