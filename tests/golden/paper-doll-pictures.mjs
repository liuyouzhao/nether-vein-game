// Makes reference pictures with the HTML version, for tests/paper-doll-pictures-test.cpp:
//
//   node tests/golden/paper-doll-pictures.mjs
//
// It needs the finished sheets and Google Chrome (or its path in CHROME). The pictures go to build/paper-doll-pictures and
// are not in the repository. Every one is a figure in the size of its sheets, without its shadow. list.txt says what they are.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { NV } from "../../demos/tools/rules.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), DEMOS = join(HERE, "../../demos"), SAVED = join(DEMOS, "savings/paperdolls"), OUT = join(HERE, "../../build/paper-doll-pictures"), BROWSERS = 4;
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// ---- What is shown ----
let seed = 11;
const random = (count) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0), Math.floor((seed / 2 ** 32) * count));
const made = JSON.parse(readFileSync(join(HERE, "paper-doll-characters.json"), "utf8"));
const saved = readdirSync(SAVED, { withFileTypes: true }).filter((entry) => entry.isDirectory()).flatMap(({ name }) => readdirSync(join(SAVED, name)).filter((file) => file.endsWith(".json")).map((file) => `${name}/${file}`)).sort();
const everybody = [...saved.map((name) => [name, JSON.parse(readFileSync(join(SAVED, name), "utf8"))]), ...made.map((character, i) => [`made-up/${i}`, character])], pictures = [];
for (const [name, character] of everybody) {
  const possible = Object.keys(NV.ANIMATIONS).filter((id) => NV.canPlay(id, NV.heldKinds(character)));
  // Holes are made for things below a cloak or robe, so these characters are shown more often.
  const times = character.worn["back-cloak"] && (character.worn["waist-hanging"] || character.offHand !== NV.NONE) ? 4 : 2;
  for (let i = 0; i < times; i++) {
    const animation = possible[random(possible.length)], large = i === 0 && random(4) === 0;
    pictures.push({ name, character, ...(large ? { size: 233, animation: "idlePeace", facing: 1, frame: random(8) } : { size: 180, animation, facing: random(8), frame: random(NV.framesOf(animation)) }) });
  }
}

// ---- The page ----
const PAGE = ["paper-doll/animations", "paper-doll/equipment", "paper-doll/draw-order", "paper-doll/hidden-parts", "paper-doll/paper-doll", "paper-doll/choices", "paper-doll/character", "rendering/sheet-adapter", "sheets/index"].map((file) => `<script src="/${file}.js"></script>`).join("");
const TYPES = { ".js": "text/javascript", ".png": "image/png" };
const server = createServer((request, response) => {
  const path = normalize(new URL(request.url, "http://localhost").pathname);
  if (path === "/") return response.setHeader("content-type", "text/html").end("<!doctype html>" + PAGE);
  try {
    const file = readFileSync(join(DEMOS, path));
    response.setHeader("content-type", TYPES[extname(path)] ?? "text/plain").end(file);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

// Runs in the page. Returns the picture, and where the ground point is in it.
async function draw({ character, size, animation, facing, frame }) {
  const FAR = 400;
  NV.useSheetSize(size);
  const figure = NV.compose(NV.dollOf(character), { facing, animation, frame }), canvas = Object.assign(document.createElement("canvas"), { width: 2 * FAR, height: 2 * FAR });
  const ready = () => Promise.all(NV.sheetsOf(figure).map(async ({ name }) => { const image = new Image(); image.src = NV.sheetFile(name); await image.decode(); }));
  await ready();
  const adapter = new NV.SheetAdapter(canvas), view = { x: FAR, y: FAR, zoom: NV.SHEETS.sizes[size].scale };
  adapter.shadow = () => {};
  // The adapter loads its sheets when it draws, so it draws until the picture stays the same.
  let last = "";
  for (let i = 0; i < 100; i++) {
    adapter.begin(view);
    adapter.drawFigure(figure, 0, 0);
    await new Promise((done) => setTimeout(done, 15));
    const now = canvas.toDataURL("image/png");
    if (now === last && i > 3) break;
    last = now;
  }
  return last.split(",")[1];
}

// ---- The browsers ----
async function browser(work) {
  const profile = mkdtempSync(join(tmpdir(), "paper-doll-"));
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--remote-debugging-port=0", `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: "ignore" });
  const pause = (time) => new Promise((done) => setTimeout(done, time));
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    await pause(200);
    try {
      const port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(({ type, url }) => type === "page" && url.startsWith("http"));
    } catch {}
  }
  if (!page) throw new Error("The browser does not start");
  const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map();
  await new Promise((done) => (socket.onopen = done));
  socket.onmessage = ({ data }) => { const { id, result } = JSON.parse(data); waiting.get(id)?.(result); };
  let count = 0;
  const run = async (expression) => {
    const { result, exceptionDetails } = await new Promise((done) => { waiting.set(++count, done); socket.send(JSON.stringify({ id: count, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } })); });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  while (!(await run("document.readyState === 'complete' && Boolean(globalThis.NV?.SHEETS && NV.SheetAdapter)"))) await pause(200);
  await run(draw.toString());
  await work(run);
  socket.close();
  await new Promise((done) => { chrome.on("exit", done); chrome.kill(); });
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

mkdirSync(OUT, { recursive: true });
let next = 0;
await Promise.all(Array.from({ length: BROWSERS }, () => browser(async (run) => {
  while (next < pictures.length) {
    const i = next++;
    writeFileSync(join(OUT, i + ".png"), Buffer.from(await run(`draw(${JSON.stringify(pictures[i])})`), "base64"));
  }
})));
writeFileSync(join(OUT, "list.txt"), pictures.map(({ name, size, animation, facing, frame }, i) => [i, name, size, animation, facing, frame].join(" ")).join("\n") + "\n");
server.close();
console.log(pictures.length, "pictures");
