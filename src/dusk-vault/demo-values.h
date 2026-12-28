// Trial values of the Dusk Vault demo, taken from the HTML version. They are not
// final design values, so the modules never include this file. The values of each
// unit are in demo-units.cpp.
#pragma once
#include "combat-system/skill-execution.h"
#include "combat-system/unit-attributes.h"

namespace nv::vault {

inline constexpr double kCell = 40;
inline constexpr double kHashCell = 96;
inline constexpr double kStep = 1.0 / 60;

inline constexpr double kVision = 425;
inline constexpr double kEnemyAggro = 245;
inline constexpr double kBossAggro = 320;
inline constexpr double kEnemyHpScale = 3;  // Enemies have this many times the HP of their Strength.

// Skills.
enum class SkillId { Fireball, Blizzard, LightningBolt, Whirlwind };
struct SkillInfo {
  const char* name;
  const char* description;
  SkillConfig config;  // MP cost, cooldown, magic damage share, weapon damage share.
};
inline constexpr SkillInfo kSkills[] = {
    {"Fireball", "81% magic damage to the first enemy hit", {22, 0.68, 0.81, 0}},
    {"Blizzard", "18% magic damage every 0.56 s for 3.15 s, and slows", {55, 5.5, 0.18, 0}},
    {"Lightning Bolt", "40% magic damage at once to the first enemy in line", {40, 3, 0.4, 0}},
    {"Whirlwind", "120% weapon damage to every enemy within reach", {30, 5, 0, 1.2}}};
constexpr const SkillInfo& skillInfo(SkillId id) { return kSkills[static_cast<int>(id)]; }

inline constexpr double kAutoAimRange = 350;
inline constexpr double kFireballSpeed = 530, kFireballRadius = 5, kFireballLife = 0.84, kFireballLock = 0.25;
inline constexpr double kBlizzardRadius = 103, kBlizzardRange = 360, kBlizzardLife = 3.15, kBlizzardLock = 0.35;
inline constexpr double kBlizzardBeat = 0.56, kSlowTime = 0.84, kSlowShare = 0.42;
inline constexpr double kLightningRange = 400, kLightningRadius = 5, kLightningLock = 0.35;
inline constexpr double kWhirlwindRadius = 84, kWhirlwindTime = 0.45;

// Basic attacks.
inline constexpr double kSwingTime = 0.22;
inline constexpr double kAttackLock = 0.28, kAttackLockShare = 0.6;  // At most this share of the interval.
inline constexpr double kBoltExtraRange = 40;

inline constexpr double kPotionCooldown = 6, kPotionHp = 180, kPotionMp = 105;
inline constexpr double kPotionBuffTime = 8;
inline constexpr int kStartPotions = 3, kKillsPerPotion = 5, kChestPotions = 2;

inline constexpr ResourceRates kResourceRates{24, 39, 0.24, 7.5, 4, 5};
inline constexpr double kWalkShare = 0.58;
inline constexpr double kWalkStride = 70, kRunStride = 95;  // Distance of one turn of the Animation.

inline constexpr double kPartyScale = 1.25;  // Size of the party on the screen.

// Followers.
inline constexpr double kFollowerRadius = 13;
inline constexpr double kFirstRing = 60, kRingSpacing = 36, kRingGap = 50, kSlotSpacing = 34;
inline constexpr double kFollowerRecoverDistance = 180;
inline constexpr double kFollowerLeash = 150, kLeashBeyondFormation = 60, kFollowerAggro = 155;
inline constexpr double kSlotRefresh = 0.095, kSlotEnemyMargin = 115;

inline constexpr double kBlastDamage = 92, kBlastRadius = 117, kBlastTrigger = 112;
inline constexpr double kBlastFirst = 2.5, kBlastInterval = 5, kBlastWarning = 1.18;

}  // namespace nv::vault
