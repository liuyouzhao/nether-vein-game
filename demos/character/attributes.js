// Attributes. Calculates the External Attributes of a character. The formulas are in
// attributes.md of nether-vein-design. Nothing calculated here is ever saved.
((NV) => {
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

  // Bonuses from items and buffs. Rates are 0-1, and debuffs are negative.
  const MODIFIERS = ["strength", "dexterity", "intelligence", "hp", "mp", "sp", "physicalDamage", "magicDamage", "magicResistance", "armour", "carryCapacity", "dodgeRate", "hitRate", "criticalRate", "runSpeed", "attackSpeed"];
  function sumModifiers(list) {
    const sum = Object.fromEntries(MODIFIERS.map((key) => [key, 0]));
    for (const modifiers of list)
      for (const [key, value] of Object.entries(modifiers)) {
        if (!(key in sum)) throw new Error("Unknown modifier: " + key);
        sum[key] += value;
      }
    return sum;
  }

  // How much of the Carry capacity is used decides how a character can move.
  const LOADS = {
    normal: { name: "Normal", canRun: true, canMove: true },
    heavilyWeighted: { name: "Heavily Weighted", over: 1, canRun: false, canMove: true },
    overweighted: { name: "Overweighted", over: 1.5, canRun: false, canMove: false },
  };
  const loadOf = (ratio) => (ratio > LOADS.overweighted.over ? "overweighted" : ratio > LOADS.heavilyWeighted.over ? "heavilyWeighted" : "normal");

  // weight is everything the character carries, in the same unit as Carry capacity.
  function deriveStats(internal, weapon, bonus, weight) {
    const real = (key) => Math.max(1, internal[key] + bonus[key]), STR = real("strength"), DEX = real("dexterity"), INT = real("intelligence");
    const weighted = (w) => STR * w.strength + DEX * w.dexterity + INT * w.intelligence;
    const physical = weighted(weapon.damageWeights) + bonus.physicalDamage;
    const carryCapacity = Math.floor(STR * 10 + bonus.carryCapacity), loadRatio = weight / Math.max(1, carryCapacity), load = loadOf(loadRatio);
    const runSpeed = (171 + 0.65 * STR + 0.85 * DEX + bonus.runSpeed) * (1 - 0.32 * clamp(loadRatio, 0, 1));
    return {
      strength: STR,
      dexterity: DEX,
      intelligence: INT,
      maxHp: Math.floor(STR * 10 + bonus.hp),
      maxMp: Math.floor(INT * 10 + bonus.mp),
      maxSp: Math.floor(STR * 10 + bonus.sp),
      physicalMin: Math.floor(physical + weapon.minDamage),
      physicalMax: Math.floor(physical + weapon.maxDamage),
      magicDamage: Math.floor(INT * 10 + bonus.magicDamage),
      magicResistance: clamp(bonus.magicResistance, 0, 1),
      armour: Math.floor(bonus.armour),
      carryCapacity,
      weight,
      loadRatio,
      load,
      dodgeRate: clamp((DEX / 180) * 0.67 + bonus.dodgeRate - 0.15 * loadRatio, 0, 0.67),
      hitRate: clamp(DEX / 180 + bonus.hitRate, 0, 1),
      criticalRate: clamp((DEX / 180) * 0.45 + bonus.criticalRate, 0, 0.45),
      runSpeed: LOADS[load].canRun ? runSpeed : 0,
      walkSpeed: LOADS[load].canMove ? runSpeed * 0.58 : 0,
      attackSpeed: (1 + weighted(weapon.speedWeights) / 180) / weapon.interval + bonus.attackSpeed,
    };
  }

  Object.assign(NV, { LOADS, MODIFIERS, sumModifiers, deriveStats });
})((globalThis.NV ??= {}));
