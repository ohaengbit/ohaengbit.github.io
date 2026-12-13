// 오행빛 계산 검증 — node tests/run-tests.js
'use strict';
const path = require('path');
const S = require(path.join(__dirname, '../js/saju.js'));
let pass = 0, fail = 0;
const results = [];
function check(name, cond, detail) {
  if (cond) pass++; else fail++;
  results.push((cond ? '  ✓ ' : '  ✗ ') + name + (cond || !detail ? '' : '  → ' + detail));
}
const solar = (y, m, d, h, mi) => S.calculate({ calendar: 'solar', year: y, month: m, day: d, timeKnown: h != null, hour: h, minute: mi });
const lunar = (y, m, d, leap, h, mi) => S.calculate({ calendar: 'lunar', leap: !!leap, year: y, month: m, day: d, timeKnown: h != null, hour: h, minute: mi });
const gz = (r, i = 0) => ['year', 'month', 'day', 'hour'].map(k => r.scenarios[i].pillars[k] ? r.scenarios[i].pillars[k].hanja : '--').join(' ');

// ---------- 1. 양력·음력 동일성 ----------
results.push('[1] 같은 날을 가리키는 양력·음력 입력');
{
  const a = solar(2017, 6, 24, 9, 30), b = lunar(2017, 5, 1, true, 9, 30);
  check('양력 2017-06-24 = 음력 2017 윤5월 1일 → 같은 사주', gz(a) === gz(b), gz(a) + ' vs ' + gz(b));
  check('2017-06-24 사주 丁酉 丙午 壬午 (korean-lunar-calendar 예시와 일치)', gz(a).startsWith('丁酉 丙午 壬午'), gz(a));
  const c = solar(2024, 2, 10, 12, 0), d = lunar(2024, 1, 1, false, 12, 0);
  check('양력 2024-02-10 = 음력 2024-01-01(설날)', gz(c) === gz(d), gz(c) + ' vs ' + gz(d));
  // 무작위 500일: 양력 → 음력 변환 후 음력으로 다시 계산해도 결과 동일
  let mismatch = 0, seed = 42;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const start = S.epochDay(1950, 1, 1), span = S.epochDay(2049, 12, 31) - start;
  for (let i = 0; i < 500; i++) {
    const day = start + rnd(span + 1), dt = new Date(day * 864e5);
    const h = rnd(24), mi = rnd(60);
    const r1 = solar(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), h, mi);
    if (!r1.ok) { if (r1.errors.hour && /서머타임/.test(r1.errors.hour)) continue; mismatch++; continue; }
    const r2 = lunar(r1.lunar.y, r1.lunar.m, r1.lunar.d, r1.lunar.leap, h, mi);
    if (!r2.ok || gz(r1) !== gz(r2) || r2.solar.d !== r1.solar.d || r2.solar.m !== r1.solar.m) mismatch++;
  }
  check('무작위 500건 양력↔음력 왕복 결과 동일', mismatch === 0, mismatch + '건 불일치');
}

// ---------- 2. 평달·윤달 구분 ----------
results.push('[2] 평달·윤달 구분');
{
  const p = lunar(2023, 2, 15, false), y = lunar(2023, 2, 15, true);
  check('음력 2023-02-15 평달 → 양력 2023-03-06', p.ok && p.solar.m === 3 && p.solar.d === 6, JSON.stringify(p.solar));
  check('음력 2023-윤02-15 → 양력 2023-04-05', y.ok && y.solar.m === 4 && y.solar.d === 5, JSON.stringify(y.solar));
  check('평달·윤달 결과의 월주가 다름', gz(p).split(' ')[1] !== gz(y).split(' ')[1], gz(p) + ' / ' + gz(y));
  const no = lunar(2018, 5, 1, true);
  check('윤달 없는 해(2018 윤5월) → 평달·윤달 선택 아래 오류', !no.ok && /윤달이 없어요/.test(no.errors.leap), JSON.stringify(no.errors));
  const wrong = lunar(2017, 6, 1, true);
  check('다른 달 윤달 지정(2017 윤6월) → 실제 윤5월 안내', !wrong.ok && /윤5월/.test(wrong.errors.leap), JSON.stringify(wrong.errors));
  check('2028 윤5월 1일 = 2028-06-23 (KASI 2028 달력자료)', (r => r.ok && r.solar.m === 6 && r.solar.d === 23)(lunar(2028, 5, 1, true)));
  check('2028 음력 1월 1일 = 2028-01-27 (KASI 2028 달력자료)', (r => r.ok && r.solar.m === 1 && r.solar.d === 27)(lunar(2028, 1, 1, false)));
}

