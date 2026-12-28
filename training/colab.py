"""Prepare approved Studio data or verify a Colab artifact locally, Python 3.10+."""
import argparse
import json
import math
import re
import struct
import uuid
import zipfile
from pathlib import Path
from urllib.request import Request, build_opener, ProxyHandler, HTTPRedirectHandler

ROOT = Path(__file__).resolve().parents[1] / "data" / "colab"
BASE = "Qwen/Qwen3.5-4B"


def require(ok, message):
    if not ok:
        raise ValueError(message)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("Studio redirect")


def studio(**body):
    req = Request("http://127.0.0.1:3210/api/studio", json.dumps(dict(action="lab", **body)).encode(),
                  {"Content-Type": "application/json"})
    with build_opener(ProxyHandler({}), NoRedirect()).open(req, timeout=60) as res:
        return json.load(res)


def export():
    snapshot = studio()["report"]["snapshot"]
    data = dict(schema="may-sft-1", snapshot=snapshot)
    for split in ("train", "validation"):
        lines = studio(snapshot=snapshot, split=split, format="sft")["lines"]
        data[split] = [json.loads(line) for line in lines]
        require(data[split], "Empty " + split)
    folder = ROOT / str(uuid.uuid4())
    folder.mkdir(parents=True)
    path = folder / "may-input.json"
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf8")
    print(path, snapshot, len(data["train"]), len(data["validation"]))


def verify_adapter(config, raw):
    require(config.get("peft_type") == "LORA" and config.get("r") == 8 and config.get("lora_alpha") == 16
            and config.get("base_model_name_or_path") == BASE, "Check base, rank, alpha")
    size = int.from_bytes(raw[:8], "little")
    require(0 < size < min(len(raw)-8, 1000000), "Invalid safetensors header")
    header = json.loads(raw[8:8+size])
    header.pop("__metadata__", None)
    total = offset = 0
    for key, tensor in sorted(header.items(), key=lambda x:x[1]["data_offsets"][0]):
        require(re.search(r"\.self_attn\.(q_proj|v_proj)\.lora_[AB]\.weight$", key), "Unexpected tensor")
        other = key.replace(".lora_A.", ".lora_B.") if ".lora_A." in key else key.replace(".lora_B.", ".lora_A.")
        require(other in header, "Missing tensor")
        shape = tensor["shape"]
        require(len(shape)==2 and min(shape)==8, "Rank mismatch")
        fmt = {"F32":"f","F16":"e","BF16":"H"}[tensor["dtype"]]
        a,b = tensor["data_offsets"]
        require(a==offset and b-a==math.prod(shape)*struct.calcsize("<"+fmt), "Tensor size")
        for (v,) in struct.iter_unpack("<"+fmt, raw[8+size+a:8+size+b]):
            require((v & 0x7f80)!=0x7f80 if fmt=="H" else math.isfinite(v), "Invalid weight")
        total += math.prod(shape)
        offset = b
    require(total==917504 and offset+8+size==len(raw), "Incorrect parameter count")
    return total


def ingest(path, pilot=False):
    names = ["adapter_model.safetensors","adapter_config.json"]
    if not pilot:
        names.extend(["metrics.json","benchmark.json"])
    files = {}
    with zipfile.ZipFile(path) as z:
        for name in names:
            hits = [x for x in z.infolist() if x.filename.split("/")[-1]==name]
            require(len(hits)==1 and hits[0].file_size<=16000000, "Missing/duplicate/large "+name)
            files[name] = z.read(hits[0])
    config = json.loads(files["adapter_config.json"])
    count = verify_adapter(config, files["adapter_model.safetensors"])
    if not pilot:
        metrics = json.loads(files["metrics.json"])
        bench = json.loads(files["benchmark.json"])
        require(bench["schema"]=="may-bench-1" and bench["id"]==metrics["id"] and len(bench["pairs"])==40, "Report mismatch")
    dest = ROOT / str(uuid.uuid4())
    dest.mkdir(parents=True)
    for name, content in files.items():
        (dest/name).write_bytes(content)
    print(dest, count, "parameters. Ollama unchanged.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["export","import","pilot"])
    parser.add_argument("path", nargs="?")
    args = parser.parse_args()
    if args.action=="export":
        export()
    else:
        ingest(args.path, args.action=="pilot")
