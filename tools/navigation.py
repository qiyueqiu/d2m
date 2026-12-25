"""Build the in-course navigation from syllabus order without using file order."""
import argparse
import json
import os
from pathlib import Path

if __package__:
    from . import library
else:
    import library


def footer(rows, idx):
    current = rows[idx]
    links = ["[单元目录与自测](README.md)", "[本篇目录](../README.md)"]
    for i, title in ((idx-1, "上一课"), (idx+1, "下一课")):
        if 0 <= i < len(rows):
            path = os.path.relpath(rows[i].notebook, current.notebook.parent)
            links.append(f"[{title} · {library.label(rows[i].title)}]({Path(path).as_posix()})")
    return " · ".join(links)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    _, _, groups = library.scan(library.ROOT)
    rows = [item for group in groups.values() for item in group]
    for i, row in enumerate(rows):
        p = library.ROOT / row.notebook
        obj = json.loads(p.read_text(encoding="utf8"))
        last = obj["cells"][-1]
        if last["cell_type"] != "markdown":
            raise ValueError(f"{row.number} 末尾需要 Markdown 导航")
        text = "".join(last["source"]).rstrip()
        section = footer(rows, i)
        if text.split("\n\n")[-1] == section:
            continue
        if not args.write:
            raise ValueError(f"{row.number} 导航需要更新。运行 python3 tools/navigation.py --write")
        for marker in ("[单元目录与自测]", "[本单元的学习顺序与自测]"):
            text = text.partition(marker)[0].rstrip()
        if "[试读目录]" in text:
            text = text.replace("[上一节]", "[试读上一节]").replace("[下一节]", "[试读下一节]")
        last["source"] = (text+"\n\n"+section).splitlines(keepends=True)
        p.write_text(json.dumps(obj, ensure_ascii=False, indent=1)+"\n", encoding="utf8")
    print(f"按课序检查 {len(rows)} 课，首尾及跨单元跳转一致")


if __name__ == "__main__":
    main()
