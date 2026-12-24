# 复核形式化数学篇

[回到全书](../LIBRARY.md#part-14) · [规划与边界](../docs/verification.md)

14 篇每章 5 节，每节在对应的 Chapter 文件中有课号和题意。每个文件有独立的命名空间。先读命题、核对假设和目标，试着写下证明，再对照源码中的具体步骤。运行示例前请保留一份原稿。

## 从一个例子开始

安装 [Lean 和 elan](https://lean-lang.org/install/) 后，在项目根目录运行下面的命令。首次可能需要联网取得指定版本。

```sh
lean +leanprover/lean4:v4.31.0 lean/Chapter01.lean
```

先看 `nextCount`。试把右边的后继改成原数，观察目标为何无法关闭，再恢复。命令返回成功才表示这一文件的证明通过检查。第 01–04、09–12 章只用 Lean 自带的库。

## 带 Mathlib 的四章

第 05–08 章有专门的 Mathlib 命题。项目使用 Lean 4.31.0 和 Mathlib v4.31.0，配置在本目录。首次安装可按 [Mathlib 的项目指南](https://leanprover-community.github.io/install/project.html) 在终端中运行下面的命令。下载和缓存可能占用数 GB 空间。

```sh
cd lean
lake update
lake exe cache get
lake env lean Chapter07.lean
```

随后在项目根目录运行 `python3 tools/verify_lean.py` 检查全套。若已从匹配版本的本地依赖准备好 LEAN_PATH，可以用 `python3 tools/verify_lean.py --use-env` 直接编译。若只想核对文本对应关系，使用 `--static`，该模式不做编译。

## 读懂结果

- 源码保留 `#print axioms`，可看到命题引用的公理。允许 Lean 常用的命题外延、商和经典选择，检查脚本拒绝证明占位和额外公理。
- 教材每节的证明片段要在对应整章的导入与命名空间中阅读。若用标准库单独阅读精简版，只能核验保留的那部分命题。
- 形式化结论只涵盖 Lean 中声明的对象与前提。例如 14.07.03 证明实数函数的导数，在纸面边长为零时的物理含义仍需另作解释。Python 的有限次模拟、原始测量与自然语言建模不能自动由定理担保。
- 源码采用 [MIT](../LICENSES/MIT.txt)，解释文字按[项目许可](../LICENSE)使用。
