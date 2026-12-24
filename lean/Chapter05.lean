import Std
-- Mathlib 开始
import Mathlib.Tactic.Ring
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.NormNum
-- Mathlib 结束

namespace D2M05

/- 14.05.01 · 从结论的形状找一条引理
自然数 a 为已占，b 为新增，c 为容量。给 a+b≤c，求 b≤c。这里把放得下作为已知，不另假设余量相减可逆。
Nat.le_add_left b a 正好让 b 在左。先看 #check 输出再用 exact。Mathlib 对照用 linarith，读线性算术，明确给 0≤a 后把两条不等式相加消去 a。比较两份 #print axioms，依赖同一公理不等于调用同一引理。 -/
#check Nat.le_add_left
#check Nat.le_add_right
theorem shelfBound (a b c : Nat) (h : a + b ≤ c) : b ≤ c := by
  exact Nat.le_trans (Nat.le_add_left b a) h
#print axioms shelfBound
-- Mathlib 开始
theorem shelfAuto (a b c : Nat) (h : a + b ≤ c) : b ≤ c := by
  linarith [Nat.zero_le a]
#print axioms shelfAuto
-- Mathlib 结束

/- 14.05.02 · 给简化器一张短名单
xs 为任意有限自然数列表。证明 ([] ++ xs) ++ [] = xs，拼接保留重复和方向。
直接版先 change，交现成引理。短名单显式列左空、右空两条，默认版交给环境。它们都是 Lean 自带能力，在导入 Mathlib 的文件里默认规则集还可能扩大。#print 可查看实际生成项。 -/
theorem trimDirect (xs : List Nat) : ([] ++ xs) ++ [] = xs := by
  change xs ++ [] = xs
  exact List.append_nil xs

theorem trimList (xs : List Nat) : ([] ++ xs) ++ [] = xs := by
  simp only [List.nil_append, List.append_nil]

theorem trimDefault (xs : List Nat) : ([] ++ xs) ++ [] = xs := by
  simp
#print axioms trimDirect
#print axioms trimList
#print axioms trimDefault

/- 14.05.03 · 用两种办法核一张整箱发票
固定无破损，核对自然数等式 23×14+6=328。只核这一单，不推断下一单也无误。
第一份交给 decide，第二份交给 norm_num。把两个定理名接在 #print 后比较证明项，再看公理清单。工具都没有读过仓库，数字从哪来仍需人核查。 -/
theorem invoice : (23 : Nat) * 14 + 6 = 328 := by
  decide
#print axioms invoice
-- Mathlib 开始
theorem invoiceNorm : (23 : Nat) * 14 + 6 = 328 := by
  norm_num
#print axioms invoiceNorm
-- Mathlib 结束

/- 14.05.04 · 一块长方板，两条切线
a、b、h 为自然数厘米，不计锯缝。证明 (a+b)h=ah+bh。零宽也算，面积为零。
直接交 Nat.add_mul，名字按左边先加再乘来找。ring 展开两边并按固定次序合并同类项。直接证明只要求相应分配律，正规化的适用范围还受工具支持的代数结构限制。 -/
theorem panels (a b h : Nat) : (a+b)*h = a*h+b*h := by
  exact Nat.add_mul a b h
#print axioms panels
-- Mathlib 开始
theorem panelsRing (a b h : Nat) : (a+b)*h = a*h+b*h := by
  ring
#print axioms panelsRing
-- Mathlib 结束

/- 14.05.05 · 把两份限额拼成一份预算证明
自然数元 a≤u，b≤v，无其他支出。证明 a+b≤u+v，再检查逆向。比较三条证明路径。
Nat.add_le_add 直接交两项证据。omega 从局部算术条件推结论。Mathlib 的 linarith only 显式限定输入为 ha、hb，两式相加即得。#print axioms 审公理，#print 审证明项，文件顶端 import 审构建依赖，三张清单不能互代。 -/
theorem pooled (a b u v : Nat) (ha : a ≤ u) (hb : b ≤ v) : a+b ≤ u+v := by
  exact Nat.add_le_add ha hb

theorem pooledOmega (a b u v : Nat) (ha : a ≤ u) (hb : b ≤ v) : a+b ≤ u+v := by
  omega
#print axioms pooled
#print axioms pooledOmega
-- Mathlib 开始
theorem pooledLin (a b u v : Nat) (ha : a ≤ u) (hb : b ≤ v) : a+b ≤ u+v := by
  linarith only [ha,hb]
#print axioms pooledLin
-- Mathlib 结束

end D2M05
