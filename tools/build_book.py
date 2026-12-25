"""构建《动手学数学》离线全书。只读原稿，不加载内核或执行单元。"""

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from html import escape
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
from string import Template
import subprocess
import sys
from tempfile import NamedTemporaryFile
from urllib.parse import quote, unquote, urlsplit
from xml.etree import ElementTree

sys.dont_write_bytecode = True
if __package__:
    from . import library
else:
    import library

ROOT = library.ROOT
TEMPLATE = Path(__file__).with_name("book_template.html")
FORMAT = ("markdown-smart-raw_tex-latex_macros-yaml_metadata_block-pandoc_title_block"
          "-raw_attribute-implicit_figures-citations-subscript-superscript-line_blocks"
          "+lists_without_preceding_blankline+tex_math_single_backslash")
check = library.check


def write_changed(path, data):
    data = data.encode("utf8")
    check(not path.is_symlink(), f"拒绝写入链接 {path}")
    if path.is_file() and path.read_bytes() == data:
        return False
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
    os.chmod(tmp.name, 0o644)
    os.replace(tmp.name, path)
    return True


def pandoc(text, src, dst, locations):
    try:
        result = subprocess.run(
            ["pandoc", "--sandbox", "-f", src, "-t", dst, "--mathml", "--wrap=none",
             "--no-highlight"], input=text, capture_output=True, encoding="utf8", timeout=45)
    except subprocess.TimeoutExpired as exc:
        raise ValueError(f"{locations[0][0]} Pandoc 超时") from exc
    # 3.1.3 的沙箱不能加载默认翻译表。片段不生成摘要或本地化标题。
    warning = result.stderr.replace(
        "[WARNING] Could not load translations for en-US\n"
        "  data file translations/en.yaml not found\n"
        "[WARNING] The term Abstract has no translation defined.\n", "").strip()
    if result.returncode or warning:
        where = []
        for loc, source in locations:
            for line in warning.splitlines():
                token = line.strip()
                if token and token != "^" and token in source:
                    number = source[:source.index(token)].count("\n") + 1
                    where.append(f"{loc} 第 {number} 行")
                    break
        hint = "、".join(where) or "、".join(loc for loc, _ in locations)
        raise ValueError(f"{hint}\n{warning or result.stderr}")
    return result.stdout


def normalize_math(node):
    """仅修改数学节点，避免改写围栏、行内代码或原始 HTML。"""
    if isinstance(node, dict):
        if node.get("t") == "Math":
            node["c"][1] = re.sub(r"\{\\rm\s+([a-zA-Z]+)\}", r"{\\mathrm{\1}}", node["c"][1])
            return 1
        return sum(map(normalize_math, node.values()))
    if isinstance(node, list):
        return sum(map(normalize_math, node))
    return 0


def convert(locations, cache, version):
    # 按节批量转换。仅在 Pandoc 保留下来的独立边界处分隔，绝不切割标签、公式或代码。
    sources = [text for _, text in locations]
    key = sha256(json.dumps([version, sources], ensure_ascii=False).encode()).hexdigest()
    marker = f"<!--cell-{key}-->"
    check(not cache.is_symlink(), f"缓存不能是链接 {cache}")
    if cache.exists():
        try:
            header, _, saved = cache.read_text("utf8").partition("\n")
            if header == key + sha256(saved.encode()).hexdigest():
                return saved.split(marker), True
        except UnicodeError:
            pass
    doc = json.loads(pandoc(f"\n\n{marker}\n\n".join(sources[:-1]), FORMAT, "json", locations[:-1]))
    # 解答是独立的 Markdown 文档，同名引用定义和同名标题不能污染正文。
    answer = json.loads(pandoc(sources[-1], FORMAT, "json", locations[-1:]))
    doc["blocks"].append({"t": "RawBlock", "c": ["html", marker]})
    doc["blocks"].extend(answer["blocks"])
    count = normalize_math(doc["blocks"])
    result = pandoc(json.dumps(doc, ensure_ascii=False), "json", "html5", locations)
    parts = result.split(marker)
    check(len(parts) == len(sources), f"{locations[0][0]} Markdown 边界丢失，请检查围栏和 HTML")
    check(result.count("<math ") == count, f"{locations[0][0]} MathML 数量不符，应为 {count}")
    write_changed(cache, key + sha256(result.encode()).hexdigest() + "\n" + result)
    return parts, False


HTML = set("""p h1 h2 h3 h4 h5 h6 strong b i em u s del sub sup mark blockquote pre code
              div span details summary a img br hr ul ol li dl dt dd table colgroup col
              caption thead tbody tfoot tr td th figure figcaption kbd samp small abbr""".split())
