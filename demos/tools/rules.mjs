// Loads the rules of the Paper Doll in Node, where no page does it. They are all in globalThis.NV.
import { createRequire } from "node:module";

const load = createRequire(import.meta.url);
for (const name of ["animations", "equipment", "draw-order", "hidden-parts", "paper-doll", "choices", "character"]) load(`../paper-doll/${name}.js`);
export const NV = globalThis.NV;
