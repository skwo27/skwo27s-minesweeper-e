import { test } from "node:test";
import assert from "node:assert/strict";
import { address, COLS, indexOfCell, MINES, neighbors, newSheet, play, ROWS, cellAt, STRIDE, valueAt, stepHistory, snapshot, restoreSnapshot } from "../app/game.ts";
import { encodeProgress, decodeProgress } from "../app/share.ts";

const size = COLS * ROWS;
const random = () => 0.5;
const undo = sheet => stepHistory(sheet, "undo");
const redo = sheet => stepHistory(sheet, "redo");

async function roundTrip(sheet) {
  const code = await encodeProgress(snapshot(sheet));
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  const data = await decodeProgress(code);
  const restored = restoreSnapshot(data);
  for (const key of ["zoom", "seconds", "selected", "density", "cells", "values", "endless", "status"]) {
    assert.deepEqual(restored[key], sheet[key], key);
  }
  assert.equal(restored.history, undefined);
  assert.equal(restored.note, "");
  assert.ok(!JSON.stringify(data).includes("PRIVATE"));
  return restored;
}

test("shared ordinary sheets preserve pre-game flags, clues, timer and outcomes without personal data", async () => {
  const ready = play(newSheet(4, 17), 1, true);
  await roundTrip(ready);
  const started = {...play(ready, 0, false, random), name:"PRIVATE", note:"PRIVATE", zoom:125, seconds:135};
  const received = await roundTrip(started);
  const mine = received.values.indexOf(-1);
  await roundTrip(play(received, mine, false));
  let completed = play(received, 1, true);
  for (let i = 0; i < size; i++) {
    if (completed.cells[i] === "closed" && completed.values[i] >= 0) completed = play(completed, i, false);
  }
  assert.equal(completed.status, "won");
  await roundTrip(completed);
});

test("infinite share restores distant marks, seed, score and loss", async () => {
  const base = newSheet(1, 20, true, () => 0);
  const far = indexOfCell("ZZ4000000", STRIDE);
  const cells = Array.from({length: 200}, (_, i) => far+i);
  const safe = cells.find(i => valueAt(base, i) === 0);
  const mine = cells.find(i => valueAt(base, i) < 0);
  const opened = play(base, safe, false);
  const received = await roundTrip(play(opened, far+400, true));
  await roundTrip(play(received, mine, false));
});

test("invalid, overlapping, oversized and truncated progress is rejected", async () => {
  const base = snapshot(newSheet(1, 15, true, random));
  for (const patch of [{seed:-1}, {density:0}, {version:2}, {selected:-1}, {opened:[]},
    {opened:[0,0]}, {flags:[0]}, {flags:[Number.MAX_SAFE_INTEGER,1]}, {seconds:1.2}]) {
    assert.throws(() => restoreSnapshot({...base, ...patch}));
  }
  assert.throws(() => restoreSnapshot({...snapshot(newSheet(1)), mines:[0]}));
  const code = await encodeProgress(base);
  await assert.rejects(decodeProgress(code.slice(0,-5)));
  await assert.rejects(decodeProgress("???"));
  await assert.rejects(encodeProgress("a".repeat(1024*1024)));
});

test("cell addresses round-trip, including corners", () => {
  for (let i = 0; i < size; i++) assert.equal(indexOfCell(address(i)), i);
  assert.equal(indexOfCell(" b2 "), COLS + 1);
  for (const invalid of ["A0","A25","U1","1","A1x","AA1"]) assert.equal(indexOfCell(invalid), -1);
  assert.deepEqual(neighbors(COLS - 1), [COLS - 2, COLS * 2 - 2, COLS * 2 - 1]);
});

test("every possible first click guarantees a zero and a safe neighborhood", () => {
  for (let i = 0; i < size; i++) {
    const sheet = play(newSheet(1), i, false, random);
    assert.equal(sheet.values.filter(v => v < 0).length, MINES);
    assert.equal(sheet.values[i], 0);
    assert.equal(sheet.cells[i], "open");
    for (const n of neighbors(i)) assert.equal(sheet.cells[n], "open");
  }
});

test("each number matches the neighboring mines", () => {
  const {values} = play(newSheet(1), 18, false, random);
  values.forEach((value,i) => {
    if (value >= 0) assert.equal(value, neighbors(i).filter(n => values[n] < 0).length);
  });
});

test("flags block reveals and flood fill and do not affect other sheets", () => {
  const original = newSheet(1);
  const flagged = play(original, 1, true);
  const second = newSheet(2);
  assert.equal(play(flagged, 1, false).status, "ready");
  const opened = play(flagged, 0, false, random);
  assert.equal(opened.cells[1], "flag");
  assert.equal(play(opened, 1, true).cells[1], "closed");
  assert.deepEqual(original.cells, second.cells);
  assert.equal(flagged.values.length, 0);
});