MATH = set("""math semantics annotation mi mn mo mrow msub msup msubsup mfrac msqrt mroot
              mtext mspace munder mover munderover mtable mtr mtd mstyle mpadded
              mphantom menclose mmultiscripts mprescripts none""".split())
MATH_ATTR = set("""display encoding mathvariant stretchy form accent accentunder maxsize minsize
                   linethickness displaystyle width height depth columnalign rowalign
                   columnspacing rowspacing scriptlevel movablelimits separator fence
                   notation lspace rspace largeop""".split())
SVG = set("svg g title desc text tspan rect path polyline polygon line circle ellipse".split())
SVG_ATTR = set("""viewbox role aria-label width height x y x1 x2 y1 y2 cx cy r rx ry d points
                  text-anchor font-size font-family font-weight stroke-width stroke-dasharray
                  stroke-linecap stroke-linejoin fill stroke opacity transform""".split())
VOID = {"br", "hr", "img", "col"}
PROJECT_LINKS = {"read.html", "labs/index.html", "labs/geometry/index.html", "LICENSE"}
IMAGES = {".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp"}
COLOR = re.compile(r"#[a-fA-F0-9]{3,8}|[a-zA-Z]+")


def check_svg(path):
    """引用的 SVG 也须是静态图。排除 DTD、处理指令、脚本、外部资源和样式。"""
    text = path.read_text("utf8")
    check("<!" not in text and "<?" not in text, f"SVG 含声明或处理指令 {path}")
    try:
        svg = ElementTree.fromstring(text)
    except ElementTree.ParseError as exc:
        raise ValueError(f"{path} SVG 格式错误 {exc}") from exc
    ns = "{http://www.w3.org/2000/svg}"
    check(svg.tag == ns + "svg", f"需要带命名空间的 SVG {path}")
    for node in svg.iter():
        check(node.tag.removeprefix(ns) in SVG, f"{path} 不允许 SVG 元素 {node.tag}")
        for key, value in node.attrib.items():
            check(key.lower() in SVG_ATTR or key in {"id", "aria-labelledby"},
                  f"{path} 不允许 SVG 属性 {key}")
            if key in {"fill", "stroke"}:
                check(COLOR.fullmatch(value), f"{path} 图形颜色异常 {value}")


def local_path(root, source, url):
    parsed = urlsplit(url)
    name = unquote(parsed.path, errors="strict")
    check(not (parsed.scheme or parsed.netloc or parsed.query or name.startswith("/")
               or "\\" in name or ":" in name or re.search(r"[\x00-\x1f]", name)),
          f"只允许项目内相对路径 {url!r}")
    path = root / source.parent / name if name else root / source
    target = path.resolve()
    check(target.is_relative_to(root) and (target.is_file() or target == root / "LIBRARY.md"),
          f"路径失效或越界 {url!r}")
    return target.relative_to(root), unquote(parsed.fragment, errors="strict")


def fragment(name):
    return "#" + quote(name, safe=".-_") if name else ""


def relative(path):
    return "../" + quote(path.as_posix())


def rewrite(root, source, url, routes, image=False):
    path, anchor = local_path(root, source, url)
    name = path.as_posix()
    if image:
        check(path.suffix.lower() in IMAGES, f"不支持的图片 {url}")
        if path.suffix.lower() == ".svg":
            check_svg(root / path)
        return relative(path) + fragment(anchor)
    if path in routes:
        page, default = routes[path]
        if anchor and default == "answer" and anchor != "answer":
            anchor = "ans-" + anchor
        if page == routes[source][0]:
            page = ""
        return page + fragment(anchor or default)
    if name == "LIBRARY.md":
        return "index.html" + fragment(anchor or routes[source][0].removesuffix(".html"))
    if path.name == "README.md" and path.parts[0] == "lessons":
        if path.parent == Path("lessons"):
            return "index.html"
        key = path.parent.name.split("-", 1)[0]
        return "index.html" + fragment("part-" + key if len(key) == 2 else key)
    check(name in PROJECT_LINKS or path.suffix.lower() in {".md", ".txt", ".csv", ".pdf", ".lean"},
          f"不支持的本地目标 {url}")
    return relative(path) + fragment(anchor)


