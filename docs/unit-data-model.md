# 游戏单位数据模型（Unit Data Model）

本文依据用户定义的单机 RPG 属性系统，以及最新综合 Demo 中的 `derive()`、`spawn()` 和 `control()` 整理。此系统没有独立 HTML Demo。凡未正式确定的公式，明确标记为原型参数，后续可独立调整。

## 1. 核心原则

- 游戏为单机游戏，单位的属性计算不需要网络同步。
- 内在属性仅有力量（STR）、敏捷（DEX）、智力（INT）。
- 外在属性由内在属性、武器、装备以及 Buff / Debuff 共同决定。
- 满级为 60 级，每级 3 点属性点，按用户设定的属性预算，DEX 达到 180 时三个概率属性的基础值达到上限。
- 武器分别拥有伤害与挥舞速度的属性成长权重，不同武器可以采用不同的 STR/DEX/INT 配比。
- 数据模型与渲染、移动、战斗表现分离。

## 2. 属性依赖关系

符号：+ 表示正相关，~ 表示反相关，- 表示无直接关系，W 表示取决于武器的权重或配置。

| 外在属性 | STR | DEX | INT | 武器 | 装备 E | 状态 B | 当前负重 |
|---|---|---|---|---|---|---|---|
| HP 生命上限 | + | - | - | - | + | + | - |
| MP 法力上限 | - | - | + | - | + | + | - |
| SP 耐力上限 | + | - | - | - | + | + | - |
| PD 物理伤害 | W | W | W | W | + | + | - |
| MD 魔法伤害 | - | - | + | - | + | + | - |
| MR 魔法抗性 | - | - | - | - | + | + | - |
| AM 护甲 | - | - | - | - | + | + | - |
| DR 闪躲率 | - | + | - | - | + | + | ~ |
| HR 武器命中率 | - | + | - | - | + | + | - |
| CR 暴击率 | - | + | - | - | + | + | - |
| ENC 负重容量 | + | - | - | - | + | + | - |
| RunSpeed 跑步速度 | + | + | - | - | - | - | ~ |
| AttackSpeed 挥舞速度 | W | W | W | W | - | - | - |

最后两项的具体数值关系尚未由用户正式定案。装备与状态也可以通过增加实际重量或负重容量间接影响跑速与闪躲。

## 3. 已确定的属性公式

每个属性有独立的装备加成和状态加成，不存在全体属性共用一个 E 或 B 的情况。Debuff 可用负数表达。

```text
HP  = STR * 10 + E_HP + B_HP
MP  = INT * 10 + E_MP + B_MP
SP  = STR * 10 + E_SP + B_SP
PD  = W_STR * STR + W_DEX * DEX + W_INT * INT + WD + E_PD + B_PD
MD  = INT * 10 + E_MD + B_MD
MR  = E_MR + B_MR
AM  = E_AM + B_AM
ENC = STR * 10 + E_ENC + B_ENC
```

WD 为武器的基础伤害范围。PD 因此计算为 [PD_min, PD_max]，每次有效物理攻击再从范围内采样。例：伤害权重 50/50/0 对应 W_STR=0.5、W_DEX=0.5、W_INT=0。

所有概率与百分比在数据层以 0～1 的浮点数储存。

| 属性 | DEX=180 的基础上限 | E、B |
|---|---:|---|
| 闪躲率 DR | 67% | 直接加百分点，不超过 67% |
| 武器命中 HR | 100% | 直接加百分点，不超过 100% |
| 暴击率 CR | 45% | 直接加百分点，不超过 45% |

用户确定了上限规则，尚未确定从 DEX=0 到 DEX=180 的完整成长曲线。Demo 暂采用线性成长：

```text
HR = clamp(DEX / 180 * 1.00 + E_HR + B_HR, 0, 1.00)
CR = clamp(DEX / 180 * 0.45 + E_CR + B_CR, 0, 0.45)
```

