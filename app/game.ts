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
type Status = "ready" | "playing" | "won" | "lost";
type Change = [index: number, before: Cell, after: Cell];
type Move = {
  changes: Change[];
  before: Status;
  after: Status;
  selected: number;
  firstReveal?: { values: number[]; seconds: number };
};
const HISTORY_LIMIT = 100;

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
  status: Status;
  history?: { moves: Move[]; cursor: number };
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
  return applyMove(sheet, 0, false, random, []);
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
  for (let n = 0; n < count; n++) {
    const pick = n + Math.floor(random() * (pool.length - n));
    [pool[n], pool[pick]] = [pool[pick], pool[n]];
  }
  return fieldFromMines(pool.slice(0, count));
}

function fieldFromMines(mines: number[]) {
  const values = Array<number>(SIZE).fill(0);
  for (const mine of mines) {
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

function copyBoard(sheet: Sheet): Sheet {
  return sheet.endless
    ? { ...sheet, endless: { ...sheet.endless, marks: { ...sheet.endless.marks } } }
    : { ...sheet, cells: [...sheet.cells] };
}

// Only mutate the copy. Replaying a change updates the counters just like a click.
function setCell(sheet: Sheet, n: number, cell: Cell) {
  const field = sheet.endless;
  if (!field) {
    sheet.cells[n] = cell;
    return;
  }
  const old = field.marks[n];
  field.flags += Number(cell === "flag") - Number(old === "flag");
  if ((old === "open" || cell === "open") && !hasMine(n, field.seed, sheet.density)) {
    field.opened += cell === "open" ? 1 : -1;
  }
  if (cell === "closed") delete field.marks[n];
  else field.marks[n] = cell;
}

function applyMove(sheet: Sheet, i: number, flag: boolean, random: () => number, changes: Change[]): Sheet {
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
  const result = copyBoard(next);
  function change(n: number, to: Cell) {
    const from = cellAt(result, n);
    if (from === to) return;
    changes.push([n, from, to]);
    setCell(result, n, to);
  }
  if (flag) {
    change(i, cell === "flag" ? "closed" : "flag");
    return result;
  }
  if (!result.endless && !result.values.length) {
    result.values = createField(i, mineCount(sheet.density), random);
  }

  // Bound a single flood on sparse infinite fields. A boundary zero can resume it.
  let expanded = 0;
  for (let k = 0; k < queue.length && expanded < 1024; k++) {
    const n = queue[k];
    if (cellAt(result, n) !== "closed") continue;
    const value = valueAt(result, n);
    change(n, "open");
    if (value < 0) return { ...result, status: "lost", selected: n };
    if (value === 0) queue.push(...neighbors(n, stride));
    expanded++;
  }
  const won = !result.endless && result.cells.every((c, n) => c === "open" || result.values[n] < 0);
  if (won) result.values.forEach((v, n) => { if (v < 0) change(n, "flag"); });
  return { ...result, status: won ? "won" : "playing" };
}

export function play(sheet: Sheet, i: number, flag: boolean, random = Math.random): Sheet {
  const changes: Change[] = [];
  const result = applyMove(sheet, i, flag, random, changes);
  if (!changes.length) return result;
  const { moves, cursor } = sheet.history ?? { moves: [], cursor: 0 };
  const history = moves.slice(Math.max(0, cursor - HISTORY_LIMIT + 1), cursor);
  history.push({ changes, before: sheet.status, after: result.status, selected: result.selected });
  return { ...result, history: { moves: history, cursor: history.length } };
}

export function stepHistory(sheet: Sheet, direction: "undo" | "redo"): Sheet {
  if (!sheet.history) return sheet;
  const undo = direction === "undo";
  const { moves, cursor } = sheet.history;
  const index = undo ? cursor - 1 : cursor;
  const move = moves[index];
  if (!move) return sheet;
  const result = copyBoard(sheet);
  for (const [n, before, after] of move.changes) {
    setCell(result, n, undo ? before : after);
  }
  result.status = undo ? move.before : move.after;
  result.selected = move.selected;
  const updated = moves.slice();
  // Keep the random field in the redo entry only while the sheet is unstarted.
  if (undo && move.before === "ready" && move.after !== "ready") {
    updated[index] = { ...move, firstReveal: { values: sheet.values, seconds: sheet.seconds } };
    result.values = [];
    result.seconds = 0;
  } else if (!undo && move.firstReveal) {
    result.values = move.firstReveal.values;
    result.seconds = move.firstReveal.seconds;
    updated[index] = { ...move, firstReveal: undefined };
  }
  result.history = { moves: updated, cursor: cursor + (undo ? -1 : 1) };
  return result;
}

// Export only the current board. Names, notes, other tabs and undo history stay local.
export function snapshot(sheet: Sheet) {
  const field = sheet.endless;
  const indices = field
    ? Object.keys(field.marks).map(Number).sort((a, b) => a - b)
    : sheet.cells.map((_, n) => n);
  // Sorted gaps compress long runs of open cells, including very distant rows.
  const gaps = (cells: number[]) => cells.map((n, i) => i ? n - cells[i-1] : n);
  return {
    version: 1, density: sheet.density, seconds: sheet.seconds,
    selected: sheet.selected, zoom: sheet.zoom, seed: field?.seed ?? null,
    mines: gaps(indices.filter(n => sheet.values[n] === -1)),
    opened: gaps(indices.filter(n => cellAt(sheet, n) === "open")),
    flags: gaps(indices.filter(n => cellAt(sheet, n) === "flag")),
  };
}

export function restoreSnapshot(input: unknown): Sheet {
  function requireValid(condition: boolean): asserts condition {
    if (!condition) throw new Error("잘못된 게임 데이터입니다.");
  }
  requireValid(!!input && typeof input === "object");
  const { version, density, seconds, selected, zoom, seed, mines, opened, flags } =
    input as ReturnType<typeof snapshot>;
  const limit = seed === null ? SIZE : STRIDE * MAX_ROWS;
  const inRange = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max;
  requireValid(version === 1 && inRange(density, 10, 30) && inRange(seconds, 0, Number.MAX_SAFE_INTEGER));
  requireValid(inRange(zoom, 50, 200) && inRange(selected, 0, limit - 1));
  requireValid(seed === null || inRange(seed, 0, 2 ** 32 - 1));

  function expand(gaps: number[]) {
    requireValid(Array.isArray(gaps) && gaps.length <= limit);
    let index = 0;
    return gaps.map((gap, i) => {
      requireValid(inRange(gap, i === 0 ? 0 : 1, limit - 1 - index));
      index += gap;
      return index;
    });
  }

  const sheet = { ...newSheet(0, density), seconds, selected, zoom };
  const minePositions = expand(mines);
  if (seed !== null) {
    requireValid(!minePositions.length);
    sheet.cells = [];
    sheet.endless = { seed, marks: {}, opened: 0, flags: 0 };
  } else if (minePositions.length) {
    requireValid(minePositions.length === mineCount(density));
    sheet.values = fieldFromMines(minePositions);
  }
  // Rebuild clues, counters and the outcome from the board, never from link metadata.
  let hits = 0;
  for (const n of expand(opened)) {
    if (valueAt(sheet, n) === -1) hits++;
    setCell(sheet, n, "open");
  }
  requireValid(hits <= 1);
  for (const n of expand(flags)) {
    requireValid(cellAt(sheet, n) === "closed");
    setCell(sheet, n, "flag");
  }
  if (sheet.endless) {
    requireValid([0, 1, STRIDE, STRIDE + 1].every(n => cellAt(sheet, n) === "open"));
  } else {
    requireValid(Boolean(opened.length) === Boolean(minePositions.length));
  }
  if (hits) sheet.status = "lost";
  else if (!sheet.endless && opened.length === SIZE - minePositions.length && minePositions.length) {
    sheet.status = "won";
  } else if (opened.length) sheet.status = "playing";
  return sheet;
}
