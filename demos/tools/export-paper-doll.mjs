// Writes the rules of the Paper Doll as JSON, for the C++ version:
//
//   node demos/tools/export-paper-doll.mjs
//
// The rules in demos/paper-doll/ are the source, and nobody edits the files in data/paper-doll/. So run this after every
// change, such as new equipment. The sheets and their index are made by make-sheets.mjs.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NV } from "./rules.mjs";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../data/paper-doll");
const mapped = (object, make) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, make(value, key)]));

// Without a way to play it, all frames of an Animation take the same time. tremble is always there.
const waysOf = (id) => Object.entries(NV.ANIMATIONS[id].plays ?? { [NV.ANIMATIONS[id].name]: NV.playOf(id) }).map(([name, steps]) => ({ name, steps: steps.map(([frame, time, tremble = 0]) => [frame, time, tremble]) }));
const animations = mapped(NV.ANIMATIONS, ({ name, frames, loop, twoHanded, needs, weapons }, id) => ({ name, frames, loop, twoHanded, needs, weapons, plays: waysOf(id) }));

// What is undefined or null is left out.
const tidy = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== null));
const equipment = {
  slots: mapped(NV.SLOTS, ({ layers }) => layers),
  equipment: Object.entries(NV.EQUIPMENT).map(([id, { hide_lower_layers, extra_images, ...kind }]) => tidy({ id, ...kind, ...(hide_lower_layers && { hide_lower_layers }), ...(extra_images && { extra_images: extra_images.map(tidy) }) })),
};

const order = NV.DRAW_TABLES, HANDS = ["mainHand", "offHand"];
// { Animation: { hand: rows } } as { hand: { Animation: rows } }, as in the other tables.
const byHand = Object.fromEntries(HANDS.map((hand) => [hand, Object.fromEntries(Object.entries(order.HELD_IN_ANIMATION).filter(([, hands]) => hands[hand]).map(([animation, hands]) => [animation, hands[hand]]))]));
const drawOrder = {
  ...mapped(NV.DRAW_ORDERS, (steps, position) => ({ steps, behind: order.BEHIND[position], onlyHairBehind: order.ONLY_HAIR_BEHIND[position], hiddenByCloak: NV.HIDDEN_BY_CLOAK[position], waistInCloak: NV.WAIST_IN_CLOAK[position], heldHoleBehindCloak: order.HELD_HOLE_BEHIND_CLOAK[position] })),
  heldBelowCloak: order.HELD_BELOW_CLOAK, heldBeforeWaist: order.HELD_BEFORE_WAIST, heldBackBeforeWaist: order.HELD_BACK_BEFORE_WAIST,
  heldInAnimation: byHand, heldInRobe: order.HELD_IN_ROBE, shapeInRobe: order.SHAPE_IN_ROBE,
};

const choices = {
  builds: NV.BUILDS, faces: NV.FACES, hairstyles: NV.HAIRSTYLES, beards: NV.BEARDS,
  skins: NV.SKINS, hairColours: NV.HAIR_COLOURS, underwear: NV.UNDERWEAR, emblemColours: Object.fromEntries(Object.entries(NV.EMBLEM_COLOURS).filter(([tint]) => tint !== NV.NONE)),
  palettes: { ...NV.PALETTES, held: NV.HELD_TINTS, clothing: NV.CLOTHING_TINTS, all: NV.ALL_TINTS },
  rows: NV.ROWS.map(({ slot, layer, name }) => ({ slot, layer, name })),
  heldGroups: NV.HELD_GROUPS,
  equipment: mapped(NV.EQUIPMENT, (_, id) => ({ usual: NV.usualTint(id), palette: NV.paletteOf(id) })),
};

mkdirSync(OUT, { recursive: true });
// One line for every short list, so that a change is easy to see.
function text(value, level = 0) {
  const flat = JSON.stringify(value), inner = "  ".repeat(level + 1);
  if (value === null || typeof value !== "object" || flat.length + 2 * level < 150) return flat;
  const lines = Array.isArray(value) ? value.map((item) => inner + text(item, level + 1)) : Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => `${inner}${JSON.stringify(key)}: ${text(item, level + 1)}`);
  const [open, close] = Array.isArray(value) ? "[]" : "{}";
  return `${open}\n${lines.join(",\n")}\n${"  ".repeat(level)}${close}`;
}
for (const [name, rules] of Object.entries({ animations, equipment, "draw-order": drawOrder, "hidden-parts": { rules: NV.HIDDEN_PARTS }, choices })) {
  writeFileSync(join(OUT, name + ".json"), text(rules) + "\n");
  console.log("data/paper-doll/" + name + ".json");
}
