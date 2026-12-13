// 오행빛 달력 데이터 생성 스크립트
//  - 절기: 한국천문연구원(KASI) '1920년-2100년 24기 입기 시각' 원자료(data/source)를 그대로 파싱
//  - 음력: korean-lunar-calendar (github.com/usingsky/korean_lunar_calendar_js, KASI 기준 표)에서 음력 월 시작일 표 추출
//  - 교차검증: lunar-javascript (github.com/6tail/lunar-javascript) 의 절기 계산·일진과 비교
// 실행: node tools/build-data.js  →  js/calendar-data.js, data/build-report.json 생성
'use strict';
const fs = require('fs');
const path = require('path');
const KoreanLunarCalendar = require('korean-lunar-calendar');
const { Solar } = require('lunar-javascript');

const ROOT = path.join(__dirname, '..');
const FIRST_YEAR = 1949; // 지원 범위(1950~2050) 앞뒤 여유
const LAST_YEAR = 2050;

// ---------- 1. KASI 24기 파싱 ----------
const raw = fs.readFileSync(path.join(ROOT, 'data/source/kasi-24gi-1920-2100.txt'), 'utf8');
const terms = []; // [kasiIndex(1=입춘..24=대한), epochMinutesUTC]
for (const line of raw.split(/\r?\n/)) {
  const m = line.match(/^\s*(\d+),\s*(\d{4}),\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)\s*$/);
  if (!m) continue;
  const [idx, y, mo, d, h, mi] = m.slice(1).map(Number);
  if (y < FIRST_YEAR - 1 || y > LAST_YEAR + 1) continue;
  // KASI 표기는 고정 UTC+9 (과거 표준자오선·서머타임 미반영). 24시 0분 = 다음날 0시
  const utcMs = Date.UTC(y, mo - 1, d, h, mi) - 9 * 3600e3;
  terms.push([idx, utcMs / 60000]);
}
terms.sort((a, b) => a[1] - b[1]);

// 연속성 검증: 순서가 1..24 로 정확히 순환하는지, 간격이 14~16일인지
const report = { termCount: terms.length, termOrderErrors: [], termGapErrors: [], termVsLunarJs: {} };
for (let i = 1; i < terms.length; i++) {
  const expect = (terms[i - 1][0] % 24) + 1;
  if (terms[i][0] !== expect) report.termOrderErrors.push(i);
  const gapDays = (terms[i][1] - terms[i - 1][1]) / 1440;
  if (gapDays < 14 || gapDays > 16.1) report.termGapErrors.push([i, gapDays]);
}

// lunar-javascript 절기(베이징시, 초 단위)와 비교
const LJ_NAMES = { 1: '立春', 3: '惊蛰', 5: '清明', 7: '立夏', 9: '芒种', 11: '小暑', 13: '立秋', 15: '白露', 17: '寒露', 19: '立冬', 21: '大雪', 23: '小寒',
  2: '雨水', 4: '春分', 6: '谷雨', 8: '小满', 10: '夏至', 12: '大暑', 14: '处暑', 16: '秋分', 18: '霜降', 20: '小雪', 22: '冬至', 24: '大寒' };
let maxDiff = 0, sumDiff = 0, n = 0, over1 = 0;
for (let y = FIRST_YEAR; y <= LAST_YEAR; y++) {
  const table = Solar.fromYmd(y, 6, 1).getLunar().getJieQiTable();
  for (const [idx, min] of terms) {
    const d = new Date(min * 60000);
    if (d.getUTCFullYear() + 0 !== y && !(idx === 22 && false)) {
      // 같은 해 항목만 비교 (UTC 기준 연도가 KST와 다를 수 있으므로 KST로 연도 판정)
    }
    const kst = new Date(min * 60000 + 9 * 3600e3);
    if (kst.getUTCFullYear() !== y) continue;
    if (idx === 22 && kst.getUTCMonth() === 11) {
      // 동지(12월)는 lunar-javascript 표에서 'DONG_ZHI' 키
      const s = table['DONG_ZHI'];
      if (!s) continue;
      compare(s, min);
      continue;
    }
    const s = table[LJ_NAMES[idx]];
    if (!s || s.getYear() !== y) continue;
    compare(s, min);
  }
}
function compare(s, min) {
  const ljUtcMin = (Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - 8 * 3600e3) / 60000;
  const diff = Math.abs(ljUtcMin - min);
  maxDiff = Math.max(maxDiff, diff); sumDiff += diff; n++;
  if (diff > 1) over1++;
}
report.termVsLunarJs = { compared: n, maxDiffMinutes: +maxDiff.toFixed(2), meanDiffMinutes: +(sumDiff / n).toFixed(3), over1Minute: over1 };

