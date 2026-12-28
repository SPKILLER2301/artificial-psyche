import ast
import json
import unittest
from pathlib import Path
from unittest.mock import patch
from tempfile import TemporaryDirectory
import zipfile
import colab


class ColabTests(unittest.TestCase):
    def test_notebook(self):
        cells = json.loads(Path(__file__).with_name("may-colab-t4.ipynb").read_text(encoding="utf8"))["cells"]
        for cell in cells[2:]:
            ast.parse("".join(cell["source"]))
        with TemporaryDirectory() as folder:
            Path(folder,"adapter_model.safetensors").touch()
            code = "".join(cells[2]["source"]).replace('Path("/content")',f'Path({folder!r})')
            ns = {}
            exec(code, ns)
            self.assertEqual(len(ns["questions"]),20)
            self.assertEqual(ns["MODE"],"eval")

    def test_private_export(self):
        def lab(**kw):
            if not kw:
                return {"report":{"snapshot":"v"}}
            self.assertIn(kw["split"], ("train","validation"))
            self.assertEqual(kw["snapshot"],"v")
            self.assertEqual(kw["format"],"sft")
            return {"lines":['{"messages":[]}']}
        with TemporaryDirectory() as folder, patch.object(colab,"ROOT",Path(folder)), patch.object(colab,"studio",lab):
            colab.export()
            pack=json.loads(next(Path(folder).glob("*/may-input.json")).read_text())
            self.assertEqual(set(pack),{"schema","snapshot","train","validation"})

    def test_incomplete_archive(self):
        with TemporaryDirectory() as folder:
            path=Path(folder)/"bad.zip"
            with zipfile.ZipFile(path,"w") as z:
                z.writestr("../outside","test")
            with self.assertRaises(ValueError):
                colab.ingest(path)
            self.assertFalse((Path(folder)/"outside").exists())


if __name__=="__main__":
    unittest.main()
