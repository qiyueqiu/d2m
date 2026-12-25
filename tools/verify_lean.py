"""Match each textbook proof to its Lean declaration. Compile unless --static is set."""

import argparse
from collections import Counter
import json
from pathlib import Path
import re
import subprocess

if __package__:
    from . import library
else:
    import library

ROOT = Path(__file__).resolve().parents[1]
ALLOWED = {"Classical.choice", "propext", "Quot.sound"}
DECLARATION = re.compile(r"^theorem\s+(\S+)", re.M)
VERSION = "leanprover/lean4:v4.31.0"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def normalize(text):
    # Keep Lean token and indentation structure, ignoring only blank/comment lines.
    return "\n".join(line.rstrip() for line in text.splitlines()
                     if line.strip() and not line.startswith(("--", "#print axioms ")))


def compare(number, text):
    segments = re.split(r"(?m)^/- (14\.\d\d\.\d\d) ", text)
    sections = segments[1::2]
    require(sections == [f"14.{number}.{j:02}" for j in range(1, 6)],
            f"Chapter{number} 课号不完整")
    names = DECLARATION.findall(text)
    require(len(names) == len(set(names)), f"Chapter{number} 声明重复")
    printed = re.findall(r"^#print axioms (\S+)", text, re.M)
    require(Counter(printed) == Counter(names), f"Chapter{number} 缺少依赖检查")
    require(not re.search(r"(?m)^\s*(?:axiom|opaque)\s|\b(?:sorry|admit|sorryAx)\b", text),
            f"Chapter{number} 存在占位或新增公理")
    for key, segment in zip(sections, segments[2::2], strict=True):
        file, = (p for p in (ROOT / "lessons").glob(f"14-*/{key[:5]}-*/*.ipynb")
                 if library.lesson_id(p) == key)
        cells = json.loads(file.read_text(encoding="utf8"))["cells"]
        body = "\n".join("".join(c["source"]) for c in cells if c["cell_type"] == "markdown")
        blocks = re.findall(r"^```lean\s*\n(.*?)^```", body, re.S | re.M)
        present = DECLARATION.findall("\n".join(blocks))
        require(present and present == DECLARATION.findall(segment), f"{key} 命题清单不一致")
        for block in blocks:
            require(normalize(block) in normalize(segment), f"{key} 证明片段与源码不符")
    return names


def compile_chapter(path, names, use_env):
    cmd = ["lean", "+" + VERSION] if use_env else ["lake", "env", "lean"]
    proc = subprocess.run([*cmd, path.name], cwd=path.parent, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    require(proc.returncode == 0 and "sorryAx" not in proc.stdout, proc.stdout)
    reports = re.findall(r"^'([^']+)' (?:does not depend on any axioms|depends on axioms: \[(.*?)\])",
                         proc.stdout, re.M)
    found = [name.rsplit(".", 1)[-1] for name, _ in reports]
    require(Counter(found) == Counter(names), f"{path.name} 未完整检查定理依赖")
    for name, deps in reports:
        unexpected = set(filter(None, deps.split(", "))) - ALLOWED
        require(not unexpected, f"{name} 需核对额外公理 {unexpected}")
    return sum(not deps for _, deps in reports)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--static", action="store_true", help="只查教材与源码")
    mode.add_argument("--use-env", action="store_true", help="使用已有 LEAN_PATH")
    args = parser.parse_args()
    directory = ROOT / "lean"
    require((directory / "lean-toolchain").read_text().strip() == VERSION, "Lean 版本不一致")
    count = independent = 0
    for i in range(1, 13):
        number = f"{i:02}"
        path = directory / f"Chapter{number}.lean"
        names = compare(number, path.read_text(encoding="utf8"))
        if not args.static:
            independent += compile_chapter(path, names, args.use_env)
        print(f"{path.name}  5 节，{len(names)} 个定理", flush=True)
        count += len(names)
    print(f"60 节，{count} 个定理，" +
          ("仅文本对照，未编译" if args.static else f"已编译，{independent} 个不依赖公理"))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as err:
        raise SystemExit(f"核验失败　{err}") from err