class Content(HTMLParser):
    """把 Pandoc 片段重新序列化。原始 HTML、MathML、SVG 均经过白名单。"""

    def __init__(self, root, source, routes):
        super().__init__()
        self.root, self.source, self.routes = root, source, routes
        self.answer = source.suffix == ".md"
        self.stack, self.output, self.words = [], [], []
        self.location = str(source)
        self.links = []
        self.premise = False
        self.ids = set()

    def handle_data(self, data):
        if not {"code", "pre", "annotation", "math"}.intersection(self.stack):
            check("$" not in data, f"疑似未解析的公式 {data[:140]!r}")
            check(not re.search(r"\[[^\]\n]+\]\([^)\n]*\.(?:ipynb|md|html|svg|png)\b", data),
                  f"疑似未解析的链接 {data[:140]!r}")
        if "annotation" not in self.stack:
            self.words.append(data)
        self.output.append(escape(data, quote=False))

    def handle_starttag(self, tag, pairs):
        attrs = {k: v or "" for k, v in pairs}
        clean = {}
        if "svg" in self.stack or tag == "svg":
            check(tag in SVG, f"不支持 SVG 元素 {tag}")
            for k, v in attrs.items():
                if k in SVG_ATTR:
                    if k in {"fill", "stroke"}:
                        check(COLOR.fullmatch(v), f"图形颜色异常 {v}")
                    clean["viewBox" if k == "viewbox" else k] = v
        elif "math" in self.stack or tag == "math":
            check(tag in MATH, f"不支持 MathML 元素 {tag}")
            clean = {k: v for k, v in attrs.items() if k in MATH_ATTR}
            if tag == "math":
                clean["xmlns"] = "http://www.w3.org/1998/Math/MathML"
                style = "display" if clean.get("display") == "block" else "inline"
                self.output.append(f'<span class="formula {style}">')
        else:
            check(tag in HTML, f"不允许的 HTML 元素 <{tag}>")
            if "id" in attrs:
                name = ("ans-" if self.answer else "") + attrs["id"]
                check(re.fullmatch(r"[\w.:\-]+", name) and name not in self.ids,
                      f"锚点重复或无效 {name!r}")
                self.ids.add(name)
                clean["id"] = name
            if tag == "details" and "open" in attrs:
                clean["open"] = ""
            if tag == "ol" and attrs.get("start", "").isdigit():
                clean["start"] = attrs["start"]
            if tag in {"td", "th"}:
                for key in ("colspan", "rowspan"):
                    if attrs.get(key, "").isdigit():
                        clean[key] = attrs[key]
            if tag in {"a", "img"}:
                attr = "href" if tag == "a" else "src"
                if attr in attrs:
                    clean[attr] = rewrite(self.root, self.source, attrs[attr], self.routes, tag == "img")
                    self.links.append((self.location, attrs[attr], clean[attr]))
                if tag == "img":
                    check("src" in clean, "图片缺少路径")
                    clean["alt"] = attrs.get("alt", "")
                if "title" in attrs:
                    clean["title"] = attrs["title"]
            if tag == "table":
                self.output.append('<div class="wide" tabindex="0">')
        params = "".join(f' {k}="{escape(v)}"' for k, v in clean.items())
        self.output.append(f"<{tag}{params}>")
        if tag not in VOID:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        check(self.stack and self.stack[-1] == tag, f"标签未配对 </{tag}>，上层 {self.stack[-3:]}")
        self.stack.pop()
        self.output.append(f"</{tag}>")
        if tag == "math":
            self.output.append("</span>")
        if tag == "table":
            self.output.append("</div>")

    def add(self, location, part):
        self.location = location
        try:
            self.feed(part)
        except (ValueError, OSError) as exc:
            raise ValueError(f"{location} {exc}") from exc

    def finish(self):
        self.close()
        check(not self.stack, f"{self.location} 未闭合的标签 {self.stack}")
        text = "".join(self.output)
        if not self.answer:
            text, self.premise = re.subn(
                r'<details( [^>]*)?>\s*<summary>(?=\s*题设\s*[0０])',
                lambda m: ('<details' + (m[1] or '') + '><summary id="premise">'
                           if ' id=' in (m[1] or '') else
                           '<details id="premise"' + (m[1] or '') + '><summary>'),
                text, count=1)
        return text


def literal(kind, data):
    check(isinstance(data, str) or isinstance(data, list) and all(isinstance(v, str) for v in data),
          "单元或输出应为文本")
    return f'<pre class="{kind}" tabindex="0"><code>{escape("".join(data))}</code></pre>'


