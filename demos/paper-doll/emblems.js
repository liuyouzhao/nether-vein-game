// The emblems that a Party can choose. Pure data. A picture is 100 x 100, and it has one
// colour. fill are areas, lines are [width at the start, width at the end, x, y, x, y,
// ...], and cut is taken away from both.
((NV) => {
  const mirrored = (path) => path.replace(/([\d.]+) ([\d.]+)/g, (_, x, y) => `${100 - x} ${y}`);
  const both = (...paths) => paths.flatMap((path) => [path, mirrored(path)]);

  const EMBLEMS = {
    wolf: {
      name: "Wolf Head",
      fill: both("M50 97 L41 88 L36 74 L24 72 L27 64 L12 60 L19 51 L8 44 L16 36 L14 4 L34 22 L42 19 L50 23 Z"),
      cut: [...both("M24 42 L44 53 L41 58 L30 53 Z", "M20 15 L30 26 L21 34 Z", "M46 60 L43 78 L41 70 Z"), "M41 82 L59 82 L50 91 Z"],
    },
    bat: {
      name: "Bat",
      fill: both("M50 34 L47 32 L42 18 L40 34 L36 38 C30 26 16 20 2 24 C10 32 12 42 10 56 C18 48 26 50 28 62 C34 54 42 58 44 70 L50 84 Z"),
      cut: both("M44 38 L48 41 L44 42 Z"),
    },
    raven: {
      name: "Raven",
      fill: ["M1 37 C8 27 16 20 25 17 C32 6 47 8 51 21 C58 32 74 42 84 58 L99 90 L88 85 L86 95 L76 82 L70 86 L64 74 C46 76 31 66 29 48 C28 40 29 36 26 31 C18 31 8 33 1 37 Z", "M30 44 L22 50 L30 52 L24 59 L33 59 L30 67 L42 66 Z"],
      lines: [[5, 3, 46, 70, 43, 94], [5, 3, 56, 72, 55, 94], [3, 1, 43, 93, 32, 97], [3, 1, 43, 93, 48, 98], [3, 1, 55, 93, 46, 97], [3, 1, 55, 93, 63, 98]],
      cut: ["M33 18 L39 19 L37 23 L32 22 Z", "M46 38 C58 46 70 58 80 76 C64 70 50 58 46 38 Z", "M4 36 C12 30 20 26 27 25 L27 26.500 C20 28 12 31 4 36 Z"],
    },
    tower: {
      name: "Tower",
      fill: ["M22 6 L35 6 L35 16 L43 16 L43 6 L57 6 L57 16 L65 16 L65 6 L78 6 L78 32 L70 38 L70 82 L80 94 L20 94 L30 82 L30 38 L22 32 Z"],
      cut: ["M41 94 L41 76 C41 64 59 64 59 76 L59 94 Z", "M46 42 L54 42 L54 58 L46 58 Z", "M30 27 L70 27 L70 30 L30 30 Z"],
    },
    sword: {
      name: "Sword",
      fill: ["M50 98 L42 86 L43 32 L57 32 L58 86 Z", "M20 22 L30 25 L70 25 L80 22 L80 33 L70 32 L30 32 L20 33 Z", "M46 25 L46 12 L54 12 L54 25 Z", "M42 8 L46 2 L54 2 L58 8 L54 14 L46 14 Z"],
      cut: ["M49 38 L51 38 L51 80 L49 80 Z"],
    },
    cross: {
      name: "Cross",
      fill: ["M36 3 L64 3 C58 14 56 24 56 34 C68 34 80 32 92 26 L92 54 C80 48 68 46 56 46 C56 64 58 80 66 97 L34 97 C42 80 44 64 44 46 C32 46 20 48 8 54 L8 26 C20 32 32 34 44 34 C44 24 42 14 36 3 Z"],
    },
    skull: {
      name: "Skull",
      fill: both("M50 4 C24 4 12 22 12 42 C12 54 16 60 24 66 L27 78 L31 80 L32 94 L50 96 Z"),
      cut: [...both("M22 42 C24 34 42 36 43 46 C43 56 30 62 24 56 C21 53 21 47 22 42 Z", "M50 56 L43 70 L50 68 Z", "M40 80 L42.500 80 L42.500 97 L40 97 Z"), "M48.800 80 L51.200 80 L51.200 98 L48.800 98 Z"],
    },
    tree: {
      name: "Tree",
      fill: ["M44 98 L46 70 L54 70 L56 98 Z"],
      lines: [
        [11, 8, 50, 90, 49, 60], [8, 3, 49, 62, 53, 40, 48, 22, 51, 3], [7, 2, 49, 64, 34, 50, 24, 46, 8, 48], [7, 2, 51, 60, 68, 48, 78, 40, 94, 40],
        [5, 2, 34, 50, 28, 34, 16, 24], [5, 2, 52, 44, 38, 30, 34, 10], [5, 2, 66, 50, 70, 32, 84, 18], [4, 2, 52, 36, 62, 22, 64, 8],
        [4, 2, 28, 36, 12, 34], [4, 2, 70, 34, 60, 26], [7, 2, 48, 90, 34, 95, 20, 98], [7, 2, 52, 90, 66, 95, 80, 98], [4, 2, 26, 46, 14, 60], [4, 2, 76, 42, 88, 56],
      ],
    },
  };

  // ---- As pixels ----
  function outline(path) {
    const numbers = (text) => text.trim().split(/[\s,]+/).map(Number), points = [];
    for (const [, kind, rest] of path.matchAll(/([MLC])([^MLCZ]*)/g)) {
      const n = numbers(rest);
      if (kind !== "C") points.push(n);
      else {
        const from = points.at(-1);
        for (let i = 1; i <= 12; i++) {
          const t = i / 12, s = 1 - t;
          points.push([0, 1].map((k) => s ** 3 * from[k] + 3 * s * s * t * n[k] + 3 * s * t * t * n[2 + k] + t ** 3 * n[4 + k]));
        }
      }
    }
    return points;
  }
  // Where a horizontal line goes through an outline, from left to right. Between the
  // first and the second place it is inside, and so on.
  function crossings(points, y) {
    const found = [];
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if (a[1] > y !== b[1] > y) found.push(((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]);
    }
    return found.sort((m, n) => m - n);
  }
  function inside(places, x) {
    for (let i = 0; i < places.length; i += 2) if (x > places[i] && x < places[i + 1]) return true;
    return false;
  }
  function onLine([from, to, ...p], x, y) {
    const pieces = p.length / 2 - 1;
    for (let i = 0; i < pieces; i++) {
      const [ax, ay, bx, by] = p.slice(i * 2, i * 2 + 4), dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < (from + ((to - from) * (i + t)) / pieces) / 2) return true;
    }
    return false;
  }
  // How much of every pixel is covered, from 0 to 255: { size, cover }.
  const SIZE = 128, FINE = 3, masks = new Map();
  function emblemMask(id) {
    if (masks.has(id)) return masks.get(id);
    const { fill = [], lines = [], cut = [] } = EMBLEMS[id], areas = fill.map(outline), holes = cut.map(outline), cover = new Uint8Array(SIZE * SIZE);
    const WIDE = SIZE * FINE, middle = (n) => ((n + 0.5) * 100) / WIDE, counts = new Uint8Array(SIZE * SIZE);
    for (let j = 0; j < WIDE; j++) {
      const y = middle(j), ways = areas.map((a) => crossings(a, y)), gaps = holes.map((h) => crossings(h, y));
      for (let i = 0; i < WIDE; i++) {
        const x = middle(i);
        if ((ways.some((w) => inside(w, x)) || lines.some((l) => onLine(l, x, y))) && !gaps.some((g) => inside(g, x))) counts[Math.floor(j / FINE) * SIZE + Math.floor(i / FINE)]++;
      }
    }
    counts.forEach((count, i) => (cover[i] = (count / FINE ** 2) * 255));
    const mask = { size: SIZE, cover };
    masks.set(id, mask);
    return mask;
  }

  Object.assign(NV, { EMBLEMS, emblemMask });
})((globalThis.NV ??= {}));
