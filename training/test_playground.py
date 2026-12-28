import unittest
from playground import context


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


if __name__ == "__main__":
    unittest.main()
