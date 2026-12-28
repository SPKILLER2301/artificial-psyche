import unittest
from playground import context, AdapterError, check_config, check_weights, describe_error


class Tokenizer:
    def apply_chat_template(self, messages, **options):
        assert options == dict(tokenize=False, add_generation_prompt=True, enable_thinking=False)
        return "".join(messages)

    def encode(self, text, **options):
        return list(text)


class ContextTest(unittest.TestCase):
    def test_pair_truncation(self):
        self.assertEqual(context(Tokenizer(), ["a"*400, "b"*20, "xyz"]), (list("xyz"), 1))
        self.assertEqual(context(Tokenizer(), ["a"*416])[1], 0)
        with self.assertRaises(ValueError):
            context(Tokenizer(), ["a"*417])


class AdapterTest(unittest.TestCase):
    status = {"stage": "done", "checked": True}
    cfg = dict(peft_type="LORA", r=8, lora_alpha=16, target_modules=["v_proj", "q_proj"])

    def test_serializations(self):
        for target in (self.cfg["target_modules"], r".*attn.*(q_proj|v_proj)$",
                       ["model.layers.1.q_proj", "model.layers.1.v_proj"]):
            check_config(self.status, dict(self.cfg, target_modules=target))

    def test_reject_incompatible(self):
        for key, value in (("stage", "paused"), ("checked", 1), ("peft_type", "IA3"),
                           ("r", 4), ("lora_alpha", 32), ("target_modules", ["k_proj"])):
            with self.assertRaisesRegex(AdapterError, key):
                check_config({**self.status, key:value}, {**self.cfg, key:value})

    def test_tensor_checks(self):
        from types import SimpleNamespace
        expected = {"q": SimpleNamespace(shape=(8, 32))}
        check_weights(expected, expected)
        for weights in ({}, {"k": expected["q"]}, {"q": SimpleNamespace(shape=(4, 32))}):
            with self.assertRaises(AdapterError):
                check_weights(weights, expected)

    def test_diagnostics(self):
        self.assertEqual(describe_error(AdapterError("r cần 8")), "r cần 8")
        self.assertNotIn("private", describe_error(RuntimeError("/private")))


class ProgressTest(unittest.TestCase):
    def test_skip_prompt(self):
        from unittest.mock import Mock, patch
        from playground import TokenProgress
        stream = TokenProgress()
        with patch("playground.signal.alarm"), patch("builtins.print") as output:
            stream.put(Mock(numel=lambda: 150))
            output.assert_not_called()
            stream.put(Mock(numel=lambda: 1))
            output.assert_called_once_with("\n@@TOKEN@@1", flush=True)


if __name__ == "__main__":
    unittest.main()
