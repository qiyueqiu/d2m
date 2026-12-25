"""模拟读者修改参数。在内存中执行单元，保留原文件和已存输出。"""

import ast
from fractions import Fraction
from math import isclose
import re
import unittest

from tools.test_pilot_reading import run_cell, snippets


def experiment(number, **inputs):
    source, = snippets(number)
    for field, value in inputs.items():
        source, edits = re.subn(rf"^{field} = [^\n]+$", f"{field} = {value!r}", source,
                                count=1, flags=re.MULTILINE)
        if edits != 1:
            raise ValueError(f"{number} 找不到输入 {field}")
    return run_cell(source, {}).splitlines()


class ParameterTest(unittest.TestCase):
    def test_bootstrap_decimal_groups(self):
        rows = experiment("07.10.01", x=[0.1, 1.4, 2.7])
        counts = ast.literal_eval(rows[0])
        # 用刻度 0、1、2 代替三笔运费，三次抽取的和对应 (1+x+x²)³ 的系数。
        self.assertEqual([n for _, n in counts], [1, 3, 6, 7, 6, 3, 1])
        self.assertEqual(counts[3], (1.4, 7))

    def test_non_integer_predictor(self):
        rows = experiment("07.11.03", target=0.5)
        weights = list(map(Fraction, ast.literal_eval(rows[0].split("]")[0]+"]")))
        self.assertEqual(weights, [Fraction(7, 12), Fraction(1, 3), Fraction(1, 12)])
        self.assertEqual(sum(i*w for i, w in enumerate(weights)), Fraction(1, 2))
        self.assertEqual(sum(w*w for w in weights), Fraction(11, 24))

    def test_short_window(self):
        for minutes in [0, 1e-9, 1, 20]:
            row = experiment("07.14.04", minutes=minutes)[0]
            p0, p1, tail = map(float, row.split())
            self.assertTrue(0 <= tail <= 1)
            self.assertAlmostEqual(p0 + p1 + tail, 1)
            if minutes == 1e-9:
                # 极短窗口至少两次的概率，首项为 (2t)²/2。
                self.assertTrue(isclose(tail, 2e-18, rel_tol=1e-6))

    def test_contour_boundary_and_underflow(self):
        rows = experiment("13.02.05", a_values=(0, 0.5, -2, 2), M_values=(1024,))
        self.assertEqual(rows[0].split()[-1], "0")
        self.assertIn("下溢", rows[1])
        self.assertEqual([line.split()[-1] for line in rows[2:]], ["None", "None"])


if __name__ == "__main__":
    unittest.main()
