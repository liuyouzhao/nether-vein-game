// Records what demos/combat/rules.js does in random fights, for tests/physical-combat-test.cpp.
// Run it again after every change of the rules: node tests/golden/physical-combat.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const root = new URL("../../", import.meta.url), context = createContext({});
runInContext(readFileSync(new URL("demos/combat/rules.js", root), "utf8"), context);
const C = context.NV.combat, OUTCOMES = ["miss", "avoided", "dodge", "parried", "blocked", "normal", "critical"], PHASES = ["falling", "lying", "gettingUp"], ATTRIBUTES = C.ATTRIBUTES;

// The same numbers as randomFrom() in the test.
const randomFrom = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const any = randomFrom(20270102), between = (low, high) => low + (high - low) * any(), whole = (low, high) => Math.floor(between(low, high + 1)), yes = (chance) => any() < chance, short = (v) => Number(v.toFixed(3));
const three = (most) => Object.fromEntries(ATTRIBUTES.map((a) => [a, short(between(0, most))])), two = (most) => ({ cutting: short(between(0, most)), blunt: short(between(0, most)) });
const list = (o, keys = ATTRIBUTES) => keys.map((k) => o[k]), both = ["cutting", "blunt"];

const makeBlow = (name, seconds) => ({ name, seconds, hitAt: short(seconds * 0.6) });
function makeWeapon(arrows) {
  const c = whole(0, 250), b = whole(0, 150);
  return { cutting: [c, c + whole(0, 60)], blunt: [b, b + whole(0, 40)], breaking: yes(0.5) ? whole(0, 90) : 0, critical: short(between(0, 0.2)), criticalDamage: short(between(1, 4)), bleedingRate: short(between(0, 0.03)), knockdownRate: short(between(0, 1)), weights: three(0.006), limits: three(0.6), weight: whole(0, 60), pause: whole(2, 10) / 4, speedWeights: three(0.006), speedLimits: three(0.5), spCost: whole(3, 30), arrows, blows: { easy: makeBlow("Light", short(between(0.3, 0.5))), hard: makeBlow("Medium", short(between(0.5, 0.9))) } };
}
const weaponRow = (w) => [...w.cutting, ...w.blunt, w.breaking, w.critical, w.criticalDamage, w.bleedingRate, w.knockdownRate, ...list(w.weights), ...list(w.limits), w.weight, w.pause, ...list(w.speedWeights), ...list(w.speedLimits), w.spCost, +w.arrows, ...["easy", "hard"].flatMap((k) => [w.blows[k].seconds, w.blows[k].hitAt])];
const makeItem = (kind) => { const most = whole(20, 900); return { kind, covers: C.PARTS.filter(() => yes(0.5)), weight: whole(0, 50), most, armour: most, normal: two(0.8), critical: two(0.4), loss: two(1) }; };
const itemRow = (i) => [C.ORDER.indexOf(i.kind), ...C.PARTS.map((p) => +i.covers.includes(p)), i.weight, i.most, ...list(i.normal, both), ...list(i.critical, both), ...list(i.loss, both)];
function makeShield() { const normal = two(0.9), most = whole(50, 1200), pair = (v) => ({ strength: short(between(0, v)), dexterity: short(between(0, v)) }); return { kind: "offHand", covers: [], weight: whole(10, 90), most, armour: most, normal, critical: normal, loss: two(1), block: { rate: short(between(0.1, 0.9)), weights: pair(0.002), limits: pair(0.2), spCost: whole(5, 30) } }; }
const makeAttributes = () => ({ strength: whole(1, 180), dexterity: whole(1, 180), intelligence: whole(1, 60) }), makeType = () => (yes(0.5) ? "male" : "female"), isFemale = (type) => +(type === "female");

// Men and women must not share a constant by mistake, so the test uses other values for women.
Object.assign(C.CONSTANTS.female, { hpPerStrength: 2, bleedingPeriodSeconds: 0.8, stunnedSeconds: 3, attackAnimationSpeed: 0.6, knockdownFallSeconds: 0.5, loadWithoutDodge: 0.6 });
// The test must also meet buffs that do not work, and cooldowns that end.
Object.assign(C.BUFFS.lastBreath, { cooldown: 2 }); Object.assign(C.BUFFS.suppress, { cooldown: 1 }); Object.assign(C.BUFFS.tough, { chance: 0.7 });

