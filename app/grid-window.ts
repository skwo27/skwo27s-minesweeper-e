import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { COLS, MAX_ROWS, ROWS, STRIDE } from "./game";

export type Position = { x: number; y: number };
type Window = { x: number; y: number; cols: number; rows: number; css?: CSSProperties };
const normal: Window = { x: 0, y: 0, cols: COLS, rows: ROWS };
const spanX = 512;
const spanY = 2048;

function axis(size: number, span: number, limit: number, start: number) {
  let origin = 0;
  const middle = Math.floor(span / 2);
  function place(cell: number) {
    origin = Math.max(0, Math.min(limit - span, Math.floor(cell) - middle));
    return Math.round((cell - origin) * size);
  }
  return {
    place,
    read(offset: number, viewport: number) {
      const at = origin + offset / size;
      // Recenter the physical scrollbar while keeping the logical cell in place.
      if ((offset < 4 * size && origin > 0) ||
          (offset + viewport > (span - 4) * size && origin < limit - span)) {
        offset = place(at);
      }
      const first = Math.max(origin, Math.floor(at) - 3);
      const count = Math.min(limit - first, Math.ceil(viewport / size) + 7);
      return { at, first, count, offset, pad: (first - origin) * size };
    },
    initial: place(start),
  };
}

export function useGridWindow(
  infinite: boolean, zoom: number, initialSelection: number, sheetId: number,
  positions: RefObject<Map<number, Position>>,
) {
  const element = useRef<HTMLDivElement>(null);
  const jump = useRef<(n: number) => void>(() => {});
  const firstSelection = useRef(initialSelection);
  const [area, setArea] = useState(normal);

  useLayoutEffect(() => {
    if (!infinite) return;
    const viewport = element.current!.parentElement!;
    const mobile = window.matchMedia("(max-width:820px)");
    let dispose: () => void;
    function setup() {
      dispose?.();
      const start = positions.current.get(sheetId) ?? {
        x: Math.max(0, firstSelection.current % STRIDE - 2),
        y: Math.max(0, Math.floor(firstSelection.current / STRIDE) - 2),
      };
      const width = Math.max(37, Math.round((mobile.matches ? 48 : 66) * zoom / 100));
      const height = Math.max(18, Math.round((mobile.matches ? 30 : 23) * zoom / 100));
      const horizontal = axis(width, spanX, STRIDE, start.x);
      const vertical = axis(height, spanY, MAX_ROWS, start.y);
      const node = element.current!;
      node.style.width = (spanX * width + 60) + "px";
      node.style.height = (spanY * height + 24) + "px";
      function measure() {
        const x = horizontal.read(viewport.scrollLeft, viewport.clientWidth);
        const y = vertical.read(viewport.scrollTop, viewport.clientHeight);
        if (x.offset !== viewport.scrollLeft) viewport.scrollLeft = x.offset;
        if (y.offset !== viewport.scrollTop) viewport.scrollTop = y.offset;
        positions.current.set(sheetId, { x: x.at, y: y.at });
        const css = {
          gridTemplateColumns: `60px ${x.pad}px repeat(${x.count},${width}px)`,
          gridTemplateRows: `24px ${y.pad}px repeat(${y.count},${height}px)`,
        };
        setArea(prev => prev.x === x.first && prev.y === y.first &&
          prev.css?.gridTemplateColumns === css.gridTemplateColumns &&
          prev.css?.gridTemplateRows === css.gridTemplateRows ? prev :
          { x: x.first, y: y.first, cols: x.count, rows: y.count, css });
      }
      jump.current = n => {
        viewport.scrollLeft = horizontal.place(Math.max(0, n % STRIDE - 2));
        viewport.scrollTop = vertical.place(Math.max(0, Math.floor(n / STRIDE) - 2));
        measure();
      };
      viewport.scrollLeft = horizontal.initial;
      viewport.scrollTop = vertical.initial;
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(viewport);
      viewport.addEventListener("scroll", measure);
      dispose = () => {
        viewport.removeEventListener("scroll", measure);
        observer.disconnect();
      };
    }
    setup();
    mobile.addEventListener("change", setup);
    return () => {
      dispose();
      mobile.removeEventListener("change", setup);
    };
  }, [infinite, zoom, sheetId, positions]);

  return { area, element, jump };
}
