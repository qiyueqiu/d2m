# 动手学数学 · Dive into Mathematics

> 一红一蓝两枚公平的六面骰子，独立掷一次。点数和为 7 与点数和为 8，哪个更常见？先猜一猜，再画一张表。从这里开始你的第一次数学实验。

从初中回顾、高中数学和零基础编程起步，逐步走到工程与研究。不要求大学学历或写过代码。以中文 Jupyter Notebook 为教材载体，用 Python 做实验，用图形建立直觉，用纸笔说清理由，用 Lean 4 复核选定的证明。最终目标是面对一个陌生问题，能独立选取数学表示、建模求解，并说明结果在什么条件下可信。

## 选一条入口

**[全书目录 · 按篇和学习单元浏览](lessons/README.md)**　·　[按问题和目标选课](docs/routes.md)　·　[逐节索引](LIBRARY.md)　·　[解答目录](answers/README.md)

全书 **16 篇、206 章、1086 节**，每章是一个学习单元。1086 节均有正文和独立解答，其中 4 节纯纸笔，1082 节含 Python 代码。

**按顺序读**　将文件夹和 Notebook 按名称升序排列，就能从篇、章一路读到节。以 [04 线性代数](lessons/04-线性代数/README.md) → [04.07 正交、内积与投影](lessons/04-线性代数/04.07-正交、内积与投影/README.md) → [04.07.03 影子落在哪里，怎样用一个公式算出来？](lessons/04-线性代数/04.07-正交、内积与投影/04.07.03-正交投影-影子落在哪里，怎样用一个公式算出来.ipynb) 为例。进入单元后，打开 `README.md` 按节号选课，先看目标和先修，学完做自测。Notebook 与配套解答都以两位一组的 `篇.章.节` 开头，后接中文题名。也可以点正文末尾的“下一课”顺读。

## 开始试读

**[第一节 · 7 和 8 哪个更常见？](lessons/00-数学起步/00.01-学习诊断与数学问题/00.01.01-学习诊断-先猜一猜，7和8哪个更常见.ipynb)**　·　[八节目录与解答](BOOK.md)　·　[运行 Python](START.md)

