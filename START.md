# 第一次在电脑上运行课程

[返回八节目录](BOOK.md) · [第 5 节](lessons/00-数学起步/00.02-Python与Jupyter实验起步/00.02.01-Python起步-第一次打开Notebook.ipynb)

第 1–4 节随时可以用纸笔做。后四节可以先读保存的输出。若要修改并运行 Python，请在电脑上准备一次本地环境。下面选用 Python 3.12 与 JupyterLab 4，所有例题都只用 Python 自带的功能。第一次下载安装需要联网，练习数据都在文件里。

## 1　拿到文件

从[项目首页](https://github.com/qiyueqiu/d2m)选择 **Code → Download ZIP** 或[直接下载压缩包](https://github.com/qiyueqiu/d2m/archive/refs/heads/main.zip)。先解压，打开能看到 `BOOK.md`、`lessons` 和 `requirements.txt` 的那层文件夹。保留原压缩包以便恢复练习。

## 2　准备 Python

先打开“终端”，也就是输入命令的窗口。Windows 可在上述文件夹空白处右键选择“在终端中打开”。macOS、Linux 可以打开终端，输入 `cd` 和一个空格，拖入上述文件夹，按回车。命令每次运行一行，上一行完成后再继续。请在终端中输入，不要写进练习本。

**Windows** 先运行 `py -3.12 --version`。**macOS / Linux** 先运行 `python3 --version`。看到 Python 3.12.x 即可继续。若没有 Python，请从 [Python 下载页](https://www.python.org/downloads/)安装适用于本机的 Python 3.12，重新打开终端。若机器已有其他版本，以下 macOS / Linux 命令中的 `python3` 可换成 `python3.12`。Linux 可能需要由系统包管理器另装对应的 venv 模块。

## 3　打开练习本

第一行在项目里建一个单独放工具的文件夹，第二行安装清单里的工具。以后只需在相同文件夹运行第三行。

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m jupyterlab
```

**macOS / Linux**

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m jupyterlab
```

启动后让终端保持打开。浏览器一般会自动打开本机页面。若没有，复制终端里以 `http://localhost` 或 `http://127.0.0.1` 开头的完整地址到浏览器。这是你的本地访问地址，不要公开带有 token 的链接。

在左边的文件栏里依次打开 `lessons`、`00-数学起步`、`00.02-Python与Jupyter实验起步`，双击 `00.02.01-Python起步-第一次打开Notebook.ipynb`。**内核**是执行程序并记住数值的后台。若提示选择内核，选 Python 3。

1. 找到写着 `print(2 + 5)` 的代码格。下方可能已有上次保存的数字。先预测结果，点进这一格，按 Shift + Enter 运行。等它结束，回头看格子下方。
2. 第一次应看到 7。先猜把 5 换成 6 后，只改字时和再次运行后各会看到什么。再回到原格改字，观察一次，运行后再看一次。看到 8 表示这次修改生效了。
3. 把 6 换回 5，再运行确认回到 7。以后需要自己写程序时，单击题目所在的单元，点练习本工具栏的 **＋** 在下方插入空单元。确认类型为 **Code（代码）**，点进去写，再按 Shift + Enter。

## 4　保存、离开与恢复

- 保存用文件菜单的 Save。退出前回到终端按 Ctrl+C，按屏幕提示确认关闭。下次重开文件后，先核对输入，再重启内核并从头运行。重启会清掉内核记住的数值，改过的代码仍需自己改回。
- 若找不到 requirements.txt，检查终端所在的文件夹，常见原因是仍在压缩包外面一层。
- 若想恢复原稿，先保留自己的文件，再从压缩包解压一份到新位置，仅取出需要恢复的练习本。
- 只运行自己理解、来源可信的代码。遇到困难可以[提交问题](https://github.com/qiyueqiu/d2m/issues/new?template=reader.md)，附系统名称、步骤和去掉私人信息后的错误末行。

可对照 [Jupyter 官方安装说明](https://jupyter.org/install)与 [JupyterLab Notebook 操作指南](https://jupyterlab.readthedocs.io/en/stable/user/notebook.html)。