// ---------- 3. 입춘·월 변경 절기 직전/직후 ----------
results.push('[3] 입춘·절기 경계 (KASI 시각 기준)');
{
  const a = solar(2024, 2, 4, 17, 26), b = solar(2024, 2, 4, 17, 27);
  check('입춘 2024-02-04 17:27 직전(17:26) → 癸卯년 乙丑월', gz(a).startsWith('癸卯 乙丑'), gz(a));
  check('입춘 2024-02-04 17:27 직후(17:27) → 甲辰년 丙寅월', gz(b).startsWith('甲辰 丙寅'), gz(b));
  const c = solar(2021, 2, 3, 23, 58), d = solar(2021, 2, 3, 23, 59), e = solar(2021, 2, 4, 0, 0);
  check('입춘 2021-02-03 23:59 직전(23:58) → 庚子년 己丑월', gz(c).startsWith('庚子 己丑'), gz(c));
  check('입춘 2021-02-03 23:59 직후(23:59) → 辛丑년 庚寅월', gz(d).startsWith('辛丑 庚寅'), gz(d));
  check('같은 날짜 경계일은 시각까지 비교: 23:58과 23:59의 일주는 같고 년주만 바뀜', gz(c).split(' ')[2] === gz(d).split(' ')[2]);
  check('다음날 00:00 → 辛丑년 庚寅월 유지, 일주 변경', gz(e).startsWith('辛丑 庚寅') && gz(e).split(' ')[2] !== gz(d).split(' ')[2], gz(e));
  const f = solar(2024, 3, 5, 11, 22), g = solar(2024, 3, 5, 11, 23);
  check('경칩 2024-03-05 11:23 직전 → 丙寅월', gz(f).split(' ')[1] === '丙寅', gz(f));
  check('경칩 2024-03-05 11:23 직후 → 丁卯월', gz(g).split(' ')[1] === '丁卯', gz(g));
  const h = solar(2025, 1, 5, 11, 32), i = solar(2025, 1, 5, 11, 33);
  check('소한 2025-01-05 11:33 직전 → 甲辰년 丙子월', gz(h).startsWith('甲辰 丙子'), gz(h));
  check('소한 2025-01-05 11:33 직후 → 甲辰년 丁丑월 (입춘 전이라 년주 유지)', gz(i).startsWith('甲辰 丁丑'), gz(i));
  const j = solar(2025, 12, 7, 6, 4), k = solar(2025, 12, 7, 6, 5);
  check('대설 2025-12-07 06:05 직전/직후 → 丁亥월 / 戊子월', gz(j).split(' ')[1] === '丁亥' && gz(k).split(' ')[1] === '戊子', gz(j) + ' / ' + gz(k));
}

