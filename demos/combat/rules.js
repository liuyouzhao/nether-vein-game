// The rules of physical combat. They know nothing about a page or pictures. src/combat-system follows them, and
// tests/golden/physical-combat.mjs records what they do for its tests.
((NV) => {
  const PARTS = ["head", "chest", "arms", "legs"];
  // All kinds of equipment that protect, from the outermost to the innermost.
  const ORDER = ["mask", "headgear", "gauntlets", "plate", "mail", "shirt", "legPlate", "legMail", "trousers", "stockings"];
  // The stack of a Body part: every item that covers it. It does not matter where the item is worn.
  const stackOf = (items, part) => items.filter((item) => item.armour > 0 && item.covers.includes(part)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));

  // The Body part that a kind of equipment is made for. A hit on another one that it covers costs it less Armour.
  const MAIN_PARTS = { mask: "head", headgear: "head", gauntlets: "arms", plate: "chest", mail: "chest", shirt: "chest", legPlate: "legs", legMail: "legs", trousers: "legs", stockings: "legs" };
  const lossFactorOf = (item, part, type) => (MAIN_PARTS[item.kind] && MAIN_PARTS[item.kind] !== part ? CONSTANTS[type].armourLossOutsideMainBodyPart : 1);

  // Sends the damage of one hit through a stack. The items lose their Armour. Gives what every item did, and the HP that is lost.
  function deduct(stack, { cutting, blunt, breaking = 0 }, critical, factorOf = () => 1) {
    const steps = [];
    let cut = cutting, hit = blunt;
    for (const item of stack) {
      const values = critical ? item.critical : item.normal, wouldStop = [cut * values.cutting, hit * values.blunt], cost = (wouldStop[0] * item.loss.cutting + wouldStop[1] * item.loss.blunt) * factorOf(item);
      // An item only stops what its Armour can pay for.
      const share = cost > item.armour ? item.armour / cost : 1, stopped = wouldStop.map((v) => v * share), lost = Math.min(item.armour, cost);
      steps.push({ item, cutting: cut, blunt: hit, stopped, lost, broke: false, breaking: 0 });
      item.armour -= lost;
      cut -= stopped[0]; hit -= stopped[1];
    }
    // Armour-breaking damage goes from item to item, and never to HP.
    let left = breaking;
    for (const step of steps) { const factor = factorOf(step.item); step.breaking = Math.min(left * factor, step.item.armour); step.item.armour -= step.breaking; left = factor ? left - step.breaking / factor : 0; }
    for (const step of steps) if (step.item.armour < 1e-9) { step.item.armour = 0; step.broke = true; }
    return { steps, cutting: cut, blunt: hit, hp: cut + hit };
  }

  // Picks a key by its weight.
  function pick(weights, random) {
    const entries = Object.entries(weights);
    let left = random() * entries.reduce((sum, [, w]) => sum + w, 0);
    for (const [key, w] of entries) if ((left -= w) < 0) return key;
    return entries.at(-1)[0];
  }
  const between = ([low, high], random) => low + (high - low) * random();

  // Constants of the whole game. Their meaning is in combat.md of the design. Men and women have a set of their own, and the
  // two are never mixed: what a character does uses the set of its body type, and what happens to it too.
  const START = {
    hpWithoutStrength: 360, hpPerStrength: 3, spPerStrength: 10, carryCapacityPerStrength: 10, spRecoveredPerSecond: 4, hpRecoveredPerSecond: 2,
    hitRateWithoutDexterity: 0.5, hitRatePerDexterity: 0.5 / 180, criticalRatePerDexterity: 0.0025, highestCriticalRate: 0.45,
    dodgeRateAtDexterity10: 0.04, dodgeRateAtDexterity180: 0.47, highestDodgeRate: 0.47, parryRateAtDexterity10: 0.02, parryRateAtDexterity180: 0.47, shareOfParryRateLostPerWeaponWeight: 0.01, loadWithoutDodge: 0.5, dodgeLoadCurveExponent: 2, shareOfParryRateLostAtFullLoad: 0.9, heavilyWeightedHighestDodgeAndParryRate: 0.025,
    attackAnimationSpeed: 0.5, weaponWeightHandledPerStrength: 0.5, longestAttackPauseSeconds: 2.5, shortestAttackPauseSeconds: 0.25, attackPauseStepSeconds: 0.25, twoWeaponsPauseDivisor: 4,
    blockSpCostSavedPerStrength: 0.005,
    armourLossOutsideMainBodyPart: 0.5,
    bleedingPeriodSeconds: 1, bleedingStopsByItselfHpShare: 0.01, bleedingStopsByItselfSeconds: 3, staminaLossPerBluntDamage: 0.3,
    knockdownChancePerHpShare: 3, stunnedChancePerHpShare: 3, slowedChancePerHpShare: 4, certainKnockdownHpShare: 0.5, stunnedSeconds: 4, slowedSeconds: 5,
    knockdownFallSeconds: 0.6, lyingSecondsUpTo10PercentHp: 0.5, lyingSecondsAbove10PercentHp: 1.5, lyingSecondsAbove20PercentHp: 2.5, lyingSecondsAbove30PercentHp: 4, lyingSecondsAbove40PercentHp: 5.5, lyingSecondsAbove50PercentHp: 7,
    getUpFastestSeconds: 0.5, getUpSlowestSeconds: 1.5, getUpLoadCurveExponent: 1.5,
  };
  const CONSTANTS = { male: { ...START }, female: { ...START } };
  function lyingSeconds(share, type) { const step = [50, 40, 30, 20, 10].find((n) => share > n / 100); return CONSTANTS[type][step ? `lyingSecondsAbove${step}PercentHp` : "lyingSecondsUpTo10PercentHp"]; }
  function getUpSeconds(load, type) { const c = CONSTANTS[type]; return c.getUpFastestSeconds + (c.getUpSlowestSeconds - c.getUpFastestSeconds) * Math.min(1, Math.max(0, load)) ** c.getUpLoadCurveExponent; }

  // More of an attribute adds damage only up to the limit of the weapon. All are shares: 0.5 is 50%.
  const ATTRIBUTES = ["strength", "dexterity", "intelligence"];
  const attributeBonus = (weapon, attributes) => ATTRIBUTES.reduce((sum, a) => sum + Math.min(weapon.weights[a] * attributes[a], weapon.limits[a]), 0);

  // A weapon has two blows: { easy, hard }, each with a name, its seconds, and hitAt: the second in which it lands. Who is strong enough for its weight uses the easy one.
  // attacker: { type, weapon, attributes }
  const strengthForEasyBlow = ({ type, weapon }) => weapon.weight / CONSTANTS[type].weaponWeightHandledPerStrength;
  const blowOfAttacker = (attacker) => (attacker.attributes.strength >= strengthForEasyBlow(attacker) ? attacker.weapon.blows.easy : attacker.weapon.blows.hard);
  // The time from one attack to the next. The Animation always plays at the same speed, so a weapon is fast or slow by its
  // blow (light, medium or heavy) and by the pause after it. Attributes make the pause shorter, up to a limit of the weapon.
  // With a weapon in each hand, the hands take turns, and the pause of the weapon that has just hit is divided.
  function attackTimes(attacker) {
    const { type, weapon, attributes } = attacker, c = CONSTANTS[type], less = ATTRIBUTES.reduce((sum, a) => sum + Math.min(weapon.speedWeights[a] * attributes[a], weapon.speedLimits[a]), 0), step = c.attackPauseStepSeconds;
    const pause = Math.min(c.longestAttackPauseSeconds, Math.max(c.shortestAttackPauseSeconds, Math.round((weapon.pause * (1 - less)) / step) * step)) / (attacker.twoWeapons ? c.twoWeaponsPauseDivisor : 1), blow = blowOfAttacker(attacker).seconds / (weapon.arrows ? 1 : c.attackAnimationSpeed);
    return { blow, pause, all: blow + pause };
  }
  // Rates that come from Dexterity. bonus comes from the weapon.
  const hitRateOf = ({ dexterity }, type) => Math.min(1, CONSTANTS[type].hitRateWithoutDexterity + dexterity * CONSTANTS[type].hitRatePerDexterity);
  const criticalRateOf = ({ dexterity }, type, bonus) => Math.min(CONSTANTS[type].highestCriticalRate, dexterity * CONSTANTS[type].criticalRatePerDexterity + bonus);
  // Dodge rate and Parry rate with a load: Heavily Weighted is above 100%, and Overweighted above 150%.
  function rateWithLoad(rate, load, type, lost) {
    const c = CONSTANTS[type];
    if (load > 1.5) return 0;
    const left = Math.max(0, rate) * Math.max(0, 1 - lost);
    return load > 1 ? Math.min(left, c.heavilyWeightedHighestDodgeAndParryRate) : left;
  }
  // The Dodge rate loses little with a small load, and then more and more. The Parry rate loses evenly.
  // A straight line through the rates at DEX 10 and at DEX 180.
  const lineOf = (at10, at180, dexterity) => Math.max(0, at10 + ((at180 - at10) * (dexterity - 10)) / 170);
  const dodgeRateOf = ({ dexterity }, load, type) => { const c = CONSTANTS[type]; return rateWithLoad(Math.min(c.highestDodgeRate, lineOf(c.dodgeRateAtDexterity10, c.dodgeRateAtDexterity180, dexterity)), load, type, (load / Math.max(0.01, c.loadWithoutDodge)) ** c.dodgeLoadCurveExponent); };
  const parryRateOf = ({ dexterity }, weaponWeight, load, type) => { const c = CONSTANTS[type]; return rateWithLoad(lineOf(c.parryRateAtDexterity10, c.parryRateAtDexterity180, dexterity) * Math.max(0, 1 - weaponWeight * c.shareOfParryRateLostPerWeaponWeight), load, type, c.shareOfParryRateLostAtFullLoad * load); };
  // Every shield has its own Block rate, and its own weights and limits for what Strength and Dexterity add.
  const blockRateOf = ({ block }, attributes) => Math.min(1, block.rate + ["strength", "dexterity"].reduce((sum, a) => sum + Math.min(block.weights[a] * attributes[a], block.limits[a]), 0));

  // A block costs SP. Every shield has its own cost, and Strength makes it lower.
  const blockSpCostOf = ({ block }, { strength }, type) => block.spCost * Math.max(0, 1 - strength * CONSTANTS[type].blockSpCostSavedPerStrength);

  // What a character has because of its attributes and its weight. fighter: { type, attributes, extraHp, items, mainHand, offHand, otherWeight }.
  // What is broken lies in the inventory and still has its weight.
  function statsOf({ type, attributes, extraHp = 0, items, mainHand, offHand: off, otherWeight = 0 }) {
    const { strength } = attributes, c = CONSTANTS[type], weight = items.reduce((sum, i) => sum + i.weight, 0) + (mainHand?.weight ?? 0) + (off?.weight ?? 0) + otherWeight, capacity = Math.max(1, strength * c.carryCapacityPerStrength), load = weight / capacity;
    return { mostHp: Math.max(1, c.hpWithoutStrength + strength * c.hpPerStrength + extraHp), mostSp: strength * c.spPerStrength, weight, capacity, load, dodgeRate: dodgeRateOf(attributes, load, type), parryRate: off?.parries ? parryRateOf(attributes, off.weight, load, type) : 0, blockRate: off?.block ? blockRateOf(off, attributes) : 0, recovery: c.hpRecoveredPerSecond, blockSpCost: off?.block ? blockSpCostOf(off, attributes, type) : 0 };
  }
  // A quiver adds its own values to those of the bow.
  const withQuiver = (w, q) => (w.arrows ? { ...w, cutting: w.cutting.map((v, i) => v + q.cutting[i]), critical: w.critical + q.critical, bleedingRate: w.bleedingRate + q.bleedingRate } : w);

  // What changes in a fight, beside the Armour of the items. down: { phase, left, lying, getUp }
  const freshState = ({ mostHp, mostSp }) => ({ hp: mostHp, sp: mostSp, bleeding: 0, sinceBleeding: 0, period: 0, bled: 0, stunned: 0, slowed: 0, down: null });

  // Lets time pass. recovery is in HP per second.
  function advance(state, target, seconds) {
    const c = CONSTANTS[target.type];
    for (let left = seconds; left > 1e-9 && state.hp > 0; ) {
      // Never more than one period of Bleeding or one phase at a time.
      const dt = Math.min(left, state.bleeding ? Math.max(1e-6, c.bleedingPeriodSeconds - state.period) : left, state.down ? state.down.left : left);
      left -= dt;
      state.hp = Math.min(target.mostHp, state.hp + target.recovery * dt);
      state.sp = Math.min(target.mostSp, state.sp + c.spRecoveredPerSecond * dt);
      for (const id in state.cooldowns) state.cooldowns[id] = Math.max(0, state.cooldowns[id] - dt);
      state.stunned = Math.max(0, state.stunned - dt); state.slowed = Math.max(0, state.slowed - dt);
      if (state.bleeding) {
        state.period += dt; state.sinceBleeding += dt;
        if (state.period >= c.bleedingPeriodSeconds - 1e-6) { state.period = 0; const lost = Math.min(state.hp, state.bleeding); state.hp -= lost; state.bled += lost; if (state.hp < 1e-9) state.hp = 0; }
        if (state.bleeding <= c.bleedingStopsByItselfHpShare * target.mostHp && state.sinceBleeding >= c.bleedingStopsByItselfSeconds) state.bleeding = state.period = 0;
      }
      const { down } = state;
      if (down && (down.left -= dt) < 1e-9) {
        if (down.phase === "falling") Object.assign(down, { phase: "lying", left: down.lying });
        else if (down.phase === "lying") Object.assign(down, { phase: "gettingUp", left: down.getUp });
        else state.down = null;
      }
    }
  }

  // ---- The blows of a character ----
  // phase: idle, blow or pause. time is the time in this phase. next is the hand of the next blow.
  const freshSwing = () => ({ hand: "mainHand", next: "mainHand", phase: "idle", time: 0, landed: false, times: null, hitAt: 0, blow: null });
  // Moves the blows on. fighter: { type, attributes, hands: { mainHand, offHand } } with weapons, state: see freshState, wants: whether it
  // wants to attack. Gives the hand that began a blow, and the hand whose blow lands now. Whoever calls this then checks who is hit.
  // Only a Knockdown or death ends a blow early. Without enough SP no blow begins.
  function advanceSwing(swing, { type, attributes, hands }, state, wants, dt) {
    if (state.hp <= 0 || state.down) { Object.assign(swing, { phase: "idle", time: 0, landed: false }); return { began: null, landed: null }; }
    let began = null, landed = null;
    swing.time += dt;
    if (swing.phase === "blow") {
      // The damage comes when the weapon hits, and not when the blow begins.
      if (!swing.landed && swing.time >= swing.hitAt) { swing.landed = true; landed = swing.hand; }
      if (swing.time >= swing.times.blow) Object.assign(swing, { phase: "pause", time: swing.time - swing.times.blow });
    }
    if (swing.phase === "pause" && swing.time >= swing.times.pause) Object.assign(swing, { phase: "idle", time: swing.time - swing.times.pause });
    // The other hand is next, unless there is only one weapon.
    if (!hands.offHand) swing.next = "mainHand";
    const hand = swing.next, weapon = hands[hand];
    if (swing.phase === "idle" && wants && state.sp >= weapon.spCost) {
      const who = { type, attributes, weapon, twoWeapons: !!hands.offHand }, blow = blowOfAttacker(who);
      state.sp -= weapon.spCost;
      Object.assign(swing, { hand, next: hands.offHand && hand === "mainHand" ? "offHand" : "mainHand", phase: "blow", time: Math.min(dt, swing.time), landed: false, times: attackTimes(who), hitAt: blow.hitAt / (weapon.arrows ? 1 : CONSTANTS[type].attackAnimationSpeed), blow: blow.name });
      began = hand;
    }
    return { began, landed };
  }

  // ---- Passive skills and buffs in an attack ----
  // The values of each one: its chance, its strength, and the seconds until it can work again. These five are only for tests.
  const BUFFS = {
    evade: { name: "Evade", side: "target", chance: 0.3, strength: 0, cooldown: 0 },
    nimble: { name: "Nimble", side: "target", chance: 1, strength: 0.2, cooldown: 0 },
    tough: { name: "Tough", side: "target", chance: 1, strength: 0.3, cooldown: 0 },
    lastBreath: { name: "Last Breath", side: "target", chance: 1, strength: 0, cooldown: 60 },
    suppress: { name: "Suppressing Attack", side: "attacker", chance: 0.5, strength: 1.5, cooldown: 0 },
  };
  // What each one does to the hit. False means that it had nothing to do. hit: { avoided, dodgeRate, parryRate, blockRate,
  // criticalRate, damage, defence, lastHp }. The steps after the list use these values.
  const BUFF_EFFECTS = {
    evade: (hit) => { hit.avoided = true; },
    nimble: (hit, { strength }) => { if (!hit.canDodge) return false; hit.dodgeRate = Math.min(1, hit.dodgeRate + strength); },
    // Only with few HP.
    tough: (hit, { strength }, { state, target }) => { if (state.hp >= target.mostHp * 0.3) return false; hit.damage *= 1 - strength; },
    // Waits until the HP are lost, and only then counts as used.
    lastBreath: (hit) => { hit.lastHp = "lastBreath"; return false; },
    // Breaks through a dodge, a parry or a block.
    suppress: (hit, { strength }) => { if (!hit.defence) return false; hit.defence = null; hit.damage *= strength; hit.broken = true; },
  };
  // Runs one list in its order. own is the state of the one who has the list: its cooldowns are there. An avoided hit ends it at once.
  function runBuffs(ids = [], hit, { state, target, random }, own = state) {
    for (const id of ids) {
      const buff = BUFFS[id];
      if (hit.avoided) return;
      if (own.cooldowns?.[id] > 0 || random() >= buff.chance || BUFF_EFFECTS[id](hit, buff, { state, target }) === false) continue;
      useBuff(id, hit, own);
    }
  }
  function useBuff(id, hit, state) { hit.used.push(BUFFS[id].name); if (BUFFS[id].cooldown) (state.cooldowns ??= {})[id] = BUFFS[id].cooldown; }

  // One attack: hit rate, list of the target, dodge, parry or block, list of the attacker, critical strike, armour, HP. target: { items, offHand, dodgeRate, blockRate, parryRate, partChances, mostHp, recovery, load }, state: see freshState,
  // attacker: { weapon, attributes, hitRate, criticalRate, behind, buffs, state }. Nobody can block or parry what comes from behind, and a melee hit from there is always a critical strike that ignores all armour. force can set part, and result: normal, critical or blocked.
  // A Knockdown turns the target to the attacker, so nobody is behind it until it stands. Who is Immobilised cannot dodge.
  function attack(attacker, target, state, random = Math.random, force = {}) {
    const { weapon } = attacker, { result } = force, down = !!state.down, behind = !!attacker.behind && !down, c = CONSTANTS[target.type];
    if (!result && random() >= attacker.hitRate) return { outcome: "miss" };
    const canDodge = !down && !target.immobilised && !weapon.arrows, around = { state, target, random };
    const hit = { used: [], canDodge, dodgeRate: canDodge ? target.dodgeRate : 0, parryRate: target.parryRate, blockRate: target.blockRate, criticalRate: attacker.criticalRate, damage: 1, defence: null };
    runBuffs(target.buffs, hit, around);
    if (hit.avoided) return { outcome: "avoided", used: hit.used };
    if (!result && random() < hit.dodgeRate) hit.defence = "dodge";
    const part = force.part ?? pick(target.partChances, random), guard = target.offHand?.armour > 0 && !down && !behind ? target.offHand : null;
    // Nobody can dodge or parry an arrow. Only a shield stops it.
    const caught = !hit.defence && !!guard && !(guard.parries && weapon.arrows) && (result ? result === "blocked" : random() < (guard.parries ? hit.parryRate : hit.blockRate));
    // Who cannot pay the SP for a block does not block.
    const tired = caught && !guard.parries && state.sp < (target.blockSpCost ?? 0);
    if (caught && !tired) hit.defence = guard.parries ? "parried" : "blocked";
    if (hit.defence === "blocked") state.sp -= target.blockSpCost ?? 0;
    // A parry is like a dodge: nothing is lost. A block only puts the shield into the stack.
    // The list of the attacker works also after a defence, and can break it.
    runBuffs(attacker.buffs, hit, around, attacker.state);
    if (hit.defence === "dodge" || hit.defence === "parried") return { outcome: hit.defence, used: hit.used };
    const stopped = hit.defence === "blocked";
    // What is blocked can never be a critical strike.
    const critical = !stopped && (result ? result === "critical" : (behind && !weapon.arrows) || random() < hit.criticalRate), more = hit.damage * (1 + attributeBonus(weapon, attacker.attributes)) * (critical ? weapon.criticalDamage ?? 1 : 1);
    const damage = { cutting: between(weapon.cutting, random) * more, blunt: between(weapon.blunt, random) * more, breaking: weapon.breaking };
    // A critical strike ignores the armour of somebody on the ground, and every melee one from behind does too.
    const ignoredArmour = critical && (down || (behind && !weapon.arrows)), stack = ignoredArmour ? [] : [...(stopped ? [guard] : []), ...stackOf(target.items, part)], got = deduct(stack, damage, critical, (item) => lossFactorOf(item, part, target.type)), effects = [];
    const share = got.hp / target.mostHp, bluntShare = got.blunt / target.mostHp, wasStunned = state.stunned > 0;
    state.hp = Math.max(0, state.hp - got.hp); if (state.hp < 1e-9) state.hp = 0;
    if (!state.hp && hit.lastHp) { state.hp = 1; useBuff(hit.lastHp, hit, state); }
    state.sp = Math.max(0, state.sp - damage.blunt * c.staminaLossPerBluntDamage);
    const bleeding = got.hp * weapon.bleedingRate;
    if (bleeding > 0) { state.bleeding += bleeding; state.sinceBleeding = 0; }
    if (got.hp > 0 && state.hp > 0 && !down) {
      const chance = (perShare) => random() < weapon.knockdownRate * bluntShare * c[perShare];
      if (wasStunned || share > c.certainKnockdownHpShare || (["head", "chest"].includes(part) && chance("knockdownChancePerHpShare"))) {
        state.stunned = 0; state.down = { phase: "falling", left: c.knockdownFallSeconds, lying: lyingSeconds(share, target.type), getUp: getUpSeconds(target.load, target.type) }; effects.push("Knockdown");
      } else if (part === "head" && weapon.knockdownRate > 0 && ((critical && got.blunt > 0) || chance("stunnedChancePerHpShare"))) { state.stunned = c.stunnedSeconds; effects.push("Stunned"); }
      else if (part === "legs" && chance("slowedChancePerHpShare")) { state.slowed = c.slowedSeconds; effects.push("Slowed"); }
    }
    // The one number that is shown: HP damage when attacks like this make the target lose HP for good, or else the damage to armour.
    const armourLost = got.steps.reduce((sum, s) => sum + s.lost + s.breaking, 0), forGood = got.hp / attackTimes(attacker).all > target.recovery;
    const number = forGood || !armourLost ? { of: "hp", value: got.hp } : { of: "armour", value: armourLost };
    return { outcome: stopped ? "blocked" : critical ? "critical" : "normal", part, damage, ...got, bleeding, effects, armourLost, number, ignoredArmour, tired, used: hit.used };
  }
  Object.assign(NV, { combat: { PARTS, ORDER, CONSTANTS, BUFFS, ATTRIBUTES, stackOf, deduct, attributeBonus, attackTimes, blowOfAttacker, strengthForEasyBlow, hitRateOf, criticalRateOf, rateWithLoad, dodgeRateOf, parryRateOf, blockRateOf, blockSpCostOf, statsOf, withQuiver, freshState, advance, freshSwing, advanceSwing, attack, lyingSeconds, getUpSeconds } });
})((globalThis.NV ??= {}));
