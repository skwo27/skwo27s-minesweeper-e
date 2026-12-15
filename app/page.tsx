"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { address, COLS, DEFAULT_DENSITY, indexOfCell, mineCount, newSheet, play, restoreSnapshot, stepHistory, STRIDE, type Sheet } from "./game";
import { decodeProgress, MAX_LINK_LENGTH, SHARE_PREFIX } from "./share";
import { SharePanel } from "./share-panel";
import { Board, display, type BoardHandle, type Scratch } from "./board";
import { burstConfetti } from "./confetti";
import type { Position } from "./grid-window";
import { NewSheetOptions } from "./new-sheet";
import { Icon } from "./icons";
import { defaultStyle, drop, HomeRibbon, tabNames, TabTools } from "./ribbon";

const storageKey = "workbook-v1";
const initialBook = { sheets: [newSheet(1)], active: 0, title: "통합 문서1", style: defaultStyle };
type Book = typeof initialBook;
const panels: Record<string,string> = {
  setup: "새 시트", sheetMenu: "시트 관리", remove: "시트 삭제",
  help: "사용 방법", file: "파일", title: "통합 문서 이름", rename: "시트 이름 바꾸기",
  note: "메모", zoom: "확대/축소", share: "공유", sheets: "시트 목록",
};
const pad = (n: number) => String(n).padStart(2,"0");

function save(book: Book, auto: boolean) {
  localStorage.setItem(storageKey, JSON.stringify({book,auto}));
}

function appendSheet(book: Book, fresh: Sheet): Book {
  let id = book.sheets[book.sheets.length - 1].id + 1;
  while (book.sheets.some(s => s.name.toLowerCase() === "sheet"+id)) id++;
  const sheet = { ...fresh, id, name: "Sheet" + id };
  return { ...book, sheets: [...book.sheets, sheet], active: book.sheets.length };
}

