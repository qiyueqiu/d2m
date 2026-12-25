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
    goal: str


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
            chapters[key] = Chapter(title, int(size), requires, goal)
            total += int(size)
        check(rows and total == int(budget), f"{name} 章内合计 {total} 与预算 {budget} 不符")
    check(len({c.title for c in chapters.values()}) == len(chapters), "存在重复章名")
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


def learning_order(chapters, key, targets):
    """每个目标就近补先修。章节编号本身是合法拓扑序，但未必是最佳教学顺序。"""
    steps = list(targets)
    if key in {"R11", "R12"}:
        check("15.02" in steps, f"{key} 缺少纸笔游戏")
        steps.insert(steps.index("15.02") + 1, "00.03")
    elif key != "R13":
        steps.insert(0, "00.03")
    order = {}
    for target in steps:
        order.update(dict.fromkeys(expand(chapters, [target])))
    return list(order)


def check_routes(paths, chapters):
    orders = {}
    for key, targets in paths.items():
        order = learning_order(chapters, key, targets)
        orders[key] = order
        seen = set()
        for chapter in order:
            check(chapter not in seen and seen.issuperset(chapters[chapter].requires),
                  f"{key} 在 {chapter} 处重复或遗漏先修")
            seen.add(chapter)
        check(seen.issuperset(targets), f"{key} 缺少目标章")
        if key in {"R00", "R01", "R02", "R03", "R04", "R05", "R13", "R14"}:
            check(all(x[:2] not in {"09", "13", "14", "15"} for x in order),
                  f"{key} 意外强制选修")
    for key in ("R11", "R12"):
        check(orders[key][:3] == ["00.01", "15.01", "15.02"], f"{key} 纸笔实践应先于编程")
    check(set(orders["R11"]) == {"00.01", "00.02", "00.03", "15.01", "15.02"},
          "R11 首轮引入了额外先修")
    school = {f"00.{i:02}" for i in range(5, 10)} | {f"02.{i:02}" for i in range(1, 18)}
    check(school.issubset(orders["R13"]) and
          all(k in school or k == "00.01" or k.startswith("01.") for k in orders["R13"]),
          "R13 初高中纸笔路线存在缺章或额外门槛")
    coding = {f"00.{i:02}" for i in [1, 2, 3, 4, *range(10, 18)]}
    check(set(orders["R14"]) == coding, "R14 零基础编程路线存在缺章或额外门槛")
    return orders


def check_maps(route_text, standards, chapters):
    games = []
    for line in route_text.splitlines():
        if line.startswith("| 15."):
            key, _, math, task = fields(line, 4)
            transfer = task.split()[0]
            check(math in chapters and transfer in chapters and
                  not math.startswith("15.") and not transfer.startswith("15."),
                  f"{key} 缺少数学回访或游戏外迁移")
            games.append(key)
    check(games == [k for k in chapters if k.startswith("15.")], "游戏回访表缺章、重复或错序")
    symbols = []
    for line in standards.splitlines():
        if re.match(r"^\| S\d", line):
            group, _, first, later = fields(line, 4)
            bounds = re.fullmatch(r"S(\d{2})(?:–S(\d{2}))?", group)
            check(bounds, f"符号组编号异常 {group}")
            start, end = int(bounds[1]), int(bounds[2] or bounds[1])
            check(start <= end, f"符号组范围倒置 {group}")
            symbols.extend(range(start, end + 1))
            check(all(x.startswith("01.") and x in chapters for x in first.split("、"))
                  and all(x in chapters and not x.startswith("01.") for x in later.split("、")),
                  f"{group} 缺少符号初读或后续使用章")
    check(symbols == list(range(1, 25)), "符号类别应连续覆盖 S01–S24")
    return len(games), len(symbols)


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
    ordered = []
    for line in source.splitlines():
        if not re.match(r"^\| \d+ \|", line):
            continue
        number, lesson, _, _, _ = fields(line, 5)
        check(int(number) == len(ordered) + 1, "试读顺序不连续")
        check(re.fullmatch(rf"{ID}\.\d{{2}}", lesson), f"试读节号错误 {lesson}")
        key, seq = lesson.rsplit(".", 1)
        check(key in chapters and 1 <= int(seq) <= chapters[key].size,
              f"试读节号超出目录 {lesson}")
        check(lesson not in ordered, f"试读节号重复 {lesson}")
        ordered.append(lesson)
    expected = ["00.01.01", "15.01.01", "15.02.01", "15.02.02",
                "00.02.01", "00.02.02", "00.02.03", "00.02.04"]
    check(ordered == expected, "首批八节须保持纸笔四节、编程四节的顺序")
    return len(ordered)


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
        for key, seq in re.findall(rf"(?<!MIT )(?<![\d.])({ID})(?:\.(\d{{2}}))?(?![\d.])", content):
            check(key in chapters, f"{path.name} 引用了未知章号 {key}")
            if seq:
                check(1 <= int(seq) <= chapters[key].size, f"{path.name} 节号越界 {key}.{seq}")
    return n


def check_community(root, files):
    github = root / ".github"
    for name in ("reader.md", "lesson.md"):
        template = github / "ISSUE_TEMPLATE" / name
        check(template.is_file() and template.stat().st_size, f"缺少社区模板 {name}")
        for doc in ("README.md", "CONTRIBUTING.md"):
            check(f"/issues/new?template={name})" in files[root / doc], f"{doc} 缺少 {name} 入口")
    check((github / "PULL_REQUEST_TEMPLATE.md").is_file(), "缺少 PR 模板")
    license_text = (root / "LICENSE").read_text(encoding="utf8")
    for label in ("CC-BY-NC-SA-4.0", "MIT"):
        path = f"LICENSES/{label}.txt"
        check(path in license_text and (root / path).is_file() and
              path in files[root / "CONTRIBUTING.md"], f"许可文件或引用缺失 {label}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--route", help="路线、主题或目标章号，例如 R01、T03、04.08")
    args = parser.parse_args()
    readme = ROOT / "README.md"
    docs = ROOT / "docs"
    files = {path: path.read_text(encoding="utf8")
             for path in [*ROOT.glob("*.md"), *docs.glob("*.md"), *(ROOT / "lessons").rglob("README.md"),
                          *(ROOT / "answers").rglob("README.md"), *(ROOT / "labs").rglob("README.md"),
                          *(ROOT / "labs").rglob("index.html")]}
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
    orders = check_routes(paths, chapters)
    games, symbols = check_maps(files[docs / "routes.md"], files[docs / "standards.md"], chapters)
    check_community(ROOT, files)
    trials = pilot(files[docs / "writing.md"], chapters)
    links = check_documents(files, chapters)
    edges = sum(len(c.requires) for c in chapters.values())
    print(f"通过  {summary}，{edges} 条先修关系，{len(paths)} 组路线与主题，{trials} 项试读任务，{links} 个本地链接")
    print(f"覆盖  {games} 个游戏章的回访与迁移，{symbols} 类符号，社区入口和许可文件")
    if args.route:
        targets = paths.get(args.route, [args.route])
        grouped = args.route in paths
        order = orders[args.route] if grouped else expand(chapters, targets)
        scope = "含路线先修" if grouped else "含章级先修"
        print(f"{args.route}  {scope}，共 {len(order)} 章，"
              f"{sum(chapters[k].size for k in order)} 节。★ 表示目标章")
        for key in order:
            print("★" if key in targets else " ", key, chapters[key].title)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError) as exc:
        raise SystemExit(f"核验失败  {exc}") from exc
