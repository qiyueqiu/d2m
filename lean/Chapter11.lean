import Lean

namespace D2M11

/- 14.11.01 · 把常用的一步做成自己的策略
自然数 a、b、k 满足 a+k=b+k，求 a=b。设计一条只接受相应等式证据的短策略。教学候选均为手写，用来模拟审校流程。
宏模式中 h 接收一段 term 即项的语法。反引号括住要生成的策略，$h 把收到的语法放回。展开得到 exact Nat.add_right_cancel e。类型检查确认共用 k，内核只接受最终证明项。宏要先于定理声明。 -/
macro "cancelTail " h:term : tactic =>
  `(tactic| exact Nat.add_right_cancel $h)

theorem meters (a b k : Nat) (e : a+k=b+k) : a=b := by
  cancelTail e
#print axioms meters

/- 14.11.02 · 让策略先读一遍目标
自然数公里 a、b，证明 a+b=b+a。自写观察策略，要求只报告当前目标，不消去任何证明义务。
open 引入 Lean 策略名字，do 顺序执行。先取目标再 logInfo 输出，peekSum 前后仍欠同一等式。exact Nat.add_comm a b 才结束。若只留打印行，文件会报告未完成目标。 -/
open Lean Elab Tactic
elab "peekSum" : tactic => do
  let target ← getMainTarget
  logInfo m!"待证 {target}"

theorem reverseWalk (a b : Nat) : a+b=b+a := by
  peekSum
  exact Nat.add_comm a b
#print axioms reverseWalk

/- 14.11.03 · 候选证明偷偷加了哪条条件？
目标对任意自然数 n 存在自然数 k 使 10k>n。k 是十件一组的组数，不要求给最近的整十批号。候选把 n≤99 放进参数。比较两个陈述能否互相用于调用，审查手写的候选示例，不依赖工具生成记录。
#check 显示 limited 的参数。limited 交固定组数 10，omega 用上界完成比较。fresh 的见证依赖 n，omega 化简后只用自然数非负性。两份都能编译，只有后一份保留原始范围。 -/
theorem limited (n : Nat) (small : n ≤ 99) : ∃ k : Nat, n < 10*k := by
  exact ⟨10, by omega⟩
#check limited

theorem fresh (n : Nat) : ∃ k : Nat, n < 10*k := by
  exact ⟨n+1, by omega⟩
#print axioms limited
#print axioms fresh

/- 14.11.04 · 一条短证明借了哪些结论？
对自然数 a≤b、b≤c、c≤d 证明 a≤d。自己封装前两段，比较调用链和公理依赖。所有界都针对同一个次序。
bridge 只调用 Nat.le_trans。through 再用一次传递性，内层交 bridge 的结果。#print through 可见调用，公理报告可为空。若改用 omega，数学签名不变，生成项及公理依赖需重新检查。 -/
theorem bridge {a b c : Nat} (ab : a≤b) (bc : b≤c) : a≤c :=
  Nat.le_trans ab bc

theorem through {a b c d : Nat} (ab : a≤b) (bc : b≤c) (cd : c≤d) : a≤d :=
  Nat.le_trans (bridge ab bc) cd
#print through
#print axioms bridge
#print axioms through

/- 14.11.05 · 策略失败以后，先修题还是先修证明？
自然数加法按右参数递归。审查 0+n=n，并比较错误加强 1+n=n。留下可重复的失败检验与成功证明。
先用 fail_if_success rfl 查默认策略确实关不掉一般目标。随后 induction 展开零支，后继支用 congrArg Nat.succ ih，即对相等两边取后继。第二份定理保存具体反例，避免通过改变目标掩饰失败。 -/
theorem leftBlank (n : Nat) : 0+n=n := by
  fail_if_success rfl
  induction n with
  | zero => rfl
  | succ n ih => exact congrArg Nat.succ ih

theorem rejected : ¬ (∀ n : Nat, 1+n=n) := by
  intro h
  exact Nat.one_ne_zero (h 0)
#print axioms leftBlank
#print axioms rejected

end D2M11
