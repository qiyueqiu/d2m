"""规划回归测试。所有故障只注入内存中的副本。"""

from dataclasses import replace
from graphlib import TopologicalSorter
from pathlib import Path
import unittest

from tools import verify_plan as plan


def document(name):
    return (plan.ROOT / "docs" / f"{name}.md").read_text(encoding="utf8")


class PlanTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.chapters = plan.catalog(document("chapters"))[1]
        cls.paths = plan.routes(document("routes"), cls.chapters)

    def test_budget_without_double_counting(self):
        def subtotal(start, end):
            return sum(c.size for k, c in self.chapters.items() if start <= k <= end)

        self.assertEqual(subtotal("00.05", "00.09"), 30)
        self.assertEqual(subtotal("00.10", "00.17"), 32)
        self.assertEqual(subtotal("00.02", "00.03"), 8)
        self.assertEqual(subtotal("02.01", "02.08"), 35)
        self.assertEqual(subtotal("02.09", "02.17"), 45)
        self.assertEqual(subtotal("15.01", "15.16"), 154)
        self.assertEqual((len(self.chapters), subtotal("00.01", "99.99")), (206, 1086))

    def test_graph_and_all_routes(self):
        graph = {k: c.requires for k, c in self.chapters.items()}
        order = list(TopologicalSorter(graph).static_order())
        self.assertEqual(set(order), set(graph))
        self.assertEqual(sum(map(len, graph.values())), 396)
        for key, path in plan.check_routes(self.paths, self.chapters).items():
            with self.subTest(route=key):
                required = set(self.paths[key])
                if key != "R13":
                    required.add("00.03")
                for k in reversed(order):
                    if k in required:
                        required.update(graph[k])
                self.assertCountEqual(path, required)
                for k in path:
                    self.assertTrue(set(graph[k]).issubset(path[:path.index(k)]))

    def test_reader_routes(self):
        orders = plan.check_routes(self.paths, self.chapters)
        for key, counts in {"R11": (5, 23), "R12": (36, 187),
                            "R13": (29, 138), "R14": (12, 47)}.items():
            order = orders[key]
            self.assertEqual((len(order), sum(self.chapters[k].size for k in order)), counts)
        self.assertLess(orders["R11"].index("15.02"), orders["R11"].index("00.02"))

    def test_unwanted_code_dependency(self):
        chapters = self.chapters.copy()
        chapters["02.08"] = replace(chapters["02.08"], requires=("02.02", "00.04"))
        with self.assertRaisesRegex(ValueError, "R13"):
            plan.check_routes(self.paths, chapters)

    def test_game_prerequisite_in_main_route(self):
        paths = {**self.paths, "R01": [*self.paths["R01"], "15.01"]}
        with self.assertRaisesRegex(ValueError, "R01"):
            plan.check_routes(paths, self.chapters)

    def test_code_before_paper(self):
        paths = {**self.paths, "R11": ["00.01", "00.02", "15.01", "15.02"]}
        with self.assertRaisesRegex(ValueError, "纸笔"):
            plan.check_routes(paths, self.chapters)

    def test_swapped_lessons_with_valid_numbers(self):
        text = document("writing").replace("| 4 | 15.02.02 |", "| 4 | 00.02.01 |")
        text = text.replace("| 5 | 00.02.01 |", "| 5 | 15.02.02 |")
        with self.assertRaisesRegex(ValueError, "纸笔四节"):
            plan.pilot(text, self.chapters)

    def test_missing_game_transfer(self):
        text = "\n".join(row for row in document("routes").splitlines()
                         if not row.startswith("| 15.07 |"))
        with self.assertRaisesRegex(ValueError, "游戏回访表"):
            plan.check_maps(text, document("standards"), self.chapters)

    def test_missing_symbol_class(self):
        text = document("standards").replace("S22–S24", "S22–S23")
        with self.assertRaisesRegex(ValueError, "符号类别"):
            plan.check_maps(document("routes"), text, self.chapters)

    def test_invalid_lesson_reference(self):
        for bad in ("15.02.00", "15.02.09", "15.99.01"):
            with self.subTest(number=bad), self.assertRaises(ValueError):
                plan.check_documents({Path("example.md"): bad}, self.chapters)

    def test_wrong_issue_template(self):
        files = {name: name.read_text(encoding="utf8") for name in plan.ROOT.glob("*.md")}
        key = plan.ROOT / "CONTRIBUTING.md"
        files[key] = files[key].replace("template=reader.md", "template=missing.md")
        with self.assertRaisesRegex(ValueError, "reader.md"):
            plan.check_community(plan.ROOT, files)
