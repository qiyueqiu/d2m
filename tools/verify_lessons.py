"""逐本在新内核中运行试读稿，核对输出、链接和独立解答。"""
import argparse
import os
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

import nbformat
from traitlets.config import Config
from nbclient import NotebookClient

if __package__:
    from . import library
else:
    import library

ROOT = Path(__file__).resolve().parents[1]


def lessons():
    index = (ROOT / "BOOK.md").read_text(encoding="utf8")
    plan = (ROOT / "docs/writing.md").read_text(encoding="utf8")
    paths = [ROOT / link for link in re.findall(r'\]\((lessons/[^)]+\.ipynb)\)', index)]
    expected = re.findall(r'^\| \d+ \| (\d\d\.\d\d\.\d\d) \|', plan, re.M)
    if [library.lesson_id(p) for p in paths] != expected or len(paths) != 8:
        raise ValueError("目录与首批试读计划不一致")
    return paths


def check_links(path, source):
    for link in re.findall(r'\]\(([^)]+)\)', source):
        url = urlsplit(link)
        if not url.scheme and not (path.parent / unquote(url.path)).is_file():
            raise ValueError(f"{path} 无效链接 {link}")


def run(book, cwd):
    for cell in book.cells:
        if cell.cell_type == "code":
            cell.outputs = []
            cell.execution_count = None
    with TemporaryDirectory() as tmp:
        config = Config()
        if sys.platform == "linux":
            config.KernelManager.transport = "ipc"
            config.KernelManager.ip = str(Path(tmp) / "kernel")
        client = NotebookClient(book, config=config, kernel_name="python3",
                                timeout=60, record_timing=False)
        client.execute(cwd=str(cwd))
    return [c.outputs for c in book.cells if c.cell_type == "code"]


def verify(save):
    os.environ["PATH"] = str(Path(sys.executable).parent) + os.pathsep + os.environ["PATH"]
    paths = lessons()
    for i, path in enumerate(paths, 1):
        book = nbformat.read(path, as_version=4)
        nbformat.validate(book)
        source = "\n".join(c.source for c in book.cells if c.cell_type == "markdown")
        check_links(path, source)
        answer = library.answer_for(path)
        solution = answer.read_text(encoding="utf8")
        check_links(answer, solution)
        if answer.name not in source or path.name not in solution:
            raise ValueError(f"缺少解答往返链接 {path.stem}")
        previous = [c.outputs for c in book.cells if c.cell_type == "code"]
        if (i <= 4) != (len(previous) == 0):
            raise ValueError(f"纸笔与编程范围不符 {path.stem}")
        outputs = run(book, path.parent) if previous else []
        if not save and previous != outputs:
            raise ValueError(f"保存的输出与重跑不符 {path.stem}")
        if save and outputs:
            nbformat.write(book, path)
        if i == 8:
            reference = re.findall(r"```python\n(.*?)```", solution, re.S)
            if len(reference) != 1:
                raise ValueError("订单题必须有独立的参考程序")
            book.cells.append(nbformat.v4.new_code_cell(reference[0]))
            result = run(book, path.parent)[-1]
            text = "".join(o.text for o in result)
            if text.splitlines() != ["[1, 2, 3, 2, 1] 加人小时或情形 3 共 9",
                                     "[4, 0, 0, 8, 0] 加人小时或情形 8 共 12"]:
                raise ValueError(f"订单核算不符 {text}")
        print(path.stem, f"{len(outputs)} 个代码单元" if previous else "纸笔稿")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--save", action="store_true", help="更新可执行课程的输出")
    verify(parser.parse_args().save)
