import Std

namespace D2M01

/- 14.01.01 · 计数器添一格，等号由谁来填？
任取自然数 n 件，比较 n+1 与后继 Nat.succ n。没有上限或回绕，也不扣除退件。
读 theorem 声明时，先找名字与括号内的参数，参数后的类型写出目标。by 开始逐步证明。纸上记 n 属于 Nat，待填 ⊢ n+1 = succ n，符号 ⊢ 读“要证”。rfl 读自反性，两端按定义化到同一项，余下零个目标。 -/
theorem nextCount (n : Nat) : n + 1 = Nat.succ n := by
  rfl
#print axioms nextCount

/- 14.01.02 · 拿到回执，还差哪一步才能盖章？
P 表示本票已验，Q 表示可盖章。给定同一窗口对同一张票的规则 P → Q。若再给 P 的证明，能否得到 Q？只知规则时又如何？
开始有 P、Q、f，目标 P → Q。intro h 把待交的凭据取名 h，目标缩到 Q。exact 读“恰好交付”，它检查 f h 的结论后关掉目标。 -/
theorem stamp (P Q : Prop) (f : P → Q) : P → Q := by
  intro h
  exact f h
#print axioms stamp

/- 14.01.03 · 两张单据怎样装进一个证明？
A 是清单齐，B 是已签字。收到 B ∧ A，目标 A ∧ B。实验用自然数 b、a 记录有效签字数和完整清单份数，各自大于零就算齐。缺件行只用来检查前提。
constructor 读“用构造规则”。一个合取目标裂成 A 和 B。圆点缩进各管一格，第一格用 h.2 后只剩 B，第二格用 h.1 后结束。交换后的合取可以证明，但两个合取的排列一般不按定义相等。 -/
theorem handover (A B : Prop) (h : B ∧ A) : A ∧ B := by
  constructor
  · exact h.2
  · exact h.1
#print axioms handover

/- 14.01.04 · 借来的尺子能把两次比较接起来吗？
长 a、b、c 均为非负整米，b 是同一参照。已知 a ≤ b 且 b ≤ c，要证 a ≤ c。允许相等。
Nat.le_trans 把两条同向比较接起来。apply 读“倒着用结论”，给出第一段 ab 后，Lean 由目标锁定终点 c，留下 ⊢ b ≤ c，恰有 bc。没有假定三数互异。 -/
theorem measureChain (a b c : Nat) (ab : a ≤ b) (bc : b ≤ c) : a ≤ c := by
  apply Nat.le_trans ab
  exact bc
#print axioms measureChain

/- 14.01.05 · 从一张通知到两份安排，画出剩余任务
N、O、R 分别表示收到通知、开馆、完成排班。固定两条规则 N → O 与 O → R，要证明 N → N ∧ R。凭据允许重复引用。
have o 的右边 f n 单独接受 O 的类型检查，主目标保持。constructor 以后第二支须交 R，g o 做到了。第一支重用 n，故证明没有模拟消耗一张实体票。 -/
theorem roster (N O R : Prop) (f : N → O) (g : O → R) : N → N ∧ R := by
  intro n
  have o : O := f n
  constructor
  · exact n
  · exact g o
#print axioms roster

end D2M01
