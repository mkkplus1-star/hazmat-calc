(function () {
  'use strict';

  var HZ = window.HZ;
  var CATS = HZ.CATS, A_ROWS = HZ.A_ROWS, COL_IDX = HZ.COL_IDX;
  var MIX = HZ.MIX, HOLD = HZ.HOLD, ITEMS = HZ.ITEMS, MATERIALS = HZ.MATERIALS;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var STORE = 'hazmat-calc-v1';

  /* ────────── 상태 ────────── */
  var state = { list: [], holdType: '제조소' };

  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && Array.isArray(d.list)) {
        state.list = d.list.filter(function (r) {
          return r && typeof r.mid === 'number' && MATERIALS[r.mid];
        }).slice(0, 40);
      }
      if (d && HOLD[d.holdType]) state.holdType = d.holdType;
    } catch (e) { /* 무시 */ }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ list: state.list, holdType: state.holdType })); } catch (e) { }
  }

  /* ────────── 계산 ────────── */
  function baseQty(m, q5) {
    if (m.cat === '5') return (q5 === '제2종') ? 100 : 10;
    return m.qty;
  }
  function baseUnit(m) { return m.cat === '4' ? 'L' : (m.cat === '6' ? (m.den ? 'kg' : 'kg') : 'kg'); }

  function gradeOf(m, q5) {
    var q = baseQty(m, q5);
    switch (m.cat) {
      case '1': return q <= 50 ? 'Ⅰ' : (q <= 300 ? 'Ⅱ' : 'Ⅲ');
      case '2': return q <= 100 ? 'Ⅱ' : 'Ⅲ';
      case '3': return q <= 20 ? 'Ⅰ' : (q <= 50 ? 'Ⅱ' : 'Ⅲ');
      case '4': return m.item === '특수인화물' ? 'Ⅰ' : (/제1석유류|알코올류/.test(m.item) ? 'Ⅱ' : 'Ⅲ');
      case '5': return q <= 10 ? 'Ⅰ' : 'Ⅱ';
      case '6': return 'Ⅰ';
      default: return '';
    }
  }

  /* 입력 수량을 지정수량 단위로 환산 */
  function toBase(m, qty, unit) {
    if (!isFinite(qty)) return null;
    var bu = baseUnit(m);
    if (unit === bu) return qty;
    if (m.den) {
      if (bu === 'L' && unit === 'kg') return qty / m.den;
      if (bu === 'kg' && unit === 'L') return qty * m.den;
    }
    return null;
  }

  function rowCalc(r) {
    var m = MATERIALS[r.mid];
    var q = parseFloat(String(r.qty).replace(/,/g, ''));
    var base = baseQty(m, r.q5);
    if (!isFinite(q) || q <= 0) return { m: m, q: 0, base: base, ratio: 0 };
    var conv = toBase(m, q, r.unit);
    var ratio = conv === null ? null : conv / base;
    return { m: m, q: q, base: base, conv: conv, ratio: ratio };
  }

  function totals() {
    var sum = 0, hasErr = false;
    var rows = state.list.map(rowCalc);
    rows.forEach(function (x) {
      if (x.ratio === null) { hasErr = true; return; }
      sum += x.ratio;
    });
    return { sum: sum, rows: rows, hasErr: hasErr };
  }

  /* ────────── 포맷 ────────── */
  function fmtNum(n, d) {
    if (!isFinite(n)) return '-';
    if (n > 0 && n < Math.pow(10, -d)) return '<' + (Math.pow(10, -d)).toFixed(d);
    return n.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function fmtQty(n) {
    return n.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }
  function unitLabel(m) { return baseUnit(m) === 'L' ? 'L' : 'kg'; }
  function qtyText(m, q5) {
    var b = baseQty(m, q5);
    return fmtQty(b) + unitLabel(m);
  }
  function badge(cat) { return '<span class="b b' + (CATS[cat] ? cat : '0') + '">' + (CATS[cat] ? CATS[cat].name : '참고') + '</span>'; }

  /* ────────── 검색 ────────── */
  var qEl = $('#q'), resultsEl = $('#results'), clearQ = $('#clearQ');

  function norm(s) { return String(s).toLowerCase().replace(/[\s\-()]/g, ''); }

  function search(q) {
    var n = norm(q);
    if (!n) return [];
    var out = [];
    MATERIALS.forEach(function (m) {
      var s = 0;
      var ko = norm(m.ko), en = norm(m.en), cas = norm(m.cas);
      if (ko === n) s = 120;
      else if (ko.indexOf(n) === 0) s = 100;
      else if (ko.indexOf(n) > -1) s = 80;
      else if (cas.indexOf(n) > -1) s = 70;
      else if (en.indexOf(n) === 0) s = 68;
      else if (en.indexOf(n) > -1) s = 58;
      else if (norm(m.item).indexOf(n) > -1) s = 40;
      else if (m.search.indexOf(n) > -1) s = 30;
      if (s > 0) out.push({ m: m, s: s });
    });
    out.sort(function (a, b) { return b.s - a.s || a.m.ko.localeCompare(b.m.ko, 'ko'); });
    return out.slice(0, 14).map(function (x) { return x.m; });
  }

  var activeIdx = -1;

  function renderResults(list, q) {
    if (!q) { resultsEl.hidden = true; resultsEl.innerHTML = ''; return; }
    if (!list.length) {
      resultsEl.hidden = false;
      resultsEl.innerHTML = '<div class="results-inner"><div class="res-none">검색 결과가 없습니다. 한글명 일부(예: 아세), 영문명, CAS 번호로 다시 찾아보세요. 목록에 없는 물질은 <b>별표 1 전체 보기</b>에서 품명으로 지정수량을 확인할 수 있습니다.</div></div>';
      return;
    }
    resultsEl.hidden = false;
    resultsEl.innerHTML = '<div class="results-inner">' + list.map(function (m, i) {
      var sub = m.ref ? m.item : (m.item + (m.sub ? ' · ' + m.sub : '') + ' · 지정수량 ' + qtyText(m));
      return '<button type="button" class="res-item' + (i === activeIdx ? ' on' : '') + '" data-mid="' + m.id + '">' +
        badge(m.cat) +
        '<span class="r-main">' +
          '<span class="r-name">' + esc(m.ko) + ' <small>' + esc(m.en) + ' · ' + esc(m.cas) + '</small></span>' +
          '<span class="r-meta">' + esc(sub) + '</span>' +
        '</span>' +
        '<span class="r-add">' + (m.ref ? '보기' : '추가') + '</span>' +
      '</button>';
    }).join('') + '</div>';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var lastList = [];
  var searchTimer = null;
  function onQuery() {
    var q = qEl.value.trim();
    clearQ.hidden = !q;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      lastList = search(q);
      activeIdx = -1;
      renderResults(lastList, q);
    }, 80);
  }

  qEl.addEventListener('input', onQuery);
  qEl.addEventListener('focus', function () { if (qEl.value.trim()) onQuery(); });
  qEl.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!lastList.length) return;
      e.preventDefault();
      activeIdx = activeIdx + (e.key === 'ArrowDown' ? 1 : -1);
      if (activeIdx < 0) activeIdx = lastList.length - 1;
      if (activeIdx >= lastList.length) activeIdx = 0;
      renderResults(lastList, qEl.value.trim());
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var pick = activeIdx >= 0 ? lastList[activeIdx] : lastList[0];
      if (pick) { addMaterial(pick.id); qEl.value = ''; clearQ.hidden = true; renderResults([], ''); qEl.blur(); }
    } else if (e.key === 'Escape') {
      qEl.value = ''; clearQ.hidden = true; renderResults([], '');
    }
  });
  clearQ.addEventListener('click', function () { qEl.value = ''; clearQ.hidden = true; renderResults([], ''); qEl.focus(); });

  resultsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.res-item');
    if (!btn) return;
    addMaterial(Number(btn.dataset.mid));
    qEl.value = ''; clearQ.hidden = true; renderResults([], '');
  });

  document.addEventListener('click', function (e) {
    if (!resultsEl.contains(e.target) && e.target !== qEl) {
      if (!qEl.value.trim()) renderResults([], '');
      else { resultsEl.hidden = true; }
    }
  });

  /* ────────── 목록 ────────── */
  function addMaterial(mid) {
    var m = MATERIALS[mid];
    if (!m) return;
    if (m.ref) { showRef(m); return; }
    var exist = state.list.filter(function (r) { return r.mid === mid; })[0];
    if (exist) {
      var el = $('.row[data-i="' + state.list.indexOf(exist) + '"] .qty');
      if (el) { el.focus(); el.select(); }
      return;
    }
    state.list.push({ mid: mid, qty: '', unit: baseUnit(m), q5: m.q5 ? '제1종' : null });
    save();
    renderAll();
    var idx = state.list.length - 1;
    var input = $('.row[data-i="' + idx + '"] .qty');
    if (input) { input.focus(); }
    if ($('#calcCard')) $('#calcCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  var refTimer = null;
  function showRef(m) {
    var box = $('#results');
    box.hidden = false;
    box.innerHTML = '<div class="results-inner"><div class="res-none" style="text-align:left">' +
      '<b>' + esc(m.ko) + '</b> — ' + esc(m.item) + '<br>' + esc(m.note) +
      '<br><span class="muted">위험물이 아니므로 배수 합산·혼재 판정 대상에 넣지 않았습니다.</span>' +
      '</div></div>';
    clearTimeout(refTimer);
    refTimer = setTimeout(function () { box.hidden = true; }, 6000);
  }

  function removeRow(i) {
    state.list.splice(i, 1);
    save();
    renderAll();
  }

  function renderRows() {
    var rowsEl = $('#rows'), emptyEl = $('#empty'), totalBox = $('#totalBox');
    $('#clearAll').hidden = state.list.length === 0;
    var aff = $('.affiliate');
    if (aff) aff.hidden = state.list.length === 0;
    if (!state.list.length) {
      rowsEl.innerHTML = '';
      emptyEl.hidden = false;
      totalBox.hidden = true;
      return;
    }
    emptyEl.hidden = true;
    totalBox.hidden = false;

    rowsEl.innerHTML = state.list.map(function (r, i) {
      var m = MATERIALS[r.mid];
      var c = rowCalc(r);
      var units = unitOptions(m, r.unit);
      var ratioCls = '';
      if (c.ratio !== null && c.ratio >= 1) ratioCls = 'hot';
      else if (c.ratio !== null && c.ratio >= 0.2) ratioCls = 'warn';
      return '<div class="row" data-i="' + i + '">' +
        '<div class="row-top">' +
          badge(m.cat) +
          '<div class="row-name">' + esc(m.ko) +
            '<small>' + esc(m.item) + (m.sub ? ' · ' + esc(m.sub) : '') + ' · 지정수량 ' + esc(qtyText(m, r.q5)) + ' · 위험등급 ' + gradeOf(m, r.q5) + '</small>' +
          '</div>' +
          '<button class="row-del" type="button" data-del="' + i + '" aria-label="' + esc(m.ko) + ' 삭제">✕</button>' +
        '</div>' +
        '<div class="row-inputs">' +
          (m.cat === '5' ? '<select class="q5" data-q5="' + i + '" aria-label="제5류 종 구분">' +
            m.q5.map(function (o) { return '<option' + (r.q5 === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>' : '') +
          '<input class="qty" data-qty="' + i + '" type="text" inputmode="decimal" placeholder="0" value="' + esc(r.qty) + '" aria-label="' + esc(m.ko) + ' 수량">' +
          '<select class="unit" data-unit="' + i + '" aria-label="단위">' +
            units.map(function (u) { return '<option' + (r.unit === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') +
          '</select>' +
          '<span class="ratio ' + ratioCls + '" data-ratio="' + i + '">' + ratioText(c) + '</span>' +
        '</div>' +
        (c.ratio === null ? '<div class="row-note" style="color:#bf2626">이 물질은 비중 정보가 없어 ' + unitLabel(m) + ' 단위로만 계산할 수 있습니다.</div>' : '') +
        warnChips(m) +
        adaptDetails(m, r) +
      '</div>';
    }).join('');
  }

  function ratioText(c) {
    if (c.ratio === null) return '단위 확인';
    return '<b>' + fmtNum(c.ratio, 3) + '</b>배';
  }

  function unitOptions(m, cur) {
    var bu = baseUnit(m);
    var list = [bu];
    if (m.den) list.push(bu === 'L' ? 'kg' : 'L');
    if (cur && list.indexOf(cur) === -1) list.push(cur);
    return list;
  }

  function warnChips(m) {
    var n = m.note || '', out = [];
    var map = [
      [/물기엄금/, '물기엄금'], [/화기엄금/, '화기엄금'], [/공기접촉엄금/, '공기접촉엄금'],
      [/화기주의/, '화기주의'], [/가연물 접촉/, '가연물 접촉주의'], [/자연발화/, '자연발화성'],
      [/유독|중독|발암/, '유독·발암'], [/충격/, '충격주의'], [/부식/, '부식성']
    ];
    map.forEach(function (p) { if (p[0].test(n)) out.push(p[1]); });
    if (!out.length) return '';
    return '<div class="chips">' + out.map(function (t) { return '<span class="chip no">' + esc(t) + '</span>'; }).join('') + '</div>';
  }

  function adaptDetails(m, r) {
    if (!CATS[m.cat]) return '';
    var col = COL_IDX[m.col];
    if (col === undefined) return '';
    var ok = [], cond = [];
    A_ROWS.forEach(function (row) {
      var v = row.m[col];
      if (v === 1) ok.push(row.name);
      else if (v === 2 || v === 3) cond.push(row.name);
    });
    return '<details><summary>주의사항 · 적응 소화설비 보기</summary>' +
      '<div class="row-note" style="border-top:0;padding-top:4px"><b>주의</b> ' + esc(m.note) + '</div>' +
      '<div class="chips">' + ok.map(function (n) { return '<span class="chip ok">' + esc(n) + '</span>'; }).join('') +
      cond.map(function (n) { return '<span class="chip cond">' + esc(n) + ' △ 조건부</span>'; }).join('') + '</div>' +
      '<p style="margin:6px 0 0">△ 는 조건을 갖출 때 적응성이 인정되는 설비입니다(스프링클러는 살수밀도 기준, 이산화탄소는 폭발 위험이 없는 장소).</p>' +
      '</details>';
  }

  /* ────────── 총계·판정 ────────── */
  function renderTotal() {
    var t = totals();
    var sum = t.sum;
    $('#totalNum').textContent = fmtNum(sum, 2);
    var tv = $('.total-value');
    tv.classList.toggle('over', sum >= 1);
    tv.classList.toggle('small-amm', sum >= 0.2 && sum < 1);

    var fillPct = Math.max(0, Math.min(1, sum / 2)) * 100;
    var fill = $('#gaugeFill');
    fill.style.width = fillPct + '%';
    fill.classList.toggle('over', sum >= 1);
    fill.classList.toggle('warn', sum >= 0.2 && sum < 1);

    var v = $('#verdict');
    if (!state.list.length) { v.className = 'verdict v-none'; v.innerHTML = ''; }
    else if (sum >= 1) {
      v.className = 'verdict v-high';
      v.innerHTML = '<h3>지정수량 이상 — 제조소등 설치허가 대상</h3>' +
        '<p>총 <b>' + fmtNum(sum, 2) + '배</b>로 지정수량을 넘습니다. 저장·취급하려면 <b>제조소·저장소·취급소 설치허가</b>(법 제6조)를 받아야 하고, 보유공지·소화설비 등 시행규칙 기술기준이 적용됩니다.</p>' +
        '<ul>' +
        (sum >= 10 ? '<li>제조소 보유공지 <b>5m 이상</b> (10배 초과, 별표 4 Ⅱ)</li>' : '<li>제조소 보유공지 <b>3m 이상</b> (10배 이하, 별표 4 Ⅱ)</li>') +
        (sum >= 10 ? '<li>제조소는 <b>예방규정</b> 제출 대상입니다(영 제15조 — 제조소 10배, 옥외저장소 100배, 옥내저장소 150배, 옥외탱크저장소 200배 이상)</li>' : '') +
        (sum >= 100 ? '<li>지정수량 100배 이상 제조소·일반취급소·옥외저장소는 <b>소화난이도등급Ⅰ</b>에 해당합니다(별표 17 Ⅰ)</li>' : '') +
        (sum >= 1000 ? '<li>지정수량 1,000배 이상 <b>제조소·일반취급소</b>는 한국소방산업기술원 <b>기술검토</b> 대상입니다(영 제6조제2항제3호가목)</li>' : '') +
        '</ul>';
    } else if (sum >= 0.2) {
      v.className = 'verdict v-mid';
      v.innerHTML = '<h3>지정수량 미만 · 소량위험물 구간</h3>' +
        '<p>총 <b>' + fmtNum(sum, 2) + '배</b>로 허가 대상은 아니지만, 저장·취급 기술기준은 <b>시·도 조례</b>(법 제4조)가 적용됩니다. 지정수량의 <b>1/5 이상</b>은 대부분의 조례에서 <b>소량위험물</b>로 정해 표지·게시판, 저장 장소 구조, 공지, 소화기 기준이 추가됩니다.</p>' +
        '<p class="small">인천광역시는 소량위험물 하한을 1/2로 정하는 등 시·도별로 다르니 해당 조례를 확인하세요.</p>';
    } else {
      v.className = 'verdict v-low';
      v.innerHTML = '<h3>지정수량 미만</h3>' +
        '<p>총 <b>' + fmtNum(sum, 2) + '배</b>로 제조소등 허가 대상이 아닙니다. 다만 지정수량 미만 위험물도 <b>시·도 조례의 저장·취급 기준</b>(누출·전도 방지, 정리정돈 등)이 적용됩니다.</p>' +
        '<p class="small">0.2배 미만은 소량위험물 하한(조례별 1/5 또는 1/2)에 못 미치는 구간입니다.</p>';
    }

    var ms = [
      { v: 0.2, t: '0.2배 · 소량위험물 하한(조례)' },
      { v: 1, t: '1배 · 허가 대상' },
      { v: 10, t: '10배 · 보유공지 5m' },
      { v: 100, t: '100배 · 소화난이도Ⅰ' },
      { v: 1000, t: '1,000배 · 기술검토' }
    ];
    $('#milestones').innerHTML = ms.map(function (x) {
      return '<span class="ms' + (sum >= x.v ? ' on' : '') + '">' + esc(x.t) + '</span>';
    }).join('');
  }

  /* ────────── 혼재 ────────── */
  function renderMix() {
    var box = $('#mix');
    var t = totals();
    var live = state.list.map(function (r, i) { return { r: r, c: t.rows[i] }; })
      .filter(function (x) { return x.c.ratio !== null && x.c.ratio > 0; });

    if (live.length < 2) {
      box.innerHTML = '<p class="small muted">물질을 2종 이상 담으면 유별 조합의 혼재 가능·금지를 판정합니다.</p>';
      return;
    }

    /* 지정수량 1/10 이하 제외 */
    var applied = live.filter(function (x) { return x.c.ratio > 0.1; });
    var excluded = live.filter(function (x) { return x.c.ratio <= 0.1; });

    var cats = {};
    applied.forEach(function (x) { cats[x.c.m.cat] = true; });
    var keys = Object.keys(cats).sort();

    if (keys.length < 2) {
      var msg = '<div class="mix-mid">' +
        (applied.length === 0
          ? '담긴 물질이 모두 지정수량의 1/10 이하입니다. 별표 19 부표 2의 혼재기준은 <b>지정수량의 1/10 이하</b> 위험물에는 적용하지 않습니다(비고 3).'
          : '혼재기준 적용 대상(지정수량 1/10 초과) 물질의 유별이 1종류뿐입니다. 유별을 달리하는 위험물을 담으면 혼재 판정이 표시됩니다.') +
        '</div>';
      box.innerHTML = msg + excludedNote(excluded);
      return;
    }

    var pairs = [], bad = [];
    for (var i = 0; i < keys.length; i++) {
      for (var j = i + 1; j < keys.length; j++) {
        var a = keys[i], b = keys[j];
        var ok = MIX[a] && MIX[a][b] === 1;
        pairs.push({ a: a, b: b, ok: ok });
        if (!ok) bad.push(CATS[a].name + ' ↔ ' + CATS[b].name);
      }
    }

    var head = bad.length
      ? '<div class="mix-no">혼재 금지 — 같은 장소에 함께 저장할 수 없는 조합이 ' + bad.length + '개 있습니다.</div>'
      : '<div class="mix-ok">혼재 가능 — 담긴 유별 조합은 모두 별표 19 부표 2에서 혼재할 수 있는 조합입니다.</div>';

    box.innerHTML = head +
      pairs.map(function (p) {
        return '<div class="pair">' + badge(p.a) + '<span class="p-arrow">↔</span>' + badge(p.b) +
          '<span class="p-res ' + (p.ok ? 'ok' : 'no') + '">' + (p.ok ? '혼재 가능' : '혼재 금지') + '</span></div>';
      }).join('') +
      '<p class="small muted" style="margin:10px 0 0">' +
      (bad.length ? '금지 조합: <b>' + esc(bad.join(', ')) + '</b>. 한 저장소에 두 유별을 함께 두려면 별도의 저장소·격벽 등 분리 기준을 검토해야 합니다.' : '같은 유별 안에서도 품명별 혼촉 위험은 별도로 확인하세요.') +
      '</p>' +
      excludedNote(excluded);
  }

  function excludedNote(excl) {
    if (!excl.length) return '';
    return '<p class="small muted" style="margin:6px 0 0">※ 지정수량 1/10 이하라 혼재 판정에서 제외한 물질: ' +
      excl.map(function (x) { return esc(x.c.m.ko) + '(' + fmtNum(x.c.ratio, 3) + '배)'; }).join(', ') + '</p>';
  }

  function renderMixTable() {
    var cats = ['1', '2', '3', '4', '5', '6'];
    var head = '<tr><th>구분</th>' + cats.map(function (c) { return '<th>' + CATS[c].name + '</th>'; }).join('') + '</tr>';
    var body = cats.map(function (a) {
      return '<tr><th>' + CATS[a].name + '</th>' + cats.map(function (b) {
        if (a === b) return '<td class="diag">–</td>';
        return MIX[a][b] === 1 ? '<td class="yes">○</td>' : '<td class="no">×</td>';
      }).join('') + '</tr>';
    }).join('');
    $('#mixTable').innerHTML = '<table class="mx"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>';
  }

  /* ────────── 보유공지 ────────── */
  function renderHold() {
    var t = totals();
    var sum = t.sum;
    var data = HOLD[state.holdType];
    var cur = -1;
    data.rows.forEach(function (r, i) { if (cur === -1 && sum <= r.max) cur = i; });
    if (sum <= 0) cur = -1;

    $$('#holdTabs .tab').forEach(function (b) {
      var on = b.dataset.type === state.holdType;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    $('#holdPanel').innerHTML =
      '<p class="hold-src">' + esc(data.src) + ' 기준' + (sum > 0 ? ' · 현재 <b>' + fmtNum(sum, 2) + '배</b> 구간 표시' : '') + '</p>' +
      '<table class="hold"><thead><tr><th>저장 또는 취급하는 위험물의 최대수량</th><th>공지의 너비</th></tr></thead><tbody>' +
      data.rows.map(function (r, i) {
        return '<tr class="' + (i === cur ? 'now' : '') + '"><td>' + esc(r.label) + '</td><td class="val">' + esc(r.val) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="hold-note">' + esc(data.note) + '</p>';
  }

  /* ────────── 별표 1 전체 ────────── */
  function renderItems() {
    var html = '<table class="items"><thead><tr><th>유별</th><th>품명</th><th>지정수량</th></tr></thead><tbody>';
    var lastCat = null;
    ITEMS.forEach(function (it) {
      if (it.cat !== lastCat) {
        html += '<tr class="cat-head"><td colspan="3">' + badge(it.cat) + ' ' + CATS[it.cat].prop + '</td></tr>';
        lastCat = it.cat;
      }
      html += '<tr><td class="no-col">' + it.no + '</td><td>' + esc(it.name) + '</td><td class="qty-col">' + esc(it.qty) + '</td></tr>';
    });
    html += '</tbody></table>';
    $('#itemsTable').innerHTML = html;
  }

  /* ────────── 이벤트 ────────── */
  $('#rows').addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset.qty !== undefined) {
      var i = Number(el.dataset.qty);
      state.list[i].qty = el.value;
      save();
      var c = rowCalc(state.list[i]);
      var span = $('[data-ratio="' + i + '"]');
      if (span) {
        span.innerHTML = ratioText(c);
        span.className = 'ratio' + (c.ratio !== null && c.ratio >= 1 ? ' hot' : (c.ratio !== null && c.ratio >= 0.2 ? ' warn' : ''));
      }
      renderTotal(); renderMix(); renderHold();
    }
  });

  $('#rows').addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset.unit !== undefined) {
      state.list[Number(el.dataset.unit)].unit = el.value;
      save(); renderAll();
    } else if (el.dataset.q5 !== undefined) {
      state.list[Number(el.dataset.q5)].q5 = el.value;
      save(); renderAll();
    }
  });

  $('#rows').addEventListener('click', function (e) {
    var del = e.target.closest('[data-del]');
    if (del) removeRow(Number(del.dataset.del));
  });

  $('#clearAll').addEventListener('click', function () {
    state.list = [];
    save(); renderAll();
  });

  $('#holdTabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab');
    if (!b) return;
    state.holdType = b.dataset.type;
    save(); renderHold();
  });

  /* ────────── 초기화 ────────── */
  function renderAll() {
    renderRows();
    renderTotal();
    renderMix();
    renderHold();
  }

  function renderQuick() {
    var names = ['아세톤', '메탄올', '톨루엔', 'IPA', 'PGMEA', 'NMP', '과산화수소', '나트륨', '과산화벤조일', '질산'];
    var html = '<span class="lbl">빠른 검색</span>';
    names.forEach(function (n) {
      var m = MATERIALS.filter(function (x) { return x.ko.indexOf(n) === 0; })[0];
      if (!m) return;
      html += '<button type="button" data-quick="' + m.id + '">' + esc(m.ko.replace(/\(.*\)/, '')) + '</button>';
    });
    $('#quick').innerHTML = html;
    $('#quick').addEventListener('click', function (e) {
      var b = e.target.closest('[data-quick]');
      if (!b) return;
      var m = MATERIALS[Number(b.dataset.quick)];
      qEl.value = m.ko;
      lastList = search(m.ko);
      activeIdx = 0;
      clearQ.hidden = false;
      renderResults(lastList, m.ko);
      qEl.focus();
    });
  }

  load();
  renderQuick();
  renderMixTable();
  renderItems();
  renderAll();
})();