// ---------- 4. 23:59 / 00:00 과 시주 경계 ----------
results.push('[4] 자정과 시주 경계');
{
  const a = solar(2000, 1, 1, 12, 0);
  check('2000-01-01 일주 戊午 (기준일)', gz(a).split(' ')[2] === '戊午', gz(a));
  const b = solar(2000, 1, 1, 23, 59), c = solar(2000, 1, 2, 0, 0);
  check('23:59 일주는 당일(戊午), 00:00은 다음날(己未)', gz(b).split(' ')[2] === '戊午' && gz(c).split(' ')[2] === '己未', gz(b) + ' / ' + gz(c));
  check('23:59와 다음날 00:00의 시주는 같은 子시(甲子)로 이어짐', gz(b).split(' ')[3] === '甲子' && gz(c).split(' ')[3] === '甲子', gz(b) + ' / ' + gz(c));
  const cases = [[0, 59, '壬子'], [1, 0, '癸丑'], [2, 59, '癸丑'], [3, 0, '甲寅'], [10, 59, '丁巳'], [11, 0, '戊午'], [22, 59, '癸亥'], [23, 0, '甲子']];
  for (const [h, mi, want] of cases) {
    const r = solar(2000, 1, 1, h, mi);
    check(`戊午일 ${S.pad(h)}:${S.pad(mi)} → ${want}시`, gz(r).split(' ')[3] === want, gz(r));
  }
  // 갑기일 → 갑자시, 을경일 → 병자시 ... 규칙 전체 확인
  const startStem = { 0: 0, 5: 0, 1: 2, 6: 2, 2: 4, 7: 4, 3: 6, 8: 6, 4: 8, 9: 8 };
  let bad = 0;
  for (let d = 0; d < 10; d++) {
    const day = S.epochDay(2000, 1, 1) + d, dt = new Date(day * 864e5);
    const r = solar(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), 0, 30);
    if (r.scenarios[0].pillars.hour.stemIndex !== startStem[r.scenarios[0].pillars.day.stemIndex]) bad++;
  }
  check('일간별 子시 천간 규칙(甲己→甲子, 乙庚→丙子, 丙辛→戊子, 丁壬→庚子, 戊癸→壬子)', bad === 0, bad + '건');
}

// ---------- 5. 출생 시간 미상 ----------
results.push('[5] 출생 시간 미상');
{
  const a = solar(2024, 3, 10);
  check('경계 없는 날 → 결과 1개, 시주 미상, 6글자 집계', a.scenarios.length === 1 && !a.scenarios[0].pillars.hour && a.scenarios[0].tally.total === 6);
  const b = solar(2024, 2, 4);
  check('입춘일(2024-02-04) → 가능한 결과 2개', b.scenarios.length === 2, b.scenarios.length);
  check('  결과1 17:27 이전 癸卯 乙丑 / 결과2 17:27 이후 甲辰 丙寅',
    b.scenarios[0].label === '17:27 이전에 태어났다면' && gz(b, 0).startsWith('癸卯 乙丑') &&
    b.scenarios[1].label === '17:27 이후에 태어났다면' && gz(b, 1).startsWith('甲辰 丙寅'), gz(b, 0) + ' / ' + gz(b, 1));
  check('  두 결과의 일주는 같음', gz(b, 0).split(' ')[2] === gz(b, 1).split(' ')[2]);
  check('  결과별 차트·추천이 각각 계산됨', JSON.stringify(b.scenarios[0].tally) !== JSON.stringify(b.scenarios[1].tally) &&
    b.scenarios.every(s => s.recommendations.length > 0));
  const c = solar(2024, 3, 5);
  check('경칩일(2024-03-05) → 월주만 다른 결과 2개, 년주 동일', c.scenarios.length === 2 && gz(c, 0).split(' ')[0] === gz(c, 1).split(' ')[0] && gz(c, 0).split(' ')[1] !== gz(c, 1).split(' ')[1]);
  const d = solar(2021, 2, 3);
  check('입춘 23:59인 날(2021-02-03) → 23:59 이전/이후 결과 2개', d.scenarios.length === 2 && d.scenarios[1].label === '23:59 이후에 태어났다면');
  const e = solar(2021, 2, 4);
  check('그 다음날(2021-02-04) → 경계 없음, 결과 1개 辛丑 庚寅', e.scenarios.length === 1 && gz(e).startsWith('辛丑 庚寅'));
  const f = lunar(2023, 12, 25, false);
  check('음력 입력(2023-12-25 = 양력 2024-02-04)도 경계 결과 2개', f.scenarios.length === 2);
}

