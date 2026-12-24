import Std

namespace D2M10

/- 14.10.01 · 借伞架最后一格，什么动作还能做？
容量 c 和存量 n 都是自然数。借出要求 n>0，归还要求 n<c，等待不变，一步只做一个动作。证明若 n≤c 且从 n 迁移到 m，则 m≤c。
Rack c n m 由三个构造子生成。cases step 穷尽合法证据，take 支目标是前驱有界，put 支直接交严格守卫，wait 支交旧界。未列出的动作没有证明分支。 -/
inductive Rack (c : Nat) : Nat → Nat → Prop where
  | take (n : Nat) : Rack c (n+1) n
  | put (n : Nat) (room : n < c) : Rack c n (n+1)
  | wait (n : Nat) : Rack c n n

theorem rackStep (c n m : Nat) (ok : n ≤ c) (step : Rack c n m) : m ≤ c := by
  cases step with
  | take n => omega
  | put n room => exact room
  | wait n => exact ok
#print axioms rackStep

/- 14.10.02 · 从第一天推到任意一天
容量 c，初始库存 0。每次补一本、取一本或等待，沿用本章 Rack 守卫。Reach c n 指经有限步到 n，证明所有可达库存不超过 c。
Reach.start 交零步，more 存前段可达证据及末步。induction r 给出前段的 ih，再把 ih 与末步交给 14.10.01 的 rackStep。没有假定所有自然数状态都可达。 -/
inductive Reach (c : Nat) : Nat → Prop where
  | start : Reach c 0
  | more {n m : Nat} (past : Reach c n) (last : Rack c n m) : Reach c m

theorem rackAlways (c n : Nat) (r : Reach c n) : n ≤ c := by
  induction r with
  | start => exact Nat.zero_le c
  | more past last ih => exact rackStep c _ _ ih last
#print axioms rackAlways

/- 14.10.03 · 明明没有超卖，为什么下一步证不下去？
容量 c 固定，初态 (c,0)。售票从余票移一到已售，退票反向移一，来源必须非空。证明每一步保持 r+s=c，并推出新已售不超过 c。
Trade 用四个自然数索引前后两对。cases 检查两种来源都有一张可移。omega 同时用 sum 与非负性得到合取。形式命题给保持步骤，起点和任意路径归纳按上一节纸笔接上。 -/
inductive Trade : Nat → Nat → Nat → Nat → Prop where
  | sell (r s : Nat) : Trade (r+1) s r (s+1)
  | refund (r s : Nat) : Trade r (s+1) (r+1) s

theorem tickets (c r s u v : Nat) (sum : r+s=c) (t : Trade r s u v) :
    u+v=c ∧ v≤c := by
  cases t with
  | sell r s => omega
  | refund r s => omega
#print axioms tickets

/- 14.10.04 · 两站之间还在路上的箱子算在哪边？
用自然数 a、p、b 记录仓、在途、门店箱数。一次只发生发出、收下、退回仓库中的一种，退回指在途件撤运。每次移动一箱，无丢失复制。证三项之和不变。
Move 的六个索引按旧三格、新三格排列。构造子的 +1 刻画来源非空。逐支消去增减各一，结论对任意合法初态都成立，未保证运输最终成功。 -/
inductive Move : Nat → Nat → Nat → Nat → Nat → Nat → Prop where
  | send (a p b : Nat) : Move (a+1) p b a (p+1) b
  | receive (a p b : Nat) : Move a (p+1) b a p (b+1)
  | cancel (a p b : Nat) : Move a (p+1) b (a+1) p b

theorem transit (a p b x y z : Nat) (h : Move a p b x y z) :
    x+y+z=a+p+b := by
  cases h with
  | send => omega
  | receive => omega
  | cancel => omega
#print axioms transit

/- 14.10.05 · 永远不越界，是否就一定能办完？
状态为自然数，允许保持或减少一且不低于零。初态 1。构造以自然数时间为索引的无限合法运行，始终不超过 1，却从未到 0。没有强制服务条件。
Pause 的左支是自环，右支是前态等于后态加一。交常值函数作见证，再交初态、逐步合法、界和非零。Or.inl 选等待，最后 decide 判定固定的 1≠0。形式结论展示一条反例轨迹。 -/
def Pause (x y : Nat) : Prop := y=x ∨ x=y+1

theorem forever : ∃ u : Nat → Nat, u 0 = 1 ∧ (∀ n, Pause (u n) (u (n+1))) ∧
    (∀ n, u n ≤ 1) ∧ (∀ n, u n ≠ 0) := by
  exact ⟨fun _ => 1, rfl, fun _ => Or.inl rfl,
    fun _ => Nat.le_refl 1, fun _ => (by decide : (1 : Nat) ≠ 0)⟩
#print axioms forever

end D2M10