闪躲还受实际负重影响，具体惩罚公式尚待确认。

## 4. Demo 暂用的数值模型

以下全部为原型实现细节，不是已经确定的正式平衡参数。

```text
LoadRatio = ActualWeight / max(1, ENC)
DR = clamp(DEX / 180 * 0.67 + E_DR + B_DR - 0.15 * LoadRatio, 0, 0.67)
RunSpeed = (171 + 0.65 * STR + 0.85 * DEX)
           * (1 - 0.32 * clamp(LoadRatio, 0, 1))
AttackInterval = WeaponBaseInterval /
                 (1 + (STR * S_STR + DEX * S_DEX + INT * S_INT) / 180)
MR = clamp(E_MR + B_MR, 0, 1)
```

- ActualWeight 表示实际携带重量；ENC 表示容量。必须用独立字段保存。当前 Demo 在 DEX=180 时仍会扣除负重惩罚，故有负重时最终 DR 可能低于 67%。
- S_STR、S_DEX、S_INT 是挥舞速度的独立权重，不必等于伤害权重。
- 武器穿透率、暴击无视护甲标记属于武器数据，由战斗裁决系统使用。
- 非概率属性的合法范围、超重是否禁止移动、基础装备重量计算等仍需确定。

耐力逻辑（Demo）：实际跑动消耗 24 SP/s，走路或停下恢复 39 SP/s；SP 耗尽后改走路（速度为跑速的 58%），恢复至上限 24% 以上解除疲劳。MP 每秒恢复 7.5，脱离战斗 5 秒后 HP 每秒恢复 4。上述数字均是演示用配置。

## 5. 建议数据结构（向 C++ 移植）

```text
Unit
  id, faction, kind
  position, radius, movementState
  intrinsic: { str, dex, int }
  weapon: { minDamage, maxDamage, damageWeights[3],
            speedWeights[3], baseAttackInterval,
            penetration, critIgnoresArmor }
  equipmentModifiers
  activeBuffs[]: { id, modifiers, remainingTime }
  actualWeight
  derived: { maxHP, maxMP, maxSP, pdMin, pdMax, md,
             mr, armor, dodge, hit, crit, capacity,
             runSpeed, attackInterval }
  resources: { hp, mp, sp }
  cooldowns, alive
```

Demo 采用 `e`、`b` 两个加成对象储存数据，原型药剂会直接替换临时加成再到期清除。正式实现建议独立记录多个 Buff / Debuff，以便生命周期和叠加方式不互相干扰；具体叠加规则尚未定义。

## 6. 更新流程

```text
Spawn / Upgrade / Equip / Unequip / BuffAdded / BuffExpired
  -> 读取内在属性
  -> 聚合装备与有效状态加成
  -> 计算负重容量和当前负重比例
  -> 计算 PD 伤害范围、其余外在属性
  -> 对概率按上限裁剪
  -> 写入 DerivedStats
  -> 按新的资源上限约束 currentHP / MP / SP
```

当前资源与资源上限分别存储。装备和 Buff 更新时不应默认将资源补满。正常帧更新仅处理状态计时、冷却、耐力和资源恢复，属性发生变化时才重新执行派生函数。资源上限改变时采取保留绝对值还是保留比例，仍需要正式设定。

## 7. 验收

- 测试无装备、无 Buff 时的 HP/MP/SP/PD/MD/ENC，以及 E/B 加成。
- 测试不同武器权重，例如 100/0/0、50/50/0 及 0/0/100。
- 测试概率上限以及负 Debuff 不产生负概率。
- 相同敏捷下，增加实际负重应降低闪躲和跑速；提高负重容量可减少负重惩罚。
- 移除装备或 Buff 到期后，属性恢复到正确值。
- HP/MP/SP 不超过各自上限，耗尽耐力后不能继续跑步。
- 无渲染环境也能执行并测试属性派生。
