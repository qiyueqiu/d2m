"""从一次 Git 提交生成可直接解压阅读的离线全书。"""

import argparse
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
START = """<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><title>动手学数学</title>
<meta http-equiv="refresh" content="0;url=reader/index.html">
<a href="reader/index.html">打开《动手学数学》全书目录</a></html>
"""


def package(jobs):
    # 只打包当前提交，避免混入本地草稿、密钥、过期网页或环境目录。
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    out = ROOT / ".offline"
    if out.is_symlink():
        raise ValueError("输出目录不能为链接")
    out.mkdir(exist_ok=True)
    destination = out / "动手学数学-离线全书.zip"
    with TemporaryDirectory(dir=out) as tmp:
        work = Path(tmp) / "source"
        archive = Path(tmp) / "source.zip"
        subprocess.run(["git", "archive", "--format=zip", "-o", archive, revision,
                        "lessons", "answers", "docs", "labs", "lean", "tools", "LICENSES",
                        "LICENSE", "requirements.txt", "read.html", "*.md"],
                       check=True, cwd=ROOT)
        with ZipFile(archive) as source:
            names = [name for name in source.namelist() if not name.startswith(".")]
            source.extractall(work, names)
        for tool in (["library.py", "--check"], ["navigation.py"], ["build_book.py", "--jobs", str(jobs)]):
            subprocess.run([sys.executable, "-B", "tools/" + tool[0], *tool[1:]], check=True, cwd=work)
        (work / ".offline").rename(work / "reader")
        (work / "开始阅读.html").write_text(START, encoding="utf8")
        (work / "版本.txt").write_text(f"https://github.com/qiyueqiu/d2m/tree/{revision}\n", encoding="utf8")
        bundle = Path(tmp) / "book.zip"
        with ZipFile(bundle, "w") as target:
            for path in sorted(work.rglob("*")):
                local = path.relative_to(work)
                if not path.is_file() or any(x.startswith(".") for x in local.parts):
                    continue
                entry = ZipInfo("动手学数学/" + local.as_posix())
                entry.external_attr = 0o100644 << 16
                target.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)
        with ZipFile(bundle) as saved:
            failed = saved.testzip()
            if failed:
                raise ValueError(f"压缩包校验失败 {failed}")
        os.replace(bundle, destination)
    print(f"{revision[:10]}　{destination}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jobs", type=int, default=4)
    package(parser.parse_args().jobs)
