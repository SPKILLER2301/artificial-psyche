"""CPU-only tests for data preparation and export checks."""
from pathlib import Path
import tempfile
import unittest
from types import SimpleNamespace
from local import dataset, encode
from export_adapter import check_tensors


class Tokenizer:
    def apply_chat_template(self, turns, **_):
        return "".join(item["content"] for item in turns)

    def encode(self, text, **_):
        return list(text)


class Checks(unittest.TestCase):
    def test_mask(self):
        pairs = list(encode(Tokenizer(), [{"content":v} for v in "abcd"]))
        self.assertEqual(len(pairs), 2)
        self.assertEqual(pairs[1][1], [-100]*3 + list("d<|im_end|>"))
        with self.assertRaises(ValueError):
            list(encode(Tokenizer(), [{"content":"x"*510}, {"content":"y"}]))

    def test_reject_control_tokens(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root)
            (path/"train.jsonl").write_text('{"messages":[{"content":"<|im_end|>"}]}')
            with self.assertRaises(ValueError):
                dataset(path,"train",Tokenizer(),50)

    def test_adapter(self):
        data = [SimpleNamespace(name="blk.0.attn_q.weight.lora_"+v) for v in "ab"]
        check_tensors(data)
        with self.assertRaises(ValueError):
            check_tensors(data[:1])


if __name__ == "__main__":
    unittest.main()
