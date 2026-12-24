"""检查《动手学数学》章级规划，或按目标章展开先修路线。"""

import argparse
from dataclasses import dataclass
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
ID = r"[0-9]{2}\.[0-9]{2}"


@dataclass(frozen=True)
class Chapter:
    title: str
    size: int
    requires: tuple[str, ...]


def check(condition, message):
    if not condition:
        raise ValueError(message)


def fields(line, count):
    cells = [cell.strip() for cell in line.strip("|").split("|")]
    check(len(cells) == count and all(cells), f"表格列数或内容错误 {line}")
    return cells


def catalog(source):
    headings = re.findall(r"^## (\d\d) (.+?)（(\d+) 节）$", source, re.M)
    check([h[0] for h in headings] == [f"{i:02}" for i in range(16)], "篇号或标题异常")
    chapters = {}
    for (part, name, budget), block in zip(headings, source.split("\n## ")[1:], strict=True):
        rows = [line for line in block.splitlines() if line.startswith("| ")][1:]
        total = 0
        for number, row in enumerate(rows, 1):
            key, title, size, deps, goal = fields(row, 5)
            check(key == f"{part}.{number:02}", f"{part} 篇章号缺失、重复或错序 {key}")
            requires = () if deps == "无" else tuple(deps.split("、"))
            check(bool(requires) == (key != "00.01"), f"{key} 先修起点错误")
            check(len(requires) == len(set(requires)), f"{key} 先修重复")
            for dep in requires:
                # 出版顺序必须是拓扑序，同时排除未知节点、自环和跨章循环。
                check(dep in chapters, f"{key} 先修 {dep} 缺失、倒置或成环")
            check(int(size) > 0 and len(goal) >= 8, f"{key} 节数或学习成果异常")
            chapters[key] = Chapter(title, int(size), requires)
            total += int(size)
        check(rows and total == int(budget), f"{name} 章内合计 {total} 与预算 {budget} 不符")
    return headings, chapters


def expand(chapters, targets):
    required = set()
    stack = list(targets)
    while stack:
        key = stack.pop()
        if key not in required:
            check(key in chapters, f"未知章号 {key}")
            required.add(key)
            stack.extend(chapters[key].requires)
    return sorted(required)


def routes(source, chapters):
    paths = {}
    for line in source.splitlines():
        if not line.startswith(("| R", "| T")):
            continue
        key, _, refs, _ = fields(line, 4)
        ids = refs.split("、")
        check(key not in paths and len(ids) == len(set(ids)), f"路线或里程碑重复 {key}")
        check(all(item in chapters for item in ids), f"{key} 包含未知章号")
        if key.startswith("T"):
            parts = {item[:2] for item in ids}
            check("10" in parts and len(parts) >= 3, f"{key} 缺少跨学科回访")
        paths[key] = ids
    expected = [f"R{i:02}" for i in range(15)] + [f"T{i:02}" for i in range(1, 21)]
    check(sorted(paths) == expected, "学习路线或贯通主题编号异常")
    check({x for key in paths if key.startswith("T") for x in paths[key] if x.startswith("10.")}
          == {x for x in chapters if x.startswith("10.")}, "存在未覆盖的贯通章")
    return paths


def pilot(source, chapters):
    """首批试读选取部分节，顺序可以跨篇，但不能超过各章预算。"""
    seen = set()
    for line in source.splitlines():
        if not re.match(r"^\| \d+ \|", line):
            continue
        number, lesson, _, _, _ = fields(line, 5)
        check(int(number) == len(seen) + 1, "试读顺序不连续")
        check(re.fullmatch(rf"{ID}\.\d{{2}}", lesson), f"试读节号错误 {lesson}")
        key, seq = lesson.rsplit(".", 1)
        check(key in chapters and 1 <= int(seq) <= chapters[key].size,
              f"试读节号超出目录 {lesson}")
        check(lesson not in seen, f"试读节号重复 {lesson}")
        seen.add(lesson)
    check(len(seen) == 8, "首批试读任务应有 8 节")
    return len(seen)


def check_documents(files, chapters):
    n = 0
    for path, content in files.items():
        for link in re.findall(r'\]\(([^)]+)\)', content):
            url = urlsplit(link)
            if url.scheme:
                continue
            target = (path.parent / unquote(url.path)).resolve() if url.path else path
            check(target.is_file(), f"{path.name} 链接失效 {link}")
            if url.fragment:
                anchor = f'id="{unquote(url.fragment)}"'
                check(files[target].count(anchor) == 1, f"{path.name} 锚点失效或重复 {link}")
            n += 1
        for key in re.findall(rf"(?<!MIT )(?<![\d.]){ID}(?![\d.])", content):
            check(key in chapters, f"{path.name} 引用了未知章号 {key}")
    return n


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--route", help="路线、主题或目标章号，例如 R01、T03、04.08")
    args = parser.parse_args()
    readme = ROOT / "README.md"
    docs = ROOT / "docs"
    files = {path: path.read_text(encoding="utf8")
             for path in [*ROOT.glob("*.md"), *docs.glob("*.md")]}
    headings, chapters = catalog(files[docs / "chapters.md"])
    index = re.findall(r"^\| \[(\d\d) (.*?)\]\(docs/chapters.md#p\1\) \| (\d+) \|$",
                       files[readme], re.M)
    check(index == headings, "首页目录与篇名、锚点或预算不一致")
    count = sum(c.size for c in chapters.values())
    summary = f"{len(headings)} 篇，{len(chapters)} 章，首轮预算 {count} 节"
    check(summary in files[readme], f"首页总数不符，应为 {summary}")
    groups = re.findall(r"(\d\d)–(\d\d) 共 (\d+) 节", files[readme])
    check([i for a, b, _ in groups for i in range(int(a), int(b) + 1)] == list(range(16)),
          "首页分组需要按顺序覆盖每篇一次")
    for start, end, amount in groups:
        actual = sum(c.size for k, c in chapters.items() if start <= k[:2] <= end)
        check(actual == int(amount), f"{start}–{end} 应为 {actual} 节")
    paths = routes(files[docs / "routes.md"], chapters)
    for key, targets in paths.items():
        ids = expand(chapters, targets)
        if key in {"R00", "R01", "R02", "R03", "R04", "R05", "R13", "R14"}:
            check(all(x[:2] not in {"09", "13", "14", "15"} for x in ids), f"{key} 意外强制选修")
    trials = pilot(files[docs / "writing.md"], chapters)
    links = check_documents(files, chapters)
    edges = sum(len(c.requires) for c in chapters.values())
    print(f"通过  {summary}，{edges} 条先修关系，{len(paths)} 组路线与主题，{trials} 项试读任务，{links} 个本地链接")
    if args.route:
        targets = paths.get(args.route, [args.route])
        grouped = args.route in paths
        order = expand(chapters, [*targets, "00.03"] if grouped else targets)
        scope = "含实验起步与先修" if grouped else "含章级先修"
        print(f"{args.route}  {scope}，共 {len(order)} 章，"
              f"{sum(chapters[k].size for k in order)} 节。★ 表示目标章")
        for key in order:
            print("★" if key in targets else " ", key, chapters[key].title)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError) as exc:
        raise SystemExit(f"核验失败  {exc}") from exc
