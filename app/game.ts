export const COLS = 20;
export const ROWS = 24;
export const DEFAULT_DENSITY = 15;
const SIZE = COLS * ROWS;
export const mineCount = (density: number) => Math.round(SIZE * density / 100);
export const MINES = mineCount(DEFAULT_DENSITY);

// Pack a column and row into a safe integer without allocating intervening cells.
export const STRIDE = 2 ** 26;
export const MAX_ROWS = 2 ** 27;

export function columnLabel(x: number) {
  let name = "";
  for (let n = x + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + (n - 1) % 26) + name;
  }
  return name;
}

export function address(i: number, stride = COLS) {
  return columnLabel(i % stride) + (Math.floor(i / stride) + 1);
}

export function indexOfCell(text: string, stride = COLS) {
  const match = /^([A-Z]{1,6})([1-9]\d*)$/.exec(text.trim().toUpperCase());
  if (!match) return -1;
  let col = 0;
  for (const letter of match[1]) col = col * 26 + letter.charCodeAt(0) - 64;
  const row = Number(match[2]);
  if (col > stride || row > (stride === COLS ? ROWS : MAX_ROWS)) return -1;
  return (row - 1) * stride + col - 1;
}

type Cell = "closed" | "flag" | "open";
type Endless = {
  seed: number;
  marks: Partial<Record<number, "flag" | "open">>;
  opened: number;
  flags: number;
};

export type Sheet = {
  id: number;
  name: string;
  note: string;
  selected: number;
  seconds: number;
  zoom: number;
  status: "ready" | "playing" | "won" | "lost";
  density: number;
  endless?: Endless;
  values: number[];
  cells: Cell[];
};

export function newSheet(id: number, density = DEFAULT_DENSITY, infinite = false, random = Math.random): Sheet {
  const sheet: Sheet = {
    id, name: "Sheet" + id, note: "", selected: 0, seconds: 0, zoom: 100, density,
    status: "ready", values: [], cells: infinite ? [] : Array(SIZE).fill("closed"),
  };
  if (!infinite) return sheet;
  sheet.endless = { seed: Math.floor(random() * 2 ** 32), marks: {}, opened: 0, flags: 0 };
  // Infinite games always begin at A1, before any scrolling or input.
  return play(sheet, 0, false);
}

export function neighbors(i: number, stride = COLS) {
  const row = Math.floor(i / stride);
  const col = i % stride;
  const rows = stride === COLS ? ROWS : MAX_ROWS;
  const result: number[] = [];
  for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
    for (let x = Math.max(0, col - 1); x <= Math.min(stride - 1, col + 1); x++) {
      if (y !== row || x !== col) result.push(y * stride + x);
    }
  }
  return result;
}

function createField(first: number, count: number, random: () => number) {
  const safe = new Set([first, ...neighbors(first)]);
  const pool = Array.from({ length: SIZE }, (_, i) => i).filter(i => !safe.has(i));
  const values = Array<number>(SIZE).fill(0);
  for (let n = 0; n < count; n++) {
    const pick = n + Math.floor(random() * (pool.length - n));
    const mine = pool[pick];
    pool[pick] = pool[n];
    values[mine] = -1;
    for (const i of neighbors(mine)) {
      if (values[i] !== -1) values[i]++;
    }
  }
  return values;
}

// Deterministic coordinate hash. Neighbors share the same field across scroll boundaries.
function hasMine(i: number, seed: number, density: number) {
  const x = i % STRIDE;
  const y = Math.floor(i / STRIDE);
  if (x <= 1 && y <= 1) return false;
  let h = seed ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32 < density / 100;
}

export function valueAt(sheet: Sheet, i: number) {
  if (!sheet.endless) return sheet.values[i];
  const { seed } = sheet.endless;
  if (hasMine(i, seed, sheet.density)) return -1;
  let count = 0;
  for (const n of neighbors(i, STRIDE)) if (hasMine(n, seed, sheet.density)) count++;
  return count;
}

export function cellAt(sheet: Sheet, i: number): Cell {
  return sheet.endless ? sheet.endless.marks[i] ?? "closed" : sheet.cells[i];
}

export function play(sheet: Sheet, i: number, flag: boolean, random = Math.random): Sheet {
  const next = { ...sheet, selected: i };
  if (sheet.status === "won" || sheet.status === "lost") return next;
  const cell = cellAt(sheet, i);
  if (flag && cell === "open" || !flag && cell === "flag") return next;
  const stride = sheet.endless ? STRIDE : COLS;
  let queue = [i];
  if (cell === "open") {
    const around = neighbors(i, stride);
    if (around.filter(n => cellAt(sheet, n) === "flag").length !== valueAt(sheet, i)) return next;
    queue = around;
  }
  if (sheet.endless) {
    next.endless = { ...sheet.endless, marks: { ...sheet.endless.marks } };
  } else {
    next.cells = [...sheet.cells];
  }
  if (flag) {
    if (next.endless) {
      if (cell === "flag") delete next.endless.marks[i];
      else next.endless.marks[i] = "flag";
      next.endless.flags += cell === "flag" ? -1 : 1;
    } else next.cells[i] = cell === "flag" ? "closed" : "flag";
    return next;
  }
  if (!next.endless && !next.values.length) {
    next.values = createField(i, mineCount(sheet.density), random);
  }

  // Bound a single flood on sparse infinite fields. A boundary zero can resume it.
  let expanded = 0;
  for (let k = 0; k < queue.length && expanded < 1024; k++) {
    const n = queue[k];
    if (cellAt(next, n) !== "closed") continue;
    const value = valueAt(next, n);
    if (next.endless) {
      next.endless.marks[n] = "open";
      if (value >= 0) next.endless.opened++;
    } else next.cells[n] = "open";
    if (value < 0) return { ...next, status: "lost", selected: n };
    if (value === 0) queue.push(...neighbors(n, stride));
    expanded++;
  }
  const won = !next.endless && next.cells.every((c, n) => c === "open" || next.values[n] < 0);
  if (won) next.values.forEach((v, n) => { if (v < 0) next.cells[n] = "flag"; });
  return { ...next, status: won ? "won" : "playing" };
}
