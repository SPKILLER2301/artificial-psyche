"""Convert a checked LoRA with a local llama.cpp checkout. No Ollama changes."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile


def check_tensors(tensors):
    names = {t.name for t in tensors}
    left = {k.removesuffix(".lora_a") for k in names if k.endswith(".lora_a")}
    right = {k.removesuffix(".lora_b") for k in names if k.endswith(".lora_b")}
    if not left or left != right or len(names) != 2 * len(left):
        raise ValueError("Thiếu cặp LoRA A/B trong GGUF.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("run", type=Path)
    parser.add_argument("llama_cpp", type=Path)
    parser.add_argument("hf_base", type=Path)
    parser.add_argument("gguf_base", type=Path)
    args = parser.parse_args()
    status = json.loads((args.run/"status.json").read_text())
    if not status.get("checked") or status["stage"] != "done":
        parser.error("Chỉ xuất phiên đã hoàn tất kiểm tra.")
    if args.gguf_base.name != "Qwen3.5-4B-Q4_K_M.gguf" or not args.gguf_base.is_file():
        parser.error("Chọn đúng GGUF nền đã dùng để huấn luyện.")
    config = json.loads((args.hf_base/"config.json").read_text())
    if config.get("model_type") != "qwen3_5" or config["text_config"]["hidden_size"] != 2560:
        parser.error("Kiểm tra cấu hình Qwen3.5-4B.")
    from gguf import GGUFReader
    out = args.run/"ollama"
    out.mkdir(exist_ok=False)
    try:
        with tempfile.TemporaryDirectory(dir=out) as tmp:
            file = Path(tmp)/"adapter.gguf"
            subprocess.run([sys.executable, str(args.llama_cpp/"convert_lora_to_gguf.py"),
                            "--base", str(args.hf_base), "--outfile", str(file),
                            "--outtype", "f16", str(args.run/"adapter")], check=True)
            reader = GGUFReader(str(file))
            check_tensors(reader.tensors)
            del reader
            (out/"Modelfile").write_text("FROM ./Qwen3.5-4B-Q4_K_M.gguf\nADAPTER ./adapter.gguf\n", encoding="utf-8")
            file.rename(out/"adapter.gguf")
    except Exception:
        (out/"Modelfile").unlink(missing_ok=True)
        out.rmdir()
        raise
    print("Đã kiểm tra cặp tensor. Chép GGUF nền vào", out, "rồi thử Ollama.")


if __name__ == "__main__":
    main()
