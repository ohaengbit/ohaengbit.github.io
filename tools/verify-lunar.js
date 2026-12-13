// 한국 음력 월 표(korean-lunar-calendar 추출본)를 독립적으로 재검증
//  1) 각 달의 1일 = 한국표준시(UTC+9) 기준 합삭(新月)이 든 날인지  — 합삭 시각: lunar-javascript ShouXingUtil.shuoHigh(寿星 고정밀 계산)
//  2) 윤달 = 동지가 든 달 사이에 13개월이 있는 해에서 중기(中氣)가 없는 첫 달인지 — 중기 시각: KASI 24기 원자료
// 실행: node tools/verify-lunar.js
'use strict';
const path = require('path');
const { ShouXingUtil: S } = require('lunar-javascript');
const DATA = require(path.join(__dirname, '../js/calendar-data.js'));

const J2000_EPOCH_DAY = 10957.5; // JD 2451545.0 = 2000-01-01 12:00 UTC
function newMoonUtcMs(n) {
  // shuoHigh 는 J2000 기준 일수(베이징시 UTC+8)를 반환
  const t = S.shuoHigh(n * S.PI_2);
  return (t + J2000_EPOCH_DAY) * 864e5 - 8 * 3600e3;
}
const kstDay = ms => Math.floor((ms + 9 * 3600e3) / 864e5);

const months = DATA.lunarMonths;
const errors = [];
let tight = [];
for (const [ly, lm, leap, start, len] of months) {
  const n = Math.round((start - J2000_EPOCH_DAY + 2) / 29.530588);
  let ms = newMoonUtcMs(n);
  // 가장 가까운 합삭 선택
  for (const k of [n - 1, n + 1]) { const c = newMoonUtcMs(k); if (Math.abs(kstDay(c) - start) < Math.abs(kstDay(ms) - start)) ms = c; }
  if (kstDay(ms) !== start) errors.push({ ly, lm, leap, start: new Date(start * 864e5).toISOString().slice(0, 10), newMoonKST: new Date(ms + 9 * 3600e3).toISOString() });
  const kstMin = (((ms + 9 * 3600e3) % 864e5) + 864e5) % 864e5 / 60000;
  if (kstMin < 10 || kstMin > 1430) tight.push({ start: new Date(start * 864e5).toISOString().slice(0, 10), newMoonKST: new Date(ms + 9 * 3600e3).toISOString() });
}

// 윤달 규칙 검증
const zhong = DATA.terms.filter(t => t[0] % 2 === 0).map(t => kstDay(t[1] * 60000)); // 중기(짝수 구분번호)의 KST 날짜
const hasZhong = (start, len) => zhong.some(d => d >= start && d < start + len);
const leapErrors = [];
for (let i = 0; i < months.length; i++) {
  const [ly, lm, leap, start, len] = months[i];
  if (leap && hasZhong(start, len)) leapErrors.push({ type: '윤달인데 중기 있음', ly, lm });
}
// 동지 포함 달(11월) 사이 개월 수 검사
const dongji = DATA.terms.filter(t => t[0] === 22).map(t => kstDay(t[1] * 60000));
const idxOf = d => months.findIndex(m => d >= m[3] && d < m[3] + m[4]);
for (let k = 0; k + 1 < dongji.length; k++) {
  const a = idxOf(dongji[k]), b = idxOf(dongji[k + 1]);
  if (a < 0 || b < 0) continue;
  if (months[a][1] !== 11 || months[b][1] !== 11) leapErrors.push({ type: '동지 달이 11월이 아님', at: months[a] });
  const span = months.slice(a + 1, b + 1);
  const leaps = span.filter(m => m[2]);
  if (span.length === 13) {
    const firstNoZhong = span.find(m => !hasZhong(m[3], m[4]));
    if (leaps.length !== 1 || leaps[0] !== firstNoZhong) leapErrors.push({ type: '윤달 위치 불일치', year: months[a][0], leaps, firstNoZhong });
  } else if (leaps.length !== 0) leapErrors.push({ type: '12개월인데 윤달', at: months[a] });
}

const leapList = months.filter(m => m[2]).map(m => `${m[0]}윤${m[1]}(${new Date(m[3] * 864e5).toISOString().slice(0, 10)})`);
console.log(JSON.stringify({ monthsChecked: months.length, newMoonDayErrors: errors, leapErrors, nearMidnightNewMoons: tight, leapMonths: leapList }, null, 1));
process.exitCode = errors.length || leapErrors.length ? 1 : 0;