def output_html(output):
    kind = output.get("output_type")
    if kind == "stream":
        return literal("output", output["text"])
    if kind == "error":
        return literal("output", "\n".join(output["traceback"]))
    data = output.get("data", {})
    if "image/png" in data:
        png = base64.b64decode("".join(data["image/png"]).replace("\n", ""), validate=True)
        check(png.startswith(b"\x89PNG\r\n\x1a\n"), "PNG 文件头异常")
        return f'<img alt="保存的输出" src="data:image/png;base64,{base64.b64encode(png).decode()}">'
    for mime in ("text/plain", "text/html", "image/svg+xml", "application/javascript"):
        if mime in data:
            return literal("output", data[mime])
    raise ValueError(f"无法静态显示输出 {kind} {list(data)}")


def lesson(root, row, routes, cache, version):
    cells = json.loads((root / row.notebook).read_text("utf8"))["cells"]
    locations = [(f"{row.notebook} 第 {i} 单元", "".join(c["source"]))
                 for i, c in enumerate(cells, 1) if c["cell_type"] == "markdown"]
    locations.append((str(row.answer), (root / row.answer).read_text("utf8")))
    parts, hit = convert(locations, cache / (row.number + ".cache"), version)
    check(len(parts) == len(locations), f"{row.notebook} 缓存边界有误")
    body, answer = (Content(root, path, routes) for path in (row.notebook, row.answer))
    pieces = iter(parts)
    for i, cell in enumerate(cells, 1):
        loc = f"{row.notebook} 第 {i} 单元"
        kind = cell["cell_type"]
        if kind == "markdown":
            body.add(loc, next(pieces))
        else:
            body.output.append(literal(kind, cell["source"]))
            for output in cell.get("outputs", []):
                try:
                    body.output.append(output_html(output))
                except (ValueError, KeyError, TypeError) as exc:
                    raise ValueError(f"{loc} {exc}") from exc
    answer.add(str(row.answer), next(pieces))
    html = body.finish()
    solution = answer.finish()
    words = " ".join("".join(body.words).split())
    return html, solution, words, body.premise, body.links + answer.links, hit


def catalog(headings, chapters, groups, entries):
    contents, menu, options = [], [], []
    for part, title, size in headings:
        keys = [key for key, rows in groups.items() if key.startswith(part) and rows]
        if not keys:
            continue
        label = f"{part}　{escape(title)}"
        menu.append(f'<a href="#part-{part}">{label}</a>')
        count = sum(len(groups[k]) for k in keys)
        contents.append(f'<section class="part" id="part-{part}"><h2>{label}</h2>'
                        f'<small>已收录 {count} / {size} 节</small>')
        for key in keys:
            chapter = chapters[key]
            options.append(f'<option value="{key}">{key}　{escape(chapter.title)}</option>')
            goal = escape(chapter.goal)
            prior = " · ".join(
                f'<a href="#{req}">{req} {escape(chapters[req].title)}</a>'
                if groups[req] else escape(chapters[req].title) for req in chapter.requires)
            last = groups[key][-1].number
            contents.append(f'<section class="chapter" id="{key}"><h3>{key}　{escape(chapter.title)}'
                            f'<small>{len(groups[key])} / {chapter.size}</small></h3>'
                            f'<div class="unit"><p><strong>目标</strong>　{goal}。</p>'
                            f'<p><strong>先修</strong>　{prior or "纸笔即可起步。"}</p></div><ol>')
            for row in groups[key]:
                num = row.number
                contents.append(
                    f'<li id="{num}" data-words="{escape(entries[num])}">'
                    f'<label id="done-{num}" title="标记读完" hidden>'
                    f'<input type="checkbox" aria-label="已读 {num}"></label>'
                    f'<a class="lesson" href="{num}.html"><b>{num}</b>{escape(row.title)}</a>'
                    f'<a class="key" href="{num}.html#answer" aria-label="{num} 解答">解答</a></li>')
            contents.append(f'</ol><p class="checkpoint">单元自测　合上解答，独立完成'
                            f'<a href="{last}.html">末节迁移题</a>，再用自己的话说明本单元的结论和适用条件。</p></section>')
        contents.append("</section>")
    return "".join(menu), "".join(options), "\n".join(contents)


def neighbor(row, label):
    if not row:
        return '<a href="index.html">全书目录</a>'
    return f'<a href="{row.number}.html">{label} <b>{row.number}</b><span>{escape(row.title)}</span></a>'


class Links(HTMLParser):
    def __init__(self, html, name):
        super().__init__()
        self.ids, self.urls = set(), []
        self.name = name
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, pairs):
        for key, value in pairs:
            if key == "id":
                check(value not in self.ids, f"{self.name} 重复锚点 {value}")
                self.ids.add(value)
            if key in ("href", "src") and not value.startswith("data:image/png;base64,"):
                self.urls.append(value)


