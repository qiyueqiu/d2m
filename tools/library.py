"""按章生成或核对《动手学数学》稿件索引，不执行 Notebook。"""

import argparse
from dataclasses import dataclass
from html import escape, unescape
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote, unquote, urlsplit

if __package__:
    from .verify_plan import ID, catalog, check
else:
    sys.dont_write_bytecode = True
    from verify_plan import ID, catalog, check

ROOT = Path(__file__).resolve().parents[1]
LESSON = rf"{ID}\.[0-9]{{2}}"
HEADING = re.compile(r"^#[ \t]+(\S.*)$", re.M)


@dataclass(frozen=True)
class Lesson:
    number: str
    title: str
    notebook: Path
    answer: Path


PART_NAMES = (
    "数学起步", "数学语言", "高中衔接", "单变量微积分", "线性代数", "多变量微积分",
    "离散数学", "概率统计", "微分方程", "计算物理", "数学贯通", "数值与优化",
    "综合实践", "研究型数学", "形式化数学", "游戏数学",
)


def unit_path(key, chapters):
    return Path(key[:2] + "-" + PART_NAMES[int(key[:2])]) / (key + "-" + chapters[key].title.replace(" ", ""))


def lesson_id(path):
    """Read the stable course identifier without deriving it from a display title."""
    try:
        data = json.loads(path.read_text(encoding="utf8"))
        number = data.get("metadata", {}).get("d2m_id")
    except (ValueError, AttributeError) as exc:
        raise ValueError(f"{path.name} 不是合法的 Notebook") from exc
    check(isinstance(number, str) and re.fullmatch(LESSON, number),
          f"{path.name} 缺少合法的 metadata.d2m_id 节号")
    return number


def answer_for(path):
    return path.parents[3] / "answers" / path.parent.parent.name / path.parent.name / (path.stem + ".md")


def check_name(path, key):
    """核对用于排序的节号，返回不含节号的课题名供查重。"""
    number, sep, title = path.stem.partition("-")
    check(sep and number == key, f"{path.name} 文件名应以节号 {key}- 开头")
    check(not re.match(r"^\d", title) and re.search(r"[\u3400-\u9fff]", title)
          and not re.search(r'[\s<>:"/\\|?*%#()\[\]]', title),
          f"节号后请保留中文课题名 {path.name}")
    return title


def notebooks(root):
    for path in sorted((root / "lessons").rglob("*.ipynb")):
        if any(part.startswith(".") for part in path.relative_to(root).parts):
            continue
        yield path


def inventory(root, chapters):
    """The syllabus sets the order. Answers mirror the reader-facing paths."""
    for name in ("lessons", "answers"):
        folder = root / name
        check(not folder.is_symlink() and folder.is_dir(), f"缺少目录或目录为链接 {folder}")
    books, titles = {}, set()
    for path in notebooks(root):
        check(not path.is_symlink() and path.resolve().is_relative_to(root), f"链接越界 {path}")
        key = lesson_id(path)
        title = check_name(path, key)
        check(key not in books, f"节号重复 {path} 与 {books.get(key)}")
        chapter, seq = key.rsplit(".", 1)
        check(chapter in chapters and 1 <= int(seq) <= chapters[chapter].size,
              f"节号超出章级规划 {key}")
        check(path.parent == root / "lessons" / unit_path(chapter, chapters),
              f"篇目录或学习单元与课号不符 {path}")
        check(title.casefold() not in titles, f"课题文件名重复 {path.name}")
        titles.add(title.casefold())
        books[key] = path
    solutions = {p for p in (root / "answers").rglob("*.md")
                 if not any(x.startswith(".") for x in p.relative_to(root).parts)}
    for book in books.values():
        for folder in answer_for(book).parents[:3]:
            solutions.discard(folder / "README.md")
    for key, book in sorted(books.items()):
        answer = answer_for(book)
        check(answer in solutions, f"正文缺少解答 {book}")
        check(not answer.is_symlink() and answer.resolve().is_relative_to(root),
              f"需要普通文件 {answer}")
        solutions.remove(answer)
        yield key, book, answer
    check(not solutions, f"解答缺少正文 {sorted(solutions)[:1]}")


def notebook_text(path):
    def invalid(value):
        raise ValueError(f"不合法的 JSON 数值 {value}")

    try:
        book = json.loads(path.read_text(encoding="utf8"), parse_constant=invalid)
    except ValueError as exc:
        raise ValueError(f"{path} JSON 错误 {exc}") from exc
    check(isinstance(book, dict) and book.get("nbformat") == 4
          and isinstance(book.get("cells"), list), f"{path} 需要 v4 Notebook")
    blocks = []
    for i, cell in enumerate(book["cells"], 1):
        check(isinstance(cell, dict) and cell.get("cell_type") in ("markdown", "code", "raw"),
              f"{path} 第 {i} 个单元类型错误")
        source = cell.get("source")
        if isinstance(source, list) and all(isinstance(line, str) for line in source):
            source = "".join(source)
        check(isinstance(source, str), f"{path} 第 {i} 个单元内容错误")
        if cell["cell_type"] == "markdown":
            blocks.append(source)
    return "\n\n".join(blocks)


