import Std

namespace D2M02

/- 14.02.01 · 给两次称重扣掉同一个空盘
同一空盘重 t 克，糖和粉净重分别为 a、b 克，均为自然数。精确读数满足 t+a=b+t，能否断定 a=b？实验另设粗读数为总克数除以 10 后向下取整。
at h 指定只改假设 h。Nat.add_comm t b 默认从 t+b 到 b+t，这里反过来匹配。Nat.add_left_cancel 接收整理后的 h 就给出目标。 -/
theorem tare (t a b : Nat) (h : t + a = b + t) : a = b := by
  rw [← Nat.add_comm t b] at h
  exact Nat.add_left_cancel h
#print axioms tare

/- 14.02.02 · 走两条路都能到，证明要走几遍？
N、E 表示同一来客分别可进北门、东门，H 表示可沿无台阶通道到展厅。已知 N → H、E → H，证明 (N ∨ E) → H，允许两门都能进。实验只设这两条通道，北线一直通，东线可断开。
inl 和 inr 对应左右两种来源。cases 后两支各要证 H，n 只在左支，e 只在右支。即使两门都可用，证明也必须能处理只交其中一份凭据的情况。 -/
theorem gate (N E H : Prop) (north : N → H) (east : E → H) (h : N ∨ E) : H := by
  cases h with
  | inl n => exact north n
  | inr e => exact east e
#print axioms gate

/- 14.02.03 · 每一卷都能加一圈，有统一的长度吗？
理想供应无上限，订单 n 和成品 m 均以自然数厘米计。比较 ∀ n, ∃ m, n < m 与 ∃ m, ∀ n, n < m。另试只接受 0 到 top 厘米的订单，成品长度仍不限。
intro n 固定任意订单，留下存在目标。尖括号先交见证 n+1，再交 Nat.lt_succ_self n 证明 n < n+1。若要先给统一长度，这时订单 n 还不可用。 -/
theorem extra : ∀ n : Nat, ∃ m : Nat, n < m := by
  intro n
  exact ⟨n + 1, Nat.lt_succ_self n⟩
#print axioms extra

theorem noUniversal : ¬ (∃ m : Nat, ∀ n : Nat, n < m) := by
  intro h
  cases h with
  | intro m bound => exact Nat.lt_irrefl m (bound m)
#print axioms noUniversal

/- 14.02.04 · 没收到回信，能排除哪一类申请？
同一申请在第 0 天登记成功记作 P，至第 1 天截止时已收到该申请的回信记作 Q。假设登记成功就保证按时送达，且已可靠核实未收到。给定 P → Q 与 ¬Q，求 ¬P。
intro p 打开否定，目标变 False。apply missing 后只差 Q，rule p 交付。反向由 ¬P 求 ¬Q 则没有把 Q 变成 P 的工具。 -/
theorem noRecord (P Q : Prop) (rule : P → Q) (missing : ¬Q) : ¬P := by
  intro p
  apply missing
  exact rule p
#print axioms noRecord

/- 14.02.05 · 把逐件承诺装回一张总单
I 为箱号类型，可为空。W i 和 T i 分别表示第 i 箱已称重和已贴签。证明 (∀ i, W i ∧ T i) ↔ (∀ i, W i) ∧ (∀ i, T i)，即逐箱两项齐与两项各自全齐等价。
第一层 constructor 拆等价。正向的 fun i => 读“给我 i 就交出后式”，构造两份全称证明。反向 intro h i 后只剩一个合取目标 W i ∧ T i，须提供同一箱的两份证据。 -/
theorem columns (I : Type) (W T : I → Prop) :
    (∀ i, W i ∧ T i) ↔ (∀ i, W i) ∧ (∀ i, T i) := by
  constructor
  · intro h
    exact ⟨fun i => (h i).1, fun i => (h i).2⟩
  · intro h i
    exact ⟨h.1 i, h.2 i⟩
#print axioms columns

end D2M02