const attacks = [];
for (let n = 0; n < 600; n++) {
  const weapon = makeWeapon(yes(0.2)), me = { type: makeType(), attributes: makeAttributes(), weapon, twoWeapons: yes(0.3), behind: yes(0.25), buffs: yes(0.4) ? ["suppress"] : [], state: {} };
  const items = C.ORDER.filter(() => yes(0.35)).map(makeItem), hand = whole(0, 2), offHand = hand === 1 ? makeShield() : hand === 2 ? { parries: true, armour: 1, weight: whole(2, 30) } : undefined;
  const who = { type: makeType(), attributes: makeAttributes(), extraHp: whole(0, 300), otherWeight: whole(0, 200), items, offHand, immobilised: yes(0.15), buffs: ["evade", "nimble", "tough", "lastBreath"].filter(() => yes(0.3)), partChances: { head: 10, chest: 50, arms: 20, legs: 20 } };
  Object.assign(who, C.statsOf(who)); Object.assign(me, { hitRate: C.hitRateOf(me.attributes, me.type), criticalRate: C.criticalRateOf(me.attributes, me.type, weapon.critical) });
  const seed = whole(1, 1e9), random = randomFrom(seed), state = C.freshState(who), times = C.attackTimes(me);
  const row = [seed, isFemale(me.type), ...list(me.attributes), +me.twoWeapons, +me.behind, me.buffs.length, ...weaponRow(weapon), isFemale(who.type), ...list(who.attributes), who.extraHp, who.otherWeight, +who.immobilised, ...["evade", "nimble", "tough", "lastBreath"].map((b) => +who.buffs.includes(b)), items.length, ...items.flatMap(itemRow), hand];
  if (hand === 1) row.push(...itemRow(offHand).slice(5), offHand.block.rate, ...list(offHand.block.weights, ["strength", "dexterity"]), ...list(offHand.block.limits, ["strength", "dexterity"]), offHand.block.spCost);
  if (hand === 2) row.push(offHand.weight);
  row.push(who.mostHp, who.mostSp, who.load, who.dodgeRate, who.parryRate, who.blockRate, who.blockSpCost, me.hitRate, me.criticalRate, times.blow, times.pause);
  const steps = [];
  for (let k = 0; k < 8 && state.hp > 0; k++) {
    const row = []; steps.push(row);
    const got = C.attack(me, who, state, random);
    row.push(OUTCOMES.indexOf(got.outcome), got.part ? C.PARTS.indexOf(got.part) : -1, got.hp ?? 0, got.armourLost ?? 0, +(got.number?.of === "armour"), got.number?.value ?? 0, got.used?.length ?? 0);
    C.advance(state, who, 0.7);
    for (const id in me.state.cooldowns) me.state.cooldowns[id] = Math.max(0, me.state.cooldowns[id] - 0.7);
    row.push(state.hp, state.sp, state.bleeding, state.stunned, state.slowed, state.down ? PHASES.indexOf(state.down.phase) : -1, state.down?.left ?? 0, [...items, ...(hand === 1 ? [offHand] : [])].reduce((sum, i) => sum + i.armour, 0));
  }
  row.push(steps.length, ...steps.flat());
  attacks.push(row.join(" "));
}
writeFileSync(new URL("tests/golden/physical-attacks.txt", root), attacks.join("\n") + "\n");

// The blows of 20 seconds, in steps of a 60th of a second.
const swings = [];
for (let n = 0; n < 120; n++) {
  const two = yes(0.5), hands = { mainHand: makeWeapon(!two && yes(0.2)), offHand: two ? makeWeapon(false) : undefined }, who = { type: makeType(), attributes: makeAttributes(), items: [], hands };
  const stats = { ...who, ...C.statsOf(who) }, state = C.freshState(stats), swing = C.freshSwing(), landed = [];
  for (let k = 0; k < 1200; k++) {
    C.advance(state, stats, 1 / 60);
    // It is on the ground for a moment.
    if (k === 400) state.down = { phase: "falling", left: 0.5, lying: 1, getUp: 0.5 };
    const got = C.advanceSwing(swing, who, state, k % 300 < 250, 1 / 60);
    if (got.landed) landed.push(k, +(got.landed === "offHand"));
  }
  swings.push([isFemale(who.type), ...list(who.attributes), ...weaponRow(hands.mainHand), +two, ...(two ? weaponRow(hands.offHand) : []), landed.length / 2, ...landed, state.sp].join(" "));
}
writeFileSync(new URL("tests/golden/attack-cycle.txt", root), swings.join("\n") + "\n");