# 示例代码和注释不参与标题、正文和链接检查。闭合围栏可比开头长。
FENCE = re.compile(
    r"^ {0,3}(`{3,})[^`\n]*(?:\n.*?(?:^ {0,3}\1`*[ \t]*$|\Z)|\Z)"
    r"|^ {0,3}(~{3,})[^\n]*(?:\n.*?(?:^ {0,3}\2~*[ \t]*$|\Z)|\Z)"
    r"|^(?: {4}| {0,3}\t)[^\n]*|<!--.*?(?:-->|\Z)", re.M | re.S)
INLINE = re.compile(r"(`+)([^\n]*?)\1")
LINK = re.compile(
    r'(?:(?P<inline>!?\[[^\]\n]*\]\()[ \t]*|^ {0,3}\[[^\]\n]+\]:[ \t]*)'
    r'(?:<(?P<angle>[^>\n]+)>|(?P<url>(?:[^\s()]|\([^()\n]*\))+))'
    r"""(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^()\n]*\)))?[ \t]*(?(inline)\)|$)"""
    r"""|<[^>\n]*?\s(?:href|src)\s*=\s*(?:["'](?P<html>[^"'\n]+)["']|(?P<bare>[^\s"'=<>`]+))""",
    re.M | re.I)
_REFERENCE = re.compile(r"(!?)\[([^\]\n]*)\](?:\[([^\]\n]*)\])?")
_METADATA = re.compile(
    r"^(?:第\s*\d+\s*节\s*·\s*|节号[\s：:]*)?(\d+\.\d+\.\d+)(?=\s*([·|]|$))")
_NUMBER = re.compile(rf"(?<![0-9.]){LESSON}(?![0-9.])")


def _body(path, text, heading, key):
    if heading:
        number = _NUMBER.search(text[:heading.end()])
        check(not number or number[0] == key, f"{path} 标注节号与元数据不符")
        text = text[heading.end():]
    # 只查标题后第一条非空行。正文中的跨节引用不属于节号标注。
    first, _, rest = text.lstrip().partition("\n")
    metadata = _METADATA.match(first.replace("**", "").replace("`", "").strip())
    if metadata:
        check(metadata[1] == key, f"{path} 标注节号与元数据不符")
        text = rest
    return text


def _reference_key(label):
    return " ".join(label.split()).casefold()


def _check_links(root, path, text, counterpart, generated):
    # 定义中的路径也要核验，但孤立定义和图片不算可点击的回链。
    references = {}
    found = False
    for match in LINK.finditer(text):
        html = match["html"] or match["bare"]
        link = match["angle"] or match["url"] or html
        definition = not match["inline"] and not html
        if definition:
            key = _reference_key(match[0].split("]", 1)[0].lstrip()[1:])
        url = urlsplit(unescape(link))
        if url.scheme or url.netloc or not url.path:
            if definition:
                references.setdefault(key, None)
            continue
        local = Path(unquote(url.path))
        target = (path.parent / local).resolve()
        check(not local.is_absolute() and target.is_relative_to(root)
              and (target == root / "LIBRARY.md" or target in generated or target.is_file()),
              f"{path} 本地链接失效或越界 {link}")
        if definition:
            references.setdefault(key, target)
        elif target == counterpart:
            if html and re.match(r"<a\s[^>]*?\bhref\s*=", match[0], re.I):
                found = True
            if match["inline"] and not match[0].startswith("!"):
                found = True
    for match in _REFERENCE.finditer(LINK.sub("", text)):
        if not match[1] and references.get(_reference_key(match[3] or match[2])) == counterpart:
            found = True
    return found, references


def check_text(root, path, source, counterpart, key, generated=()):
    text = FENCE.sub("", source)
    heading = HEADING.search(text)
    body = _body(path, text, heading, key)
    body = re.sub(r"^#{1,6}[ \t]+.*$", "", body, flags=re.M)
    found, references = _check_links(root, path, INLINE.sub("", text), counterpart, generated)

    def strip_reference(match):
        if match[3] is not None or _reference_key(match[2]) in references:
            return ""
        return match[0]

    body = INLINE.sub("", body)
    body = re.sub(r"<a\s[^>]*>.*?</a>|<img\s[^>]*>", "", body, flags=re.I | re.S)
    body = _REFERENCE.sub(strip_reference, LINK.sub("", body))
    body = re.sub(r"</?[a-z][^>\n]*>", "", body, flags=re.I)
    words = re.sub(r"[\W_]+", "", unescape(body)).casefold()
    check(words and not re.fullmatch(r"(?:todo|tbd|待补充?|待写)+", words),
          f"{path} 缺少正文内容")
    check(found, f"{path} 缺少指向 {counterpart.name} 的链接")
    return INLINE.sub(r"\2", heading[1]).strip() if heading else ""


