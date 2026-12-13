/* 오행빛 화면 동작
 * 개인정보: 생년월일시는 URL·저장소·로그·분석 이벤트 어디에도 남기지 않습니다. (console 출력 없음, 쿼리스트링 없음)
 */
(function () {
  'use strict';
  var S = window.Saju;
  var CANONICAL_URL = 'https://aporia1100-afk.github.io/ohaengbit/';
  var $ = function (id) { return document.getElementById(id); };
  var EL = S.ELEMENTS, ORDER = S.ELEMENT_ORDER;

  var form = $('birth-form');
  var fields = { year: $('in-year'), month: $('in-month'), day: $('in-day'), hour: $('in-hour'), minute: $('in-minute') };
  var unknown = $('in-unknown');
  var lastResult = null;

  // ---------- 폼 초기화 ----------
  function fillSelect(sel, from, to, unit, placeholder) {
    var html = '<option value="">' + placeholder + '</option>';
    for (var i = from; i <= to; i++) html += '<option value="' + i + '">' + (unit === '시' || unit === '분' ? S.pad(i) : i) + unit + '</option>';
    sel.innerHTML = html;
  }
  fillSelect(fields.month, 1, 12, '월', '선택');
  fillSelect(fields.day, 1, 31, '일', '선택');
  fillSelect(fields.hour, 0, 23, '시', '선택');
  fillSelect(fields.minute, 0, 59, '분', '선택');
  $('range-text').textContent = S.rangeText();

  function calendarValue() { return form.querySelector('input[name="calendar"]:checked').value; }
  function leapValue() { return form.querySelector('input[name="leap"]:checked').value === '1'; }

  form.addEventListener('change', function (ev) {
    if (ev.target.name === 'calendar') {
      $('leap-field').hidden = calendarValue() !== 'lunar';
      clearError('leap');
    }
    if (ev.target.name === 'leap') clearError('leap');
    if (ev.target === unknown) syncUnknown();
    if (fields[ev.target.name]) clearError(ev.target.name);
  });
  fields.year.addEventListener('input', function () { clearError('year'); });
  function syncUnknown() {
    var off = unknown.checked;
    fields.hour.disabled = off; fields.minute.disabled = off;
    if (off) { clearError('hour'); clearError('minute'); }
  }

  // ---------- 오류 표시 ----------
  var ERROR_ORDER = ['leap', 'year', 'month', 'day', 'hour', 'minute'];
  function setError(name, msg) {
    $('err-' + name).textContent = msg;
    if (fields[name]) fields[name].setAttribute('aria-invalid', 'true');
  }
  function clearError(name) {
    var e = $('err-' + name); if (e) e.textContent = '';
    if (fields[name]) fields[name].removeAttribute('aria-invalid');
  }
  function clearAll() { ERROR_ORDER.forEach(clearError); }

  function toInt(v) { return v === '' || v == null ? NaN : Number(v); }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    clearAll();
    var input = {
      calendar: calendarValue(), leap: calendarValue() === 'lunar' && leapValue(),
      year: toInt(fields.year.value.trim()), month: toInt(fields.month.value), day: toInt(fields.day.value),
      timeKnown: !unknown.checked, hour: toInt(fields.hour.value), minute: toInt(fields.minute.value)
    };
    var res = S.calculate(input);
    if (!res.ok) {
      var first = null;
      ERROR_ORDER.forEach(function (k) { if (res.errors[k]) { setError(k, res.errors[k]); if (!first) first = k; } });
      var target = first === 'leap' ? form.querySelector('input[name="leap"]:checked') : fields[first];
      if (target) target.focus();
      return;
    }
    lastResult = res;
    renderResult(res);
    showResult(true);
  });

  // ---------- 화면 전환 (URL에는 입력값을 넣지 않음) ----------
  function showResult(push) {
    $('view-input').hidden = true;
    $('view-result').hidden = false;
    if (push) history.pushState({ view: 'result' }, '', location.pathname);
    window.scrollTo(0, 0);
    $('result-title').focus({ preventScroll: true });
  }
  function showInput() {
    $('view-result').hidden = true;
    $('view-input').hidden = false;
    form.scrollIntoView({ block: 'start' });
    fields.year.focus({ preventScroll: true });
  }
  function onEdit() {
    showInput(); // 이전 입력값은 폼에 그대로 남아 있음
    history.replaceState({ view: 'input' }, '', location.pathname);
  }
  $('btn-edit').addEventListener('click', onEdit);
  $('btn-edit-bottom').addEventListener('click', onEdit);
  window.addEventListener('popstate', function (ev) {
    if (ev.state && ev.state.view === 'result' && lastResult) showResult(false);
    else showInput();
  });

  // ---------- 한국어 조사 ----------
  function hasFinal(word) {
    var c = word.charCodeAt(word.length - 1);
    if (c < 0xac00 || c > 0xd7a3) return false;
    return (c - 0xac00) % 28 !== 0;
  }
  function josa(word, a, b) { return word + (hasFinal(word) ? a : b); }
  function pp(word, a, b) { return hasFinal(word) ? a : b; } // 조사만

  // ---------- 렌더링 ----------
  function elName(key) { return EL[key].ko + '(' + EL[key].hanja + ')'; }
  function dot(key) { return '<span class="el-dot" style="background:' + EL[key].color + '" aria-hidden="true"></span>'; }
  function dateText(o) { return o.y + '년 ' + o.m + '월 ' + o.d + '일'; }
  function lunarText(l) { return '음력 ' + l.y + '년 ' + (l.leap ? '윤' : '') + l.m + '월 ' + l.d + '일' + (l.leap ? '(윤달)' : '(평달)'); }
  function pct(n, total) { var v = n / total * 100; return (Math.round(v * 10) / 10) + '%'; }

  function renderResult(res) {
    var timeText = res.input.timeKnown ? S.pad(res.time.hour) + ':' + S.pad(res.time.minute) : '시간 미상';
    $('result-summary').textContent = '양력 ' + dateText(res.solar) + ' · ' + lunarText(res.lunar) + ' · ' + timeText;

    var note = '';
    if (res.scenarios.length > 1) {
      var b = res.scenarios[1].boundaryTerm;
      note = '<div class="notice" role="note"><strong>태어난 날 ' + S.pad(b.local.h) + ':' + S.pad(b.local.mi) + '에 ' + b.name + '(절기)가 시작돼요.</strong>' +
        '출생 시간을 모르면 ' + (res.scenarios[1].boundaryIsYear ? '년주와 월주가' : '월주가') + ' 달라질 수 있어 가능한 결과를 각각 보여드려요. 각 결과에 맞는 오행 차트와 컬러 조합을 함께 확인하세요.</div>';
    }
    res.notes.forEach(function (n) { note += '<div class="notice" role="note">' + n + '</div>'; });
    $('scenario-note').innerHTML = note;

    $('scenarios').innerHTML = res.scenarios.map(function (sc, i) {
      var multi = res.scenarios.length > 1;
      return '<article class="scenario" aria-labelledby="sc-' + i + '">' +
        (multi ? '<h2 class="scenario-title" id="sc-' + i + '">가능한 결과 ' + (i + 1) + ' · ' + sc.label + '</h2>' : '<span id="sc-' + i + '" hidden>결과</span>') +
        renderPillars(sc, i, multi) + renderChart(sc, i, res.input.timeKnown, multi) + renderReco(sc, i, multi) + '</article>';
    }).join('');
    $('basis-body').innerHTML = renderBasis(res);
    $('basis').open = false;
  }

  function charLine(c) { return '<div class="char">' + dot(c.el) + '<span><b>' + c.hanja + '</b> ' + c.ko + ' · ' + EL[c.el].ko + '</span></div>'; }
  function renderPillars(sc, i, multi) {
    var names = [['year', '년주'], ['month', '월주'], ['day', '일주'], ['hour', '시주']];
    var items = names.map(function (n) {
      var p = sc.pillars[n[0]];
      if (!p) return '<li class="pillar unknown"><h3>' + n[1] + '</h3><div class="gz">시간 미상</div><p class="gz-ko">출생 시간을 입력하면 계산돼요</p></li>';
      return '<li class="pillar"><h3>' + n[1] + '</h3><div class="gz" lang="zh-Hant">' + p.hanja + '</div><p class="gz-ko">' + p.ko + '</p>' +
        '<div class="chars">' + charLine(p.stem) + charLine(p.branch) + '</div></li>';
    }).join('');
    return '<section class="card" aria-labelledby="pl-' + i + '"><h' + (multi ? 3 : 2) + ' class="section-title" id="pl-' + i + '">만세력 네 기둥</h' + (multi ? 3 : 2) + '>' +
      '<ul class="pillars">' + items + '</ul></section>';
  }

  function renderChart(sc, i, timeKnown, multi) {
    var t = sc.tally, h = multi ? 3 : 2;
    var rows = ORDER.map(function (k) {
      var c = t.counts[k], w = c / t.total * 100;
      return '<li><div class="bar-row"><span class="bar-label">' + dot(k) + EL[k].ko + ' <small>' + EL[k].hanja + '</small></span>' +
        '<div class="bar-track" aria-hidden="true"><div class="bar-fill' + (EL[k].light ? ' light' : '') + (c === 0 ? ' zero' : '') + '" style="width:' + w + '%;background:' + EL[k].color + '"></div></div>' +
        '<span class="bar-value"><b>' + c + '개</b> · ' + pct(c, t.total) + ' · ' + EL[k].colorName + '</span></div></li>';
    }).join('');
    return '<section class="card chart-card" aria-labelledby="ch-' + i + '"><h' + h + ' class="section-title" id="ch-' + i + '">오행 분포</h' + h + '>' +
      '<ol aria-label="오행별 글자 수">' + rows + '</ol>' +
      '<p class="chart-note">천간·지지에 표시된 오행을 글자별로 센 결과예요.' + (timeKnown ? '' : ' <strong>확인 가능한 6글자 기준</strong>이에요.') + '</p>' +
      '<p class="chart-total">합계 ' + t.total + '글자</p></section>';
  }

  function renderReco(sc, i, multi) {
    var recs = sc.recommendations, h = multi ? 3 : 2;
    var names = recs.map(function (r) { return elName(r.main); }).join(', ');
    var intro = recs[0].reason === 'zero' ? '0개로 나온 오행(' + names + ')을 우선 추천해요.' : '가장 적게 나온 오행(' + names + ', 각 ' + recs[0].count + '개)을 추천해요.';
    var cards = recs.map(function (r) {
      var m = EL[r.main], p = EL[r.point];
      var reason = '확인한 사주 글자에서 ' + elName(r.main) + pp(m.ko, '이', '가') + ' ' + r.count + '개로 ' + (r.reason === 'zero' ? '' : '가장 적게 ') + '나왔어요. ' +
        josa(p.ko, '이', '가') + ' ' + josa(m.ko, '을', '를') + ' 북돋는 ' + r.sangsaeng + '의 상징을 담아, ' + m.colorName + '에 ' + josa(p.colorName, '을', '를') + ' 곁들여 보세요.';
      var beads = '';
      for (var b = 0; b < 12; b++) beads += '<span class="bead" style="background:' + (b % 4 === 3 ? p.color : m.color) + '"></span>';
      return '<div class="reco">' +
        '<h' + (h + 1) + '>' + elName(r.main) + pp(m.ko, '이', '가') + ' 적을 때 · ' + r.sangsaeng + '</h' + (h + 1) + '>' +
        '<div class="flow" aria-label="상생 방향: 포인트 ' + p.ko + '에서 메인 ' + josa(m.ko, '으로', '로') + '">' + dot(r.point) + '<span>' + elName(r.point) + '</span><span class="arrow" aria-hidden="true">→</span>' +
        dot(r.main) + '<span>' + elName(r.main) + '</span><span class="tag">포인트 → 메인</span></div>' +
        '<div class="chips">' + chip('메인 컬러', r.main) + chip('포인트 컬러', r.point) + '</div>' +
        '<p>' + reason + '</p>' +
        '<p class="bracelet"><strong>팔찌 컬러 제안</strong> · 메인 ' + m.colorName + ' 비즈를 중심으로 포인트 ' + p.colorName + ' 비즈를 섞어 보세요. (예: 메인 3 : 포인트 1)' +
        '<span class="bead-row" aria-hidden="true">' + beads + '</span></p></div>';
    }).join('');
    return '<section class="card" aria-labelledby="rc-' + i + '"><h' + h + ' class="section-title" id="rc-' + i + '">나의 오행을 채우는 컬러 조합</h' + h + '>' +
      '<p class="reco-intro">' + intro + '</p><div class="reco-list">' + cards + '</div>' +
      '<p class="reco-foot">오행 상생에서 영감을 얻은 주얼리 컬러 제안이에요.</p></section>';
  }
  function chip(role, k) {
    return '<div class="chip"><div class="swatch" style="background:' + EL[k].color + '"></div><div class="meta"><span class="role">' + role + '</span>' +
      '<b>' + EL[k].colorName + '</b>' + elName(k) + ' · ' + EL[k].color.toUpperCase() + '</div></div>';
  }

  function renderBasis(res) {
    var inputCal = res.input.calendar === 'lunar' ? '음력(' + (res.input.leap ? '윤달' : '평달') + ')' : '양력';
    var termRows = res.scenarios.map(function (sc) {
      return '<li>' + (sc.label ? '<strong>' + sc.label + '</strong>: ' : '') +
        '년주 기준 입춘 ' + sc.terms.ipchun.text + ' → ' + sc.sajuYear + '년 ' + sc.pillars.year.hanja + ' · ' +
        '월주 기준 ' + sc.terms.monthTerm.name + ' ' + sc.terms.monthTerm.text + ' ~ 다음 ' + sc.terms.nextMonthTerm.name + ' ' + sc.terms.nextMonthTerm.text + '</li>';
    }).join('');
    var hourRule = res.input.timeKnown
      ? '입력한 ' + S.pad(res.time.hour) + ':' + S.pad(res.time.minute) + '은 ' + res.scenarios[0].pillars.hour.branch.hanja + '시(' + res.scenarios[0].pillars.hour.branch.ko + '시, ' + res.time.hourBranchRange + ')예요. '
      : '출생 시간을 몰라 시주는 계산하지 않았어요. ';
    return '<dl>' +
      '<dt>입력</dt><dd>' + inputCal + ' 기준 입력 · ' + (res.input.timeKnown ? S.pad(res.time.hour) + ':' + S.pad(res.time.minute) : '시간 미상') + '</dd>' +
      '<dt>변환된 날짜</dt><dd>양력 ' + dateText(res.solar) + ' = ' + lunarText(res.lunar) + '</dd>' +
      '<dt>적용한 시간대</dt><dd>' + res.time.offsetLabel + '. 출생 당시 한국의 현지 시각을 적용했어요(1954.3.21~1961.8.9 UTC+8:30, 1948~1951·1955~1960·1987~1988 서머타임 반영). 출생지 경도에 따른 태양시 보정은 하지 않아요.</dd>' +
      '<dt>절기 경계</dt><dd>년주는 입춘, 월주는 입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한 12절기의 진입 시각을 기준으로, 날짜와 시각(분 단위)을 함께 비교해요. 출생 시각이 절기 시각과 같은 분이면 절기 이후로 봐요.<ul>' + termRows + '</ul></dd>' +
      '<dt>일주 변경 규칙</dt><dd>일주는 자정(00:00)에 바뀌어요. 검증된 일진 계산(율리우스일 기준 60갑자)을 사용해요.</dd>' +
      '<dt>시주 규칙</dt><dd>' + hourRule + '시주의 천간은 일간으로 정해요. 23:00~23:59는 자시로 보고, 일주는 당일 그대로 두되 시주 천간은 다음 날 일간 기준(시간 흐름이 이어지는 방식)으로 계산해요.</dd>' +
      '<dt>데이터 출처</dt><dd><ul>' +
      '<li>절기 진입 시각: 한국천문연구원 천문우주지식정보 「1920년-2100년 24기 입기 시각」</li>' +
      '<li>음력·윤달: 한국천문연구원 기준 음양력 표(korean-lunar-calendar, MIT). 합삭일과 중기 규칙으로 1,260개월 전부 재검증</li>' +
      '<li>교차 검증: lunar-javascript(MIT)의 절기 계산(최대 차이 1분 미만)과 일진(전 기간 일치)</li>' +
      '<li>지원 범위: ' + S.rangeText() + '</li></ul></dd>' +
      '</dl>';
  }

  // ---------- QR ----------
  (function renderQr() {
    var url = /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
      ? location.origin + location.pathname : CANONICAL_URL;
    try {
      var qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
      $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: '오행빛 사이트 주소 QR 코드' });
    } catch (e) { $('qr').textContent = 'QR 코드를 만들지 못했어요.'; }
    $('qr-url').textContent = url;
  })();
})();
