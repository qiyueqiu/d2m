import Std

namespace D2M03

/- 14.03.01 · 工作坊的三种票，怎样让价目表没有漏行？
一张票恰选一种工位。费用 fee 以自然数元计，手台 hand 收 0，压台 press 收 4，切台 cut 收 7，无附加费。证明任意单票最多 7 元。预算上限可调，价目表固定。
def 引入函数。fee 的三行按构造子匹配，点号省略 Ticket 前缀。cases t 将任意票分成三种具体情况。decide 在每支算出可判定的自然数比较并给出证明。 -/
inductive Ticket where
  | hand | press | cut

def fee : Ticket → Nat
  | .hand => 0
  | .press => 4
  | .cut => 7

theorem feeBound (t : Ticket) : fee t ≤ 7 := by
  cases t with
  | hand => decide
  | press => decide
  | cut => decide
#print axioms feeBound

/- 14.03.02 · 给一列抽屉逐个数把手
有限列表 xs 从左到右存各抽屉能放的件数，每项为自然数，各配一个把手。“空抽屉”在此指容量为 0 的一个槽位。用 pulls 计把手，证明在任意列表前添一个这样的槽位会多一个把手。
下划线表示不需要这个头的值。Lean 检查递归调用只取结构中更小的 rest。定理只展开最外层就能 rfl，不必知道尾巴多长。 -/
def pulls : List Nat → Nat
  | [] => 0
  | _ :: rest => pulls rest + 1

theorem emptyDrawer (xs : List Nat) : pulls (0 :: xs) = pulls xs + 1 := by
  rfl
#print axioms emptyDrawer

theorem pullsLength (xs : List Nat) : pulls xs = xs.length := by
  induction xs with
  | nil => rfl
  | cons x xs ih =>
    change pulls xs + 1 = xs.length + 1
    rw [ih]
#print axioms pullsLength

/- 14.03.03 · 两盘零件合并，计数器从哪里续？
xs、ys 是有限列表，逐槽记录自然数件数，允许空盘。计槽规则为 pulls [] = 0，pulls (x :: xs) = pulls xs + 1。证明 pulls (xs ++ ys) = pulls xs + pulls ys，零件数为 0 的槽也保留。
nil 支用 Nat.zero_add，.symm 把等式掉头，得到 pulls ys = 0 + pulls ys。cons 支内 xs 已指尾表 t，原左盘为 x :: xs。change 只把目标换成按定义相同的展开式。rw 先用尾表假设 ih，再用 Nat.add_right_comm 交换末两项。 -/
theorem joinCount (xs ys : List Nat) : pulls (xs ++ ys) = pulls xs + pulls ys := by
  induction xs with
  | nil => exact (Nat.zero_add (pulls ys)).symm
  | cons x xs ih =>
    change pulls (xs ++ ys) + 1 = pulls xs + 1 + pulls ys
    rw [ih, Nat.add_right_comm]
#print axioms joinCount

/- 14.03.04 · 折叠目录有多少个末端？
有限树只有单叶 tip 或两个子树组成的 fork。叶数 leaves 只数无孩子的节点，分叉数 forks 只数有两个孩子的节点。证明 leaves = forks + 1。
递归方程在左右都调用自身，归纳就有 ihl、ihr 两份。simp only 只展开指定方程及两条假设。omega 在这里处理剩下的自然数线性等式，不负责猜树结构。 -/
inductive Tree where
  | tip
  | fork (l r : Tree)

def leaves : Tree → Nat
  | .tip => 1
  | .fork l r => leaves l + leaves r

def forks : Tree → Nat
  | .tip => 0
  | .fork l r => forks l + forks r + 1

theorem leafLaw (t : Tree) : leaves t = forks t + 1 := by
  induction t with
  | tip => rfl
  | fork l r ihl ihr =>
    simp only [leaves, forks, ihl, ihr]
    omega
#print axioms leafLaw

/- 14.03.05 · 从任意起点续打页号
n 是待印页数，s 是下一可用页号，均为自然数。runPages 每印一页将余量减一、起号加一，余量为零时返回屏幕号。证明返回 s+n，无跳号或上限。
zero 支按定义结束。succ 支先展开一层，用 ih (s+1) 而非 ih s，omega 收尾。删除推广后 ih 只管原来的 s，不能再接收参数。 -/
def runPages : Nat → Nat → Nat
  | 0, s => s
  | n+1, s => runPages n (s+1)

theorem pageLaw (n s : Nat) : runPages n s = s + n := by
  induction n generalizing s with
  | zero => rfl
  | succ n ih =>
    rw [runPages, ih (s+1)]
    omega
#print axioms pageLaw

end D2M03