// ---------- 6. 입력 오류·지원 범위 ----------
results.push('[6] 입력 오류와 지원 범위');
{
  const err = (r, f, re) => !r.ok && r.errors[f] && (!re || re.test(r.errors[f]));
  check('2023-02-29 → 일 오류(28일까지)', err(solar(2023, 2, 29), 'day', /28일까지/));
  check('2024-02-29 (윤년) → 정상', solar(2024, 2, 29).ok);
  check('2024-04-31 → 일 오류', err(solar(2024, 4, 31), 'day', /30일까지/));
  check('음력 2024-01-30 (29일까지인 달) → 일 오류', err(lunar(2024, 1, 30), 'day', /29일까지/), JSON.stringify(lunar(2024, 1, 30).errors));
  check('양력 1949-12-31 → 연 오류(범위 밖)', err(solar(1949, 12, 31), 'year', /지원 범위/));
  check('양력 2050-01-01 → 연 오류(범위 밖)', err(solar(2050, 1, 1), 'year', /지원 범위/));
  check('양력 1950-01-01, 2049-12-31 → 정상(범위 경계)', solar(1950, 1, 1).ok && solar(2049, 12, 31).ok);
  check('음력 1949-11-12 (양력 1949-12-31) → 범위 밖', err(lunar(1949, 11, 12), 'year', /지원 범위/));
  check('음력 1949-11-13 (양력 1950-01-01) → 정상', lunar(1949, 11, 13).ok);
  check('연도 비어 있음 → 연 오류', err(S.calculate({ calendar: 'solar', year: NaN, month: 1, day: 1, timeKnown: false }), 'year'));
  check('월 미선택 → 월 오류', err(S.calculate({ calendar: 'solar', year: 2000, month: NaN, day: 1, timeKnown: false }), 'month'));
  check('시간 알 때 시 미선택 → 시 오류', err(S.calculate({ calendar: 'solar', year: 2000, month: 1, day: 1, timeKnown: true, hour: NaN, minute: 0 }), 'hour'));
  check('1987-05-10 02:30 (서머타임 시작으로 없는 시각) → 시 오류', err(solar(1987, 5, 10, 2, 30), 'hour', /서머타임/), JSON.stringify(solar(1987, 5, 10, 2, 30).errors));
}

// ---------- 7. 시간대 ----------
results.push('[7] 한국 현지 시각(과거 표준시·서머타임)');
{
  check('1960-12-01 → UTC+08:30', solar(1960, 12, 1, 12, 0).time.offset === 510);
  check('1987-07-01 → UTC+10:00 (서머타임)', solar(1987, 7, 1, 12, 0).time.offset === 600);
  check('1990-07-01 → UTC+09:00', solar(1990, 7, 1, 12, 0).time.offset === 540);
  // 서머타임 기간 시주는 시계 시각 그대로 (보정 없음)
  check('서머타임 기간 시주는 입력 시계 시각 기준(1987-07-01 12:00 → 午시)', solar(1987, 7, 1, 12, 0).scenarios[0].pillars.hour.branch.hanja === '午');
}

