import Std
-- Mathlib 开始
import Mathlib.MeasureTheory.Integral.Bochner.Basic
import Mathlib.MeasureTheory.Measure.Typeclasses.Probability
open MeasureTheory Set
-- Mathlib 结束

namespace D2M08

/- 14.08.01 · 只看得见片区，能问到单户吗？
Ω 是所有结果，约定一族可测集合表示能识别的事件。给两个可测事件 A、B，证明交集可测。
核心证明在同一栋内两户的两项判断若分别等价，交后的判断仍等价。Mathlib 版 hA.inter hB 调用上述交集封闭性。全程无需概率值。 -/
theorem block (P Q R S : Prop) (h : P ↔ Q) (k : R ↔ S) :
    (P ∧ R) ↔ (Q ∧ S) := by
  exact ⟨fun t => ⟨h.mp t.1,k.mp t.2⟩,fun t => ⟨h.mpr t.1,k.mpr t.2⟩⟩
#print axioms block
-- Mathlib 开始
theorem observable {Ω : Type} [MeasurableSpace Ω] (A B : Set Ω)
    (hA : MeasurableSet A) (hB : MeasurableSet B) : MeasurableSet (A ∩ B) := by
  exact hA.inter hB
#print axioms observable
-- Mathlib 结束

/- 14.08.02 · 不相交的两段客流怎样合账？
Ω 带可测结构和测度 μ。A、B 是其子集，B 可测，两者不相交。证 μ(A∪B)=μ(A)+μ(B)。例中 μ 为人数，按人去重。
核心按单个人的两位布尔记录证明互斥时并的指示数等于两数之和。Mathlib 的 measure_union 先收不交证据再收右集可测证据，正好对应分割两步。这里没有使用有限总量。 -/
def tick (p : Bool) : Nat := if p then 1 else 0

theorem visits (p q : Bool) (h : (p && q) = false) :
    tick (p || q) = tick p + tick q := by
  cases p
  · cases q
    · rfl
    · rfl
  · cases q
    · rfl
    · contradiction
#print axioms visits
-- Mathlib 开始
theorem separate {Ω : Type} [MeasurableSpace Ω] (μ : Measure Ω) (A B : Set Ω)
    (d : Disjoint A B) (hB : MeasurableSet B) : μ (A ∪ B) = μ A + μ B := by
  exact measure_union d hB
#print axioms separate
-- Mathlib 结束

/- 14.08.03 · 把没赶上的概率从哪儿减掉？
μ 为 Ω 上概率测度，A 是可测的赶上事件。证明 μ(Aᶜ)=1−μ(A)。样例后面三格赶上，权重归一化，五种情形互斥且穷尽。
自然数核心把总次数扣去成功数。Mathlib 的 measure_compl 需要可测性和非无穷证明，measure_ne_top 来自概率测度的有限性，再用 measure_univ 将总量化为 1。 -/
theorem restCount (hit miss : Nat) : hit + miss - hit = miss := by
  omega
#print axioms restCount
-- Mathlib 开始
theorem missed {Ω : Type} [MeasurableSpace Ω] (μ : Measure Ω) [IsProbabilityMeasure μ]
    (A : Set Ω) (h : MeasurableSet A) : μ (Aᶜ) = 1 - μ A := by
  rw [measure_compl h (measure_ne_top μ A), measure_univ]
#print axioms missed
-- Mathlib 结束

/- 14.08.04 · 两项费用可否先各自平均？
μ 为测度，f、g 为同一 Ω 上实值可积函数。证明和的积分等于积分之和。作期望解释时另取概率测度，允许任意相关。
整数核心核对带公共权重的单行分配。Mathlib 的 integral_add hf hg 明确取两份可积证据。Mathlib 给不可积的实值函数约定积分值为零，写得出式子不能替代这些条件。 -/
theorem weightedRow (w a b : Int) : w*(a+b)=w*a+w*b := by
  exact Int.mul_add w a b
#print axioms weightedRow
-- Mathlib 开始
theorem costSplit {Ω : Type} [MeasurableSpace Ω] (μ : Measure Ω) (f g : Ω → ℝ)
    (hf : Integrable f μ) (hg : Integrable g μ) :
    (∫ x, f x + g x ∂μ) = (∫ x, f x ∂μ) + (∫ x, g x ∂μ) := by
  exact integral_add hf hg
#print axioms costSplit
-- Mathlib 结束

/- 14.08.05 · 一处坏点会改变整段平均吗？
在测度 μ 下实值函数 f、g 几乎处处相等，证明两积分相等。样例用单位区间长度测度，还对比等权离散采样。解释平均时假定可积且总质量为 1。
核心证明某项权重为零时任意改值不改变带权和。Mathlib 的 integral_congr_ae 直接接受几乎处处相等证据 h，无需另交逐点相等。样例中单点零测的论证在纸上给出。 -/
theorem zeroWeight (a b r : Int) : 0*a+r=0*b+r := by
  rw [Int.zero_mul, Int.zero_mul]
#print axioms zeroWeight
-- Mathlib 开始
theorem sameAverage {Ω : Type} [MeasurableSpace Ω] (μ : Measure Ω) (f g : Ω → ℝ)
    (h : f =ᵐ[μ] g) : (∫ x, f x ∂μ) = ∫ x, g x ∂μ := by
  exact integral_congr_ae h
#print axioms sameAverage
-- Mathlib 结束

end D2M08