def scan(root, *, rebuild=False):
    headings, chapters = catalog((root / "docs/chapters.md").read_text(encoding="utf8"))
    groups = {key: [] for key in chapters}
    pairs = list(inventory(root, chapters))
    generated = set()
    if rebuild:
        # 只允许正在重建的目录页暂时缺失，其他链接照常检查。
        for _, book, answer in pairs:
            for path in (book, answer):
                generated.update(folder / "README.md" for folder in path.parents[:3])
    for key, book, answer in pairs:
        title = check_text(root, book, notebook_text(book), answer, key, generated)
        check(title, f"{book} 缺少一级标题")
        check_text(root, answer, answer.read_text(encoding="utf8"), book, key, generated)
        groups[key[:5]].append(Lesson(key, title, book.relative_to(root), answer.relative_to(root)))
    return headings, chapters, groups


def label(title):
    return re.sub(r"([\\\[\]*_`|])", r"\\\1", escape(title, quote=False))


def destination(path):
    # 保留可读的中文目录名，转义 Markdown 和 URL 中有特殊含义的字符。
    return re.sub(r"[\s%()?#<>\\]", lambda m: quote(m[0]), path.as_posix())


def render(headings, chapters, groups):
    count = sum(map(len, groups.values()))
    budget = sum(c.size for c in chapters.values())
    covered = sum(bool(rows) for rows in groups.values())
    summary = f"收录 {count} / {budget} 节，涉及 {covered} / {len(chapters)} 章"
    lines = [
        "# 动手学数学 · 全书稿件索引", "",
        "<!-- 由 python3 tools/library.py --write 生成，请勿手改。 -->", "",
        f"**{summary}**。分母来自[章级规划](docs/chapters.md)。",
        "只统计有正文和独立解答的稿件。运行、数学审校和真人试读情况须另行核实。", "",
        "| 篇 | 有稿章数 / 规划章数 | 收录节数 / 规划节数 |",
        "|---|---:|---:|",
    ]
    detail = []
    for part, name, total in headings:
        keys = [k for k in chapters if k[:2] == part]
        started = sum(bool(groups[k]) for k in keys)
        size = sum(len(groups[k]) for k in keys)
        title = f"{part} {label(name)}"
        lines.append(f"| [{title}](#part-{part}) | {started} / {len(keys)} | {size} / {total} |")
        detail.extend(["", f'<a id="part-{part}"></a>', f"## {title}"])
        for key in keys:
            rows, chapter = groups[key], chapters[key]
            detail.extend(["", f"### {key} {label(chapter.title)}（{len(rows)} / {chapter.size} 节）"])
            if rows:
                detail.append("")
            for row in rows:
                detail.append(f"- {row.number} [{label(row.title)}]({destination(row.notebook)})"
                              f" · [解答]({destination(row.answer)})")
    return summary, "\n".join(lines + detail) + "\n"


