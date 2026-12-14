import { useState } from "react";
import { DEFAULT_DENSITY, mineCount } from "./game";

export function NewSheetOptions({ cancel }: { cancel: () => void }) {
  const [infinite, setInfinite] = useState(false);
  const [density, setDensity] = useState(String(DEFAULT_DENSITY));
  const valid = Number.isInteger(+density) && +density >= 10 && +density <= 30;
  const presets = [["초급",10],["중급",15],["고급",20]] as const;
  return <div className="new-sheet">
    <fieldset>
      <legend>게임 모드</legend>
      <div className="mode-options">
        <label><input name="mode" type="radio" value="regular" checked={!infinite}
          onChange={() => setInfinite(false)}/>일반</label>
        <label><input name="mode" type="radio" value="endless" checked={infinite}
          onChange={() => setInfinite(true)}/>무한 모드</label>
      </div>
    </fieldset>
    <fieldset>
      <legend>난이도</legend>
      <div className="presets">
        {presets.map(([name, percent]) =>
          <button key={name} type="button" aria-pressed={+density === percent}
            onClick={() => setDensity(String(percent))}>{name}<small>{percent}%</small></button>)}
      </div>
      <label className="density">지뢰 비율 <small>10~30%</small>
        <input type="number" name="density" min={10} max={30} required value={density}
          onChange={e => setDensity(e.target.value)}/>%
      </label>
    </fieldset>
    <p aria-live="polite">{!valid ? "10부터 30까지의 정수를 입력하세요." : infinite
      ? "A1에서 자동으로 시작합니다. 아래와 오른쪽으로 스크롤하며 최대한 많은 안전한 셀을 여세요."
      : `20열 × 24행에 지뢰 ${mineCount(+density)}개가 놓입니다. 첫 클릭과 그 주변은 안전합니다.`}</p>
    <div className="sheet-actions">
      <button type="button" onClick={cancel}>취소</button>
      <button className="confirm" disabled={!valid}>시작</button>
    </div>
  </div>;
}
