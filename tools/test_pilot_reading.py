"""复算首批纸笔题，在内存中模拟初学者操作。没有真人参与试读。"""

import ast
from collections import Counter
from contextlib import redirect_stdout
from io import StringIO
from itertools import product
import json
from pathlib import Path
import unittest
from tools import library

ROOT = Path(__file__).resolve().parents[1]


def snippets(number):
    path, = (p for p in (ROOT / "lessons").glob(f"*/{number[:5]}-*/*.ipynb")
             if library.lesson_id(p) == number)
    book = json.loads(path.read_text(encoding="utf8"))
    return ["".join(cell["source"]) for cell in book["cells"] if cell["cell_type"] == "code"]


def run_cell(source, namespace):
    with redirect_stdout(StringIO()) as output:
        exec(source, namespace)
    return output.getvalue().strip()


class PaperTest(unittest.TestCase):
    def test_dice_and_cards(self):
        for rows, cols, modes, peak in [(6, 6, [7], 6), (3, 5, [4, 5, 6], 3), (2, 3, [3, 4], 2)]:
            with self.subTest(rows=rows, cols=cols):
                pairs = product(range(1, rows + 1), range(1, cols + 1))
                counts = Counter(map(sum, pairs))
                self.assertEqual(sum(counts.values()), rows * cols)
                for total in range(1, rows + cols + 2):
                    lower = max(1, total - cols)
                    upper = min(rows, total - 1)
                    self.assertEqual(counts[total], max(0, upper - lower + 1))
                self.assertEqual(max(counts.values()), peak)
                self.assertEqual(sorted(t for t in counts if counts[t] == peak), modes)

    def test_orders(self):
        # 只提取题目里的交接记录，独立于解答中的参考程序复算。
        assignment = ast.parse(snippets("00.02.04")[0]).body[0]
        orders = ast.literal_eval(assignment.value)
        self.assertTrue(all(len(pair) == 2 for pair in orders))
        for column in zip(*orders):
            self.assertEqual(Counter(column), {0: 4, 1: 4, 2: 4})
        independent = list(product(range(3), repeat=2))
        self.assertEqual(Counter(map(sum, independent)), {0: 1, 1: 2, 2: 3, 3: 2, 4: 1})
        self.assertEqual(Counter(map(sum, orders)), {0: 4, 3: 8})
        for data, expected in [(independent, (3, 9)), (orders, (8, 12))]:
            self.assertEqual((sum(sum(pair) > 2 for pair in data), len(data)), expected)


class SimulatedReadingTest(unittest.TestCase):
    def test_start_at_lesson_five(self):
        first, second = snippets("00.02.01")
        self.assertEqual(run_cell(first, {}), "7")
        self.assertEqual(run_cell(second, {}), "7")
        self.assertEqual(run_cell(first.replace("2 + 5", "2 + 6"), {}), "8")
        self.assertEqual(run_cell(second.replace("left = 2", "left = 3"), {}), "8")

    def test_change_table_size_and_target(self):
        source = snippets("00.02.02")[2]
        for rows, cols, target, hits in [(2, 3, 4, 2), (6, 6, 7, 6), (6, 6, 8, 5),
                                         (3, 4, 5, 3), (3, 4, 7, 1)]:
            with self.subTest(rows=rows, cols=cols, target=target):
                edited = source.replace("rows = 2", f"rows = {rows}")
                edited = edited.replace("cols = 3", f"cols = {cols}")
                edited = edited.replace("target = 4", f"target = {target}")
                state = {}
                run_cell(edited, state)
                self.assertEqual(state["hits"], hits)

    def test_missed_endpoint(self):
        source = snippets("00.02.02")[2]
        state = {}
        run_cell(source.replace("cols + 1", "cols"), state)
        self.assertEqual(state["hits"], 1)

    def test_recompute_after_editing_input(self):
        inputs, compute, show, _ = snippets("00.02.03")
        state = {}
        run_cell(inputs, state)
        run_cell(compute, state)
        self.assertEqual(run_cell(show, state), "15")
        run_cell(inputs.replace("extra = 3", "extra = 8"), state)
        self.assertEqual(state["extra"], 8)
        self.assertEqual(run_cell(show, state), "15")
        run_cell(compute, state)
        self.assertEqual(run_cell(show, state), "20")
        with self.assertRaisesRegex(NameError, "total"):
            run_cell(show, {})


if __name__ == "__main__":
    unittest.main()
