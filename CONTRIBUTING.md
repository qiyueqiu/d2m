# 参与《动手学数学》

[首页](README.md) · [选一个写作任务](docs/writing.md) · [审校标准](docs/standards.md) · [许可说明](LICENSE)

**第一次参与只需指出一处读不懂的地方。** 可以写“我在第 2 节看到两个颜色，不明白为什么交换后要算两次”。不需要写程序，也不需要给出正确答案。

## 选一种参与方式

- [试读、纠错或提问](https://github.com/qiyueqiu/d2m/issues/new?template=reader.md)。写下位置、你怎样理解、哪里卡住了。标题可以用“[试读] 章号 + 问题”。请删掉截图中的邮箱、路径和账号信息。
- [提出案例或认领小任务](https://github.com/qiyueqiu/d2m/issues/new?template=lesson.md)。先查[已有任务](https://github.com/qiyueqiu/d2m/issues)，有同题就留言补充。每次认领一个小成果，例如一幅图、一道迁移题、一处证明或一次复核。给出任务编号与希望得到的帮助。
- 如果发现隐私或凭证问题，请勿公开细节。先通过 GitHub 的私密漏洞报告入口（若已启用）联系维护者，或仅提交不含敏感内容的联系请求。

讨论时针对具体论证，尊重不同教育背景。不要透露他人身份或歧视、骚扰参与者。维护者可隐藏含个人信息或攻击性内容的帖子。注明想使用的署名方式，无需提供真实姓名。提交报告本身就有价值。

## 提交改动

1. 小修可在 GitHub 文件页直接编辑并提交 Pull Request（简称 PR，向项目请求合并改动）。大改或新课先用任务单对齐目标、章号和分工。编号与路径由主笔在任务中登记。
2. 熟悉 Git 的贡献者可以 Fork 自己的副本，在新分支修改。每个 PR 聚焦一个可复核的问题，附对应任务单、前后对照与验证方式。请勿混入无关的 Notebook 输出变化。
3. 规划文档改动在仓库根目录运行 `python3 tools/verify_plan.py`，再运行 `python3 -m unittest tools.test_verify_plan -v`，需要 Python 3.10 或以上。调整预算、先修或试读顺序时，复核涉及的读者路径并同步更新核验记录和测试预期。网页贡献者可以等待自动检查。修改课程时另外附从头执行记录、手算对照和静态阅读结果。没有执行的检查直接说明。
4. 主笔根据数学审校和试读反馈改稿。合并后在任务单里链接实际文件和版本，下一轮根据未解决的问题继续。

原创文字、题解和图表沿用 [CC BY-NC-SA 4.0](LICENSES/CC-BY-NC-SA-4.0.txt)，代码沿用 [MIT](LICENSES/MIT.txt)。提交前确认有权按相应许可贡献，保留作者和必要的第三方声明。记录外部资料的原始链接、许可和改动。只给出处并不代表获得素材再发布许可。禁止提交无权分发的书页、游戏资源、数据或他人解答。使用生成工具时说明范围，亲自核对公式、来源、运行结果和证明依赖。

## 怎样复核试读稿

按[本地准备](START.md)安装后，在仓库根目录、已激活的虚拟环境里运行下面的命令。也可以直接把 python 换成 .venv/bin/python 或 Windows 下的 .venv\Scripts\python.exe。

```sh
python tools/verify_lessons.py
python tools/build_reader.py --check
```

Notebook 和 answers 里的解答是内容来源。修改代码后先审阅，再用 `python tools/verify_lessons.py --save` 更新保存的输出。随后运行 `python tools/build_reader.py` 同步 read.html，最后重复上面两项检查。阅读版由 tools/reader.html 和已保存的内容生成。请勿直接编辑生成文件。图示源文件在 lessons/figures。计划检查不会替代人工复核。

## 适合第一次贡献的小任务

- 用自己的话复述[第一批第 2 节](docs/writing.md)需要的游戏规则，找出一个可能造成歧义的词。
- 为红蓝骰子表格拟一段无需依靠颜色也能理解的文字说明。
- 给 00.02.01 的作者写下初次接触 Notebook 最担心的操作。
- 为 15.02.02 设计一个不依赖游戏知识的变式，并把答案与题面分开。
