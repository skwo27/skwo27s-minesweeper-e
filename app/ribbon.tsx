import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export const drop = <Icon name="down" size={12}/>;

function Group({ title, children, more = false }: { title: string; children: ReactNode; more?: boolean }) {
  return <div className="group">
    <div className="tools">{children}</div>
    <div className="caption">{title}{more && <span>↘</span>}</div>
  </div>;
}

function Tool({ icon, label, onClick, arrow = false }: {
  icon: IconName; label: string; onClick?: () => void; arrow?: boolean;
}) {
  return <button title={label} aria-label={label} disabled={!onClick} onClick={onClick}>
    <Icon name={icon}/>{arrow && drop}
  </button>;
}

function Large({ icon, label, onClick }: { icon: IconName; label: string; onClick?: () => void }) {
  return <button className="large" onClick={onClick} disabled={!onClick}>
    <Icon name={icon} size={30}/><span>{label}</span>{drop}
  </button>;
}

function Lines({ align, active, onClick }: { align: string; active?: boolean; onClick?: () => void }) {
  const vertical = ["top","middle","bottom"].indexOf(align);
  return <button disabled={!onClick} onClick={onClick} className={active ? "pressed" : ""} title={align}>
    <svg width="17" height="17" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.4">
      {(vertical < 0 ? [16,10,16,10] : [15,15]).map((w, i) => {
        const y = vertical < 0 ? 3 + i*4 : 3 + vertical*4 + i*4;
        const x = align === "right" ? 17-w : align === "center" ? 9-w/2 : 1;
        return <path key={i} d={`M${x} ${y}h${w}`}/>;
      })}
    </svg>
  </button>;
}

export const defaultStyle = { bold: false, italic: false, underline: false, align: "center", size: 11, font: "맑은 고딕" };
export type TextStyle = typeof defaultStyle;

export function HomeRibbon({ style, format, find, copy, insert, remove, zoom }: {
  style: TextStyle; format: (s: Partial<TextStyle>) => void; find: () => void;
  copy: () => void; insert: () => void; remove?: () => void; zoom: () => void;
}) {
  return <>
    <Group title="클립보드" more>
      <Large icon="paste" label="붙여넣기"/>
      <div className="stack">
        <Tool icon="cut" label="잘라내기"/>
        <Tool icon="copy" label="복사" onClick={copy} arrow/>
        <Tool icon="brush" label="서식 복사"/>
      </div>
    </Group>
    <Group title="글꼴" more>
      <div className="stack">
        <div className="line">
          <select aria-label="글꼴" value={style.font} onChange={e => format({font:e.target.value})}>
            {["맑은 고딕","Aptos","Arial","Calibri","굴림","궁서","Consolas"].map(f => <option key={f}>{f}</option>)}
          </select>
          <select aria-label="글꼴 크기" value={style.size} onChange={e => format({size:+e.target.value})}>
            {Array.from({length:11}, (_, i) => <option key={i}>{8+i}</option>)}
          </select>
          <button title="글꼴 크게" onClick={() => format({size:Math.min(style.size+1,18)})}>A<sup>⌃</sup></button>
          <button title="글꼴 작게" onClick={() => format({size:Math.max(style.size-1,8)})}><small>A</small><sup>⌄</sup></button>
        </div>
        <div className="line text-tools">
          <button title="굵게" className={style.bold ? "pressed" : ""} onClick={() => format({bold:!style.bold})}><b>B</b></button>
          <button title="기울임꼴" className={style.italic ? "pressed" : ""} onClick={() => format({italic:!style.italic})}><i>I</i></button>
          <button title="밑줄" className={style.underline ? "pressed" : ""} onClick={() => format({underline:!style.underline})}><u>U</u>{drop}</button>
          <hr/><Tool icon="border" label="테두리" arrow/><hr/>
          <Tool icon="paint" label="채우기 색" arrow/><Tool icon="font" label="글꼴 색" arrow/>
        </div>
      </div>
    </Group>
    <Group title="맞춤" more>
      <div className="stack">
        <div className="line">
          {["top","middle","bottom"].map(a => <Lines key={a} align={a} active={a==="middle"}/>)}
          <hr/><button disabled><span className="angle">ab</span>{drop}</button>
          <hr/><Tool icon="wrap" label="자동 줄 바꿈"/><span className="wide">자동 줄 바꿈</span>
        </div>
        <div className="line">
          {["left","center","right"].map(a => <Lines key={a} align={a} active={style.align===a} onClick={() => format({align:a})}/>)}
          <hr/><span className="reverse"><Tool icon="indent" label="내어쓰기"/></span>
          <Tool icon="indent" label="들여쓰기"/><hr/><Tool icon="merge" label="병합하고 가운데 맞춤"/>
          <span className="wide">병합하고 가운데 맞춤</span>{drop}
        </div>
      </div>
    </Group>
    <Group title="표시 형식" more>
      <div className="stack">
        <button className="combo" disabled>일반 {drop}</button>
        <div className="line">
          <Tool icon="money" label="회계 표시 형식" arrow/>
          <button disabled>%</button><button disabled><b>，</b></button><hr/>
          <button disabled className="decimal">.0<br/>←.00</button>
          <button disabled className="decimal">.00<br/>→.0</button>
        </div>
      </div>
    </Group>
    <Group title="스타일">
      <Large icon="conditional" label="조건부 서식"/>
      <Large icon="table" label="표 서식"/>
      <Large icon="styles" label="셀 스타일"/>
    </Group>
    <Group title="셀">
      <Large icon="insert" label="삽입" onClick={insert}/>
      <Large icon="remove" label="삭제" onClick={remove}/>
      <Large icon="format" label="서식" onClick={zoom}/>
    </Group>
    <Group title="편집">
      <div className="stack">
        <button disabled className="sigma">Σ {drop}</button>
        <Tool icon="fill" label="채우기" arrow/><Tool icon="clear" label="지우기" arrow/>
      </div>
      <Large icon="sort" label="정렬 및 필터"/>
      <Large icon="find" label="찾기 및 선택" onClick={find}/>
    </Group>
    <Group title="추가 기능"><Large icon="apps" label="추가 기능"/></Group>
  </>;
}

