import Std

namespace D2M12

/- 14.12.01 · 把短文中的“投影”拆成可检查的条件
教学短文《一次投影，两份读数》是本章自拟的复现对象。原命题为“向量空间上满足 P²=P 的线性自映射使每个 x 唯一写成像中 u 与核中 v 的和”。本节只取集合 V 上自映射 P 和对所有 x 的 P(P x)=P x，证 y 在像中当且仅当 P y=y。
fixedImage 的 h 是逐点幂等律。正向 obtain 取原像并用 rfl 代换 y，交 h x。反向连 h 都不需要，只把固定点等式当作见证的证据。后续文件内引用这条引理。 -/
theorem fixedImage {V : Type} (P : V → V) (h : ∀ x, P (P x) = P x) (y : V) :
    (∃ x, P x = y) ↔ P y = y := by
  constructor
  · intro hy
    obtain ⟨x,rfl⟩ := hy
    exact h x
  · intro hy
    exact ⟨y,hy⟩
#print axioms fixedImage

/- 14.12.02 · 把残差送进核，究竟用了哪条线性律？
沿用短文。本节把 V 上的 P、零 o、相加 plus、相减 minus 及实际要用的等式打包成 Split。证明任意 x 的残差 x−P x 映到 o。核定义为映到 o 的元素。样例在有符号整数对上计算。
结构字段的名字在后面的类型里直接可用。S.minus x (S.P x) 把括号写全，避免交换次序。rw 的三次改写按纸笔顺序，先展开保减，再按幂等合并，最后自减归零。 -/
structure Split (V : Type) where
  P : V → V
  o : V
  plus : V → V → V
  minus : V → V → V
  idem : ∀ x, P (P x) = P x
  mapPlus : ∀ x y, P (plus x y) = plus (P x) (P y)
  mapMinus : ∀ x y, P (minus x y) = minus (P x) (P y)
  self : ∀ x, minus x x = o
  back : ∀ x u, plus u (minus x u) = x
  undo : ∀ u v, minus (plus u v) u = v
  addZero : ∀ u, plus u o = u

theorem residual {V : Type} (S : Split V) (x : V) :
    S.P (S.minus x (S.P x)) = S.o := by
  rw [S.mapMinus, S.idem, S.self]
#print axioms residual

/- 14.12.03 · 从能写出来，到只能这样写
固定 14.12.02 的 Split 结构 S。PairOK x u v 要求 u 在 P 的像内、v 在核内、u+v=x。证明任何合格拆分必有 u=P x 且 v=x−P x。本节暂不负责构造合格拆分。
PairOK 里合取向右结合。取出 hu、hv、e 后用 calc 分行连接等式。congrArg 把同一个函数施于等式两端。最后先用 ← first 把 P x 写回 u，再用 ← e 把 x 展开，undo 收尾。 -/
def PairOK {V : Type} (S : Split V) (x u v : V) : Prop :=
  (∃ y, S.P y = u) ∧ S.P v = S.o ∧ S.plus u v = x

theorem forced {V : Type} (S : Split V) (x u v : V) (h : PairOK S x u v) :
    u = S.P x ∧ v = S.minus x (S.P x) := by
  obtain ⟨hu,hv,e⟩ := h
  have fixed := (fixedImage S.P S.idem u).mp hu
  have first : u = S.P x := by
    calc
      u = S.plus (S.P u) (S.P v) := by rw [fixed, hv, S.addZero]
      _ = S.P (S.plus u v) := (S.mapPlus u v).symm
      _ = S.P x := congrArg S.P e
  constructor
  · exact first
  · rw [← first, ← e, S.undo]
#print axioms forced

/- 14.12.04 · 把存在和唯一装进同一句定理
沿用 Split 与 PairOK。对每个 x 证明存在唯一一对 p 满足 PairOK S x p.1 p.2。第一分量在像，第二分量在核，两者和为 x。唯一性针对有序对，不针对原像见证。
refine 先交候选并分出合格和唯一两支。合格支三项依次对齐定义，唯一支在任意 q 上使用 forced。依赖图为 residual → 存在，fixedImage → forced → 唯一，两支汇入 decomposition。Lean 中间的问号是待填子目标，下面圆点全部关闭。 -/
theorem decomposition {V : Type} (S : Split V) (x : V) :
    ∃ p : V × V, PairOK S x p.1 p.2 ∧
      ∀ q : V × V, PairOK S x q.1 q.2 → q = p := by
  refine ⟨(S.P x, S.minus x (S.P x)), ?_, ?_⟩
  · exact ⟨⟨x,rfl⟩, residual S x, S.back x (S.P x)⟩
  · intro q hq
    have e := forced S x q.1 q.2 hq
    exact Prod.ext e.1 e.2
#print axioms decomposition

/- 14.12.05 · 另起进程，复现一份具体的投影结论
复现对象为本章自拟短文。令 V 为整数对，P(a,b)=(a+b,0)，加减逐项，零为 (0,0)。实例化 Split，证明每对都有唯一合格拆分。整数对是加法群实例，本例不把整数当成域。
ledger 逐一实现七条等式，Prod.ext 拆坐标，整数 omega 验算。replay 只调用 decomposition。
构建记录用 Lean 4.31.0、import Std、单文件 Chapter12，按下方命令另起进程。核对 fixedImage、residual、forced、decomposition、replay 五个声明，记录退出状态和公理清单。此链不需要 Mathlib。未构建从 Mathlib 任意线性映射到 Split 的自动转换，未声称复现外部论文或形式验证 Python。 -/
def ledger : Split (Int × Int) where
  P x := (x.1+x.2,0)
  o := (0,0)
  plus x y := (x.1+y.1,x.2+y.2)
  minus x y := (x.1-y.1,x.2-y.2)
  idem := by
    intro x
    apply Prod.ext
    · exact Int.add_zero _
    · rfl
  mapPlus := by
    intro x y
    apply Prod.ext
    · change x.1+y.1+(x.2+y.2)=x.1+x.2+(y.1+y.2)
      omega
    · rfl
  mapMinus := by
    intro x y
    apply Prod.ext
    · change x.1-y.1+(x.2-y.2)=x.1+x.2-(y.1+y.2)
      omega
    · rfl
  self := by
    intro x
    exact Prod.ext (Int.sub_self x.1) (Int.sub_self x.2)
  back := by
    intro x u
    exact Prod.ext (show u.1+(x.1-u.1)=x.1 by omega)
      (show u.2+(x.2-u.2)=x.2 by omega)
  undo := by
    intro u v
    exact Prod.ext (show u.1+v.1-u.1=v.1 by omega)
      (show u.2+v.2-u.2=v.2 by omega)
  addZero := by
    intro u
    exact Prod.ext (Int.add_zero u.1) (Int.add_zero u.2)

theorem replay (x : Int × Int) :
    ∃ p : (Int × Int) × (Int × Int), PairOK ledger x p.1 p.2 ∧
      ∀ q : (Int × Int) × (Int × Int), PairOK ledger x q.1 q.2 → q = p := by
  exact decomposition ledger x
#print axioms replay

end D2M12
