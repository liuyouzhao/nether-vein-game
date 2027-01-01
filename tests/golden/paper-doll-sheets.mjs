// Records what the HTML Paper Doll does, for tests/paper-doll-sheets-test.cpp:
//
//   node tests/golden/paper-doll-sheets.mjs
//
// It needs the finished sheets. Run it again after every change of the rules or of the sheets.
//
//   paper-doll-timing.txt       the frame and the tremble of every way to play an Animation, at many times
//   paper-doll-weapons.txt      which Animations can be played with which weapons
//   paper-doll-characters.json  { name: character }: copies of the saved characters, and made-up ones, which together wear every equipment
//   paper-doll-sheets.txt       for every character and Animation, a check number over the lists of sheets of all its Facings and frames
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NV } from "../../demos/tools/rules.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), DEMOS = join(HERE, "../../demos"), SAVED = join(DEMOS, "savings/paperdolls");
NV.SHEETS = JSON.parse(readFileSync(join(DEMOS, "sheets/index.json"), "utf8"));
createRequire(import.meta.url)("../../demos/rendering/sheet-adapter.js");
const { ANIMATIONS, EQUIPMENT, HAIRSTYLES, BEARDS, BUILDS, FACES, NONE, ROWS } = NV, save = (name, lines) => writeFileSync(join(HERE, name), lines.join("\n") + "\n");

// ---- Times ----
const timing = [];
for (const id of Object.keys(ANIMATIONS)) {
  const plays = Object.keys(ANIMATIONS[id].plays ?? { "": 0 });
  plays.forEach((play, i) => {
    for (let n = 0; n < 60; n++) {
      const seconds = (n * 1.25 * NV.secondsOf(id, play)) / 59;
      timing.push([id, i, seconds, NV.frameAt(id, seconds, play), NV.trembleAt(id, seconds, play) + 0].join(" "));
    }
  });
}
save("paper-doll-timing.txt", timing);

// ---- Weapons ----
const KINDS = [NONE, "sword", "staff", "wand", "two-handed-sword", "bow", "shield", "censer"], weapons = [];
for (const mainHand of KINDS) for (const offHand of KINDS) {
  const held = { mainHand: mainHand === NONE ? null : mainHand, offHand: offHand === NONE ? null : offHand };
  weapons.push([mainHand, offHand, ...Object.keys(ANIMATIONS).map((id) => +NV.canPlay(id, held))].join(" "));
}
save("paper-doll-weapons.txt", weapons);

// ---- Made-up characters ----
let seed = 7;
const random = (count) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), Math.floor((seed / 2 ** 32) * count));
const colour = () => "#" + [0, 1, 2].map(() => random(256).toString(16).padStart(2, "0")).join("");
const fitting = (type, slot, layer) => Object.keys(EQUIPMENT).filter((id) => EQUIPMENT[id].layer === layer && EQUIPMENT[id].slots.includes(slot) && (EQUIPMENT[id].body_type ?? type) === type);
const made = [];
for (const type of ["male", "female"]) for (let i = 0; i < 90; i++) {
  // The first ones go through all equipment one after another, and every third row is empty.
  const next = (list) => list[i < list.length ? i : random(list.length)], ids = (object) => Object.keys(object);
  const worn = Object.fromEntries(ROWS.filter(() => random(3)).map(({ key, slot, layer }) => [key, next(fitting(type, slot, layer))]));
  const parts = Object.values(worn).flatMap((id) => EQUIPMENT[id].extra_images ?? []).filter(() => random(2));
  made.push({
    file: "nether-vein-paper-doll", version: 1, name: `Made up ${i}`, title: "", type, build: next(ids(BUILDS[type])), face: next(ids(FACES)), hairstyle: next([...ids(HAIRSTYLES[type]), NONE]), beard: type === "male" ? next([...ids(BEARDS), NONE]) : NONE,
    skin: colour(), hair: colour(), underwear: colour(), emblem: random(2) ? colour() : NONE, mainHand: next([...fitting(type, "mainHand", "held"), NONE]), offHand: next([...fitting(type, "offHand", "held"), NONE]),
    worn, tints: Object.fromEntries(Object.keys(worn).filter(() => random(2)).map((key) => [key, colour()])), partTints: Object.fromEntries(parts.map(({ art }) => [art, colour()])),
  });
}

// ---- Everybody ----
// The saved characters as they are now, so that somebody can change them without a new record.
const saved = readdirSync(SAVED, { withFileTypes: true }).filter((entry) => entry.isDirectory()).flatMap(({ name }) => readdirSync(join(SAVED, name)).filter((file) => file.endsWith(".json")).map((file) => `${name}/${file}`)).sort();
const everybody = [...saved.map((file) => [file, JSON.parse(readFileSync(join(SAVED, file), "utf8"))]), ...made.map((character, i) => [`made-up/${i}`, character])];
save("paper-doll-characters.json", ["{", everybody.map(([name, character]) => `${JSON.stringify(name)}: ${JSON.stringify(character)}`).join(",\n"), "}"]);

// ---- Lists of sheets ----
// FNV-1a with 32 bits.
const check = (sum, text) => { for (let i = 0; i < text.length; i++) sum = Math.imul(sum ^ text.charCodeAt(i), 16777619); return sum; };
const line = ({ step, name, tint, light, opacity }) => [step, name, tint ?? "-", light, (opacity ? Math.min(1, opacity * NV.SHEETS.sheer) : 1).toFixed(3)].join(" ") + "\n";
const sheets = [];
for (const [name, character] of everybody) for (const animation of Object.keys(ANIMATIONS)) {
  if (!NV.canPlay(animation, NV.heldKinds(character))) continue;
  const doll = NV.dollOf(character);
  let sum = 2166136261;
  for (let facing = 0; facing < 8; facing++) for (let frame = 0; frame < NV.framesOf(animation); frame++) for (const use of NV.sheetsOf(NV.compose(doll, { facing, animation, frame }))) sum = check(sum, line(use));
  sheets.push([name, animation, (sum >>> 0).toString(16)].join(" "));
}
save("paper-doll-sheets.txt", sheets);
console.log(`${timing.length} times, ${weapons.length} pairs of weapons, ${everybody.length} characters, ${sheets.length} Animations`);
