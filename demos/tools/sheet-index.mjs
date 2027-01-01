// The index of the sheets as a small binary file for the C++ version, index.bin. All numbers have their lowest byte first.
//
//   "NVSHEETS1"
//   u32  length of the head, and then the head as JSON: { skin, hair, light, underwear, trim, sheer, animations,
//        sizes: [{ size, scale, facings, count }] }
//   u32  number of all cells of all sheets
//   then for every size, in the order of the head, its sheets one after another:
//     u16  length of the name, and the name
//     u16  width and u16 height of a cell
//     u16  number of cells, and for each one i16 x and i16 y: its upper left corner, seen from the ground point.
//          An empty cell has -32768 twice
const EMPTY = -32768;

export function packIndex({ sizes, ...head }) {
  const lists = Object.entries(sizes).map(([size, { sheets, scale, facings }]) => ({ size: +size, scale, facings, sheets: Object.entries(sheets) }));
  const text = Buffer.from(JSON.stringify({ ...head, sizes: lists.map(({ sheets, ...size }) => ({ ...size, count: sheets.length })) })), all = lists.flatMap(({ sheets }) => sheets);
  const cells = all.reduce((sum, [, { at }]) => sum + at.length, 0), out = Buffer.alloc(9 + 4 + text.length + 4 + all.reduce((sum, [name]) => sum + 8 + Buffer.byteLength(name), 0) + cells * 4);
  let p = out.write("NVSHEETS1");
  p = out.writeUInt32LE(text.length, p);
  p += text.copy(out, p);
  p = out.writeUInt32LE(cells, p);
  for (const [name, { width, height, at }] of all) {
    p = out.writeUInt16LE(Buffer.byteLength(name), p);
    p += out.write(name, p);
    for (const number of [width, height, at.length]) p = out.writeUInt16LE(number, p);
    for (const corner of at) for (const number of corner || [EMPTY, EMPTY]) p = out.writeInt16LE(number, p);
  }
  return out;
}
