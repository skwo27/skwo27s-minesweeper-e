import { useEffect, useImperativeHandle, useRef, type CSSProperties, type KeyboardEvent, type Ref, type RefObject } from "react";
import { address, cellAt, columnLabel, COLS, MAX_ROWS, ROWS, STRIDE, valueAt, type Sheet } from "./game";
import { useGridWindow, type Position } from "./grid-window";
import { Icon } from "./icons";
import type { TextStyle } from "./ribbon";

export function display(sheet: Sheet, i: number) {
  const cell = cellAt(sheet, i);
  if (cell === "closed" && sheet.status !== "lost") return "";
  const value = valueAt(sheet, i);
  if (cell === "flag") return sheet.status === "lost" && value !== -1 ? "×" : "⚑";
  if (sheet.status === "lost" && value === -1) return "●";
  return cell === "open" && value > 0 ? String(value) : "";
}

export type BoardHandle = { focusCell: (n: number) => void };

export function Board({ sheet, hidden, lines, view, style, select, move, ref, sheetId, positions }: {
  sheet: Sheet; hidden: boolean; lines: boolean; view: string; style: TextStyle;
  select: (n: number) => void; move: (n: number, flag: boolean) => void;
  ref: Ref<BoardHandle>; sheetId: number; positions: RefObject<Map<number, Position>>;
}) {
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const stop = () => clearTimeout(press.current);
  useEffect(() => () => clearTimeout(press.current), []);
  const current = sheet.selected;
  const celebrating = !hidden && sheet.status === "won";
  const stride = sheet.endless ? STRIDE : COLS;
  const { area, element, jump } = useGridWindow(!!sheet.endless, sheet.zoom, current, sheetId, positions);
  function focusCell(n: number) {
    const id = address(n, stride);
    const cell = document.getElementById(id);
    if (cell) {
      cell.scrollIntoView({block:"nearest", inline:"nearest"});
      cell.focus({preventScroll:true});
    } else if (sheet.endless) {
      jump.current(n);
      requestAnimationFrame(() => document.getElementById(id)?.focus({preventScroll:true}));
    }
  }
  useImperativeHandle(ref, () => ({ focusCell }));
  function navigate(event: KeyboardEvent, n: number) {
    const x = n % stride;
    const offsets: Record<string, number> = {
      ArrowDown: stride, ArrowUp: -stride, ArrowLeft: x ? -1 : 0, ArrowRight: x < stride-1 ? 1 : 0,
      Home: -x, End: (sheet.endless ? area.x + area.cols : COLS) - 1 - x,
    };
    if (event.key.toLowerCase() === "f" || (event.shiftKey && event.key === " ")) {
      event.preventDefault();
      if (!event.repeat) move(n, true);
    } else if (Object.hasOwn(offsets, event.key)) {
      event.preventDefault();
      const target = n + offsets[event.key];
      if (target < 0 || target >= stride * (sheet.endless ? MAX_ROWS : ROWS)) return;
      select(target);
      focusCell(target);
    }
  }
  const css = {
    "--scale": sheet.zoom / 100, "--cols": COLS, "--rows": ROWS,
    "--face": style.font, "--size": style.size + "pt", "--align": style.align,
    "--weight": style.bold ? 700 : 400, "--italic": style.italic ? "italic" : "normal",
    "--underline": style.underline ? "underline" : "none",
    ...area.css,
  } as CSSProperties;
  const columns = Array.from({length: area.cols}, (_, i) => area.x + i);
  const rows = Array.from({length: area.rows}, (_, i) => area.y + i);
  return <div ref={element} className={`board ${lines ? "" : "no-lines"} ${view} ${sheet.endless ? "endless" : ""}`}
    style={css} role="grid" aria-label={sheet.name} data-won={celebrating || undefined}>
    <div className="head corner"/>
    {area.css && <div/>}
    {columns.map(x =>
      <button key={x} className={"head column" + (current%stride===x?" active":"")}
        onClick={() => select(Math.floor(current / stride) * stride + x)}>{columnLabel(x)}</button>)}
    {area.css && <div style={{gridColumn:"1 / -1"}}/>}
    {rows.map(y => <div className="row" role="row" key={y} aria-rowindex={y+1}>
      <button className={"head index" + (Math.floor(current/stride)===y?" active":"")}
        onClick={() => select(y*stride + current%stride)}>{y+1}</button>
      {area.css && <div/>}
      {columns.map(x => {
        const n = y*stride+x;
        const opened = !hidden && cellAt(sheet,n) === "open";
        const text = hidden ? "" : display(sheet,n);
        const label = text === "⚑" ? "깃발" : text === "●" ? "지뢰" : text || (opened ? "빈칸" : "닫힘");
        const id = address(n, stride);
        return <button key={x} id={id} role="gridcell" aria-label={id + " " + label}
          aria-colindex={x+1} aria-selected={current === n} tabIndex={current === n ? 0 : -1}
          className={`cell ${opened ? "open" : ""} ${opened && text === "●" ? "hit" : ""}`}
          style={celebrating ? {
            // Stagger the colors and speed by cell, keeping them stable across renders.
            animationDelay: `-${(n * 1973 + n * n * 37) % 6000}ms`,
            animationDuration: `${6000 + (n * 419) % 2400}ms`,
          } : undefined}
          data-value={text}
          onClick={e => { if (!held.current || !e.detail) move(n,e.shiftKey); }}
          onContextMenu={e => {
            e.preventDefault();
            if (!held.current) { stop(); move(n,true); held.current = true; }
          }}
          onPointerDown={e => {
            held.current = false;
            stop();
            if (e.pointerType === "touch") press.current = setTimeout(() => {
              held.current = true;
              move(n,true);
            }, 480);
          }}
          onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}
          onKeyDown={e => navigate(e,n)}>
          {text === "⚑" ? <Icon name="flag" size={16}/> : text === "●" ? <Icon name="mine" size={16}/> : text}
        </button>;
      })}
    </div>)}
  </div>;
}
