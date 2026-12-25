"""从已核验的 Notebook 和答案构建单文件阅读版，不执行课程代码。"""
from base64 import b64encode
from html import escape
import re
import sys

from markdown_it import MarkdownIt
import nbformat
from verify_lessons import ROOT, lessons, library

md = MarkdownIt("commonmark", {"html": True}).enable("table")


def render(source):
    html = md.render(source)
    html = html.replace("<table>", '<div class="scroll"><table>').replace("</table>", "</table></div>")
    html = html.replace('href="../../../START.md"', 'href="#start"')
    for file in (ROOT / "lessons/figures").glob("*.svg"):
        data = b64encode(file.read_bytes()).decode()
        html = html.replace(f'../../figures/{file.name}', f'data:image/svg+xml;base64,{data}')
    return html


def build():
    sections, menu = [], []
    paths = lessons()
    for i, path in enumerate(paths, 1):
        book = nbformat.read(path, as_version=4)
        title = re.search(r"^# (.*)", book.cells[0].source, re.M)[1]
        menu.append(f'<option value="s{i}">{i:02}　{escape(title)}</option>')
        parts = [f'<article id="s{i}">']
        for cell in book.cells[:-1]:  # 原导航改用离线的页内切换
            if cell.cell_type == "markdown":
                parts.append(render(cell.source))
                if i == 3 and "## 在纸上继续这张表" in cell.source:
                    parts.append('<div id="fill"></div>')
                if i == 4 and "## 先用手指走两步" in cell.source:
                    parts.append('<div id="target"></div>')
            elif cell.cell_type == "code":
                parts.append(f'<pre class="code"><code>{escape(cell.source)}</code></pre>')
                for output in cell.outputs:
                    if output.output_type != "stream" or output.name != "stdout":
                        raise ValueError(f"请为 {path.name} 添加对应的渲染方式")
                    parts.append(f'<pre class="out">{escape(output.text.rstrip())}</pre>')
        answer = library.answer_for(path).read_text(encoding="utf8")
        content = answer.split("\n", 1)[1].split("[返回本节]")[0]
        parts.append('<details class="answer"><summary>完成后，核对本节解答</summary>'
                     + render(content) + '</details>')
        prev = f'<a href="#s{i-1}">← 上一节</a>' if i > 1 else '<span></span>'
        nxt = f'<a href="#s{i+1}">下一节 →</a>' if i < len(paths) else '<a href="#s1">回到预测卡 ↗</a>'
        parts.append(f'<nav>{prev}{nxt}</nav></article>')
        sections.append("\n".join(parts))
    start = (ROOT / "START.md").read_text(encoding="utf8").splitlines()
    start[2] = '[返回第 5 节](#s5)'
    sections.append('<article id="start">' + render("\n".join(start)) + '</article>')
    menu.append('<option value="start">电脑上的运行准备</option>')
    template = (ROOT / "tools/reader.html").read_text(encoding="utf8")
    return template.replace("<!--menu-->", "\n".join(menu)).replace("<!--chapters-->", "\n".join(sections))


if __name__ == "__main__":
    path = ROOT / "read.html"
    result = build()
    if "--check" in sys.argv:
        if not path.exists() or path.read_text(encoding="utf8") != result:
            sys.exit("阅读版需同步，请执行 python tools/build_reader.py")
    else:
        path.write_text(result, encoding="utf8")