// ---------- 8. 오행 집계·추천·상생 방향 ----------
results.push('[8] 오행 집계와 추천');
{
  const pairs = { wood: ['water', '그린', '블랙'], fire: ['wood', '레드', '그린'], earth: ['fire', '옐로우', '레드'], metal: ['earth', '아이보리', '옐로우'], water: ['metal', '블랙', '아이보리'] };
  let sumBad = 0, recoBad = 0, dirBad = 0, n = 0, seed = 7;
  const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; };
  for (let i = 0; i < 2000; i++) {
    const day = S.epochDay(1950, 1, 1) + rnd(36524), dt = new Date(day * 864e5);
    const known = rnd(4) !== 0;
    const r = solar(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), known ? rnd(24) : null, known ? rnd(60) : null);
    if (!r.ok) continue;
    for (const sc of r.scenarios) {
      n++;
      const c = sc.tally.counts, total = Object.values(c).reduce((a, b) => a + b, 0);
      const expectTotal = sc.pillars.hour ? 8 : 6;
      // 글자별로 직접 다시 세기
      const manual = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
      ['year', 'month', 'day', 'hour'].forEach(k => { const p = sc.pillars[k]; if (p) { manual[p.stem.el]++; manual[p.branch.el]++; } });
      if (total !== expectTotal || sc.tally.total !== expectTotal || JSON.stringify(manual) !== JSON.stringify(c)) sumBad++;
      const vals = Object.values(c), min = Math.min(...vals), zero = vals.includes(0);
      const mains = sc.recommendations.map(x => x.main);
      const expected = Object.keys(c).filter(k => zero ? c[k] === 0 : c[k] === min);
      if (JSON.stringify(mains.sort()) !== JSON.stringify(expected.sort())) recoBad++;
      for (const x of sc.recommendations) if (x.point !== pairs[x.main][0] || S.ELEMENTS[x.main].colorName !== pairs[x.main][1] || S.ELEMENTS[x.point].colorName !== pairs[x.main][2]) dirBad++;
    }
  }
  check(`오행 합계 = 집계 글자 수(8 또는 6), 글자별 재집계와 일치 (${n}건)`, sumBad === 0, sumBad + '건');
  check('추천 메인 = 0개 오행(있으면) 또는 최소 오행, 동률은 모두 추천', recoBad === 0, recoBad + '건');
  check('상생 방향 포인트→메인 (수→목, 목→화, 화→토, 토→금, 금→수)과 색 조합 일치', dirBad === 0, dirBad + '건');
  const fireZero = solar(2024, 2, 4, 17, 26);
  check('예시: 癸卯 乙丑 戊戌 辛酉 → 화 0개 → 메인 레드 + 포인트 그린', fireZero.scenarios[0].recommendations.length === 1 &&
    fireZero.scenarios[0].recommendations[0].main === 'fire' && fireZero.scenarios[0].recommendations[0].point === 'wood');
  check('팔레트 값', S.ELEMENTS.wood.color === '#70ba39' && S.ELEMENTS.fire.color === '#e95571' && S.ELEMENTS.earth.color === '#f5ee60' && S.ELEMENTS.metal.color === '#F5F1E8' && S.ELEMENTS.water.color === '#141506');
}

// ---------- 9. lunar-javascript 교차 검증 ----------
results.push('[9] lunar-javascript(github.com/6tail) 팔자와 교차 검증');
try {
  const { Solar } = require(path.join(__dirname, '../tools/node_modules/lunar-javascript'));
  let bad = 0, n = 0, nearTerm = 0, seed = 99;
  const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; };
  for (let i = 0; i < 3000; i++) {
    const day = S.epochDay(1990, 1, 1) + rnd(21900), dt = new Date(day * 864e5);
    const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate(), h = rnd(23), mi = rnd(60); // 23시는 관례 차이로 제외
    const r = solar(y, m, d, h, mi);
    if (!r.ok) continue;
    // 베이징시(UTC+8)로 바꿔 lunar-javascript 의 년·월주와 비교
    const utc = Date.UTC(y, m - 1, d, h, mi) - r.time.offset * 60000, bj = new Date(utc + 8 * 3600e3);
    const ec = Solar.fromYmdHms(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate(), bj.getUTCHours(), bj.getUTCMinutes(), 0).getLunar().getEightChar();
    const local = Solar.fromYmdHms(y, m, d, h, mi, 0).getLunar().getEightChar();
    const sc = r.scenarios[0];
    const dist = Math.min(Math.abs(utc - sc.terms.monthTerm.ms), Math.abs(utc - sc.terms.nextMonthTerm.ms));
    n++;
    if (ec.getYear() !== sc.pillars.year.hanja || ec.getMonth() !== sc.pillars.month.hanja || local.getDay() !== sc.pillars.day.hanja || local.getTime() !== sc.pillars.hour.hanja) {
      if (dist < 2 * 60000) nearTerm++; else bad++;
    }
  }
  check(`무작위 ${n}건 년·월·일·시주 일치 (절기 2분 이내 ${nearTerm}건 제외)`, bad === 0, bad + '건 불일치');
} catch (e) { check('lunar-javascript 로드', false, e.message); }

console.log(results.join('\n'));
console.log(`\n통과 ${pass} / 실패 ${fail}`);
process.exitCode = fail ? 1 : 0;
