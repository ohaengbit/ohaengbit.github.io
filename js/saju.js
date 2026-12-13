/* 오행빛 만세력 계산 모듈 (브라우저·Node 공용)
 * - 절기: 한국천문연구원 24기 입기 시각 (calendar-data.js 의 terms)
 * - 음력: 한국천문연구원 기준 음력 월 표 (calendar-data.js 의 lunarMonths)
 * - 시간대: 브라우저/Node 내장 IANA 시간대 'Asia/Seoul' (1954~1961 UTC+8:30, 서머타임 포함)
 * 입력값은 어디에도 저장·전송·기록하지 않습니다.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./calendar-data.js'));
  else root.Saju = factory(root.OHAENG_CALENDAR);
})(this, function (DATA) {
  'use strict';

  var MIN = 60000, HOUR = 3600000, DAY = 86400000;

  // ---------- 기본 표 ----------
  var STEMS = [
    { hanja: '甲', ko: '갑', el: 'wood' }, { hanja: '乙', ko: '을', el: 'wood' },
    { hanja: '丙', ko: '병', el: 'fire' }, { hanja: '丁', ko: '정', el: 'fire' },
    { hanja: '戊', ko: '무', el: 'earth' }, { hanja: '己', ko: '기', el: 'earth' },
    { hanja: '庚', ko: '경', el: 'metal' }, { hanja: '辛', ko: '신', el: 'metal' },
    { hanja: '壬', ko: '임', el: 'water' }, { hanja: '癸', ko: '계', el: 'water' }
  ];
  var BRANCHES = [
    { hanja: '子', ko: '자', el: 'water' }, { hanja: '丑', ko: '축', el: 'earth' },
    { hanja: '寅', ko: '인', el: 'wood' }, { hanja: '卯', ko: '묘', el: 'wood' },
    { hanja: '辰', ko: '진', el: 'earth' }, { hanja: '巳', ko: '사', el: 'fire' },
    { hanja: '午', ko: '오', el: 'fire' }, { hanja: '未', ko: '미', el: 'earth' },
    { hanja: '申', ko: '신', el: 'metal' }, { hanja: '酉', ko: '유', el: 'metal' },
    { hanja: '戌', ko: '술', el: 'earth' }, { hanja: '亥', ko: '해', el: 'water' }
  ];
  var ELEMENT_ORDER = ['wood', 'fire', 'earth', 'metal', 'water'];
  var ELEMENTS = {
    wood:  { ko: '목', hanja: '木', color: '#70ba39', colorName: '그린' },
    fire:  { ko: '화', hanja: '火', color: '#e95571', colorName: '레드' },
    earth: { ko: '토', hanja: '土', color: '#f5ee60', colorName: '옐로우', light: true },
    metal: { ko: '금', hanja: '金', color: '#F5F1E8', colorName: '아이보리', light: true },
    water: { ko: '수', hanja: '水', color: '#141506', colorName: '블랙' }
  };
  // 상생: 이 오행을 북돋는(낳는) 오행
  var GENERATED_BY = { wood: 'water', fire: 'wood', earth: 'fire', metal: 'earth', water: 'metal' };
  var SANGSAENG_NAME = { wood: '수생목', fire: '목생화', earth: '화생토', metal: '토생금', water: '금생수' };

  var TERM_NAMES = [null, '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서',
    '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지', '소한', '대한'];

  // ---------- 지원 범위 ----------
  var RANGE = { start: { y: 1950, m: 1, d: 1 }, end: { y: 2049, m: 12, d: 31 } };
  var RANGE_START_DAY = epochDay(1950, 1, 1), RANGE_END_DAY = epochDay(2049, 12, 31);

  function epochDay(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / DAY); }
  function fromEpochDay(n) { var dt = new Date(n * DAY); return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }; }
  function mod(a, n) { return ((a % n) + n) % n; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ---------- 음력 ----------
  function findLunarMonth(ly, lm, leap) {
    var arr = DATA.lunarMonths;
    for (var i = 0; i < arr.length; i++) if (arr[i][0] === ly && arr[i][1] === lm && arr[i][2] === (leap ? 1 : 0)) return arr[i];
    return null;
  }
  function leapMonthOf(ly) {
    var arr = DATA.lunarMonths;
    for (var i = 0; i < arr.length; i++) if (arr[i][0] === ly && arr[i][2]) return arr[i][1];
    return 0;
  }
  function solarToLunar(day) {
    var arr = DATA.lunarMonths;
    for (var i = 0; i < arr.length; i++) {
      var m = arr[i];
      if (day >= m[3] && day < m[3] + m[4]) return { y: m[0], m: m[1], leap: !!m[2], d: day - m[3] + 1, monthLength: m[4] };
    }
    return null;
  }
  var lunarRangeStart = solarToLunar(RANGE_START_DAY), lunarRangeEnd = solarToLunar(RANGE_END_DAY);

  // ---------- 시간대 (Asia/Seoul) ----------
  var fmt = null;
  function seoulFormatter() {
    if (!fmt) fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    return fmt;
  }
  // UTC 시각 → 서울 현지 시계 표시값
  function seoulParts(ms) {
    var p = {}; seoulFormatter().formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = +x.value; });
    if (p.hour === 24) p.hour = 0;
    return { y: p.year, m: p.month, d: p.day, h: p.hour, mi: p.minute, s: p.second };
  }
  function offsetAt(ms) { // 분 단위 UTC 오프셋
    var p = seoulParts(ms);
    return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / MIN);
  }
  // 현지 시계 시각 → UTC. 서머타임 전환으로 없는 시각(gap)이나 두 번 있는 시각(overlap)도 표시
  function localToUtc(y, m, d, h, mi) {
    var naive = Date.UTC(y, m - 1, d, h, mi);
    var offA = offsetAt(naive - 9 * HOUR - 12 * HOUR), offB = offsetAt(naive - 9 * HOUR + 12 * HOUR);
    var cands = [offA, offB].filter(function (o, i, a) { return a.indexOf(o) === i; });
    var valid = cands.filter(function (o) { return offsetAt(naive - o * MIN) === o; });
    if (valid.length === 0) return { ms: naive - offA * MIN, offset: offB, status: 'gap' };
    if (valid.length > 1) { valid.sort(function (a, b) { return b - a; }); return { ms: naive - valid[0] * MIN, offset: valid[0], status: 'overlap' }; }
    return { ms: naive - valid[0] * MIN, offset: valid[0], status: 'ok' };
  }
  function offsetLabel(min) {
    var sign = min >= 0 ? '+' : '-', a = Math.abs(min);
    var s = 'UTC' + sign + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
    if (min === 540) return s + ' (한국 표준시)';
    if (min === 510) return s + ' (당시 한국 표준시, 동경 127.5° 기준)';
    if (min === 600 || min === 570) return s + ' (당시 서머타임 적용)';
    return s;
  }

  // ---------- 절기 ----------
  var TERMS = DATA.terms; // [구분번호, UTC epoch 분], 시간순
  function termMs(t) { return t[1] * MIN; }
  // ms 이전(같은 분 포함)에 가장 최근 들어온 절(節, 홀수 구분번호) / 입춘
  function lastTermBefore(ms, predicate) {
    for (var i = TERMS.length - 1; i >= 0; i--) if (predicate(TERMS[i][0]) && termMs(TERMS[i]) <= ms) return { t: TERMS[i], i: i };
    return null;
  }
  function nextTermAfter(ms, predicate) {
    for (var i = 0; i < TERMS.length; i++) if (predicate(TERMS[i][0]) && termMs(TERMS[i]) > ms) return TERMS[i];
    return null;
  }
  var isJie = function (idx) { return idx % 2 === 1; };
  var isIpchun = function (idx) { return idx === 1; };
  function describeTerm(t) {
    var ms = termMs(t), p = seoulParts(ms);
    return { name: TERM_NAMES[t[0]], index: t[0], ms: ms, local: p,
      text: p.y + '년 ' + p.m + '월 ' + p.d + '일 ' + pad(p.h) + ':' + pad(p.mi) };
  }

  // ---------- 기둥 ----------
  function pillar(idx60) {
    var s = idx60 % 10, b = idx60 % 12;
    return { idx60: idx60, stem: STEMS[s], branch: BRANCHES[b], stemIndex: s, branchIndex: b,
      hanja: STEMS[s].hanja + BRANCHES[b].hanja, ko: STEMS[s].ko + BRANCHES[b].ko };
  }
  function fromStemBranch(s, b) { // 천간·지지 → 60갑자 번호
    for (var k = 0; k < 60; k++) if (k % 10 === s && k % 12 === b) return k;
    throw new Error('invalid stem/branch');
  }
  function dayIdx60(dayNum) { return mod(dayNum + 2440588 + 49, 60); } // JDN 기반 (2000-01-01 = 戊午)

  // 연·월주: 기준 UTC 시각에 대해
  function yearMonthPillars(ms) {
    var ip = lastTermBefore(ms, isIpchun);
    var sajuYear = new Date(termMs(ip.t) + 9 * HOUR).getUTCFullYear(); // 입춘이 든 해(KST)
    var y60 = mod(sajuYear - 4, 60);
    var jie = lastTermBefore(ms, isJie);
    var branch = mod((jie.t[0] - 1) / 2 + 2, 12); // 입춘→寅 ... 소한→丑
    var ordinal = mod(branch - 2, 12);
    var stem = mod((y60 % 10 % 5) * 2 + 2 + ordinal, 10);
    return { year: pillar(y60), month: pillar(fromStemBranch(stem, branch)), sajuYear: sajuYear,
      ipchun: describeTerm(ip.t), monthTerm: describeTerm(jie.t), nextMonthTerm: describeTerm(nextTermAfter(ms, isJie)) };
  }
  function hourPillar(dayStemIndex, nextDayStemIndex, h) {
    var k = h === 23 ? 12 : Math.floor((h + 1) / 2);
    var branch = k % 12;
    var stem = h === 23 ? mod(nextDayStemIndex * 2, 10) : mod(dayStemIndex * 2 + k, 10);
    return pillar(fromStemBranch(stem, branch));
  }
  var HOUR_RANGES = ['23:00~00:59', '01:00~02:59', '03:00~04:59', '05:00~06:59', '07:00~08:59', '09:00~10:59',
    '11:00~12:59', '13:00~14:59', '15:00~16:59', '17:00~18:59', '19:00~20:59', '21:00~22:59'];

  // ---------- 오행 집계와 추천 ----------
  function countElements(pillars) {
    var counts = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 }, total = 0;
    pillars.forEach(function (p) { if (!p) return; counts[p.stem.el]++; counts[p.branch.el]++; total += 2; });
    return { counts: counts, total: total };
  }
  function recommend(tally) {
    var zero = ELEMENT_ORDER.filter(function (e) { return tally.counts[e] === 0; });
    var targets, reason;
    if (zero.length) { targets = zero; reason = 'zero'; }
    else {
      var min = Math.min.apply(null, ELEMENT_ORDER.map(function (e) { return tally.counts[e]; }));
      targets = ELEMENT_ORDER.filter(function (e) { return tally.counts[e] === min; }); reason = 'min';
    }
    return targets.map(function (main) {
      var point = GENERATED_BY[main];
      return { main: main, point: point, reason: reason, count: tally.counts[main], sangsaeng: SANGSAENG_NAME[main] };
    });
  }

  // ---------- 입력 검증 ----------
  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }
  function daysInSolarMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function rangeText() {
    return '양력 1950년 1월 1일 ~ 2049년 12월 31일 (음력 ' + lunarRangeStart.y + '년 ' + lunarRangeStart.m + '월 ' + lunarRangeStart.d + '일 ~ ' +
      lunarRangeEnd.y + '년 ' + (lunarRangeEnd.leap ? '윤' : '') + lunarRangeEnd.m + '월 ' + lunarRangeEnd.d + '일)';
  }

  /* input: { calendar: 'solar'|'lunar', leap: bool, year, month, day, timeKnown: bool, hour, minute }
   * 반환: { ok:false, errors:{field:msg} } 또는 { ok:true, ... } */
  function validateAndConvert(input) {
    var e = {};
    var y = input.year, m = input.month, d = input.day;
    if (!isInt(y)) e.year = '출생 연도를 숫자로 입력해 주세요.';
    else if (y < 1949 || y > 2049) e.year = '지원 범위는 ' + rangeText() + '예요.';
    if (!isInt(m) || m < 1 || m > 12) e.month = '출생 월을 선택해 주세요.';
    if (!isInt(d) || d < 1 || d > 31) e.day = '출생 일을 선택해 주세요.';
    if (input.timeKnown) {
      if (!isInt(input.hour) || input.hour < 0 || input.hour > 23) e.hour = '출생 시를 선택해 주세요.';
      if (!isInt(input.minute) || input.minute < 0 || input.minute > 59) e.minute = '출생 분을 선택해 주세요.';
    }
    if (Object.keys(e).length) return { ok: false, errors: e };

    var solarDay, lunar;
    if (input.calendar === 'lunar') {
      var month = findLunarMonth(y, m, !!input.leap);
      if (!month) {
        if (input.leap) {
          var lm = leapMonthOf(y);
          e.leap = y + '년 음력에는 윤' + m + '월이 없어요.' + (lm ? ' 이 해의 윤달은 윤' + lm + '월이에요.' : ' 이 해에는 윤달이 없어요.');
        } else e.year = '지원 범위는 ' + rangeText() + '예요.';
        return { ok: false, errors: e };
      }
      if (d > month[4]) { e.day = y + '년 음력 ' + (input.leap ? '윤' : '') + m + '월은 ' + month[4] + '일까지 있어요.'; return { ok: false, errors: e }; }
      solarDay = month[3] + d - 1;
      lunar = { y: y, m: m, d: d, leap: !!input.leap };
    } else {
      if (y < 1950) { e.year = '지원 범위는 ' + rangeText() + '예요.'; return { ok: false, errors: e }; }
      var dim = daysInSolarMonth(y, m);
      if (d > dim) { e.day = y + '년 ' + m + '월은 ' + dim + '일까지 있어요.'; return { ok: false, errors: e }; }
      solarDay = epochDay(y, m, d);
      lunar = solarToLunar(solarDay);
    }
    if (solarDay < RANGE_START_DAY || solarDay > RANGE_END_DAY) {
      e.year = '지원 범위는 ' + rangeText() + '예요.'; return { ok: false, errors: e };
    }
    var solar = fromEpochDay(solarDay);
    var utc = null;
    if (input.timeKnown) {
      utc = localToUtc(solar.y, solar.m, solar.d, input.hour, input.minute);
      if (utc.status === 'gap') {
        e.hour = solar.y + '년 ' + solar.m + '월 ' + solar.d + '일 ' + pad(input.hour) + ':' + pad(input.minute) +
          '은 서머타임 시작으로 시계가 건너뛰어 존재하지 않는 시각이에요. 출생증명서의 시각을 다시 확인해 주세요.';
        return { ok: false, errors: e };
      }
    }
    return { ok: true, solarDay: solarDay, solar: solar, lunar: lunar, utc: utc };
  }

  // ---------- 계산 ----------
  function buildResult(dayNum, ms, hour) {
    var ym = yearMonthPillars(ms);
    var dIdx = dayIdx60(dayNum);
    var day = pillar(dIdx);
    var hp = hour == null ? null : hourPillar(dIdx % 10, dayIdx60(dayNum + 1) % 10, hour);
    var pillars = [ym.year, ym.month, day, hp];
    var tally = countElements(pillars);
    return { pillars: { year: ym.year, month: ym.month, day: day, hour: hp }, tally: tally, recommendations: recommend(tally),
      terms: { ipchun: ym.ipchun, monthTerm: ym.monthTerm, nextMonthTerm: ym.nextMonthTerm }, sajuYear: ym.sajuYear };
  }

  function calculate(input) {
    var v = validateAndConvert(input);
    if (!v.ok) return v;
    var res = { ok: true, input: { calendar: input.calendar, leap: !!input.leap, timeKnown: !!input.timeKnown },
      solar: v.solar, lunar: v.lunar, scenarios: [], notes: [] };
    if (input.timeKnown) {
      var r = buildResult(v.solarDay, v.utc.ms, input.hour);
      r.label = null;
      res.scenarios.push(r);
      res.time = { hour: input.hour, minute: input.minute, offset: v.utc.offset, offsetLabel: offsetLabel(v.utc.offset), status: v.utc.status,
        hourBranchRange: HOUR_RANGES[r.pillars.hour.branchIndex] };
      if (v.utc.status === 'overlap') res.notes.push('입력한 시각은 서머타임 종료로 두 번 있었던 시각이에요. 서머타임이 적용된 첫 번째 시각으로 계산했어요.');
    } else {
      // 하루(현지 00:00 ~ 다음날 00:00) 안에 절(節)이 들면 경계 전후 결과를 각각 계산
      var startMs = localToUtc(v.solar.y, v.solar.m, v.solar.d, 0, 0).ms;
      var nx = fromEpochDay(v.solarDay + 1);
      var endMs = localToUtc(nx.y, nx.m, nx.d, 0, 0).ms;
      var cuts = TERMS.filter(function (t) { return isJie(t[0]) && termMs(t) > startMs && termMs(t) < endMs; });
      var points = [startMs].concat(cuts.map(termMs));
      points.forEach(function (p, i) {
        var r = buildResult(v.solarDay, p, null);
        if (cuts.length) {
          var term = describeTerm(cuts[i === 0 ? 0 : i - 1]);
          var hm = pad(term.local.h) + ':' + pad(term.local.mi);
          r.label = i === 0 ? hm + ' 이전에 태어났다면' : hm + ' 이후에 태어났다면';
          r.boundaryTerm = term;
          r.boundaryIsYear = term.index === 1;
        }
        res.scenarios.push(r);
      });
      res.time = { offset: offsetAt(startMs + 12 * HOUR), offsetLabel: offsetLabel(offsetAt(startMs + 12 * HOUR)) };
    }
    return res;
  }

  return {
    STEMS: STEMS, BRANCHES: BRANCHES, ELEMENTS: ELEMENTS, ELEMENT_ORDER: ELEMENT_ORDER, GENERATED_BY: GENERATED_BY,
    SANGSAENG_NAME: SANGSAENG_NAME, TERM_NAMES: TERM_NAMES, RANGE: RANGE, HOUR_RANGES: HOUR_RANGES,
    rangeText: rangeText, lunarRangeStart: lunarRangeStart, lunarRangeEnd: lunarRangeEnd,
    calculate: calculate, validateAndConvert: validateAndConvert, solarToLunar: solarToLunar, epochDay: epochDay,
    localToUtc: localToUtc, seoulParts: seoulParts, dayIdx60: dayIdx60, pillar: pillar, leapMonthOf: leapMonthOf,
    countElements: countElements, recommend: recommend, describeTerm: describeTerm, offsetLabel: offsetLabel, pad: pad
  };
});
