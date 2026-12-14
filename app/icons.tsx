const blue = "#2776b8";
const green = "#16824c";
const red = "#d44943";
const orange = "#d49731";
const grid = <><rect x="2" y="4" width="20" height="16" rx="1.4"/><path d="M2 9h20M2 14.5h20M9 4v16m6-16v16"/></>;
const icons = {
  save: <g stroke="#7653a6" strokeWidth="1.8"><path d="M3 4q0-1 1-1h13l4 4v13q0 1-1 1H4q-1 0-1-1z"/><path d="M7 3v6h9V3M7 21v-8h10v8"/></g>,
  undo: <path d="M4 4v7h7M4 11l5-5c5-5 12-1 12 5 0 5-3 8-9 8H8"/>,
  redo: <path d="M20 4v7h-7m7 0-5-5C10 1 3 5 3 11c0 5 3 8 9 8h4"/>,
  find: <><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6" strokeWidth="2"/></>,
  comment: <path d="M3 4h18v13H9l-5 4v-4H3z"/>,
  share: <path d="M8 7H4v14h16V10M12 14V2m-5 5 5-5 5 5"/>,
  paste: <><rect x="4" y="4" width="13" height="16" rx="1.4" stroke={orange} fill="#ffedc2"/><rect x="7.5" y="2" width="6" height="4" rx="1.4" fill="white"/><rect x="11" y="10" width="10" height="12" rx="1" fill="white"/><path d="M14 14h4m-4 3h4"/></>,
  cut: <><path d="m9 16 9-14M15 16 6 2"/><g stroke={blue}><circle cx="7" cy="18" r="3.3"/><circle cx="17" cy="18" r="3.3"/></g></>,
  copy: <><path d="M6 17H4q-2 0-2-2V4q0-2 2-2h10q2 0 2 2v1"/><rect x="8" y="7" width="13" height="15" rx="2" stroke={blue}/></>,
  brush: <><path d="M3 4h18v7H3z" stroke={orange} fill="#ffe4b1"/><path d="M3 11v3h7v6a2 2 0 0 0 4 0v-6h7v-3M7 4v3m4-3v2"/></>,
  border: <><path strokeDasharray="1.5 2" d="M3 21V3h18v18M3 12h18M12 3v18"/><path d="M3 21h18" strokeWidth="2.6"/></>,
  paint: <><path d="m3 11 8-8 8 8-8 8zM7 2l6 6"/><path d="M20 13q-5 6 0 6 4 0 0-6" fill={blue} stroke="none"/><path d="M2 22h20" stroke="#ffdf00" strokeWidth="3"/></>,
  font: <><path d="m5 18 6-15h2l6 15M8 13h8" strokeWidth="2"/><path d="M2 22h20" stroke={red} strokeWidth="3"/></>,
  wrap: <><path d="M2 6h11M2 12h15a3 3 0 0 1 0 6h-6m3-3-3 3 3 3" stroke={blue}/><path d="M2 18h5"/></>,
  merge: <><path d="M2 3h20v18H2zM2 8h20M2 16h20M12 3v5m0 8v5"/><path d="M2 12h7m-2-2 2 2-2 2m15-2h-7m2-2-2 2 2 2" stroke={blue}/></>,
  indent: <><path d="M2 4h20m-11 5h11m-11 6h11M2 20h20"/><path d="M2 12h6m-3-3 3 3-3 3" stroke={blue}/></>,
  money: <><rect x="1" y="5" width="22" height="14" rx="1"/><circle cx="12" cy="12" r="4" fill="#c4e6cd" stroke={green}/><path d="M5 11v2m14-2v2"/></>,
  conditional: <><path d="M2 5h20v4H2z" fill="#f5b3b2" stroke="none"/><path d="M2 10h13v4H2z" fill="#9cd6a9" stroke="none"/><path d="M2 15h7v5H2z" fill="#8bc8ed" stroke="none"/>{grid}</>,
  table: <>{grid}<path d="M2 4h20v5H2Z" fill="#b5def8" stroke={blue}/><path d="m12 21 1-4L21 9l2 2-8 9Z" stroke="#3168ad" fill="#d2e7ff"/></>,
  styles: <><path d="M2 4h20v5H2z" fill="#a9d9b2" stroke="none"/>{grid}<path d="M10 10h13v12H10z" fill="white" stroke={blue}/><path d="m13 19 3-7 3 7m-5-2h4" stroke={blue}/></>,
  insert: <>{grid}<path d="M2 9h20v6H2z" stroke={green} fill="#cff2d9"/><path d="M18 11v10m-5-5h10" stroke="white" strokeWidth="4"/><path d="M18 11v10m-5-5h10" stroke={green} strokeWidth="2"/></>,
  remove: <>{grid}<path d="M2 9h20v6H2z" stroke={red} fill="#ffdbd6"/><path d="m14 13 8 8m-8 0 8-8" stroke="white" strokeWidth="4"/><path d="m14 13 8 8m-8 0 8-8" stroke={red} strokeWidth="2"/></>,
  format: <>{grid}<path d="M9 4h6v16H9z" stroke={blue} fill="#c0e2f7"/><path d="M2 12h5m-2-2 2 2-2 2m15-2h-5m2-2-2 2 2 2"/></>,
  fill: <><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M12 6v12m-5-5 5 5 5-5" stroke={blue} strokeWidth="2"/></>,
  clear: <><path d="M10 20H7l-5-5L15 2l7 7z" fill="#f5b9c9"/><path d="m8 9 7 7-5 4H7l-5-5z" fill="white"/></>,
  sort: <><path d="m2 10 3-8h1l3 8M3 7h5" stroke={blue}/><path d="M2 13h7l-7 8h7" stroke={red}/><path d="M11 5h12l-5 7v6l-3 2v-8Z" fill="#e1f0fc"/></>,
  apps: <g stroke="#da7144">{[3,13].flatMap(x => [3,13].map(y => <rect key={x+','+y} x={x} y={y} width="8" height="8" rx="1.6" fill="#fff3e5"/>))}</g>,
  chart: <><path d="M2 21V3m0 18h20"/><path d="M7 18v-7" stroke={blue} strokeWidth="3"/><path d="M13 18V4" stroke={green} strokeWidth="3"/><path d="M19 18V8" stroke={orange} strokeWidth="3"/></>,
  down: <path d="m5 9 7 7 7-7" strokeWidth="2"/>,
  left: <path d="m15 5-7 7 7 7" strokeWidth="1.7"/>,
  right: <path d="m9 5 7 7-7 7" strokeWidth="1.7"/>,
  plus: <path d="M3 12h18M12 3v18" strokeWidth="1.7"/>,
  minus: <path d="M3 12h18"/>,
  close: <path d="M5 5l14 14M5 19 19 5"/>,
  check: <path d="m2 13 6 6L22 5" strokeWidth="1.9"/>,
  window: <rect x="5" y="5" width="14" height="14" rx="1"/>,
  grid,
  layout: <path d="M3 2h18v20H3zM7 6h10M7 10h10M7 14h10M7 18h6"/>,
  preview: <>{grid}<path stroke={blue} strokeWidth="2" d="M2 4h20v16H2zM15 4v16"/></>,
  access: <><circle cx="12" cy="4" r="2"/><path d="m3 8 9 1 9-1M12 9v5m-5 8 5-8 5 8"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
  flag: <><path d="M5 22V3m-2 19h9" strokeWidth="2"/><path d="M6 3v11l15-6Z" stroke="#c13f38" fill="#e55549"/></>,
  mine: <><path d="M12 1v22M1 12h22M4 4l16 16M4 20 20 4" strokeWidth="2"/><circle cx="12" cy="12" r="7" fill="currentColor"/><circle cx="10" cy="9" r="2" fill="white" stroke="none"/></>,
};

export type IconName = keyof typeof icons;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
    {icons[name]}
  </svg>;
}
