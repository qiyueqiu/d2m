"""实稿只读冒烟测试。写入与故障注入只在临时目录进行。"""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools import library, verify_plan


class CatalogTest(unittest.TestCase):
    def test_pilot_is_included_as_library_grows(self):
        root = library.ROOT
        pilot = re.findall(r"\]\((lessons/[^)]+\.ipynb)\)", (root / "BOOK.md").read_text("utf8"))
        self.assertEqual(len(pilot), 8)
        # 尚未生成索引时，仅首批八节有统一导航。已有索引时检查全部实稿。
        inventory = library.inventory

        def pilot_inventory(root, chapters):
            for key, book, answer in inventory(root, chapters):
                if book.relative_to(root).as_posix() in pilot:
                    yield key, book, answer

        if (root / "LIBRARY.md").exists():
            headings, chapters, groups = library.scan(root)
        else:
            with patch.object(library, "inventory", pilot_inventory):
                headings, chapters, groups = library.scan(root)
        summary, text = library.render(headings, chapters, groups)
        for link in pilot:
            self.assertEqual(text.count(f"]({link})"), 1)
            self.assertEqual(text.count(f"]({library.answer_for(root / link).relative_to(root)})"), 1)
        self.assertEqual(text.count("\n## "), 16)
        self.assertEqual(text.count("\n### "), 206)
        self.assertIn("/ 1086 节", summary)
        self.assertIn("/ 206 章", summary)
        self.assertEqual(sum(len(rows) for rows in groups.values()), text.count(" · [解答]("))

    def test_name_sort_matches_course_order(self):
        root = library.ROOT
        chapters = verify_plan.catalog((root / "docs/chapters.md").read_text("utf8"))[1]
        pairs = list(library.inventory(root, chapters))
        for column in (1, 2):
            paths = [row[column] for row in pairs]
            self.assertEqual(paths, sorted(paths))
            self.assertEqual([p.name.split("-", 1)[0] for p in paths], [row[0] for row in pairs])

    def test_full_plan_rendering_from_metadata_only(self):
        source = (library.ROOT / "docs/chapters.md").read_text("utf8")
        headings, chapters = verify_plan.catalog(source)
        groups = {}
        for key, chapter in chapters.items():
            groups[key] = []
            for seq in range(1, chapter.size + 1):
                number = f"{key}.{seq:02}"
                groups[key].append(library.Lesson(
                    number, "测试", Path(f"lessons/{key[:2]}-测试/{number}-示例-练习.ipynb"),
                    Path(f"answers/{number}-示例-练习.md")))
        summary, text = library.render(headings, chapters, groups)
        self.assertEqual(summary, "收录 1086 / 1086 节，涉及 206 / 206 章")
        self.assertEqual(text.count(".ipynb)"), 1086)
        self.assertEqual(text.count("](answers/"), 1086)
        self.assertNotIn("已完成", text)
        self.assertNotIn("已审校", text)