def audit(root, files, locations):
    """写出前检查所有页面及资源。不能用旧输出满足新页面的引用。"""
    pages = {name: Links(data, name) for name, data in files.items() if name.endswith(".html")}
    external = {}
    total = 0
    for name, page in pages.items():
        for url in page.urls:
            total += 1
            where = locations.get((name, url), name)
            target, _, anchor = url.partition("#")
            target, anchor = unquote(target) or name, unquote(anchor)
            if target.startswith("../"):
                path = (root / target[3:]).resolve()
                check(path.is_relative_to(root) and path.is_file(), f"{where} 目标不存在 {url}")
                if not anchor:
                    continue
                if target not in external:
                    external[target] = Links(path.read_text("utf8"), target)
                link = external[target]
            else:
                check(target in files, f"{where} 目标不存在 {url}")
                link = pages.get(target)
            check(not anchor or link and anchor in link.ids, f"{where} 锚点失效 {url}")
    return total


def build(root, jobs):
    root = root.resolve()
    headings, chapters, groups = library.scan(root)
    rows = [row for group in groups.values() for row in group]
    check(rows, "未找到已配对的稿件")
    out, cache = root / ".offline", root / ".draft/book"
    for directory in (out, cache.parent, cache):
        check(not directory.is_symlink(), f"输出目录不能是链接 {directory}")
        directory.mkdir(exist_ok=True)
    release = subprocess.check_output(["pandoc", "--version"], encoding="utf8").splitlines()[0]
    version = release + sha256(Path(__file__).read_bytes()).hexdigest()
    layout, home, page, css, js = TEMPLATE.read_text("utf8").split("\n<!--split-->\n")
    layout, home, page = map(Template, (layout, home, page))
    files = {"book.css": css, "book.js": js}
    routes = {path: (r.number + ".html", anchor) for r in rows
              for path, anchor in ((r.notebook, "top"), (r.answer, "answer"))}
    entries, locations = {}, {}
    pilot = {}
    if (root / "BOOK.md").is_file():
        order = re.findall(r"\]\((lessons/[^)]+\.ipynb)\)", (root / "BOOK.md").read_text("utf8"))
        pilot = {Path(path): i for i, path in enumerate(order, 1)}
    hits = 0

    def render(row):
        return lesson(root, row, routes, cache, version)

    with ThreadPoolExecutor(max_workers=jobs) as pool:
        for i, (row, result) in enumerate(zip(rows, pool.map(render, rows), strict=True)):
            num, key = row.number, row.number[:5]
            html, answer, entries[num], premise, links, hit = result
            hits += hit
            name = num + ".html"
            for loc, old, url in links:
                locations[name, url] = f"{loc} {old}"
            if row.notebook in pilot:
                step = pilot[row.notebook]
                html = html.replace('<p><a href="../BOOK.md">试读目录</a>',
                                    f'<p><a href="../read.html#s{step}">试读路线 · 第 {step} 节 ↗</a>'
                                    '　<a href="../BOOK.md">试读目录</a>')
            content = page.substitute(
                number=num, chapter=key, chapter_title=escape(chapters[key].title),
                notebook=relative(row.notebook), body=html, answer=answer,
                premise='<a href="#premise">题设 0</a>' if premise else "",
                previous=neighbor(rows[i-1] if i else None, "← 上一节"),
                following=neighbor(rows[i+1] if i+1 < len(rows) else None, "下一节 →"))
            files[name] = layout.substitute(content=content, title=f"{num}　{escape(row.title)}")
    menu, options, contents = catalog(headings, chapters, groups, entries)
    content = home.substitute(menu=menu, options=options, contents=contents, count=len(rows),
                              budget=sum(ch.size for ch in chapters.values()),
                              chapters=sum(bool(group) for group in groups.values()))
    files["index.html"] = layout.substitute(content=content, title="全书目录")
    urls = audit(root, files, locations)
    changed = sum(write_changed(out / name, text) for name, text in files.items())
    print(f"{release}　{len(rows)} 节正文与解答，{len(files)-2} 个 HTML 页面，"
          f"{sum(text.count('<math ') for text in files.values())} 个 MathML 公式，"
          f"{urls} 个链接与资源引用通过检查。缓存命中 {hits} 节，更新 {changed} 个文件。")
    print(out / "index.html")


def main(argv=None, root=ROOT):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jobs", type=int, default=min(4, os.cpu_count() or 1),
                        help="同时转换的节数，默认至多 4，设为 1 串行")
    args = parser.parse_args(argv)
    if args.jobs < 1:
        parser.error("--jobs 必须是正整数")
    build(root, args.jobs)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        raise SystemExit(f"构建失败　{exc}") from exc
