import Std
-- Mathlib 开始
import Mathlib.Analysis.Calculus.Deriv.Mul
import Mathlib.Analysis.Calculus.Deriv.Add
import Mathlib.MeasureTheory.Integral.IntervalIntegral.Basic
import Mathlib.Tactic.Ring
open Filter Topology MeasureTheory
-- Mathlib 结束

namespace D2M07

/- 14.07.01 · 把零点平移，稳定读数跟着到哪里？
u 是自然数到实数的序列，已知趋向实数 L。固定实数 c，证明加 c 后趋向 L+c。样例取 L=2、c=7，误差要求严格小于 1/4。
整数核心核对平移消去。实数版 h.add 将原极限和常数极限相加，tendsto_const_nhds 表示常数始终落在自己的每个邻域。该库引理在此直接调用，不展开滤子理论。 -/
theorem shiftGap (x l c : Int) : (x+c)-(l+c)=x-l := by
  omega
#print axioms shiftGap
-- Mathlib 开始
theorem shiftLimit (u : Nat → ℝ) (L c : ℝ)
    (h : Tendsto u atTop (𝓝 L)) :
    Tendsto (fun n => u n + c) atTop (𝓝 (L+c)) := by
  have hc : Tendsto (fun _ : Nat => c) atTop (𝓝 c) := tendsto_const_nhds
  exact h.add hc
#print axioms shiftLimit
-- Mathlib 结束

/- 14.07.02 · 镜面折回的尺子在原点会跳吗？
实数位置 x 米映到 |x| 米。证明整个实轴上连续，包括零。用整数刻度检验控制误差的不等式。
整数版用 max x (−x) 写绝对值，先证一向。实数版从 continuous_id 的恒等函数连续出发，.abs 调用连续实值函数取绝对值仍连续。纸笔给出更强的统一误差界。 -/
theorem foldHalf (x a : Int) : max x (-x) - max a (-a) ≤ max (x-a) (-(x-a)) := by
  omega
#print axioms foldHalf
-- Mathlib 开始
theorem folded : Continuous (fun x : ℝ => |x|) := by
  exact continuous_id.abs
#print axioms folded
-- Mathlib 结束

/- 14.07.03 · 正方形边长多一点，面积变化率是多少？
取实函数 f(x)=x·x，求任意实数 x 处导数。实体边长只取非负，零处只可做右侧物理解读。差商步长 h≠0。
整数核心用逐项分配证明分子展开。Mathlib 对两份恒等函数的 hasDerivAt_id 作乘积求导，所得导数 1·x+x·1，Pi.mul_def 将逐点乘法展开，simpa 将导数化成 x+x，与纸笔一致。乘积法则作为已知定理调用。 -/
theorem squareDiff (x h : Int) :
    (x+h)*(x+h)-x*x=x*h+h*x+h*h := by
  rw [Int.add_mul, Int.mul_add, Int.mul_add]
  omega
#print axioms squareDiff
-- Mathlib 开始
theorem areaRate (x : ℝ) : HasDerivAt (fun t : ℝ => t*t) (x+x) x := by
  simpa [Pi.mul_def] using (hasDerivAt_id x).mul (hasDerivAt_id x)
#print axioms areaRate
-- Mathlib 结束

/- 14.07.04 · 在积分前，先拿到可积凭据
实函数 f 在整条实轴连续，a、b 为任意有限实端点，按体积测度即直线通常长度积分。证明区间可积。样例 f(t)=2t+1 只在正时间作流量解释。
整数核心只查未乘步长的右端点之和减左端点之和等于末值减首值。实际面积和的差还需乘以步长。实数版 h.intervalIntegrable 在通常长度测度下交付可积性。它不计算积分值，也不声称每个可积函数连续。 -/
theorem ends (p q r : Int) : (q+r)-(p+q)=r-p := by
  omega
#print axioms ends
-- Mathlib 开始
theorem flowReady (f : ℝ → ℝ) (h : Continuous f) (a b : ℝ) :
    IntervalIntegrable f volume a b := by
  exact h.intervalIntegrable a b
#print axioms flowReady
-- Mathlib 结束

/- 14.07.05 · 把积分端点倒过来，会退回多少？
实常数速度 c，任意实端点 a、b。计算按通常长度的有向区间积分。正向时间的路程另记 |c|·|b−a|，不预设 c 为正。
整数核心证明两个位置读数差可提取公共速度。Mathlib 用 intervalIntegral.integral_const，库式右端是实数作用在实数上的数乘，smul_eq_mul 将它写回普通乘法。常值在有限区间可积，不需再假设 c 非零。 -/
theorem constantDelta (a b c : Int) : b*c-a*c=(b-a)*c := by
  rw [Int.sub_mul]
#print axioms constantDelta
-- Mathlib 开始
theorem belt (a b c : ℝ) : (∫ _x in a..b, c) = (b-a)*c := by
  rw [intervalIntegral.integral_const, smul_eq_mul]
#print axioms belt
-- Mathlib 结束

end D2M07