test("loss freezes the field and a fresh sheet is empty", () => {
  const sheet = play(newSheet(1), 0, false, random);
  const lost = play(sheet, sheet.values.indexOf(-1), false);
  assert.equal(lost.status, "lost");
  assert.deepEqual(play(lost, 10, true).cells, lost.cells);
  assert.deepEqual(play(lost, 20, false).cells, lost.cells);
  assert.ok(newSheet(2).cells.every(c => c === "closed"));
});

test("chording with correct flags opens all neighboring cells, wrong flags can lose", () => {
  const sheet = play(newSheet(1), 0, false, random);
  const i = sheet.values.findIndex((value,i) => value > 0 && sheet.cells[i] === "open" &&
    neighbors(i).some(n => sheet.cells[n] === "closed" && sheet.values[n] >= 0));
  assert.ok(i >= 0);
  const mines = neighbors(i).filter(n => sheet.values[n] === -1);
  const safe = neighbors(i).filter(n => sheet.values[n] >= 0 && sheet.cells[n] === "closed");
  const partial = mines.slice(1).reduce((s,n) => play(s,n,true),sheet);
  assert.deepEqual(play(partial,i,false).cells, partial.cells);
  assert.equal(play(play(partial,safe[0],true),i,false).status,"lost");
  const chord = play(play(partial,mines[0],true),i,false);
  assert.ok(safe.every(n => chord.cells[n] === "open"));
  assert.deepEqual(undo(chord).cells, play(partial,mines[0],true).cells);
  assert.deepEqual(redo(undo(chord)).cells, chord.cells);
});

test("opening all safe cells wins and marks remaining mines", () => {
  let sheet = play(newSheet(1), 1, false, random);
  for (let i = 0; i < size; i++) {
    if (sheet.values[i] >= 0 && sheet.cells[i] === "closed") sheet = play(sheet, i, false);
  }
  assert.equal(sheet.status, "won");
  assert.equal(sheet.cells.filter(c => c === "flag").length, MINES);
  const previous = undo(sheet);
  assert.equal(previous.status, "playing");
  assert.ok(previous.cells.every(c => c !== "flag"));
  assert.equal(redo(previous).status, "won");
  assert.deepEqual(redo(previous).cells, sheet.cells);
  assert.deepEqual(play(sheet, 0, false).cells, sheet.cells);
});

test("undo and redo restore the first flood, field and timer across saves", () => {
  const flagged = play(newSheet(1), 1, true);
  const started = { ...play(flagged, 0, false, random), seconds: 17 };
  const reset = undo(started);
  assert.equal(reset.status, "ready");
  assert.equal(reset.seconds, 0);
  assert.deepEqual(reset.cells, flagged.cells);
  assert.deepEqual(reset.values, []);
  const restored = redo(JSON.parse(JSON.stringify(reset)));
  assert.equal(restored.status, "playing");
  assert.equal(restored.seconds, 17);
  assert.deepEqual(restored.values, started.values);
  assert.deepEqual(restored.cells, started.cells);
  const mine = started.values.indexOf(-1);
  const retry = play(reset, mine, false, random);
  assert.equal(retry.values[mine], 0);
  assert.equal(redo(retry), retry);
});

test("no-op clicks preserve redo, new moves branch, and other edits survive undo", () => {
  const first = play(newSheet(1), 4, true);
  const second = play(first, 4, true);
  const back = undo({ ...second, note:"memo", name:"renamed", zoom:120 });
  assert.equal(back.name, "renamed");
  assert.equal(back.note, "memo");
  assert.equal(back.zoom, 120);
  assert.deepEqual(back.cells, first.cells);
  assert.deepEqual(redo(play(back, 4, false)).cells, second.cells);
  const fresh = play(back, 5, true);
  assert.equal(redo(fresh), fresh);
  assert.deepEqual(undo(undo(fresh)).cells, newSheet(1).cells);
  assert.deepEqual(second.cells, newSheet(1).cells);
});

test("undoing a loss resumes play and redo reveals the same mine", () => {
  const board = play(newSheet(1), 0, false, random);
  const mine = board.values.indexOf(-1);
  const lost = play(board, mine, false);
  const back = undo(lost);
  assert.equal(back.status, "playing");
  assert.deepEqual(back.cells, board.cells);
  assert.equal(redo(back).status, "lost");
  assert.deepEqual(redo(back).cells, lost.cells);
  assert.equal(play(back, mine, true).cells[mine], "flag");
});

