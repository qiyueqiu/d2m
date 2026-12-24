import Std
-- Mathlib 开始
import Mathlib.Tactic.Ring
import Mathlib.LinearAlgebra.FiniteDimensional.Basic
-- Mathlib 结束

namespace D2M06

/- 14.06.01 · 两只探头都显示零，输入就静止了吗？
矩阵两行为 [1,2]、[2,4]，乘列向量 (x,y)，正向取右，单位毫米，精确无偏移。先用整数，再用任意域 K，刻画所有输出为零的输入。
整数版用 omega 核对两条等式与单一条件等价。域版把常数解释在 K 中，正向只取第一排，用 eq_neg_iff_add_eq_zero.mpr 解出 x。反向代入再 ring，不需除以 2。此处按行写矩阵方程，还未把矩阵封装成映射。 -/
theorem blindInt (x y : Int) : (x+2*y=0 ∧ 2*x+4*y=0) ↔ x = -(2*y) := by
  omega
#print axioms blindInt
-- Mathlib 开始
theorem blindField {K : Type} [Field K] (x y : K) :
    (x+2*y=0 ∧ 2*x+4*y=0) ↔ x = -(2*y) := by
  constructor
  · intro h
    exact eq_neg_iff_add_eq_zero.mpr h.1
  · intro h
    rw [h]
    constructor
    · ring
    · ring
#print axioms blindField
-- Mathlib 结束

/- 14.06.02 · 只会保加法，能推出零点对齐吗？
设测量 F 保加法。整数版给 f 对任意整数保加，推广版取域 K 上向量空间 V、W 和线性映射 F。求零向量的像。精确等式，不考虑噪声。
整数版 h 0 0 取出关键实例，omega 完成消去。Mathlib 用 map_zero，它封装了保零事实。给线性结构方便后续复用，纸笔已指出可削弱的部分。 -/
theorem zeroInt (f : Int → Int) (h : ∀ x y, f (x+y) = f x + f y) : f 0 = 0 := by
  have e : f 0 = f 0 + f 0 := h 0 0
  omega
#print axioms zeroInt
-- Mathlib 开始
theorem zeroLinear {K V W : Type} [Field K] [AddCommGroup V] [Module K V]
    [AddCommGroup W] [Module K W] (F : V →ₗ[K] W) : F 0 = 0 := by
  exact map_zero F
#print axioms zeroLinear
-- Mathlib 结束

/- 14.06.03 · 两次隐形移动叠起来还隐形吗？
特例 D(x,y)=x−y，整数坐标。一般取域 K 上空间 V、W，F 为线性映射，u、v 在核中。证 u+v 也在核中。不要求 u、v 同向。
整数版用 omega 验等式。一般版用 LinearMap.mem_ker.mp 把成员证据转成等式，mpr 反向建立成员目标。rw 的 map_add 先拆像，最后 zero_add 消零。 -/
theorem drift (a b c d : Int) (ha : a-b=0) (hc : c-d=0) :
    (a+c)-(b+d)=0 := by
  omega
#print axioms drift
-- Mathlib 开始
theorem kerPlus {K V W : Type} [Field K] [AddCommGroup V] [Module K V]
    [AddCommGroup W] [Module K W] (F : V →ₗ[K] W) (u v : V)
    (hu : u ∈ LinearMap.ker F) (hv : v ∈ LinearMap.ker F) :
    u+v ∈ LinearMap.ker F := by
  apply LinearMap.mem_ker.mpr
  rw [map_add, LinearMap.mem_ker.mp hu, LinearMap.mem_ker.mp hv, zero_add]
#print axioms kerPlus
-- Mathlib 结束

/- 14.06.04 · 把一条零读数方向拉长
特例在整数坐标核对负三倍。一般取 K 域上的 V、W，线性 F 与核中 u、v，任取 K 的 a、b，证明 au+bv 在核里。没有长度限制或饱和。
负三倍的整数算术为第一份证明。第二份把 ker F 取作 S，S.smul_mem a hu 给每个倍数的成员证据，再交 S.add_mem。封闭性质来自 Mathlib 的子模结构，未在此重新构建整个结构。 -/
theorem reverseScale (x y : Int) (h : x+3*y=0) : (-3*x)+3*(-3*y)=0 := by
  omega
#print axioms reverseScale
-- Mathlib 开始
theorem kerMix {K V W : Type} [Field K] [AddCommGroup V] [Module K V]
    [AddCommGroup W] [Module K W] (F : V →ₗ[K] W) (a b : K) (u v : V)
    (hu : u ∈ LinearMap.ker F) (hv : v ∈ LinearMap.ker F) :
    a • u + b • v ∈ LinearMap.ker F := by
  let S := LinearMap.ker F
  exact S.add_mem (S.smul_mem a hu) (S.smul_mem b hv)
#print axioms kerMix
-- Mathlib 结束

/- 14.06.05 · 读数相同能定位到哪里？
先按整数克做有符号差，再设 F 为域 K 上 V 到 W 的任意线性映射。证明 F u=F v 当且仅当 u−v 属于核，并考察何时能唯一辨认。
整数版检查两托盘差。一般版 rw 先展开右侧的成员条件，再用 map_sub 和 sub_eq_zero 得同一句等式。单射推论这里给纸笔证明，形式声明止于差的判据。 -/
theorem totalEq (a b c d : Int) : a+b=c+d ↔ (a-c)+(b-d)=0 := by
  omega
#print axioms totalEq
-- Mathlib 开始
theorem sameImage {K V W : Type} [Field K] [AddCommGroup V] [Module K V]
    [AddCommGroup W] [Module K W] (F : V →ₗ[K] W) (u v : V) :
    F u = F v ↔ u-v ∈ LinearMap.ker F := by
  rw [LinearMap.mem_ker, map_sub, sub_eq_zero]
#print axioms sameImage
-- Mathlib 结束

end D2M06
