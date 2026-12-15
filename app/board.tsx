import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref, type RefObject } from "react";
import { address, cellAt, columnLabel, COLS, MAX_ROWS, ROWS, STRIDE, valueAt, type Sheet } from "./game";
import { burstConfetti } from "./confetti";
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

export type BoardHandle = { focusCell: (n: number) => void; previewColors: () => void };
export type Scratch = { selected: number; cells: Record<number, string> };

export function Board({ sheet, scratch, lines, view, style, select, edit, move, ref, sheetId, positions }: {
  sheet: Sheet; scratch: Scratch | null; lines: boolean; view: string; style: TextStyle;
  edit: (n: number, text: string) => void;
  select: (n: number) => void; move: (n: number, flag: boolean) => void;
  ref: Ref<BoardHandle>; sheetId: number; positions: RefObject<Map<number, Position>>;
}) {
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const stop = () => clearTimeout(press.current);
  const hidden = scratch !== null;
  useEffect(() => () => clearTimeout(press.current), [hidden]);
  const current = scratch?.selected ?? sheet.selected;
  const [preview, setPreview] = useState(false);
  const celebrating = !hidden && (sheet.status === "won" || preview);
  const stride = sheet.endless ? STRIDE : COLS;
  const { area, element, jump } = useGridWindow(!!sheet.endless, sheet.zoom, current, sheetId, positions);
  useEffect(() => {
    if (!preview) return;
    const stopConfetti = burstConfetti();
    const dismiss = () => setPreview(false);
    const timer = window.setTimeout(dismiss, 5000);
    window.addEventListener("keydown", dismiss);
    window.addEventListener("pointerdown", dismiss);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("pointerdown", dismiss);
      stopConfetti?.();
    };
  }, [preview]);
  useLayoutEffect(() => {
    if (!celebrating) return;
    const cells = Array.from(element.current!.querySelectorAll<HTMLElement>(".cell"), cell => ({
      cell, hue: Math.random() * 360, ticks: 0,
    }));
    // One timer, with an independent countdown and color jump for every cell.
    function shuffle() {
      for (const item of cells) {
        if (--item.ticks > 0) continue;
        item.hue = (item.hue + 75 + Math.random() * 210) % 360;
        item.cell.style.setProperty("--victory-hue", String(Math.round(item.hue)));
        item.ticks = 3 + Math.floor(Math.random() * 6);
      }
    }
    shuffle();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function syncMotion() {
      clearInterval(timer);
      if (!reduced.matches) timer = window.setInterval(shuffle, 50);
    }
    syncMotion();
    reduced.addEventListener("change", syncMotion);
    return () => {
      clearInterval(timer);
      reduced.removeEventListener("change", syncMotion);
      for (const {cell} of cells) cell.style.removeProperty("--victory-hue");
    };
  }, [celebrating, element, area]);
  const pendingFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    // A distant cell only exists after the virtual grid renders its new window.
    if (!pendingFocus.current) return;
    const cell = document.getElementById(pendingFocus.current);
    if (cell) {
      pendingFocus.current = null;
      cell.focus({preventScroll:true});
    }
  }, [area]);
  function focusCell(n: number) {
    const id = address(n, stride);
    const cell = document.getElementById(id);
    if (cell) {
      pendingFocus.current = null;
      cell.scrollIntoView({block:"nearest", inline:"nearest"});
      cell.focus({preventScroll:true});
    } else if (sheet.endless) {
      pendingFocus.current = id;
      jump.current(n);
    }
  }
  useImperativeHandle(ref, () => ({
    focusCell,
    previewColors: () => { if (!hidden) setPreview(true); },
  }));
  function navigateInput(event: KeyboardEvent<HTMLInputElement>, n: number) {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? -1 : 1;
    const offsets: Record<string, number> = {
      Enter: step * stride, Tab: step, ArrowUp: -stride, ArrowDown: stride,
    };
    // Let the native text cursor move within a non-empty cell.
    if (!event.currentTarget.value && !event.shiftKey) {
      if (n % stride > 0) offsets.ArrowLeft = -1;
      if (n % stride < stride - 1) offsets.ArrowRight = 1;
    }
    if (!Object.hasOwn(offsets, event.key)) return;
    const target = n + offsets[event.key];
    if (target < 0 || target >= stride * (sheet.endless ? MAX_ROWS : ROWS)) return;
    event.preventDefault();
    focusCell(target);
  }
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
        const id = address(n, stride);
        if (scratch) return <input key={x} id={id} className="cell" role="gridcell" aria-label={id}
          aria-colindex={x+1} aria-selected={current === n} tabIndex={current === n ? 0 : -1}
          autoComplete="off" spellCheck={false} value={scratch.cells[n] ?? ""}
          onFocus={() => { if (current !== n) select(n); }}
          onChange={e => edit(n,e.target.value)}
          onKeyDown={e => navigateInput(e,n)}/>;
        const opened = cellAt(sheet,n) === "open";
        const text = display(sheet,n);
        const label = text === "⚑" ? "깃발" : text === "●" ? "지뢰" : text || (opened ? "빈칸" : "닫힘");
        return <button key={x} id={id} role="gridcell" aria-label={id + " " + label}
          aria-colindex={x+1} aria-selected={current === n} tabIndex={current === n ? 0 : -1}
          className={`cell ${opened ? "open" : ""} ${opened && text === "●" ? "hit" : ""}`}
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
