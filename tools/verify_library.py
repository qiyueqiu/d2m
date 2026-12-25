"""在独立的 Python 内核中逐节重跑全书稿件索引里首批八节以外的课程。"""

import argparse
from concurrent.futures import ProcessPoolExecutor
from itertools import repeat
import os
from pathlib import Path
import sys

if __package__:
    from . import library
else:
    import library


def verify_one(path, save):
    import nbformat
    if __package__:
        from .verify_lessons import run
    else:
        from verify_lessons import run

    book = nbformat.read(path, as_version=4)
    nbformat.validate(book)
    if book.cells and all(cell.cell_type == "markdown" for cell in book.cells):
        return 0
    code = [cell for cell in book.cells if cell.cell_type == "code"]
    if not code:
        raise ValueError("含非 Markdown 单元，却没有可运行的代码")
    for i, cell in enumerate(code, 1):
        if "skip-execution" in cell.metadata.get("tags", []):
            raise ValueError(f"第 {i} 个代码单元设置了跳过执行")

    # run 会把每个代码单元的 outputs 替换成新列表。
    previous = [cell.outputs for cell in code]
    outputs = run(book, path.parent)
    if len(outputs) != len(code):
        raise ValueError("重跑返回的单元数与原稿不符")
    for i, group in enumerate(outputs, 1):
        for output in group:
            if output["output_type"] == "error":
                raise ValueError(f"第 {i} 个代码单元运行出错 {output['ename']} {output['evalue']}")
    if save:
        nbformat.validate(book)
        nbformat.write(book, path)
    elif previous != outputs:
        changed = [str(i) for i, (old, new) in enumerate(zip(previous, outputs), 1)
                   if old != new]
        raise ValueError(f"保存的输出与重跑不符，代码单元 {'、'.join(changed)}")
    return len(code)


def check_lesson(path, save):
    # 只跨进程传递结果和报错文本，避免内核异常无法反序列化而中断其他节。
    try:
        return library.lesson_id(path), verify_one(path, save), None
    except Exception as exc:
        return library.lesson_id(path), None, f"{type(exc).__name__}　{exc}"


def results(paths, save, jobs):
    if jobs == 1:
        yield from map(check_lesson, paths, repeat(save))
    else:
        # map 按索引顺序返回结果，不受各节运行耗时的影响。
        with ProcessPoolExecutor(max_workers=jobs) as pool:
            yield from pool.map(check_lesson, paths, repeat(save))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jobs", type=int, default=3, help="同时运行的最多节数，默认 3，设为 1 串行运行")
    parser.add_argument("--chapter", action="append", default=[], metavar="XX.YY",
                        help="只重跑指定章的非首批稿件，可重复使用")
    parser.add_argument("--save", action="store_true", help="将重跑后的输出写回所选课程")
    args = parser.parse_args(argv)
    if args.jobs < 1:
        parser.error("--jobs 必须是正整数")

    root = library.ROOT
    _, chapters, groups = library.scan(root)
    for key in args.chapter:
        if key not in chapters:
            parser.error(f"未知章号 {key}，请使用 XX.YY")

    # 与首批核验使用同一份清单和虚拟环境。新内核继承固定的哈希种子。
    os.environ["PATH"] = str(Path(sys.executable).parent) + os.pathsep + os.environ["PATH"]
    os.environ["PYTHONHASHSEED"] = "0"
    if __package__:
        from .verify_lessons import lessons
    else:
        from verify_lessons import lessons
    pilot = set(lessons())
    paths = [root / row.notebook for key, rows in groups.items()
             if not args.chapter or key in args.chapter
             for row in rows if root / row.notebook not in pilot]

    executed = markdown = failed = 0
    for number, count, error in results(paths, args.save, args.jobs):
        if error:
            failed += 1
            print(f"{number} 核验失败　{error}", flush=True)
        elif count:
            executed += 1
            print(f"{number} {count} 个代码单元", flush=True)
        else:
            markdown += 1
            print(f"{number} 纯 Markdown，跳过执行", flush=True)
    print(f"首批以外　{'已写回' if args.save else '重跑通过'} {executed} 节，"
          f"纯 Markdown {markdown} 节，失败 {failed} 节")
    return int(bool(failed))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ImportError, ValueError, OSError) as exc:
        raise SystemExit(f"核验失败　{exc}") from exc