type Command = [IconName, string, string?];
const tabs: Record<string, Command[]> = {
  삽입: [["insert","시트 삽입","new"],["table","피벗 테이블"],["grid","표"],["apps","그림"],["chart","추천 차트"],["comment","메모","note"]],
  그리기: [["clear","지우개"],["brush","펜"],["paint","형광펜","highlight"],["styles","잉크를 도형으로"]],
  "페이지 레이아웃": [["styles","테마"],["paint","색"],["font","글꼴"],["layout","여백"],["preview","방향"],["format","크기"],["grid","눈금선","lines"]],
  수식: [["find","함수 삽입"],["money","재무"],["clock","날짜 및 시간"],["table","이름 관리자"],["check","오류 검사"],["format","수식 입력줄","formula"]],
  데이터: [["table","데이터 가져오기"],["grid","표/범위에서"],["redo","모두 새로 고침"],["sort","정렬"],["sort","필터"],["chart","데이터 분석"]],
  검토: [["check","맞춤법 검사"],["access","접근성 검사","help"],["comment","메모","note"],["layout","시트 보호"]],
  보기: [["grid","기본","normal"],["preview","페이지 나누기","preview"],["layout","페이지 레이아웃","layout"],["grid","눈금선","lines"],["format","수식 입력줄","formula"],["find","확대/축소","zoom"],["window","전체 화면","full"]],
  자동화: [["apps","새 스크립트"],["layout","모든 스크립트"],["clock","작업 기록"]],
  도움말: [["access","사용 방법","help"],["find","셀 찾기","find"],["insert","새 시트","setup"]],
};
export const tabNames = ["파일","홈",...Object.keys(tabs)];
export function TabTools({ tab, action }: { tab: string; action: (name: string) => void }) {
  return <Group title={tab}>{tabs[tab].map(([icon,label,key]) =>
    <Large key={label} icon={icon} label={label} onClick={key ? () => action(key) : undefined}/>
  )}</Group>;
}