test("infinite history preserves the initial A1 and restores distant counters", () => {
  const base = newSheet(2, 15, true, random);
  assert.equal(undo(base), base);
  const far = indexOfCell("ZZ4000000", STRIDE);
  const region = Array.from({length: 200}, (_,i) => far + i);
  const safe = region.find(i => valueAt(base, i) === 0);
  const mine = region.find(i => valueAt(base, i) < 0);
  assert.ok(safe && mine);
  const flagged = play(base, far + 500, true);
  const opened = play(flagged, safe, false);
  const lost = play(opened, mine, false);
  assert.equal(lost.status, "lost");
  const back = undo(undo(undo(lost)));
  assert.deepEqual(back.endless, base.endless);
  assert.equal(undo(back), back);
  const restored = redo(redo(JSON.parse(JSON.stringify(back))));
  assert.deepEqual(restored.endless, opened.endless);
  assert.deepEqual(redo(restored).endless, lost.endless);
  assert.equal(redo(restored).status, "lost");
});

test("history is capped at the last 100 real moves", () => {
  let sheet = newSheet(1);
  for (let i = 0; i < 105; i++) sheet = play(sheet, i, true);
  for (let i = 0; i < 100; i++) sheet = undo(sheet);
  assert.equal(undo(sheet), sheet);
  assert.equal(sheet.cells.filter(c => c === "flag").length, 5);
  for (let i = 0; i < 100; i++) sheet = redo(sheet);
  assert.equal(redo(sheet), sheet);
  assert.equal(sheet.cells.filter(c => c === "flag").length, 105);
});

test("finite sheets use the selected mine density", () => {
  for (const [density, count] of [[10,48], [15,72], [20,96], [17,82], [30,144]]) {
    const board = newSheet(1, density);
    assert.equal(board.status, "ready");
    const started = play(board, 82, false, random);
    assert.equal(started.values[82], 0);
    assert.equal(started.values.filter(v => v < 0).length, count);
  }
});

test("infinite sheets always open at A1, with a safe 2 by 2 corner", () => {
  for (const density of [10, 15, 20, 30]) {
    for (let seed = 0; seed < 30; seed++) {
      const sheet = newSheet(1, density, true, () => seed / 30);
      assert.equal(sheet.selected, 0);
      assert.equal(sheet.status, "playing");
      assert.equal(valueAt(sheet, 0), 0);
      for (const n of [0,1,STRIDE,STRIDE+1]) assert.equal(cellAt(sheet,n), "open");
      assert.equal(sheet.endless.opened, Object.keys(sheet.endless.marks).length);
      assert.ok(sheet.endless.opened <= 1024);
    }
  }
});

test("infinite addresses cross column and row boundaries without wrapping", () => {
  for (const label of ["A1","U25","Z30","AA30","ZZ4000000","AAA10000000","XFD1048576"]) {
    const n = indexOfCell(label, STRIDE);
    assert.equal(address(n, STRIDE), label);
  }
  assert.equal(indexOfCell("A0", STRIDE), -1);
  assert.equal(indexOfCell("A134217729", STRIDE), -1);
  assert.equal(neighbors(0, STRIDE).length, 3);
  assert.equal(neighbors(STRIDE, STRIDE).length, 5);
  const edge = indexOfCell("T24", STRIDE);
  assert.ok(neighbors(edge, STRIDE).includes(indexOfCell("U25", STRIDE)));
});

test("the same infinite field and flags survive serialization at distant coordinates", () => {
  const sheet = newSheet(1, 20, true, random);
  const far = indexOfCell("ZZ4000000", STRIDE);
  const flagged = play(sheet, far, true);
  const loaded = JSON.parse(JSON.stringify(flagged));
  assert.equal(cellAt(loaded, far), "flag");
  assert.equal(loaded.endless.flags, 1);
  assert.equal(cellAt(sheet, far), "closed");
  assert.equal(loaded.endless.opened, sheet.endless.opened);
  assert.equal(Object.keys(loaded.endless.marks).length, sheet.endless.opened + 1);
  assert.equal(play(loaded, far, true).endless.flags, 0);
  for (let i = far; i < far + 200; i++) {
    const v = valueAt(loaded, i);
    assert.equal(v, valueAt(sheet, i));
    if (v >= 0) assert.equal(v, neighbors(i, STRIDE).filter(n => valueAt(sheet, n) < 0).length);
  }
});

test("infinite scoring counts safe reveals, never wins and freezes after a mine", () => {
  let sheet = newSheet(1, 15, true, random);
  const far = indexOfCell("AD20000", STRIDE);
  const cells = Array.from({length: 100}, (_,i) => far + i);
  const mine = cells.find(i => valueAt(sheet, i) < 0);
  const safe = cells.find(i => valueAt(sheet, i) > 0);
  assert.ok(mine && safe);
  const start = sheet.endless.opened;
  sheet = play(sheet, safe, false);
  assert.equal(sheet.endless.opened, start+1);
  assert.equal(sheet.status, "playing");
  const lost = play(sheet, mine, false);
  assert.equal(lost.status, "lost");
  assert.equal(lost.endless.opened, start+1);
  assert.deepEqual(play(lost, far+101, true).endless, lost.endless);
});

