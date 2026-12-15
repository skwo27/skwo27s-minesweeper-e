import { useEffect, useRef, useState } from "react";
import { restoreSnapshot, snapshot, type Sheet } from "./game";
import { decodeProgress, encodeProgress, MAX_FILE_BYTES, MAX_LINK_LENGTH, SHARE_PREFIX } from "./share";
import { Icon } from "./icons";

export function SharePanel({ sheet, importSheet, onCopied }: {
  sheet: Sheet; importSheet: (sheet: Sheet) => void; onCopied: () => void;
}) {
  const [game] = useState(() => snapshot(sheet));
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const link = location.origin + location.pathname + SHARE_PREFIX + code;
  const tooLong = link.length > MAX_LINK_LENGTH;

  useEffect(() => {
    let cancelled = false;
    encodeProgress(game).then(value => {
      if (!cancelled) setCode(value);
    }).catch(() => {
      if (!cancelled) setError("공유 데이터를 만들 수 없습니다.");
    });
    return () => { cancelled = true; };
  }, [game]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      onCopied();
    } catch {
      input.current?.select();
      setError("자동 복사가 차단됐습니다. 선택된 링크를 직접 복사하세요.");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
    const anchor = document.createElement("a");
    anchor.download = "game-progress.txt";
    anchor.href = url;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadFile(file: File) {
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error();
      const result = restoreSnapshot(await decodeProgress((await file.text()).trim()));
      if (filePicker.current) importSheet(result);
    } catch {
      setError("진행 파일을 열 수 없습니다. 공유 메뉴에서 저장한 파일을 선택하세요.");
    }
  }

  return <div className="share-panel">
    <strong>현재 시트 진행 상황</strong>
    <div className="share-summary">
      {game.seed === null ? "일반" : "무한"} 모드 · 지뢰 {game.density}% · 깃발 {game.flags.length}개
      <span><Icon name="clock" size={14}/>{Math.floor(game.seconds/60)}:{String(game.seconds%60).padStart(2,"0")}</span>
    </div>
    <p>받은 사람은 공유 시점의 게임을 새 시트에서 엽니다. 이후 플레이는 서로 독립적입니다.</p>
    {tooLong ? <p role="status">링크가 너무 길어 파일로 공유해야 합니다. 받은 사람은 공유 메뉴에서 진행 파일을 열 수 있습니다.</p> :
      <div className="share-link">
        <input ref={input} aria-label="진행 상황 공유 링크" readOnly value={code ? link : ""}
          placeholder={error ? "" : "링크 준비 중…"} onFocus={e => e.target.select()}/>
        <button className="confirm" type="button" disabled={!code} onClick={copyLink}>
          <Icon name="copy" size={16}/>링크 복사
        </button>
      </div>}
    <div className="share-files">
      <button type="button" disabled={!code} onClick={download}>진행 파일 저장</button>
      <button type="button" onClick={() => filePicker.current?.click()}>진행 파일 열기</button>
      <input hidden type="file" accept=".txt" ref={filePicker} onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void loadFile(file);
      }}/>
    </div>
    <small>문서와 시트 이름, 메모, 실행 취소 기록 및 다른 시트는 공유되지 않습니다.</small>
    {error && <p role="alert">{error}</p>}
  </div>;
}
