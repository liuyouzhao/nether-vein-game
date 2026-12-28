# 战斗裁决系统（Combat Resolution）

本文依据用户确认的物理、致命一击与魔法伤害规则，以及最新 Demo 的 `strike()`、`magic()`、`damage()` 实现记录。此系统目前通过综合 Demo 验证，没有独立 HTML Demo。

## 1. 设计原则

- 战斗裁决是纯数据机制，不依赖粒子、动画或贴图的绘制。
- 武器物理伤害为随机范围，命中、闪躲、暴击依据单位属性判断。
- 非致命物理攻击按武器穿透比例减少护甲的减伤。
- 致命一击倍率为 2，武器穿透率翻倍；特殊武器可在暴击时完全无视护甲。
- 魔法有效命中不做命中率和闪躲率判定；魔法抗性决定减伤。
- “魔法全命中”仍以实际通过地图、投射物碰撞或有效 AoE 区域命中敌人为前提，不能因此穿墙或伤害区域外单位。

## 2. 输入数据

| 参数 | 含义 |
|---|---|
| PD_min, PD_max | 攻击者派生物理伤害范围 |
| HR, CR | 攻击者武器命中率、暴击率 |
| DR | 防御者闪躲率 |
| AM | 防御者护甲值 |
| MR | 防御者魔法抗性百分比 |
| P | 攻击武器穿透率 |
| IgnoreArmorOnCrit | 武器暴击是否无视护甲 |
| D_magic | 本次魔法的原始输出 |
| HP | 防御者当前生命值 |

概率、穿透率与抗性均使用 0～1 的数值，例如 22% 对应 0.22。

## 3. 物理伤害公式

普通命中：

```text
D = Random(PD_min, PD_max)
OutputDamage = D
EffectiveArmor = AM * (1 - P)
FinalDamageRaw = D - EffectiveArmor
```

致命一击命中：

```text
OutputDamage = 2 * D
EffectivePenetration = min(1, 2 * P)
EffectiveArmor = IgnoreArmorOnCrit ? 0 : AM * (1 - EffectivePenetration)
FinalDamageRaw = 2 * D - EffectiveArmor
```

暴击无视护甲属性为真时，本次 EffectiveArmor=0。正常伤害不享受这项特殊属性。穿透率翻倍时最多按 100% 计算，避免护甲变成负减伤。

原型统一的落地处理：

```text
FinalDamage = max(0, round(FinalDamageRaw))
TargetHP = max(0, TargetHP - FinalDamage)
```

用户定义了伤害核心公式，零伤害下限和取整方式为当前 Demo 采用的实现细节，可在正式设计中另行确定。

### 举例

假设本次随机伤害 D=100，敌方护甲 AM=40，武器穿透 P=20%。

| 攻击类型 | 护甲减伤 | 最终伤害 |
|---|---:|---:|
| 普通命中 | 40 × 80% = 32 | 68 |
| 暴击 | 40 × 60% = 24 | 176 |
| 暴击且无视护甲 | 0 | 200 |

## 4. 魔法伤害公式

魔法有效命中不受 HR 或 DR 影响。

```text
FinalDamageRaw = D_magic * (1 - MR)
FinalDamage = max(0, round(FinalDamageRaw))
```

例如魔法输出 100、魔法抗性 25%，最终伤害为 75。

说明：用户原始表述为“伤害-（1-魔法抗性百分比）”；最新 Demo 按百分比减伤实现为上面的乘法。具体以当前已验收原型行为记录，正式规则仍可确认该处数学表达。原型将 MR 限制为 0～1，魔法不暴击。用户尚未指定魔法暴击或负抗性机制。

## 5. 裁决流程

当前 Demo 将攻击命中率、对方闪躲率分别独立掷骰。用户确定了两种属性，尚未正式指定两个概率的组合公式。

```text
ResolvePhysical(attacker, target, weapon):
  1. 校验双方生存、阵营、攻击距离、LOS、攻击冷却。
  2. 生成随机数；若 random >= attacker.HR，返回 MISS。
  3. 生成随机数；若 random < target.DR，返回 DODGE。
  4. 生成随机数；若 random < attacker.CR，标记 CRITICAL。
  5. 从 [PD_min, PD_max] 随机取得基础伤害。
  6. 按正常或暴击公式计算输出伤害与有效护甲。
  7. 得到最终伤害，扣除 HP。
  8. 返回 HitResult；如果 HP <= 0，产生死亡事件。
```

在此原型中实际有效物理命中概率为 HR × (1-DR)，CR 仅在未被闪躲的命中后判定。

```text
ResolveMagic(caster, target, spellPower):
  1. 由技能或投射物系统完成空间合法性及敌我校验。
  2. 不进行命中、闪躲掷骰。
  3. 按 MR 比例计算最终伤害。
  4. 扣除 HP，返回结果，必要时产生死亡事件。
```

## 6. 与其他系统的边界

- Unit Data Model 提供攻击者和防御者的 DerivedStats。
- Spatial Hash 提供攻击范围内的候选对象。
- LOS 提供视线与受障碍影响的合法性验证。
- Magic Particle System 负责确定投射物首次碰撞或区域魔法有效目标。
- Combat Resolution 计算每次伤害结果，修改对应资源状态。
- 表现层消费结果：攻击动画、飘字、暴击提示、击中特效、音效；渲染帧率不应改变裁决。

推荐在移植时使用明确的数据返回值：

```text
HitResult
  attackerId, targetId
  kind: physical | magic
  outcome: miss | dodge | hit | critical
  rawDamage, effectiveArmor, finalDamage
  hpBefore, hpAfter, killed
```

在正式实现中，随机数源可由调用方传入以支持可重复测试。这是工程建议，非额外玩法规则。

## 7. Demo 专用规则（非正式公式）

- 主角剑击以附近单位和面向扇区选出多个敌人，再分别裁决；普通 NPC 采用单目标攻击。
- 火球伤害采用 MD 的 0.81 倍；暴风雪每 0.56 秒产生一次裁决，伤害为 MD 的 0.18 倍。Boss 魔法技能原始伤害 92。
- 施法消耗 MP，物理和魔法各有冷却。
- 敌人死亡后移出空间哈希；死亡事件推进关卡计数；主角死亡判定失败。
- 随从原型死亡后可在 9 秒后复归。当前综合 Demo 要求清完所有敌人才能前往出口；不把这些演示性数值和胜负条件写死在裁决模块。

## 8. 验收

- HR=0 时总是未命中；HR=100%、DR=0 时必定通过命中与闪避。
- CR 达到上限（45%）时不得被装备或 Buff 推到更高。
- 护甲为 0 时，普通物理伤害等于 D，暴击等于 2D。
- 暴击穿透率超过 50% 时，翻倍后的有效穿透应截断为 100%。
- 暴击无视护甲必须对任意护甲值生效。
- MR=0 时魔法伤害不减，MR=100% 时为 0；DR 变化不影响魔法裁决。
- 投射物或 AoE 无有效空间命中时不得产生伤害。
- HP 不低于 0，同一对象的死亡事件不得重复触发。
- 无图形界面亦可运行固定随机数测试。
