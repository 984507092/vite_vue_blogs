import os
import subprocess
import sys
import unittest
from pathlib import Path


class LessonScriptTests(unittest.TestCase):
    def test_every_standard_library_lesson_runs(self):
        directory = Path(__file__).resolve().parent
        scripts = sorted((directory / "lessons").glob("lesson_*.py"))
        self.assertEqual(len(scripts), 51)
        environment = {**os.environ, "PYTHONUTF8": "1", "PYTHONDONTWRITEBYTECODE": "1"}
        for script in scripts:
            with self.subTest(script=script.name):
                result = subprocess.run([sys.executable, str(script)], cwd=directory, env=environment, capture_output=True, text=True, encoding="utf8", timeout=8)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertTrue(result.stdout.strip())


if __name__ == "__main__":
    unittest.main()
