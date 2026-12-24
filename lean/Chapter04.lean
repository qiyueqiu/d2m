import Std

namespace D2M04

/- 14.04.01 · 最后一个座位的编号能等于座位数吗？
座位数 n 为自然数，外部票号先按整数读，只有 0 ≤ 票号 < n 才接收。给定已合法的编号 i 属于 Fin n，证明从 1 起算的排位 i.val + 1 ≤ n。声明覆盖 n=0。
i 的类型用到前面的 n。exact i.isLt 可直接填满不等式。若把 i 换成裸 Nat，必须另外提供范围证明。严格小于可换成后继不超过的这一步依赖自然数的离散性。 -/
theorem rankBound (n : Nat) (i : Fin n) : i.val + 1 ≤ n := by
  exact i.isLt
#print axioms rankBound

/- 14.04.02 · 把净重连同合格证一起交出去
每件净重是正自然数克，不计绑带，不损失。构造合并后的正重对象，并证明其读数严格大于第一件。实验还输入零，分别检查资格和算术结论。
Pack 给正重子类型取名。bundle 先交和，再用 Nat.lt_of_le_of_lt 连接非严格与严格不等式。heavier 中 change 展开底层读数。Nat.lt_add_of_pos_right 只需要 b.property，不依赖 a.property。 -/
def Pack := {x : Nat // 0 < x}

def bundle (a b : Pack) : Pack :=
  ⟨a.val + b.val, Nat.lt_of_le_of_lt (Nat.zero_le a.val)
    (Nat.lt_add_of_pos_right b.property)⟩

theorem heavier (a b : Pack) : a.val < (bundle a b).val := by
  change a.val < a.val + b.val
  exact Nat.lt_add_of_pos_right b.property
#print axioms heavier

/- 14.04.03 · 一份预约单能保证结束不早于开始吗？
同日预约以零点起的自然数分钟数 a、b 表示起止时刻，不处理跨日。结构 Slot 含开始 first、结束 last 和 first ≤ last 的证明 ok。时长按自然数减法计算。证明开始加时长还原结束。
s.ok 是同一预约单上两字段的次序证据。Nat.add_sub_of_le 在 a≤b 时给 a+(b−a)=b，直接代入。Slot 未限制一天的分钟上界，所以等式适用于任意有序自然数对，不能据此保证在营业时间内。 -/
structure Slot where
  first : Nat
  last : Nat
  ok : first ≤ last

theorem restore (s : Slot) : s.first + (s.last - s.first) = s.last := by
  exact Nat.add_sub_of_le s.ok
#print axioms restore

/- 14.04.04 · 把“能交货”读成一张可以填写的单子
I 是任意格号类型，stock 给每格自然数件数。给定含格号及正库存证明的子类型对象，证明存在有货格。只读当前快照。
p.val 交 I 的元素，p.property 的类型里恰有 stock p.val。尖括号由目标推断为 Exists 的构造。证明没有比较两个格号，也不保证最早。 -/
theorem stocked (I : Type) (stock : I → Nat)
    (p : {i : I // 0 < stock i}) : ∃ i, 0 < stock i := by
  exact ⟨p.val, p.property⟩
#print axioms stocked

/- 14.04.05 · 两种合并规则，共用一句空批次定律
类型 α 上有二元操作 ⋆ 和空值 e，满足左单位律，即对每个 x 都有 e⋆x=x。证明 e⋆(e⋆x)=x。比较自然数加法与取最大值，空值均取 0。不假定结合律、交换律或右单位律 x⋆e=x。
两次 rw 都用 r.leftId。花括号中的 α 通常由参数推断，方括号中的 r 由实例搜索补齐。@[reducible] 让 Lean 在只展开标记为可约的定义时也能看见这两份规则的内容，本身不登记实例。local instance 只在当前命名空间块余下部分登记合计。第一个 example 由 x 推出 Nat，自动选合计。第二个用 @ 显式给出 Nat 和 peakRule。 -/
class MergeRule (α : Type) where
  empty : α
  join : α → α → α
  leftId : ∀ x, join empty x = x

@[reducible] def sumRule : MergeRule Nat := ⟨0, Nat.add, Nat.zero_add⟩
@[reducible] def peakRule : MergeRule Nat := ⟨0, Nat.max, fun x => Nat.max_eq_right (Nat.zero_le x)⟩
local instance : MergeRule Nat := sumRule

theorem twoBlanks {α : Type} [r : MergeRule α] (x : α) :
    r.join r.empty (r.join r.empty x) = x := by
  rw [r.leftId, r.leftId]

example (x : Nat) : 0 + (0 + x) = x := twoBlanks x
example : Nat.max 0 (Nat.max 0 5) = 5 := @twoBlanks Nat peakRule 5
#print axioms twoBlanks

end D2M04