class LibraryTest(unittest.TestCase):
    def setUp(self):
        draft = library.ROOT / ".draft"
        draft.mkdir(exist_ok=True)
        tmp = TemporaryDirectory(dir=draft)
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "docs").mkdir()
        self.plan = self.root / "docs/chapters.md"
        self.plan.write_bytes((library.ROOT / "docs/chapters.md").read_bytes())
        self.index = self.root / "LIBRARY.md"
        self.book = self.root / "lessons/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.ipynb"
        self.answer = self.root / "answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md"
        self.book.parent.mkdir(parents=True)
        self.answer.parent.mkdir(parents=True)
        self.markdown = "00.01.01\n# 示例 [A]\n\n计算 1 + 1。\n[答](../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md)"
        self.solution = "# 解答\n\n2\n[返回](../../../lessons/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.ipynb)"
        self.write_book(self.markdown)
        self.answer.write_text(self.solution, encoding="utf8")

    def write_book(self, source):
        cells = [{"cell_type": "markdown", "source": source},
                 {"cell_type": "code", "source": "raise AssertionError('[x](missing)')"}]
        self.book.write_text(json.dumps({"nbformat": 4, "metadata":{"d2m_id":"00.01.01"}, "cells": cells}, ensure_ascii=False), encoding="utf8")

    def command(self, *args):
        with redirect_stdout(StringIO()):
            library.main(args, root=self.root)

    def test_cli_and_existing_document_checker(self):
        tools = self.root / "tools"
        tools.mkdir()
        for name in ("library.py", "verify_plan.py"):
            (tools / name).write_bytes((library.ROOT / "tools" / name).read_bytes())
        before = {p: p.read_bytes() for p in self.root.rglob("*") if p.is_file()}
        for mode in ("--write", "--check"):
            result = subprocess.run([sys.executable, "tools/library.py", mode], cwd=self.root,
                                    text=True, capture_output=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("收录 1 / 1086 节，涉及 1 / 206 章", result.stdout)
        after = {p: p.read_bytes() for p in self.root.rglob("*") if p.is_file()}
        self.assertEqual({p:after[p] for p in before}, before)
        self.assertEqual(set(after)-set(before), {self.index, self.book.parent / "README.md",
                                                  self.book.parents[1] / "README.md",
                                                  self.root / "lessons/README.md",
                                                  self.answer.parent / "README.md",
                                                  self.answer.parents[1] / "README.md",
                                                  self.root / "answers/README.md"})
        text = self.index.read_text("utf8")
        self.assertIn(r"示例 \[A\]", text)
        self.assertIn("1 / 17 | 1 / 77", text)
        self.assertIn("0 / 16 | 0 / 154", text)
        self.assertIn("15.16 从玩家到设计者与研究者（0 / 10 节）", text)
        chapters = verify_plan.catalog(self.plan.read_text("utf8"))[1]
        self.assertEqual(verify_plan.check_documents({self.index: text}, chapters), 19)

    def test_restore_missing_unit_guide_and_mirrored_answers(self):
        self.write_book(self.markdown + "\n\n[目录](README.md)")
        self.command("--write")
        for parent in (self.book.parent, self.answer.parent):
            guide = parent / "README.md"
            self.assertIn("| 00.01.01 |", guide.read_text("utf8"))
            guide.unlink()
            with self.assertRaises(ValueError):
                self.command("--check")
            self.command("--write")
            self.command("--check")
        self.write_book(self.markdown + "\n\n[缺失](../../未知/README.md)")
        with self.assertRaisesRegex(ValueError, "链接失效"):
            self.command("--write")

    def test_freshness_and_optional_chapter_requirement(self):
        with self.assertRaisesRegex(ValueError, "缺失"):
            self.command("--check")
        self.assertFalse(self.index.exists())
        self.command("--write")
        expected = self.index.read_bytes()
        self.command("--write")
        self.assertEqual(self.index.read_bytes(), expected)
        with self.assertRaisesRegex(ValueError, "00.01.02、00.01.03"):
            self.command("--check", "--require-chapter", "00.01")
        with self.assertRaisesRegex(ValueError, "未知章号"):
            self.command("--check", "--require-chapter", "99.01")
        self.write_book(self.markdown.replace("# 示例", "# 新标题"))
        with self.assertRaisesRegex(ValueError, "过期"):
            self.command("--check")
        self.assertEqual(self.index.read_bytes(), expected)
        self.command("--write")
        self.index.write_text("全书已完成", encoding="utf8")
        with self.assertRaisesRegex(ValueError, "过期"):
            self.command("--check")

    def test_bad_number_or_unplanned_chapter(self):
        for key in ("00.1.01", "00.01.00", "00.01.04", "00.99.01", "16.01.01"):
            path = self.book
            obj = json.loads(path.read_text("utf8"))
            obj["metadata"]["d2m_id"] = key
            path.write_text(json.dumps(obj), "utf8")
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "节号"):
                self.command("--check")


    def test_sparse_chapter_counts_only_existing_pairs(self):
        new_book = self.book.with_name("00.01.03-示例-第三课.ipynb")
        new_book.write_text(self.book.read_text("utf8").replace("00.01.01", "00.01.03").replace("示例-练习", "示例-第三课"),
                            encoding="utf8")
        self.answer.with_name("00.01.03-示例-第三课.md").write_text(
            self.solution.replace("00.01.01", "00.01.03").replace("示例-练习", "示例-第三课"), encoding="utf8")
        self.command("--write")
        self.command("--check")
        text = self.index.read_text("utf8")
        self.assertIn("00.01 学习诊断与数学问题（2 / 3 节）", text)
        self.assertNotIn("00.01.02", text)
        self.assertLess(text.index("00.01.01"), text.index("00.01.03"))
        with self.assertRaisesRegex(ValueError, "缺稿 00.01.02$"):
            self.command("--check", "--require-chapter", "00.01")

    def test_duplicate_and_wrong_part(self):
        second = self.book.with_name("00.01.01-另一题.ipynb")
        second.write_bytes(self.book.read_bytes())
        with self.assertRaisesRegex(ValueError, "节号重复"):
            self.command("--write")
        self.book.unlink()
        second.rename(self.root / "lessons" / second.name)
        with self.assertRaisesRegex(ValueError, "篇目录"):
            self.command("--write")

    def test_meaningful_title_and_matched_stem(self):
        self.assertEqual(library.lesson_id(self.book), "00.01.01")
        for bad in ("示例-练习", "00.01.01", "00.1.1-示例-练习", "00.01.02-示例-练习",
                    "00.01.01-00.01.01-示例", "00.01.01-123", "00.01.01-无效?"):
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, "节号"):
                library.check_name(Path(bad + ".ipynb"), "00.01.01")
        self.answer.rename(self.answer.with_name("不同的题名.md"))
        with self.assertRaisesRegex(ValueError, "缺少解答"):
            self.command("--check")

    def test_number_must_match_metadata_even_when_both_files_match(self):
        for path in (self.book, self.answer):
            path.rename(path.with_name(path.name.replace("00.01.01", "00.01.02")))
        with self.assertRaisesRegex(ValueError, "文件名应以节号 00.01.01-"):
            self.command("--write")

    def test_missing_metadata_id(self):
        obj = json.loads(self.book.read_text("utf8"))
        obj.pop("metadata")
        self.book.write_text(json.dumps(obj), "utf8")
        with self.assertRaisesRegex(ValueError, "d2m_id"):
            self.command("--check")

    def test_orphans(self):
        self.answer.unlink()
        with self.assertRaisesRegex(ValueError, "缺少解答"):
            self.command("--write")
        self.answer.touch()
        self.book.unlink()
        with self.assertRaisesRegex(ValueError, "缺少正文"):
            self.command("--write")

    def test_invalid_notebook_never_replaces_index(self):
        self.command("--write")
        before = self.index.read_bytes()
        for raw in ("{", "NaN", "[]", "{}", '{"nbformat":4,"cells":[null]}',
                    '{"nbformat":4,"cells":[{"cell_type":"markdown","source":[1]}]}'):
            self.book.write_text(raw, encoding="utf8")
            with self.subTest(raw=raw), self.assertRaisesRegex(ValueError, self.book.name):
                self.command("--write")
            self.assertEqual(self.index.read_bytes(), before)
        for source in ("", self.markdown.replace("# ", "## "), "00.01.02" + self.markdown[8:]):
            self.write_book(source)
            with self.subTest(source=source), self.assertRaisesRegex(ValueError, self.book.name):
                self.command("--check")

    def test_empty_answers_and_missing_backlinks(self):
        for value in ("  \n", self.solution.replace("\n2\n", "\n"), "解答只有文件名 " + self.book.name):
            self.answer.write_text(value, encoding="utf8")
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, self.answer.name):
                self.command("--write")
        self.answer.write_text(self.solution, encoding="utf8")
        wrong = self.markdown.replace("../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md", "../../../docs/chapters.md")
        for source in (wrong, self.markdown[:-1]):
            self.write_book(source)
            with self.assertRaisesRegex(ValueError, "缺少指向"):
                self.command("--write")

    def test_metadata_after_heading_and_ordinary_cross_reference(self):
        for line in ("00.01.02　·　数学先修 00.01", "00.01.02", "节号 00.1.01"):
            self.write_book("# 标题\n\n" + line + "\n\n" + self.markdown.split("\n\n")[1])
            with self.subTest(line=line), self.assertRaisesRegex(ValueError, "标注节号"):
                self.command("--write")
        self.write_book("# 标题\n\n00.01.01　·　数学先修 00.01.02\n\n"
                        "回看 00.01.02。\n[答](../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md)")
        self.command("--write")
        self.answer.write_text(self.solution.replace("# 解答", "# 00.01.02 解答"), "utf8")
        with self.assertRaisesRegex(ValueError, "标注节号"):
            self.command("--check")

    def test_standalone_metadata_and_examples_do_not_make_a_draft(self):
        for example in ("", "```python\nprint(1)\n````", "~~~\n内容\n~~~~", "\t文字"):
            self.write_book("# 标题\n\n00.01.01　·　数学先修 无\n\n" + example +
                            "\n\n[解答](../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md)")
            with self.subTest(example=example), self.assertRaisesRegex(ValueError, "缺少正文内容"):
                self.command("--write")

    def test_navigation_metadata_and_placeholders_are_not_content(self):
        start = "# 标题\n\n00.01.01　·　数学先修 无\n\n## 计算\n"
        for body in ("", "待补。", "**TODO！**", "待写……", "TBD.", "待补充。", "<!-- 有字 -->",
                     "![题图](../../../docs/chapters.md)", "[答][a]", "![题图][a]", "[a][]", "[a]",
                     '<a href="../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md">查看解答</a>', "    示例"):
            self.write_book(start + body + "\n\n[a]: ../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md (答案)\n"
                            "[答](../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md)")
            with self.subTest(body=body), self.assertRaisesRegex(ValueError, "缺少正文内容"):
                self.command("--write")
        self.answer.write_text("# 解答\n[返回][a]\n\n[a]: ../../../lessons/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.ipynb", "utf8")
        self.write_book(self.markdown)
        with self.assertRaisesRegex(ValueError, "缺少正文内容"):
            self.command("--write")

    def test_reference_only_and_short_mathematical_answers(self):
        for content in ("[答][a]", "[答][a]\n待补。", "![图][a]", "[a]"):
            self.write_book("# 标题\n\n" + content + "\n\n[a]: ../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md")
            with self.subTest(content=content), self.assertRaisesRegex(ValueError, "缺少正文内容"):
                self.command("--write")
        self.write_book(self.markdown)
        for content in ("0", "$[0,1]$", "第 00.01.02 节另有例子。"):
            self.answer.write_text(self.solution.replace("\n2\n", f"\n{content}\n"), "utf8")
            with self.subTest(content=content):
                self.command("--write")

    def test_real_link_required_and_supported_link_forms(self):
        target = "../../../answers/00-数学起步/00.01-学习诊断与数学问题/00.01.01-示例-练习.md"
        start = "# 标题\n\n正文。\n"
        for link in (f"[答]({target} (说明))", f"<a href={target}>答</a>",
                     f"[答][A]\n\n[a]: {target}", f"[答][]\n\n[答]: <{target}>",
                     f"[答]\n\n[答]: {target}"):
            self.write_book(start + link)
            with self.subTest(link=link):
                self.command("--write")
        for link in (f"![答]({target})", f"[答]: {target}", f"![图][a]\n\n[a]: {target}",
                     f"<img src={target}>", f"    [答]({target})"):
            self.write_book(start + link)
            with self.subTest(link=link), self.assertRaisesRegex(ValueError, "缺少指向"):
                self.command("--write")
        for link in ("<img src=missing.svg>", "[图](missing.svg (说明))"):
            self.write_book(self.markdown + "\n" + link)
            with self.subTest(link=link), self.assertRaisesRegex(ValueError, "本地链接失效"):
                self.command("--write")

    def test_longer_closing_fence_and_indented_examples(self):
        for marker, other in (("`", "~"), ("~", "`")):
            example = (marker * 4 + "python\n# 假标题\n" + marker * 3 + "\n" + other * 5 +
                       "\n[示例](missing)\n  " + marker * 5 + "  \n"
                       "    # 假标题\n    [例](lost)\n\t[例](lost)\n")
            self.write_book(example + self.markdown)
            with self.subTest(marker=marker):
                self.command("--write")
                self.assertIn("示例", self.index.read_text("utf8"))
                self.write_book(self.markdown + "\n" + example + "[坏链](missing)")
                with self.assertRaisesRegex(ValueError, "本地链接失效"):
                    self.command("--check")
                self.write_book("# 标题\n文本\n" + marker * 4 + "\n" + self.markdown)
                with self.assertRaisesRegex(ValueError, "缺少指向"):
                    self.command("--write")

    def test_broken_local_references(self):
        for bad in ("[上一节](00.01.02-示例-练习.ipynb)", "![图](../figures/lost.svg)",
                    '[下一节]: missing%20file.md#abc', '<a href="lost.md">链接</a>'):
            self.write_book(self.markdown + "\n" + bad)
            with self.subTest(link=bad), self.assertRaisesRegex(ValueError, "本地链接"):
                self.command("--write")
        self.write_book(self.markdown)
        self.command("--write")
        self.answer.write_text(self.solution + "\n[下一题](missing.md?x=1)", encoding="utf8")
        with self.assertRaisesRegex(ValueError, "本地链接"):
            self.command("--check")

    def test_source_lines_escaped_paths_and_code_examples(self):
        (self.root / "图 1.svg").touch()
        self.write_book([self.markdown, "\n![图](../../../图%201.svg)\n",
                         "[外链](https://example.invalid/)\n",
                         "`[例](lost)`\n```python\n[示例](missing)\n```\n"])
        self.command("--write")
        self.command("--check")


if __name__ == "__main__":
    unittest.main()
