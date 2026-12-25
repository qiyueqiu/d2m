"""离线构建回归测试。临时项目只在 .draft 下，真实稿件只读。"""

from contextlib import redirect_stderr, redirect_stdout
from html import escape
from io import StringIO
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.parse import unquote

from tools import build_book as book


class BookTest(unittest.TestCase):
    def setUp(self):
        draft = book.ROOT / ".draft"
        draft.mkdir(exist_ok=True)
        tmp = TemporaryDirectory(dir=draft)
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.out = self.root / ".offline"
        for name in ("docs/chapters.md", "LICENSE", "LICENSES/MIT.txt",
                     "LICENSES/CC-BY-NC-SA-4.0.txt", "lessons/figures/pips.svg"):
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes((book.ROOT / name).read_bytes())
        (self.root / "labs").mkdir()
        (self.root / "labs/index.html").write_text('<p id="00.01.01"></p>', "utf8")
        (self.root / "read.html").write_text('<p id="s1">保留试读</p>', "utf8")
        (self.root / "LIBRARY.md").write_text("不得更新", "utf8")
        (self.root / "answers").mkdir()
        self.folder = self.root / "lessons/00-数学起步/00.01-学习诊断与数学问题"
        self.folder.mkdir(parents=True)
        self.number = "00.01.01"
        self.add_lesson(self.number, "计算 $x^2$。")
        self.page = self.out / "00.01.01.html"

    def add_lesson(self, number, text, extra=(), solution="核对 4。"):
        cells = [{"cell_type": "markdown", "source": [f"# 测试 {number}\n\n", text]},
                 *extra, {"cell_type": "markdown",
                          "source": f"[核对](../../../answers/00-数学起步/00.01-学习诊断与数学问题/{number}-示例-{number[-2:]}.md) · [目录](../../../LIBRARY.md)"}]
        path = self.folder / f"{number}-示例-{number[-2:]}.ipynb"
        path.write_text(json.dumps({"nbformat": 4, "metadata":{"d2m_id":number}, "cells": cells}), "utf8")
        answer = self.root / f"answers/00-数学起步/00.01-学习诊断与数学问题/{number}-示例-{number[-2:]}.md"
        answer.parent.mkdir(parents=True, exist_ok=True)
        answer.write_text(f"# 测试 {number}\n\n{solution}\n\n"
                          f"[返回本节](../../../lessons/00-数学起步/00.01-学习诊断与数学问题/{number}-示例-{number[-2:]}.ipynb)", "utf8")

    def build(self, jobs=1):
        with redirect_stdout(StringIO()) as report:
            book.main(["--jobs", str(jobs)], root=self.root)
        return report.getvalue()

    def test_split_markdown_math_safe_outputs_and_relative_paths(self):
        code = 'raise AssertionError("never run")\n# </code><script>alert(1)</script>'
        extras = [
            {"cell_type": "code", "source": code, "outputs": [
                {"output_type": "stream", "text": ["保存", "的值\n"]},
                {"output_type": "display_data", "data": {"text/html": "<script>bad()</script>"}},
                {"output_type": "execute_result", "data": {"text/plain": "4",
                                                           "application/javascript": "evil()"}}]},
            {"cell_type": "raw", "source": "<iframe>原样</iframe>"},
            {"cell_type": "markdown", "source": "**继续推导**\n\n</details>\n\n"
             "![两枚骰子](../../figures/pips.svg)\n\n[实验](../../../labs/index.html#00.01.01)\n\n"
             "[试读](../../../read.html#s1)\n\n[相邻](00.01.03-示例-03.ipynb#说明)\n\n"
             "[另一份解答](../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.03-示例-03.md#证明)"}]
        self.add_lesson(self.number, r"""<details open onclick="bad()">
<summary>题设 0</summary>

先做 **判断**。$T_{\rm obs}$

$$\frac{1}{2}$$

| 变量 | 值 |
|---|---|
| $|x|$ | 2 |

```html
</details><script>example</script>
```
""", extras, "提示。\n\n<details>\n<summary>推导</summary>\n\n$y$\n\n</details>")
        self.add_lesson("00.01.03", "## 说明\n\n多个草稿间可跳转。", solution="## 证明\n\n理由。")
        self.assertIn("3 个 HTML", self.build(2))
        page = self.page.read_text("utf8")
        for expected in ('id="premise" open', "<strong>判断</strong>", 'id="answer"',
                         'href="00.01.03.html#说明"', 'href="00.01.03.html#ans-证明"',
                         'href="00.01.03.html"', 'href="../read.html#s1"',
                         'src="../lessons/figures/pips.svg"', 'href="../labs/index.html#00.01.01"',
                         '<table>', r'\mathrm{obs}', 'display="block"', escape(code),
                         '保存的值\n', '&lt;script&gt;bad()', '&lt;iframe&gt;原样',
                         '&lt;/details&gt;', 'href="#answer"', 'href="#top"'):
            self.assertIn(expected, unquote(page))
        self.assertEqual(page.count("<math "), 4)
        self.assertEqual(page.count("<script"), 1)
        self.assertNotIn("onclick", page)
        self.assertNotIn("evil()", page)
        self.assertLess(page.index(escape(code)), page.index("继续推导"))
        self.assertLess(page.index("继续推导"), page.index("</details>"))
        index = (self.out / "index.html").read_text("utf8")
        for expected in ('id="query"', 'id="jump"', 'id="progress"', 'id="part-00"',
                         'id="00.01"', '继续推导', '00.01.03.html#answer', 'href="../LICENSE"'):
            self.assertIn(expected, index)
        self.assertNotIn("00.01.02.html", index)
        self.assertNotIn("never run", index)

    def test_lean_source_link(self):
        proof = self.root / "lean/Chapter01.lean"
        proof.parent.mkdir()
        proof.write_text("example : True := trivial", encoding="utf8")
        self.add_lesson(self.number, "核对数学陈述。[证明源码](../../../lean/Chapter01.lean)")
        self.build()
        self.assertIn('href="../lean/Chapter01.lean"', self.page.read_text("utf8"))

    def test_safe_svg_and_separate_references(self):
        self.add_lesson(self.number, """先看圆。

<svg onload="bad()" viewBox="0 0 40 20">
<circle cx="5" cy="5" r="3" fill="#123" style="color:red"/>
</svg>

[去试读][去]

[去]: ../../../read.html#s1
""", solution="推导。\n\n[去实验室][去]\n\n[去]: ../../../labs/index.html#00.01.01")
        self.build()
        page = self.page.read_text("utf8")
        self.assertIn('<svg viewBox="0 0 40 20">', page)
        self.assertIn('href="../read.html#s1">去试读', page)
        self.assertIn('href="../labs/index.html#00.01.01">去实验室', page)
        self.assertNotRegex(page, r'onload=|style=|bad\(')

    def test_reject_active_html_and_unsafe_links(self):
        for text in ("<script>bad()</script>", "<iframe srcdoc='bad'></iframe>",
                     '<svg><foreignObject>bad</foreignObject></svg>',
                     '[危险](javascript:bad)', '<a href="java&#x73;cript:bad">链接</a>',
                     '![远程](https://example.invalid/a.png)', '[文件](file:///tmp/a)',
                     '[越界](../../../bad)', '[缺图](../missing.png)',
                     '<details><summary>未闭合</summary>\n\n**测试**'):
            with self.subTest(text=text):
                self.add_lesson(self.number, "先读正文。\n\n" + text)
                with self.assertRaisesRegex(ValueError, r"示例-01\.ipynb"):
                    self.build()
                self.assertFalse(self.page.exists())

    def test_error_locations_and_last_good_build(self):
        self.build()
        before = self.page.read_bytes()
        for text, error in [(r"看 $\unknownop{x}$", "unknownop"),
                            ("看 $a+b", "未解析的公式"),
                            ("看[实验](../../../labs/index.html#不存在)", "锚点失效")]:
            with self.subTest(text=text):
                self.add_lesson(self.number, text)
                with self.assertRaises(ValueError) as ctx:
                    self.build()
                self.assertIn("示例-01.ipynb 第 1 单元", str(ctx.exception))
                self.assertIn(error, str(ctx.exception))
                self.assertEqual(before, self.page.read_bytes())
        self.add_lesson(self.number, "正文", solution="第二行。\n\n" + r"$\brokencommand{x}$")
        with self.assertRaisesRegex(ValueError, r"answers/.*/00\.01\.01-示例-01\.md"):
            self.build()

    def test_recheck_svg_even_with_cached_markdown(self):
        self.add_lesson(self.number, "读图。\n\n![图](../../figures/pips.svg)")
        self.build()
        self.assertIn('src="../lessons/figures/pips.svg"', self.page.read_text("utf8"))
        image = self.root / "lessons/figures/pips.svg"
        image.write_text('<svg xmlns="http://www.w3.org/2000/svg"><script>bad()</script></svg>',
                         "utf8")
        with self.assertRaisesRegex(ValueError, "pips.svg.*script"):
            self.build()

    def test_real_pages_match_source(self):
        _, _, groups = book.library.scan(book.ROOT)
        rows = [row for group in groups.values() for row in group]
        routes = {path: (r.number + ".html", anchor) for r in rows
                  for path, anchor in ((r.notebook, "top"), (r.answer, "answer"))}
        for number in ("00.01.01", "00.02.02", "00.09.05", "07.10.03"):
            with self.subTest(number=number):
                row = next(r for r in rows if r.number == number)
                body, solution, _, premise, _, _ = book.lesson(
                    book.ROOT, row, routes, self.root, "test")
                self.assertTrue(premise)
                cells = json.loads((book.ROOT / row.notebook).read_text("utf8"))["cells"]
                raw = "\n".join("".join(c["source"]) for c in cells if c["cell_type"] == "markdown")
                raw += (book.ROOT / row.answer).read_text("utf8")
                html = body + solution
                for tag in ("<svg", "<summary>", "<details"):
                    self.assertEqual(raw.count(tag), html.count(tag))
                self.assertEqual(raw.count("$") - raw.count("$$"), 2 * html.count("<math "))
                self.assertNotIn("<script", html)
                self.assertIn('href="#top"', solution)
                self.assertIn('href="#answer"', body)
                for cell in cells:
                    if cell["cell_type"] == "code":
                        self.assertIn(escape("".join(cell["source"])), body)
                        for output in cell["outputs"]:
                            self.assertIn(escape("".join(output["text"])), body)

    def test_jobs_cache_rebuild_and_untouched_inputs(self):
        with redirect_stderr(StringIO()), self.assertRaises(SystemExit):
            self.build(0)
        self.add_lesson("00.01.02", "纸笔实验。")
        originals = {p: p.read_bytes() for p in self.root.rglob("*") if p.is_file()}
        self.build(2)
        stamps = {p: p.stat().st_mtime_ns for p in self.out.iterdir()}
        with patch.object(book, "pandoc", side_effect=AssertionError("不应调用转换器")):
            self.assertIn("缓存命中 2 节，更新 0 个文件", self.build())
        self.assertEqual(stamps, {p: p.stat().st_mtime_ns for p in self.out.iterdir()})
        self.assertEqual(originals, {p: p.read_bytes() for p in originals})
        self.add_lesson("00.01.02", "纸笔实验。", solution="更新后的答案。")
        self.assertIn("缓存命中 1 节，更新 1 个文件", self.build())
        self.assertIn("更新后的答案", (self.out / "00.01.02.html").read_text("utf8"))
        self.assertEqual(stamps[self.page], self.page.stat().st_mtime_ns)
        cache = self.root / ".draft/book/00.01.01.cache"
        cache.write_bytes(cache.read_bytes()[:-90])
        self.assertIn("缓存命中 1 节，更新 0 个文件", self.build())

    def test_real_catalog_scales_to_whole_plan(self):
        headings, chapters, _ = book.library.scan(book.ROOT)
        groups, entries = {}, {}
        for key, chapter in chapters.items():
            groups[key] = []
            for seq in range(1, chapter.size + 1):
                num = f"{key}.{seq:02}"
                entries[num] = '甲"></li><script>bad()</script>'
                groups[key].append(book.library.Lesson(num, "示例", Path(), Path()))
        menu, options, index = book.catalog(headings, chapters, groups, entries)
        self.assertEqual(menu.count("href="), len(headings))
        self.assertEqual(options.count("<option"), len(chapters))
        self.assertEqual(len(re.findall('class="lesson"', index)), len(entries))
        self.assertEqual(index.count('class="unit"'), len(chapters))
        self.assertEqual(index.count('class="checkpoint"'), len(chapters))
        self.assertIn('<a href="#04.05">04.05 ', index)
        self.assertIn('<a href="04.07.05.html">末节迁移题</a>', index)
        self.assertNotIn("<script>", index)


if __name__ == "__main__":
    unittest.main()