// ---------- 2. 한국 음력 월 표 ----------
// 각 음력 달: [음력연, 월, 윤달(0/1), 시작일(UTC epoch day), 일수]
const months = [];
const cal = new KoreanLunarCalendar();
const startDay = Date.UTC(FIRST_YEAR, 0, 1) / 864e5;
const endDay = Date.UTC(LAST_YEAR, 11, 31) / 864e5;
let cur = null;
const report2 = { lunarDiffVsLunarJs: [], dayGanzhiMismatch: 0 };
const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
for (let day = startDay; day <= endDay; day++) {
  const dt = new Date(day * 864e5);
  const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
  if (!cal.setSolarDate(y, m, d)) throw new Error('setSolarDate 실패 ' + y + m + d);
  const l = cal.getLunarCalendar();
  if (l.day === 1) {
    if (cur) cur[4] = day - cur[3];
    cur = [l.year, l.month, l.intercalation ? 1 : 0, day, 0];
    months.push(cur);
  }
  // 일진 교차검증: JDN 공식 vs korean-lunar-calendar vs lunar-javascript
  const jdn = day + 2440588; // epoch day 0 = 1970-01-01 = JDN 2440588
  const idx60 = (jdn + 49) % 60;
  const mine = STEMS[idx60 % 10] + BRANCHES[idx60 % 12];
  const kor = cal.getChineseGapja().day.replace('日', '');
  const lj = Solar.fromYmd(y, m, d).getLunar().getDayInGanZhi();
  if (mine !== kor || mine !== lj) report2.dayGanzhiMismatch++;
  // 음력 날짜 차이(한국 vs 중국) 기록 — 월 단위로 묶어서
  const ll = Solar.fromYmd(y, m, d).getLunar();
  const ljMonth = ll.getMonth(); // 윤달은 음수
  const same = ll.getYear() === l.year && Math.abs(ljMonth) === l.month && (ljMonth < 0) === !!l.intercalation && ll.getDay() === l.day;
  if (!same) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const last = report2.lunarDiffVsLunarJs[report2.lunarDiffVsLunarJs.length - 1];
    if (!last || last.month !== key) report2.lunarDiffVsLunarJs.push({ month: key, days: 1 });
    else last.days++;
  }
}
// 마지막 달 길이: 다음 달 1일을 찾아 확정
{
  let day = endDay + 1;
  for (;; day++) {
    const dt = new Date(day * 864e5);
    if (!cal.setSolarDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())) { months.pop(); break; }
    if (cal.getLunarCalendar().day === 1) { cur[4] = day - cur[3]; break; }
  }
}
// 첫 달은 1949-01-01 이전에 시작했을 수 있으므로, 표의 첫 항목은 실제 1일로 시작한 달부터
Object.assign(report, report2, { lunarMonthCount: months.length,
  monthLengthErrors: months.filter(x => x[4] !== 29 && x[4] !== 30).length,
  firstMonth: months[0], lastMonth: months[months.length - 1] });

// ---------- 3. 출력 ----------
const out = `// 자동 생성 파일 — tools/build-data.js 로 다시 만드세요. 직접 수정하지 마세요.
// 절기: 한국천문연구원 '1920년-2100년 24기 입기 시각'(astro.kasi.re.kr) — [구분번호(1=입춘…24=대한), UTC 기준 epoch 분]
// 음력: korean-lunar-calendar ${require('korean-lunar-calendar/package.json').version} (KASI 기준 표) — [음력연, 월, 윤달, 시작일(epoch day), 일수]
(function (root) {
  var DATA = { generatedFrom: ${JSON.stringify({ kasiFile: 'data/source/kasi-24gi-1920-2100.txt', koreanLunarCalendar: require('korean-lunar-calendar/package.json').version })},
    terms: ${JSON.stringify(terms)},
    lunarMonths: ${JSON.stringify(months)} };
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA; else root.OHAENG_CALENDAR = DATA;
})(this);
`;
fs.mkdirSync(path.join(ROOT, 'js'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'js/calendar-data.js'), out);
fs.writeFileSync(path.join(ROOT, 'data/build-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, lunarDiffVsLunarJs: report.lunarDiffVsLunarJs.length + ' months' }, null, 1));
