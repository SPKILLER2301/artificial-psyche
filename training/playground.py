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


class AdapterError(RuntimeError):
    """Safe to display without exposing local paths or conversation text."""


def check_config(status, cfg):
    for record, key, required in [(status, "stage", "done"), (status, "checked", True),
                                  (cfg, "peft_type", "LORA"), (cfg, "r", 8),
                                  (cfg, "lora_alpha", 16)]:
        value = record.get(key)
        if value != required or (required is True and value is not True):
            raise AdapterError(f"{key} cần {required}, nhận {str(value)[:60]}.")
    # PEFT may serialize Unsloth's filtered targets as a regex or qualified paths.
    # Never execute this selector. The locally constructed model defines the keys.
    targets = cfg.get("target_modules")
    if isinstance(targets, str) and targets.strip():
        return
    if (not isinstance(targets, list) or not all(isinstance(t, str) for t in targets)
            or {t.rsplit(".", 1)[-1] for t in targets} != {"q_proj", "v_proj"}):
        raise AdapterError("target_modules không khớp q_proj và v_proj.")


def check_weights(weights, expected):
    if not weights or weights.keys() != expected.keys():
        missing = len(expected.keys() - weights.keys())
        extra = len(weights.keys() - expected.keys())
        raise AdapterError(f"Sai bộ trọng số LoRA. Thiếu {missing}, dư {extra} tensor.")
    for key, value in weights.items():
        if value.shape != expected[key].shape:
            raise AdapterError("Kích thước tensor LoRA không khớp model nền.")


def describe_error(exc):
    if isinstance(exc, AdapterError):
        return str(exc)
    if isinstance(exc, BlockingIOError):
        return "GPU đang bị khóa bởi phiên khác. Hãy chờ phiên đó kết thúc."
    if isinstance(exc, FileNotFoundError):
        return "Thiếu tệp cấu hình hoặc trọng số. Kiểm tra thư mục phiên."
    if isinstance(exc, ModuleNotFoundError):
        return f"Thiếu thư viện Python {exc.name} trong môi trường WSL."
    if "out of memory" in str(exc).lower():
        return "Không đủ bộ nhớ. Dừng các model Ollama và kiểm tra VRAM."
    return f"{type(exc).__name__} · Chạy training/launch.sh với mã phiên và playground để xem chi tiết."


def load(folder):
    status = json.loads((folder/"status.json").read_text())
    target = folder/"adapter"
    cfg = json.loads((target/"adapter_config.json").read_text())
    check_config(status, cfg)
    model, tok = load_model()
    import torch
    from safetensors.torch import load_file
    from peft import get_peft_model_state_dict, set_peft_model_state_dict
    weights = load_file(str(target/"adapter_model.safetensors"), device="cpu")
    expected = get_peft_model_state_dict(model, save_embedding_layers=False)
    check_weights(weights, expected)
    if not all(torch.isfinite(v).all() for v in weights.values()):
        raise AdapterError("Trọng số LoRA chứa NaN hoặc vô cực.")
    result = set_peft_model_state_dict(model, weights)
    if result.unexpected_keys or any("lora_" in k for k in result.missing_keys):
        raise AdapterError("PEFT báo thiếu hoặc thừa trọng số khi nạp LoRA.")
    model.eval()
    return model, tok


class TokenProgress:
    """Transformers sends the prompt first, then generated token IDs."""
    def __init__(self):
        self.count = None

    def put(self, value):
        if self.count is None:
            self.count = 0
            return
        self.count += value.numel()
        signal.alarm(310)
        print("\n@@TOKEN@@" + str(self.count), flush=True)

    def end(self):
        pass


def progress(step):
    signal.alarm(310)
    print("\n@@STEP@@" + step, flush=True)


def compare(model, tok, messages, limit=NEW):
    import torch
    progress("prompt")
    ids, dropped = context(tok, messages)
    x = torch.tensor([ids], device="cuda")
    stop = tok.encode("<|im_end|>", add_special_tokens=False)
    if len(stop) != 1:
        raise RuntimeError("Sai tokenizer.")

    def reply():
        out = model.generate(input_ids=x, attention_mask=torch.ones_like(x),
                             do_sample=False, num_beams=1, max_new_tokens=limit, streamer=TokenProgress(),
                             pad_token_id=stop[0], eos_token_id=stop[0], use_cache=True)
        tokens = out[0, len(ids):].tolist()
        return tok.decode(tokens, skip_special_tokens=True).strip(), tokens[-1] != stop[0]

    with torch.inference_mode(), torch.autocast("cuda", dtype=torch.bfloat16):
        progress("base")
        with model.disable_adapter():
            base, short_base = reply()
        progress("tuned")
        tuned, short_tuned = reply()
    # Return unused blocks to the driver between comparisons on small GPUs.
    torch.cuda.empty_cache()
    return dict(base=base, tuned=tuned, dropped=dropped, tokens=len(ids),
                limit=limit, truncated=short_base or short_tuned)


def send(data):
    print("\n@@MAY@@" + json.dumps(data), flush=True)


def main():
    folder = ROOT / str(uuid.UUID(sys.argv[1]))
    with (ROOT/"gpu.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        model = None
        for line in sys.stdin:
            # Reset the inactivity watchdog on each stage and generated token.
            signal.alarm(310)
            if model is None:
                progress("load")
                model, tok = load(folder)
            try:
                request = json.loads(line)
                if isinstance(request, dict):
                    send(compare(model, tok, request["messages"], 48))
                else:
                    send(compare(model, tok, request))
            except ValueError as exc:
                if not str(exc).startswith("Tin cuối"):
                    raise
                send(dict(error=str(exc)))
            signal.alarm(200)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        send(dict(error=describe_error(exc)))
        raise
