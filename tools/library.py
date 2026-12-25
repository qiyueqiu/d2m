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


def lesson_id(path):
    """节号定位课程，文件名中的主题和标题供人阅读。"""
    number, _, label = path.stem.partition("-")
    topic, _, title = label.partition("-")
    check(re.fullmatch(LESSON, number) and topic and title
          and re.search(r"[a-zA-Z\u3400-\u9fff]", topic)
          and re.search(r"[a-zA-Z\u3400-\u9fff]", title)
          and not re.search(r'[\s<>:"/\\|?*%#()\[\]]', label),
          f"需要节号-主题-标题格式的文件名 {path.name}")
    return number


def inventory(root, chapters):
    """先检查全部文件名和配对，避免同号稿件被字典覆盖。"""
    lessons = root / "lessons"
    answers = root / "answers"
    for folder in (lessons, answers):
        check(not folder.is_symlink() and folder.is_dir(), f"缺少目录或目录为链接 {folder}")
    books = {}
    for folder in sorted(lessons.iterdir()):
        if folder.name.startswith("."):
            continue
        check(not folder.is_symlink(), f"篇目录不能为链接 {folder}")
        if not folder.is_dir():
            check(folder.suffix != ".ipynb", f"正文应放入篇目录 {folder}")
            continue
        for path in sorted(folder.glob("*.ipynb")):
            key = lesson_id(path)
            check(key not in books, f"节号重复 {path} 与 {books.get(key)}")
            books[key] = path
    solutions = {}
    for path in answers.glob("*.md"):
        key = lesson_id(path)
        check(key not in solutions, f"解答节号重复 {key}")
        solutions[key] = path
    for key in sorted(books.keys() | solutions.keys()):
        chapter, seq = key.rsplit(".", 1)
        check(chapter in chapters and 1 <= int(seq) <= chapters[chapter].size,
              f"节号超出章级规划 {key}")
        check(key in books, f"解答缺少正文 {key}")
        check(key in solutions, f"正文缺少解答 {key}")
        book, answer = books[key], solutions[key]
        check(book.parent.name.split("-", 1)[0] == key[:2], f"篇目录与节号不符 {book}")
        check(book.stem == answer.stem, f"{key} 正文和解答的文件名须一致")
        for path in (book, answer):
            check(not path.is_symlink() and path.is_file(), f"需要普通文件 {path}")
        yield key, book, answer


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


def _body(path, text, heading):
    if heading:
        number = _NUMBER.search(text[:heading.end()])
        check(not number or number[0] == lesson_id(path), f"{path} 标注节号与文件名不符")
        text = text[heading.end():]
    # 只查标题后第一条非空行。正文中的跨节引用不属于节号标注。
    first, _, rest = text.lstrip().partition("\n")
    metadata = _METADATA.match(first.replace("**", "").replace("`", "").strip())
    if metadata:
        check(metadata[1] == lesson_id(path), f"{path} 标注节号与文件名不符")
        text = rest
    return text


def _reference_key(label):
    return " ".join(label.split()).casefold()


def _check_links(root, path, text, counterpart):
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
              and (target == root / "LIBRARY.md" or target.is_file()),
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


def check_text(root, path, source, counterpart):
    text = FENCE.sub("", source)
    heading = HEADING.search(text)
    body = _body(path, text, heading)
    body = re.sub(r"^#{1,6}[ \t]+.*$", "", body, flags=re.M)
    found, references = _check_links(root, path, INLINE.sub("", text), counterpart)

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


def scan(root):
    headings, chapters = catalog((root / "docs/chapters.md").read_text(encoding="utf8"))
    groups = {key: [] for key in chapters}
    for key, book, answer in inventory(root, chapters):
        title = check_text(root, book, notebook_text(book), answer)
        check(title, f"{book} 缺少一级标题")
        check_text(root, answer, answer.read_text(encoding="utf8"), book)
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


def main(argv=None, root=ROOT):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true", help="检查稿件并生成 LIBRARY.md")
    mode.add_argument("--check", action="store_true", help="只读核对稿件与索引")
    parser.add_argument("--require-chapter", action="append", default=[], metavar="XX.YY",
                        help="额外要求指定章已收齐，可重复使用")
    args = parser.parse_args(argv)
    root = root.resolve()
    headings, chapters, groups = scan(root)
    for key in args.require_chapter:
        check(key in chapters, f"未知章号 {key}")
        missing = sorted({f"{key}.{i:02}" for i in range(1, chapters[key].size + 1)}
                         - {row.number for row in groups[key]})
        check(not missing, f"{key} 缺稿 {'、'.join(missing)}")
    summary, content = render(headings, chapters, groups)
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
