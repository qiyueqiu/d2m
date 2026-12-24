import Std

namespace D2M09

/- 14.09.01 · 空队列和编号零，怎样分得开？
队列是有限自然数列表。takeFront 返回可选的编号和余队。证明成功得到 (x,ys) 当且仅当原队正是 x :: ys。没有并发插队。
两条方程没有递归，调用一步停止。cases 分原队，simp 展开 takeFront 并用不同构造子不相等、同构造子逐字段相等的规则。契约同时防止错号和悄悄丢人。 -/
def takeFront : List Nat → Option (Nat × List Nat)
  | [] => none
  | a :: rest => some (a,rest)

theorem frontSpec (xs : List Nat) (x : Nat) (ys : List Nat) :
    takeFront xs = some (x,ys) ↔ xs = x :: ys := by
  cases xs with
  | nil => simp [takeFront]
  | cons a rest => simp [takeFront]
#print axioms frontSpec

/- 14.09.02 · 只保留达标件，怎样证明既不混入也不漏掉？
有限自然数表 xs 与自然数门槛 k。保留 x≥k 的项。证明任意 v 在输出中出现当且仅当它在输入中出现且 v≥k。
List.mem_filter 将成员条件拆成原表成员和布尔条件为真。decide 把 k≤x 变成布尔值，simp 又把等于 true 译回命题。本节依赖库筛选实现的契约，不额外声明保序。 -/
def keep (k : Nat) (xs : List Nat) := xs.filter (fun x => decide (k ≤ x))

theorem kept (k v : Nat) (xs : List Nat) :
    v ∈ keep k xs ↔ v ∈ xs ∧ k ≤ v := by
  simp [keep, List.mem_filter]
#print axioms kept

/- 14.09.03 · 扫描条码时，计数为何要从尾部回来？
有限列表 xs 中每项一个自然数编号，固定 k。定义 hits 每次查看一张，证明返回次数不超过列表长度。每次命中加一，重复标签照计。
induction 让 ih 专管尾表。simp only 展开 hits 和长度，split 按相等测试分支，omega 接收 ih 处理两个线性不等式。终止由定义的结构递归另行检查。 -/
def hits (k : Nat) : List Nat → Nat
  | [] => 0
  | x :: xs => if x = k then hits k xs + 1 else hits k xs

theorem hitsBound (k : Nat) (xs : List Nat) : hits k xs ≤ xs.length := by
  induction xs with
  | nil => exact Nat.le_refl 0
  | cons x xs ih =>
    simp only [hits, List.length_cons]
    split
    · omega
    · omega
#print axioms hitsBound

/- 14.09.04 · 合并扫描结果，怎样排除跨批漏记？
用同章 hits 统计指定 k 出现的次数，两段 xs、ys 是按位置切开的有限表，无重叠、无漏位。证明整段计数等于两段之和。
nil 分支用零加法。cons 分支展开拼接和 hits，split 后用归纳等式代换尾表。命中支还需把加一从总和外移到左段，交给 omega。函数定义在 14.09.03。 -/
theorem hitJoin (k : Nat) (xs ys : List Nat) :
    hits k (xs ++ ys) = hits k xs + hits k ys := by
  induction xs with
  | nil => exact (Nat.zero_add (hits k ys)).symm
  | cons x xs ih =>
    simp only [List.cons_append, hits, ih]
    split
    · omega
    · omega
#print axioms hitJoin

/- 14.09.05 · 反复装满三件，最后一箱会剩几件？
n 为自然数件数。leftover 在 n≥3 时递归到 n−3，否则返回 n。证明结果小于 3，且存在自然数 q 使 n=3q+结果。
decreasing_by 中 omega 只证递归调用变小。Nat.strongRecOn 提供所有更小输入的结论。展开一次后 split，递归支取出界和商，交回 q+1，停止支交 0。这两阶段分别负责停止与返回值。 -/
def leftover (n : Nat) : Nat :=
  if 3 ≤ n then leftover (n-3) else n
termination_by n
decreasing_by omega

theorem boxes (n : Nat) : leftover n < 3 ∧ ∃ q : Nat, n = 3*q + leftover n := by
  induction n using Nat.strongRecOn with
  | ind n ih =>
    rw [leftover]
    split
    · rename_i h
      obtain ⟨small,q,e⟩ := ih (n-3) (by omega)
      exact ⟨small,q+1,by omega⟩
    · exact ⟨by omega,0,by omega⟩
#print axioms boxes

end D2M09