def study_guides(headings, chapters, groups):
    """Build unit pages for the actual folders, including cross-part prerequisites."""
    units = [k for k in chapters if groups[k]]
    overview = ["# 按学习单元选课", "",
                "[全书索引](../LIBRARY.md) · [按目标选路线](../docs/routes.md) · [解答目录](../answers/README.md)", "",
                "每章是一个学习单元。文件夹和 Notebook 按名称升序排列就是全书课序。可以按节号打开文件，"
                "或在正文末尾点“下一课”。例如 04.07.03 表示 04 篇第 7 章第 3 节。", ""]
    answers = ["# 全书解答目录", "", "[返回课程](../lessons/README.md)", "",
               "先独立作答，再按篇、章、节核对推理。每节解答旁都有返回原题的链接。", ""]
    for part, title, _ in headings:
        folder = Path(part + "-" + PART_NAMES[int(part)])
        keys = [k for k in units if k.startswith(part + ".")]
        if not keys:
            continue
        entry = f"- [{part}　{title}]({folder}/README.md) · {len(keys)} 个单元"
        overview.append(entry)
        answers.append(entry)
        part_page = [f"# {part}　{title}", "",
                     f"[各篇入口](../README.md) · [本篇解答](../../answers/{folder}/README.md) · [全书索引](../../LIBRARY.md)", "",
                     "按学习顺序排列。选中单元名查看先修内容、课程和自测任务。", ""]
        part_answers = [f"# {part}　{title} · 解答", "",
                        f"[解答目录](../README.md) · [本篇课程](../../lessons/{folder}/README.md)", ""]
        for key in keys:
            chapter = chapters[key]
            unit = unit_path(key, chapters)
            entry = f"- [{key}　{chapter.title}]({unit.name}/README.md) · {len(groups[key])} 节"
            part_page.extend([entry, f"  {chapter.goal}。", ""])
            part_answers.append(entry)
            prior = " · ".join(f"[{k} {chapters[k].title}](../../{unit_path(k, chapters)}/README.md)"
                               if groups[k] else chapters[k].title for k in chapter.requires)
            page = [f"# {key}　{chapter.title}", "",
                    f"[{title}](../README.md) · [按学习单元选课](../../README.md) · [本单元解答](../../../answers/{unit}/README.md)", "",
                    f"**本单元目标**　{chapter.goal}。", "",
                    f"**先修回顾**　{prior or '从这里开始，只需要纸笔。'}", "",
                    "## 建议学习顺序", "", "| 节号 | 课题 | 练习 |", "|---|---|---|"]
            solutions = [f"# {key}　{chapter.title} · 解答", "",
                         f"[本篇解答](../README.md) · [单元目录与自测](../../../lessons/{unit}/README.md)", "",
                         "| 节号 | 解答 | 课题 |", "|---|---|---|"]
            for row in groups[key]:
                page.append(f"| {row.number} | [{label(row.title)}]({row.notebook.name}) | "
                            f"[解答](../../../{destination(row.answer)}) |")
                solutions.append(f"| {row.number} | [{label(row.title)}]({row.answer.name}) | "
                                 f"[回原题](../../../{destination(row.notebook)}) |")
            last = groups[key][-1]
            page.extend(["", "## 离开单元前", "",
                         f"先合上解答，独立完成[最后一课]({last.notebook.name})的迁移任务，再试着{chapter.goal}。"
                         "能解释依据、举出一个条件改变后的例子，就可以继续。", ""])
            i = units.index(key)
            links = []
            for pos, caption in [(i-1, "上一单元"), (i+1, "下一单元")]:
                if 0 <= pos < len(units):
                    other = units[pos]
                    links.append(f"[{caption} · {other} {chapters[other].title}](../../{unit_path(other, chapters)}/README.md)")
            page.append(" · ".join(links))
            yield "lessons" / unit / "README.md", "\n".join(page).rstrip() + "\n"
            yield "answers" / unit / "README.md", "\n".join(solutions) + "\n"
        yield "lessons" / folder / "README.md", "\n".join(part_page).rstrip() + "\n"
        yield "answers" / folder / "README.md", "\n".join(part_answers) + "\n"
    yield Path("lessons/README.md"), "\n".join(overview) + "\n"
    yield Path("answers/README.md"), "\n".join(answers) + "\n"


def main(argv=None, root=ROOT):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true", help="检查稿件并生成 LIBRARY.md")
    mode.add_argument("--check", action="store_true", help="只读核对稿件与索引")
    parser.add_argument("--require-chapter", action="append", default=[], metavar="XX.YY",
                        help="额外要求指定章已收齐，可重复使用")
    args = parser.parse_args(argv)
    root = root.resolve()
    headings, chapters, groups = scan(root, rebuild=args.write)
    for key in args.require_chapter:
        check(key in chapters, f"未知章号 {key}")
        missing = sorted({f"{key}.{i:02}" for i in range(1, chapters[key].size + 1)}
                         - {row.number for row in groups[key]})
        check(not missing, f"{key} 缺稿 {'、'.join(missing)}")
    summary, content = render(headings, chapters, groups)
    for relative, guide in study_guides(headings, chapters, groups):
        file = root / relative
        check(not file.is_symlink() and file.resolve().is_relative_to(root), f"目录页路径异常 {relative}")
        if args.write:
            file.write_text(guide, encoding="utf8")
        else:
            check(file.is_file() and file.read_text(encoding="utf8") == guide,
                  f"索引缺失或过期 {relative}，请运行 python3 tools/library.py --write")
    index = root / "LIBRARY.md"
    check(not index.is_symlink(), "LIBRARY.md 不能为链接")
    if args.write:
        index.write_bytes(content.encode("utf8"))
        print(f"已生成 LIBRARY.md　{summary}")
    else:
        check(index.is_file() and index.read_bytes() == content.encode("utf8"),
              "LIBRARY.md 缺失或过期，请运行 python3 tools/library.py --write")
        print(f"索引一致　{summary}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as exc:
        raise SystemExit(f"核验失败　{exc}") from exc