- **只想读或用纸笔**　前四节从猜测走到证明。后四节有保存的代码输出，能直接阅读。
- **想动手填表**　[下载课程压缩包](https://github.com/qiyueqiu/d2m/archive/refs/heads/main.zip)，解压后用浏览器打开根目录的 `read.html`。第 3 节可逐格核对，第 4 节可以移动代表点数和的斜线。阅读版无需联网，运行 Python 请打开 Notebook。
- **想把公式画出来**　解压后打开 `labs/index.html`，在[数学实验室](labs/README.md)调整柱图基线、采样间隔、门与钥匙的对应关系或割线步长。打开 `labs/geometry/index.html`，在[矩阵几何](labs/geometry/README.md)里拖动向量，看垂足、拟合直线与椭圆怎样变化。
- **想给作者一个反馈**　说说第一次停下来的是哪一行，或哪幅图让你改变了预测。欢迎[提交试读体验](https://github.com/qiyueqiu/d2m/issues/new?template=reader.md)。

**离线阅读**　`read.html` 是八节试读版。[离线全书](docs/offline.md)可从当前稿件生成带搜索、公式、解答和阅读进度的网页。全书已进行模型审稿、自动核验与模拟试读，尚未开展真人试读。具体范围见[核验记录](docs/verification.md)。

全书规划 v1.2 共 16 篇，206 章，首轮预算 1086 节。

[查章与先修](docs/chapters.md) · [选学习路线](docs/routes.md) · [教学与审校标准](docs/standards.md) · [核验记录](docs/verification.md)

想一起编写、找错或审校，请看[写作计划](docs/writing.md)和[社区贡献指南](CONTRIBUTING.md)。

[提出问题](https://github.com/qiyueqiu/d2m/issues/new?template=reader.md) · [认领小任务](https://github.com/qiyueqiu/d2m/issues/new?template=lesson.md) · [查看已有讨论](https://github.com/qiyueqiu/d2m/issues)

**许可**　教材与原创图表采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)，限非商业使用，需署名，分享改编时须相同方式共享。代码采用 [MIT](LICENSES/MIT.txt)。Notebook 各部分和第三方资源的适用范围见[许可说明](LICENSE)。

## 先从一个问题开始

- **没学过编程，也没玩过这些游戏**。从[第 1 节](lessons/00-数学起步/00.01-学习诊断与数学问题/00.01.01-学习诊断-先猜一猜，7和8哪个更常见.ipynb)开始，或直接到[第 5 节](lessons/00-数学起步/00.02-Python与Jupyter实验起步/00.02.01-Python起步-第一次打开Notebook.ipynb)试一次运行。也可选[纯纸笔回补或零基础编程](docs/routes.md#start)。
- **想从熟悉的游戏学数学**。按[游戏与现实问题对照表](docs/routes.md#games)选课。题设 0 解释背景，熟悉者可以跳到共同条件。
- **读不懂公式**。从 [01 篇](docs/chapters.md#p01) 学会断句、读量词、拆行话，再按需回补 [02 篇](docs/chapters.md#p02) 的函数、几何与证明。
- **矩阵到底做了什么**。从 [04 篇](docs/chapters.md#p04) 同时看方程、向量组合和空间变换。到 [10 篇](docs/chapters.md#p10) 重访投影、回归、频谱和主成分。
- **模型算出的结果可靠吗**。从 [00 篇](docs/chapters.md#p00) 区分证据类型，沿 [11 篇](docs/chapters.md#p11) 检查误差与稳定性，在 [12 篇](docs/chapters.md#p12) 用独立数据、基线和失败案例检验。
- **能否让机器检查推理**。从 01.03 衔接 [14 篇](lessons/14-形式化数学/README.md)，对照 [Lean 4 证明](lean/README.md)检查条件与推理。

## 全书结构

| 篇章与目录 | 预算节数 |
|---|---:|
| [00 数学起步、初中回顾与零基础 Python](docs/chapters.md#p00) | 77 |
| [01 数学语言、符号与表达](docs/chapters.md#p01) | 40 |
| [02 高中数学衔接与数学思维](docs/chapters.md#p02) | 80 |
| [03 单变量微积分](docs/chapters.md#p03) | 60 |
| [04 线性代数](docs/chapters.md#p04) | 65 |
| [05 多变量微积分与向量分析](docs/chapters.md#p05) | 45 |
| [06 离散数学](docs/chapters.md#p06) | 60 |
| [07 概率论与数理统计](docs/chapters.md#p07) | 75 |
| [08 微分方程与动力系统](docs/chapters.md#p08) | 35 |
| [09 物理直觉、数学建模与计算物理](docs/chapters.md#p09) | 65 |
| [10 数学知识贯通与统一理解](docs/chapters.md#p10) | 40 |
| [11 数值分析、最优化与现代应用数学](docs/chapters.md#p11) | 70 |
| [12 数学建模与跨学科综合实践](docs/chapters.md#p12) | 60 |
| [13 研究型数学与理论进阶](docs/chapters.md#p13) | 100 |
| [14 形式化数学与计算机辅助证明](docs/chapters.md#p14) | 60 |
| [15 游戏中的数学与决策科学](docs/chapters.md#p15) | 154 |

00–02 共 197 节，03–08 共 340 节，09–12 共 235 节，13–15 共 314 节。预算用来约束范围，试教后可以调整。每节按一个主学习目标计数，配套证明、词条、动画、解答与跨篇链接不重复计数。高阶选读提供进入研究文献的路径，单章不承诺覆盖整门研究生课程。

### 三条路如何汇合

图中展示的是同一问题在不同课程里的理解方式。精确先修以章表为准。

```mermaid
flowchart LR
    A["04.08 投影与残差"] --> D["10.03 为什么三种解会一致"]
    B["05.04 二阶条件"] --> D
    C["07.11 噪声与回归"] --> D
    D --> E["重复一列，系数还唯一吗"]
    D --> F["改变噪声方差，还该等权吗"]
    E --> G["12.05 用新数据核验"]
    F --> G
```

## 编排原则

1. **先能读，再能用。** 可以先用纸笔和现成程序，按需回补初中知识，再从高中数学系统学起。00 提供诊断与实验工具，01 教数学语言，02 补足代数、函数、三角、复数与证明。基础 Python 可边做边补。
2. **纵向学科，横向回访。** 理论主体采用 B 层，严格给出定义、条件、重要推导与证明。辅以 C 层的深入证明和推广，研究型数学独立成篇。单变量微积分与线性代数可并行，多元微分建立在局部线性映射之上。离散数学可提前。物理、Lean 均可选修。
3. **让读者有机会自己发现。** 保留提出猜想的时间，先预测、再操纵、后解释。通过对照和反例辨认适用边界。数学史、悖论与失败实验用来提出值得解决的问题。只在能增进理解时引入动画或专业工具。
4. **同一个问题逐步加深。** 以拟合、软件系统、振子三组案例贯穿，另设 20 个回访问题和 10 章集中贯通。04.08 解释投影，07.11 引入数据假设，10.03 比较两种推导，12.05 负责预测检验。复用前文定义，每次回访都要交付新的判断。
5. **以独立迁移检验理解。** 每次正式实践前复习概念、符号、条件和误用。先完成手算与可检验的小实验，再在陌生情境下选择方法。用数据来源、验证依据和失效边界支撑结论。

## 编写顺序与完成条件

出版目录按学科排序，实际编写按先修关系推进。每批先展开节级大纲，写明问题、先修、结论和验收任务，再写正文。后续一节使用一份主 Notebook，以“篇.章.节”定位，篇号和单元号写在文件夹名中，完整节号同时写在文件名和 Notebook 元数据中。目录、先修与学习路线随每批更新。

| 批次 | 范围与目的 | 进入下一批的依据 |
|---|---|---|
| 首批试读 | 两个骰子到订单总量，先纸笔四节，再编程四节 | 记录陌生读者能否独立操作、解释结果并迁移 |
| 专题试教 | 读式、几何、物理和交互证明各选一个样例 | 每组核对适用条件、误读、重跑记录与试读反馈 |
| 基础 | 补齐 00–02，先做 03、04、06 的入门章；并行建立 14.01–14.03 的选学入口 | 能查词、读命题、画图、重算和完成基本证明，实验路径无需 Lean |
| 主干 | 完成 03–08，按依赖开放 09 和 10 的对应章 | 每个主干领域通过一次跨科回访，并核对定理前提、图形和反例 |
| 应用 | 补齐 09–12 并穿插 15 的游戏实践，分别检验物理模型、数值方法与工程决策 | 至少交付一组测量或公开数据案例和一个注明假设的模拟案例，报告对照与局限 |
| 深入 | 补齐 13、14 及 15 的进阶项目，按方向扩展，回查全书 | 研究选读可追溯到参考文献，已完成证明可重建，陌生读者能独立复现一项结果 |

试教内容计入原章。试教前不锁死节数、库版本或每节时长。每批同步维护符号与术语双语词典、公式定理索引、先修图、数学史、图形实验、Python 与 LaTeX 手册、Lean 证明、习题解答及项目数据。优先维护一份可回链的原始定义。

## 设计依据

- [MIT 18.06 第一讲](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/resources/lecture-1-the-geometry-of-linear-equations/)与[课程安排](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/pages/calendar/)为 04 篇提供 Gilbert Strang 的三种视角，以及从消元、子空间走向投影和分解的顺序。教材另加数值诊断与数据实践。
- 3Blue1Brown 的[微积分](https://www.3blue1brown.com/lessons/essence-of-calculus/)、[线性变换](https://www.3blue1brown.com/lessons/linear-transformations/)和[微分方程](https://www.3blue1brown.com/lessons/differential-equations/)分别启发几何发现、动态变换和从物理现象提问。交互任务与图稿按本书目标原创。
- [CS2023 课程报告](https://csed.acm.org/wp-content/uploads/2025/11/CS2023-Report.htm)用于核对计算机方向的数学与统计基础。[MIT 6.1200J](https://ocw.mit.edu/courses/6-1200j-mathematics-for-computer-science-spring-2024/)用于核对离散结构、证明、状态机与算法分析。
- [MIT 18.085](https://ocw.mit.edu/courses/18-085-computational-science-and-engineering-i-summer-2020/pages/syllabus/)用于检查线性代数、网络、估计、离散化与傅里叶方法的联系。[Mathematics in Lean](https://leanprover-community.github.io/mathematics_in_lean/)用于对照形式化练习从基础推理到分析与代数的跨度。

## 怎样复核规划

在仓库根目录用 Python 3.10 或更高版本运行下列命令。只依赖标准库。修改篇章数据时直接编辑 [章级目录](docs/chapters.md)，同步调整预算与路线。

```sh
python3 tools/verify_plan.py
python3 tools/verify_plan.py --route R01
python3 tools/verify_plan.py --route 14.01
```