export default function Page() {
  const [book, setBook] = useState(initialBook);
  const [loaded, setLoaded] = useState(false);
  const [auto, setAuto] = useState(true);
  // Keep temporary text and selection out of the saved workbook and shared games.
  const [scratch, setScratch] = useState<Scratch | null>(null);
  const hidden = scratch !== null;
  const [tab, setTab] = useState("홈");
  const [collapsed, setCollapsed] = useState(false);
  const [formula, setFormula] = useState(true);
  const [lines, setLines] = useState(true);
  const [view, setView] = useState("normal");
  const [panel, setPanel] = useState("");
  const [targetIndex, setTargetIndex] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const board = useRef<BoardHandle>(null);
  const justWon = useRef(false);
  const positions = useRef(new Map<number, Position>());
  const bar = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { sheets, active, title, style } = book;
  const sheet = sheets[active];
  const target = sheets[targetIndex];
  const canDelete = sheets.length > 1;
  const selected = scratch?.selected ?? sheet.selected;
  const value = scratch ? scratch.cells[selected] ?? "" : display(sheet,selected);
  const flags = sheet.endless?.flags ?? sheet.cells.filter(c => c === "flag").length;
  const stride = sheet.endless ? STRIDE : COLS;
  const selectedAddress = address(selected, stride);
  const seconds = sheet.seconds;
  const over = sheet.status === "won" || sheet.status === "lost";
  const canUndo = !hidden && !!sheet.history?.cursor;
  const canRedo = !hidden && !!sheet.history && sheet.history.cursor < sheet.history.moves.length;

  useEffect(() => {
    const restore = () => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const data = JSON.parse(raw);
          const stored: Book = data.book;
          if (stored?.sheets?.[stored.active] && stored.sheets.every(s =>
            s.endless?.marks || s.cells?.length === initialBook.sheets[0].cells.length)) {
            setBook({...stored, sheets:stored.sheets.map((s,i) => ({
              ...s, id:s.id ?? i+1, density:s.density ?? DEFAULT_DENSITY,
            }))});
            setAuto(data.auto);
          }
        }
      } catch { setMessage("저장된 문서를 열 수 없습니다."); }
      setLoaded(true);
    };
    restore();
  }, []);

  useEffect(() => {
    if (!loaded || !auto) return;
    try { save(book, true); }
    catch { queueMicrotask(() => setMessage("브라우저에 저장할 수 없습니다.")); }
  }, [book, auto, loaded]);

  const importSheet = useCallback((shared: Sheet) => {
    setBook(b => appendSheet(b, shared));
    setPanel("");
    setScratch(null);
    setMessage("공유받은 게임을 새 시트에서 열었습니다.");
  }, []);

  useEffect(() => {
    if (!loaded) return;
    let request = 0;
    async function readLink() {
      const id = ++request;
      const hash = location.hash;
      if (!hash.startsWith(SHARE_PREFIX)) return;
      try {
        if (hash.length > MAX_LINK_LENGTH) throw new Error();
        const game = await decodeProgress(hash.slice(SHARE_PREFIX.length));
        if (id !== request || location.hash !== hash) return;
        const shared = restoreSnapshot(game);
        // Refresh should reopen the saved workbook without importing another copy.
        window.history.replaceState(window.history.state, "", location.pathname + location.search);
        importSheet(shared);
      } catch {
        if (id === request) setMessage("공유 링크가 잘못되었거나 잘렸습니다.");
      }
    }
    void readLink();
    window.addEventListener("hashchange", readLink);
    return () => {
      request++;
      window.removeEventListener("hashchange", readLink);
    };
  }, [loaded, importSheet]);

  useEffect(() => { document.title = title + " - Office"; }, [title]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (sheet.status !== "playing" || hidden) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setBook(b => ({...b, sheets:b.sheets.map((s,i) =>
        i === active && s.status === "playing" ? {...s,seconds:s.seconds+1} : s)}));
    },1000);
    return () => clearInterval(timer);
  }, [active, sheet.id, sheet.status, hidden]);

  useEffect(() => {
    const el = viewport.current!;
    const scroll = bar.current!;
    const resize = () => {
      const width = el.scrollWidth - el.clientWidth;
      scroll.firstElementChild!.setAttribute("style", "width:" + (scroll.clientWidth + width) + "px");
      scroll.scrollLeft = el.scrollLeft;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    observer.observe(scroll);
    return () => observer.disconnect();
  }, [sheet.id]);

  useEffect(() => {
    document.querySelector(".sheet.active")?.scrollIntoView({block:"nearest",inline:"nearest"});
    if (stride === COLS) document.getElementById(selectedAddress)?.scrollIntoView({block:"nearest",inline:"nearest"});
  }, [active, sheet.id, selectedAddress, stride]);

  function update(patch: Partial<Sheet>) {
    setBook(b => ({...b, sheets:b.sheets.map((s,i) => i === b.active ? {...s,...patch} : s)}));
  }
  function move(n: number, flag: boolean) {
    const next = play(sheet,n,flag);
    justWon.current = sheet.status !== "won" && next.status === "won";
    update(next);
  }
  // Only a winning move fires confetti. Restoring a completed sheet just shows its colors.
  useEffect(() => {
    if (!justWon.current) return;
    justWon.current = false;
    if (!hidden && sheet.status === "won") return burstConfetti();
  }, [sheet.id, sheet.status, hidden]);
  function selectCell(n: number) {
    if (scratch) setScratch(s => s && { ...s, selected:n });
    else update({selected:n});
  }
  function editCell(n: number, text: string) {
    setScratch(s => s && { ...s, cells:{...s.cells, [n]:text} });
  }
  function changeHistory(direction: "undo" | "redo") {
    if (direction === "undo" ? !canUndo : !canRedo) return;
    const next = stepHistory(sheet, direction);
    update(next);
    board.current?.focusCell(next.selected);
  }
  function switchTo(index: number) {
    setBook(b => ({...b, active:index}));
    setPanel("");
    setScratch(null);
  }
  function addSheet() {
    startSheet(DEFAULT_DENSITY, false);
  }
  function startSheet(density: number, infinite: boolean) {
    const fresh = newSheet(0, density, infinite);
    setBook(b => appendSheet(b, fresh));
    setPanel("");
    setScratch(null);
  }
  function manualSave() {
    try { save(book,auto); setMessage("이 브라우저에 저장됨"); }
    catch { setMessage("저장할 수 없습니다."); }
    setPanel("");
  }
  function zoom(n: number) { update({zoom: Math.max(50,Math.min(200,n))}); }
  function deleteSheet() {
    if (!canDelete || !target) return;
    if (targetIndex === active) setScratch(null);
    positions.current.delete(target.id);
    setBook(b => {
      const remaining = b.sheets.filter(s => s.id !== target.id);
      const next = b.active > targetIndex ? b.active - 1 : Math.min(b.active, remaining.length - 1);
      return {...b, sheets:remaining, active:next};
    });
    setPanel("");
    setMessage("시트를 삭제했습니다.");
  }
  function open(name: string, index = active) {
    setTargetIndex(index);
    setError("");
    setPanel(name);
    dialog.current?.showModal();
  }
  useEffect(() => { if (!panel) dialog.current?.close(); }, [panel]);

  function go(text: string) {
    const index = indexOfCell(text, stride);
    if (index < 0) { setMessage(sheet.endless ? "올바른 셀 주소를 입력하세요." : "A1부터 T24까지의 셀 주소를 입력하세요."); return; }
    selectCell(index);
    board.current?.focusCell(index);
  }
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setMessage("복사됨"); setPanel(""); }
    catch { setMessage("클립보드에 복사할 수 없습니다."); }
  }
  function action(key: string) {
    switch (key) {
      case "new": return addSheet();
      case "highlight": return board.current?.previewColors();
      case "find": return search.current?.focus();
      case "lines": return setLines(!lines);
      case "formula": return setFormula(!formula);
      case "normal": case "layout": case "preview": return setView(key);
      case "full":
        if (document.fullscreenElement) void document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => setMessage("전체 화면을 사용할 수 없습니다."));
        return;
      default: open(key);
    }
  }

  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (dialog.current?.open || e.isComposing) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (key === "z" || key === "y")) {
        if (e.target instanceof HTMLElement &&
          (e.target.matches("input, textarea, select") || e.target.isContentEditable)) return;
        e.preventDefault();
        changeHistory(key === "y" || e.shiftKey ? "redo" : "undo");
        return;
      }
      if (e.key === "Escape") {
        if (e.repeat) return;
        if (e.target instanceof HTMLInputElement && !e.target.matches(".cell, .expression input")) {
          e.target.blur();
          return;
        }
        e.preventDefault();
        setScratch(hidden ? null : {selected:sheet.selected, cells:{}});
        requestAnimationFrame(() => board.current?.focusCell(sheet.selected));
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); manualSave(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") { e.preventDefault(); search.current?.focus(); }
      if (e.shiftKey && e.key === "F11") { e.preventDefault(); addSheet(); }
      if (e.ctrlKey && e.key === "F1") { e.preventDefault(); setCollapsed(c => !c); }
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (panel === "share") return;
    const form = new FormData(e.currentTarget);
    if (panel === "setup") {
      const density = Number(form.get("density"));
      if (Number.isInteger(density) && density >= 10 && density <= 30) {
        startSheet(density, form.get("mode") === "endless");
      }
      return;
    }
    const text = String(form.get("entry") ?? "").trim();
    if (panel === "rename") {
      if (!text || sheets.some((s,i) => i!==targetIndex && s.name.toLowerCase()===text.toLowerCase())) {
        setError("비어 있지 않은 고유한 이름을 입력하세요."); return;
      }
      setBook(b => ({...b, sheets:b.sheets.map((s,i) => i===targetIndex ? {...s,name:text} : s)}));
    }
    if (panel === "title" && text) setBook(b => ({...b,title:text}));
    if (panel === "note") update({note:text});
    if (panel === "zoom") zoom(+text);
    setPanel("");
  }

  return <main className="workbook">
    <header className="titlebar">
      <span className="app-icon"/>
      <button className="auto" role="switch" aria-checked={auto} title="이 브라우저에 자동 저장" onClick={() => {
        try { save(book,!auto); setAuto(!auto); } catch { setMessage("저장할 수 없습니다."); }
      }}>자동 저장 <span>{auto ? "켬" : "끔"}</span></button>
      <button className="quick" title="저장 (Ctrl+S)" onClick={manualSave}><Icon name="save" size={20}/></button>
      <div className="history">
        <button aria-label="실행 취소" title="실행 취소 (Ctrl+Z)" disabled={!canUndo} onClick={() => changeHistory("undo")}><Icon name="undo"/></button>
        <button aria-label="다시 실행" title="다시 실행 (Ctrl+Y 또는 Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => changeHistory("redo")}><Icon name="redo"/></button>
        <button onClick={() => open("file")} title="빠른 실행 도구 모음">{drop}</button></div>
      <button className="title" onClick={() => open("title")}><span>{title} - Office</span>{drop}</button>
      <label className="search"><Icon name="find" size={19}/>
        <input ref={search} placeholder="검색" aria-label="셀 주소 검색" onFocus={e => e.target.placeholder="셀 주소 검색 (예: B5)"}
          onBlur={e => {e.target.placeholder="검색";e.target.value="";}}
          onKeyDown={e => {if(e.key==="Enter") go(e.currentTarget.value);}}/>
      </label>
      <div className="spacer"/>
      <button className="avatar" title="사용 방법" onClick={() => open("help")}>김</button>
    </header>

    <nav>
      <div className="tabs">{tabNames.map(name =>
        <button key={name} className={tab===name ? "chosen" : ""}
          onClick={() => { if(name==="파일") return open("file"); setTab(name); setCollapsed(false); }}
          onDoubleClick={() => setCollapsed(true)}>{name}</button>)}</div>
      <button className="comments" title="메모" onClick={() => open("note")}><Icon name="comment" size={16}/>메모{sheet.note && " 1"}</button>
      <button className="share" title="공유" onClick={() => open("share")}><Icon name="share" size={16}/>공유{drop}</button>
    </nav>

    {!collapsed && <section className="ribbon">
      <div className="groups">
        {tab === "홈" ? <HomeRibbon style={style} format={s => setBook(b => ({...b,style:{...b.style,...s}}))}
          insert={addSheet} remove={canDelete ? () => open("remove") : undefined}
          zoom={() => open("zoom")} find={() => action("find")} copy={() => copy(value)}/>
          : <TabTools tab={tab} action={action}/>}
      </div>
      <button className="collapse" title="리본 메뉴 축소" onClick={() => setCollapsed(true)}>{drop}</button>
    </section>}
    {formula && <section className={"formula" + (expanded?" expanded":"")}>
      <label className="name-box">
        <input aria-label="이름 상자" key={selectedAddress} defaultValue={selectedAddress}
          onFocus={e => e.target.select()} onBlur={e => e.target.value=selectedAddress}
          onKeyDown={e => {if (e.key==="Enter") go(e.currentTarget.value);}}/>
        <button title="시트 목록" onClick={() => open("sheets")}>{drop}</button>
      </label>
      <span className="grip">⋮</span>
      <div className="fx"><Icon name="close" size={21}/><Icon name="check" size={19}/><i>fx</i>{drop}</div>
      <div className="expression">
        {scratch ? <input aria-label="수식 입력줄" autoComplete="off" spellCheck={false} value={value}
          onChange={e => editCell(selected,e.target.value)}
          onKeyDown={e => {if (e.key==="Enter" && !e.nativeEvent.isComposing) board.current?.focusCell(selected);}}/>
          : <span>{value}</span>}
        <button title="수식 입력줄 확장" onClick={() => setExpanded(!expanded)}>{drop}</button>
      </div>
    </section>}

    <div className="viewport" key={sheet.id} ref={viewport} onScroll={e => { if (bar.current) bar.current.scrollLeft=e.currentTarget.scrollLeft; }}>
      <Board ref={board} sheetId={sheet.id} positions={positions} sheet={sheet} style={style} scratch={scratch} lines={lines} view={view}
        select={selectCell} edit={editCell} move={move}/>
    </div>
    <div className="sheets">
      <button title="이전 시트" disabled={!active} onClick={() => switchTo(active-1)}><Icon name="left" size={15}/></button>
      <button title="다음 시트" disabled={active === sheets.length-1} onClick={() => switchTo(active+1)}><Icon name="right" size={15}/></button>
      <button title="모든 시트" className="all" onClick={() => open("sheets")}>☰</button>
      <div className="sheet-list">{sheets.map((s,i) =>
        <button key={s.id} className={"sheet"+(i===active?" active":"")} aria-pressed={i===active}
          onClick={() => switchTo(i)} onDoubleClick={() => open("rename",i)}
          onContextMenu={e => {e.preventDefault();open("sheetMenu",i);}}>{s.name}</button>)}</div>
      <button className="add" title="새 시트 (Shift+F11)" aria-label="새 시트" onClick={addSheet}><Icon name="plus" size={17}/></button>
      <div className="spacer"/><span className="grip">⋮</span>
      <div className="scrollbar" ref={bar} onScroll={e => { if(viewport.current) viewport.current.scrollLeft=e.currentTarget.scrollLeft; }}><div/></div>
    </div>

    <footer>
      <button role="status" onClick={() => open("help")}>{message || (hidden ? "준비" : sheet.status==="lost" ? "지뢰 발견" : sheet.status==="won" ? "완료!" : "준비")}</button>
      {over && !hidden && <button className="again" onClick={() => startSheet(sheet.density, !!sheet.endless)}>새 시트에서 다시 시작</button>}
      <button className="access" onClick={() => open("help")}><Icon name="access" size={17}/>접근성: 이상 없음</button>
      <div className="spacer"/>
      {!hidden && (flags>0 || sheet.status!=="ready") && <div className="stats">
        {sheet.endless && <span className="score" title="무한 모드 · 열린 셀">∞ {sheet.endless.opened}칸</span>}
        <span title={sheet.endless ? "깃발 수" : "남은 지뢰"}><Icon name="flag" size={14}/>{sheet.endless ? flags : mineCount(sheet.density)-flags}</span>
        <span title="경과 시간"><Icon name="clock" size={15}/>{pad(Math.floor(seconds/60))}:{pad(seconds%60)}</span>
      </div>}
      <div className="views">{(["grid","layout","preview"] as const).map((icon,i) => {
        const mode = i===0 ? "normal" : icon;
        return <button key={icon} className={view===mode?"pressed":""} title={["기본","페이지 레이아웃","페이지 나누기 미리 보기"][i]} onClick={() => setView(mode)}><Icon name={icon} size={16}/></button>;
      })}</div>
      <div className="zoom">
        <button title="축소" onClick={() => zoom(sheet.zoom-10)}><Icon name="minus" size={13}/></button>
        <input type="range" aria-label="확대/축소" min={50} max={200} step={5} value={sheet.zoom} onChange={e => zoom(+e.target.value)}/>
        <button title="확대" onClick={() => zoom(sheet.zoom+10)}><Icon name="plus" size={13}/></button>
        <button title="확대/축소" onClick={() => open("zoom")}>{sheet.zoom}%</button>
      </div>
    </footer>
    <dialog ref={dialog} onCancel={() => setPanel("")} onClick={e => {if(e.target===dialog.current)setPanel("");}}>
      <form key={panel} onSubmit={submit}>
        <h2>{panels[panel]}<button type="button" aria-label="닫기" onClick={() => setPanel("")}><Icon name="close"/></button></h2>
        {panel==="setup" && <NewSheetOptions cancel={() => setPanel("")}/>}
        {panel==="file" && <>
          <button type="button" onClick={addSheet}>새 시트</button>
          <button type="button" onClick={manualSave}>이 브라우저에 저장</button>
          <button type="button" onClick={() => open("title")}>통합 문서 이름 바꾸기</button>
          <button type="button" onClick={() => open("rename")}>시트 이름 바꾸기</button>
          <button type="button" onClick={() => open("help")}>도움말</button>
        </>}
        {panel==="sheets" && sheets.map((s,i) => <div className="sheet-entry" key={s.id}>
          <button type="button" onClick={() => switchTo(i)}>{s.name}{i===active && " ✓"}</button>
          <button type="button" className="delete-sheet" disabled={!canDelete}
            aria-label={s.name+" 삭제"} onClick={() => open("remove",i)}>삭제</button>
        </div>)}
        {panel==="sheetMenu" && <>
          <strong className="sheet-name">{target.name}</strong>
          <button type="button" onClick={() => open("rename",targetIndex)}>이름 바꾸기</button>
          <button type="button" className="delete-sheet" disabled={!canDelete}
            onClick={() => open("remove",targetIndex)}>시트 삭제</button>
        </>}
        {(panel==="sheets" || panel==="sheetMenu") && !canDelete && <small>시트는 하나 이상 남겨 두어야 합니다.</small>}
        {panel==="remove" && <>
          <p className="sheet-name"><strong>‘{target.name}’</strong> 시트를 삭제할까요?<br/>이 시트의 게임 기록과 메모가 함께 삭제됩니다.</p>
          <div className="sheet-actions">
            <button type="button" autoFocus onClick={() => setPanel("")}>취소</button>
            <button type="button" className="confirm destructive" disabled={!canDelete} onClick={deleteSheet}>삭제</button>
          </div>
        </>}
        {panel==="help" && <div className="help">
          <b>지뢰찾기 · {sheet.endless ? "무한 모드" : "A1:T24"} · {sheet.density}%</b>
          <p>{sheet.endless ? "A1에서 시작해 아래와 오른쪽으로 스크롤하세요. 지뢰를 밟을 때까지 열린 안전한 셀 수가 점수입니다." :
            `지뢰 ${mineCount(sheet.density)}개를 피해 안전한 셀을 모두 여세요. 첫 클릭과 그 주변은 안전합니다.`} 숫자는 주변 8칸에 있는 지뢰 개수입니다.</p>
          <p>클릭 또는 Enter로 열기<br/>우클릭, 길게 누르기 또는 F로 깃발 표시<br/>깃발 수가 맞으면 숫자를 눌러 주변 열기</p>
          <p>Ctrl+Z로 셀 열기와 깃발 표시를 취소하고 Ctrl+Y 또는 Ctrl+Shift+Z로 다시 실행합니다. 시트마다 최근 100단계까지 기록합니다.</p>
          <p>도움말 → 새 시트에서 모드와 난이도를 선택하세요. +는 중급 일반 시트를 바로 만듭니다. 시트 탭으로 게임을 전환합니다.</p>
          <p>Esc로 게임을 숨기면 셀과 수식 입력줄에 임시로 글을 쓸 수 있습니다. 입력한 내용은 저장되지 않으며 Esc를 다시 누르거나 시트를 전환하면 사라집니다.</p>
          <p>자동 저장은 현재 브라우저에서만 작동합니다. 일부 리본 메뉴는 화면 장식입니다.</p>
        </div>}
        {(panel==="rename" || panel==="title") && <input autoFocus name="entry" required maxLength={31} defaultValue={panel==="rename"?target.name:title}/>}
        {panel==="note" && <textarea autoFocus placeholder="이 시트에 메모 추가" name="entry" defaultValue={sheet.note}/>}
        {panel==="zoom" && <input autoFocus name="entry" type="number" min={50} max={200} required defaultValue={sheet.zoom}/>}
        {panel==="share" && <SharePanel sheet={sheet} importSheet={importSheet}
          onCopied={() => { setMessage("진행 상황 링크를 복사했습니다."); setPanel(""); }}/>}
        {error && <span role="alert">{error}</span>}
        {["rename","title","note","zoom","help"].includes(panel) && <button className="confirm">확인</button>}
      </form>
    </dialog>
  </main>;
}

