/* 위험물 지정수량·배수·혼재기준 계산기 — 데이터
 * 근거: 위험물안전관리법 시행령 [별표 1](위험물 및 지정수량, 개정 2024. 4. 30.)
 *       위험물안전관리법 시행규칙 [별표 19] Ⅴ(위험등급), [별표 19] 부표 2(혼재기준),
 *       [별표 4] Ⅰ·Ⅱ(안전거리·보유공지), [별표 5] Ⅰ(옥내저장소), [별표 6] Ⅱ(옥외탱크),
 *       [별표 11] Ⅰ(옥외저장소), [별표 17] 4.(소화설비의 적응성)
 * 현행(시행 2026. 7. 1.) 국가법령정보센터 원문에서 확인해 정리했습니다.
 */
(function (global) {
  'use strict';

  /* ── 유별 ───────────────────────────────────────────── */
  var CATS = {
    '1': { name: '제1류', prop: '산화성고체', short: '산화성 고체' },
    '2': { name: '제2류', prop: '가연성고체', short: '가연성 고체' },
    '3': { name: '제3류', prop: '자연발화성물질 및 금수성물질', short: '자연발화성·금수성' },
    '4': { name: '제4류', prop: '인화성액체', short: '인화성 액체' },
    '5': { name: '제5류', prop: '자기반응성물질', short: '자기반응성' },
    '6': { name: '제6류', prop: '산화성액체', short: '산화성 액체' }
  };

  /* ── 시행규칙 별표 17 4. 소화설비의 적응성 (12개 대상물 칼럼) ── */
  var A_COLS = [
    '건축물·공작물', '전기설비',
    '제1류 알칼리금속과산화물등', '제1류 그 밖의 것',
    '제2류 철분·금속분·마그네슘등', '제2류 인화성고체', '제2류 그 밖의 것',
    '제3류 금수성물품', '제3류 그 밖의 것',
    '제4류', '제5류', '제6류'
  ];
  var A_ROWS = [
    { name: '옥내소화전·옥외소화전설비', m: [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1] },
    { name: '스프링클러설비', m: [1, 0, 0, 1, 0, 1, 1, 0, 1, 2, 1, 1] },
    { name: '물분무소화설비', m: [1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1] },
    { name: '포소화설비', m: [1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1] },
    { name: '불활성가스소화설비', m: [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0] },
    { name: '할로젠화합물소화설비', m: [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0] },
    { name: '분말소화설비(인산염류등)', m: [1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1] },
    { name: '분말소화설비(탄산수소염류등)', m: [0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 0, 0] },
    { name: '이산화탄소소화기', m: [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 3] },
    { name: '물통·수조', m: [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1] },
    { name: '건조사', m: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
    { name: '팽창질석·팽창진주암', m: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }
  ];
  /* material.colKey → A_COLS 인덱스 */
  var COL_IDX = {
    r1_alkali: 2, r1_other: 3,
    r2_metal: 4, r2_flam: 5, r2_other: 6,
    r3_water: 7, r3_other: 8,
    r4: 9, r5: 10, r6: 11
  };

  /* ── 시행규칙 별표 19 부표 2 : 유별을 달리하는 위험물의 혼재기준 ── */
  var MIX = {
    '1': { '2': 0, '3': 0, '4': 0, '5': 0, '6': 1 },
    '2': { '1': 0, '3': 0, '4': 1, '5': 1, '6': 0 },
    '3': { '1': 0, '2': 0, '4': 1, '5': 0, '6': 0 },
    '4': { '1': 0, '2': 1, '3': 1, '5': 1, '6': 0 },
    '5': { '1': 0, '2': 1, '3': 0, '4': 1, '6': 0 },
    '6': { '1': 1, '2': 0, '3': 0, '4': 0, '5': 0 }
  };

  /* ── 보유공지 (시행규칙 별표 4 Ⅱ, 별표 5 Ⅰ, 별표 6 Ⅱ, 별표 11 Ⅰ) ── */
  var HOLD = {
    '제조소': {
      src: '시행규칙 별표 4 Ⅱ',
      note: '제조소 건축물·공작물 주위에 취급 최대수량에 따라 공지를 둡니다. 방화상 유효한 격벽 기준(같은 표 Ⅱ 제2호)을 갖추면 다른 작업장과의 공지를 두지 않을 수 있습니다.',
      rows: [
        { label: '지정수량의 10배 이하', max: 10, val: '3m 이상' },
        { label: '지정수량의 10배 초과', max: Infinity, val: '5m 이상' }
      ]
    },
    '옥내저장소': {
      src: '시행규칙 별표 5 Ⅰ 제2호',
      note: '벽·기둥·바닥이 내화구조인 건축물과 그 밖의 건축물로 나뉩니다. 지정수량 20배 초과인 저장소와 같은 부지 내 다른 옥내저장소 사이는 표의 1/3(3m 미만이면 3m)까지 줄일 수 있습니다.',
      rows: [
        { label: '지정수량의 5배 이하', max: 5, val: '내화 – / 그 밖 0.5m 이상' },
        { label: '5배 초과 10배 이하', max: 10, val: '내화 1m / 그 밖 1.5m 이상' },
        { label: '10배 초과 20배 이하', max: 20, val: '내화 2m / 그 밖 3m 이상' },
        { label: '20배 초과 50배 이하', max: 50, val: '내화 3m / 그 밖 5m 이상' },
        { label: '50배 초과 200배 이하', max: 200, val: '내화 5m / 그 밖 10m 이상' },
        { label: '200배 초과', max: Infinity, val: '내화 10m / 그 밖 15m 이상' }
      ]
    },
    '옥외탱크저장소': {
      src: '시행규칙 별표 6 Ⅱ',
      note: '옥외저장탱크 측면에서 잰 거리입니다. 같은 방유제 안에 인접 설치(제6류 외, 4,000배 이하)하면 인접 방향은 1/3(최소 3m), 제6류는 1/3(최소 1.5m)까지 줄일 수 있습니다.',
      rows: [
        { label: '지정수량의 500배 이하', max: 500, val: '3m 이상' },
        { label: '500배 초과 1,000배 이하', max: 1000, val: '5m 이상' },
        { label: '1,000배 초과 2,000배 이하', max: 2000, val: '9m 이상' },
        { label: '2,000배 초과 3,000배 이하', max: 3000, val: '12m 이상' },
        { label: '3,000배 초과 4,000배 이하', max: 4000, val: '15m 이상' },
        { label: '4,000배 초과', max: Infinity, val: '탱크 수평단면 최대지름(가로형은 긴 변)과 높이 중 큰 값 이상 (15m 미만이면 15m, 30m 초과는 30m까지 가능)' }
      ]
    },
    '옥외저장소': {
      src: '시행규칙 별표 11 Ⅰ 제1호 라목',
      note: '용기에 수납해 저장하는 옥외저장소의 경계표시 주위 공지입니다. 제4석유류·제6류만 저장하면 표의 1/3까지 줄일 수 있습니다.',
      rows: [
        { label: '지정수량의 10배 이하', max: 10, val: '3m 이상' },
        { label: '10배 초과 20배 이하', max: 20, val: '5m 이상' },
        { label: '20배 초과 50배 이하', max: 50, val: '9m 이상' },
        { label: '50배 초과 200배 이하', max: 200, val: '12m 이상' },
        { label: '200배 초과', max: Infinity, val: '15m 이상' }
      ]
    }
  };

  /* ── 별표 1 품명 전체 목록 (지정수량 표) ── */
  var ITEMS = [
    { cat: '1', no: '1', name: '아염소산염류', qty: '50kg' },
    { cat: '1', no: '2', name: '염소산염류', qty: '50kg' },
    { cat: '1', no: '3', name: '과염소산염류', qty: '50kg' },
    { cat: '1', no: '4', name: '무기과산화물', qty: '50kg' },
    { cat: '1', no: '5', name: '브로민산염류', qty: '300kg' },
    { cat: '1', no: '6', name: '질산염류', qty: '300kg' },
    { cat: '1', no: '7', name: '아이오딘산염류', qty: '300kg' },
    { cat: '1', no: '8', name: '과망가니즈산염류', qty: '1,000kg' },
    { cat: '1', no: '9', name: '다이크로뮴산염류', qty: '1,000kg' },
    { cat: '1', no: '10', name: '그 밖에 행정안전부령으로 정하는 것 (과아이오딘산염류·과아이오딘산·크로뮴·납·아이오딘의 산화물·아질산염류·차아염소산염류·염소화아이소사이아누르산·퍼옥소이황산염류·퍼옥소붕산염류)', qty: '50kg' },
    { cat: '1', no: '11', name: '제1호~제10호 중 하나 이상을 함유한 것', qty: '50 / 300 / 1,000kg' },
    { cat: '2', no: '1', name: '황화인', qty: '100kg' },
    { cat: '2', no: '2', name: '적린', qty: '100kg' },
    { cat: '2', no: '3', name: '황', qty: '100kg' },
    { cat: '2', no: '4', name: '철분', qty: '500kg' },
    { cat: '2', no: '5', name: '금속분', qty: '500kg' },
    { cat: '2', no: '6', name: '마그네슘', qty: '500kg' },
    { cat: '2', no: '7', name: '그 밖에 행정안전부령으로 정하는 것', qty: '500kg' },
    { cat: '2', no: '8', name: '제1호~제7호 중 하나 이상을 함유한 것', qty: '100 / 500kg' },
    { cat: '2', no: '9', name: '인화성고체', qty: '1,000kg' },
    { cat: '3', no: '1', name: '칼륨', qty: '10kg' },
    { cat: '3', no: '2', name: '나트륨', qty: '10kg' },
    { cat: '3', no: '3', name: '알킬알루미늄', qty: '10kg' },
    { cat: '3', no: '4', name: '알킬리튬', qty: '10kg' },
    { cat: '3', no: '5', name: '황린', qty: '20kg' },
    { cat: '3', no: '6', name: '알칼리금속(칼륨·나트륨 제외) 및 알칼리토금속', qty: '50kg' },
    { cat: '3', no: '7', name: '유기금속화합물(알킬알루미늄·알킬리튬 제외)', qty: '50kg' },
    { cat: '3', no: '8', name: '금속의 수소화물', qty: '300kg' },
    { cat: '3', no: '9', name: '금속의 인화물', qty: '300kg' },
    { cat: '3', no: '10', name: '칼슘 또는 알루미늄의 탄화물', qty: '300kg' },
    { cat: '3', no: '11', name: '그 밖에 행정안전부령으로 정하는 것 (염소화규소화합물)', qty: '50kg' },
    { cat: '3', no: '12', name: '제1호~제11호 중 하나 이상을 함유한 것', qty: '10 / 20 / 50 / 300kg' },
    { cat: '4', no: '1', name: '특수인화물', qty: '50L' },
    { cat: '4', no: '2', name: '제1석유류', qty: '비수용성 200L / 수용성 400L' },
    { cat: '4', no: '3', name: '알코올류', qty: '400L' },
    { cat: '4', no: '4', name: '제2석유류', qty: '비수용성 1,000L / 수용성 2,000L' },
    { cat: '4', no: '5', name: '제3석유류', qty: '비수용성 2,000L / 수용성 4,000L' },
    { cat: '4', no: '6', name: '제4석유류', qty: '6,000L' },
    { cat: '4', no: '7', name: '동식물유류', qty: '10,000L' },
    { cat: '5', no: '1', name: '유기과산화물', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '2', name: '질산에스터류', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '3', name: '나이트로화합물', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '4', name: '나이트로소화합물', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '5', name: '아조화합물', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '6', name: '다이아조화합물', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '7', name: '하이드라진 유도체', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '8', name: '하이드록실아민', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '9', name: '하이드록실아민염류', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '10', name: '그 밖에 행정안전부령으로 정하는 것 (금속의 아지화합물·질산구아니딘)', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '5', no: '11', name: '제1호~제10호 중 하나 이상을 함유한 것', qty: '제1종 10kg / 제2종 100kg' },
    { cat: '6', no: '1', name: '과염소산', qty: '300kg' },
    { cat: '6', no: '2', name: '과산화수소 (농도 36중량% 이상)', qty: '300kg' },
    { cat: '6', no: '3', name: '질산 (비중 1.49 이상)', qty: '300kg' },
    { cat: '6', no: '4', name: '그 밖에 행정안전부령으로 정하는 것 (할로젠간화합물)', qty: '300kg' },
    { cat: '6', no: '5', name: '제1호~제4호 중 하나 이상을 함유한 것', qty: '300kg' }
  ];

  /* ── 물질 DB ──────────────────────────────────────────
   * qty: 지정수량 숫자(단위는 unit), unit: 'kg' | 'L'
   * den: 비중(kg/L) — 부피↔질량 환산용(액체만)
   * colKey: 별표 17 적응성 표의 대상물 칼럼
   * q5: 제5류 제1종/제2종 선택지
   * ref: true 이면 위험물이 아닌 참고 물질
   */
  var MATERIALS = [
    /* ───── 제1류 산화성고체 ───── */
    { ko: '아염소산나트륨', en: 'Sodium chlorite', cas: '7758-19-2', cat: '1', item: '아염소산염류', qty: 50, unit: 'kg', col: 'r1_other', tags: ['표백', '수처리'], note: '산화성 고체. 유기물·산·환원제와 접촉하면 발화·폭발할 수 있습니다. 가연물 접촉주의.' },
    { ko: '염소산칼륨', en: 'Potassium chlorate', cas: '3811-04-9', cat: '1', item: '염소산염류', qty: 50, unit: 'kg', col: 'r1_other', note: '강한 산화제. 황·인·금속분·유기물과 혼합하면 마찰·충격에 폭발합니다. 화기·충격주의, 가연물 접촉주의.' },
    { ko: '염소산나트륨', en: 'Sodium chlorate', cas: '7775-09-9', cat: '1', item: '염소산염류', qty: 50, unit: 'kg', col: 'r1_other', tags: ['제지', '이산화염소'], note: '산화성 고체. 유기물·가연물 접촉 금지. 건조 상태에서 마찰·충격 주의.' },
    { ko: '과염소산칼륨', en: 'Potassium perchlorate', cas: '7778-74-7', cat: '1', item: '과염소산염류', qty: 50, unit: 'kg', col: 'r1_other', note: '산화성 고체. 금속분·유기물과 혼합 시 폭발 위험. 화기·충격주의.' },
    { ko: '과염소산암모늄', en: 'Ammonium perchlorate', cas: '7790-98-9', cat: '1', item: '과염소산염류', qty: 50, unit: 'kg', col: 'r1_other', tags: ['고체추진제'], note: '산화성 고체. 가열·충격에 민감합니다. 가연물·금속분 접촉 금지.' },
    { ko: '과산화나트륨', en: 'Sodium peroxide', cas: '1313-60-6', cat: '1', item: '무기과산화물', qty: 50, unit: 'kg', col: 'r1_alkali', note: '알칼리금속의 과산화물 — 물·수분과 접촉하면 발화합니다. 물기엄금, 화기·충격주의, 가연물 접촉주의.' },
    { ko: '과산화바륨', en: 'Barium peroxide', cas: '1304-29-6', cat: '1', item: '무기과산화물', qty: 50, unit: 'kg', col: 'r1_other', note: '산화성 고체(무기과산화물). 산·유기물 접촉 주의.' },
    { ko: '브로민산칼륨', en: 'Potassium bromate', cas: '7758-01-2', cat: '1', item: '브로민산염류', qty: 300, unit: 'kg', col: 'r1_other', note: '산화성 고체. 가연물·환원제와 혼합 금지.' },
    { ko: '질산나트륨', en: 'Sodium nitrate', cas: '7631-99-4', cat: '1', item: '질산염류', qty: 300, unit: 'kg', col: 'r1_other', tags: ['열처리염'], note: '산화성 고체. 고온에서 분해하며 가연물과 혼합하면 연소를 촉진합니다.' },
    { ko: '질산칼륨', en: 'Potassium nitrate', cas: '7757-79-1', cat: '1', item: '질산염류', qty: 300, unit: 'kg', col: 'r1_other', note: '산화성 고체. 유기물·금속분과의 혼합 금지.' },
    { ko: '질산암모늄', en: 'Ammonium nitrate', cas: '6484-52-2', cat: '1', item: '질산염류', qty: 300, unit: 'kg', col: 'r1_other', tags: ['비료', '광산'], note: '산화성 고체. 밀폐·가열 상태에서 폭발 위험이 있습니다. 유기물 오염 금지.' },
    { ko: '아이오딘산칼륨', en: 'Potassium iodate', cas: '7758-05-6', cat: '1', item: '아이오딘산염류', qty: 300, unit: 'kg', col: 'r1_other', note: '산화성 고체. 환원성 물질과 혼합 금지.' },
    { ko: '과망가니즈산칼륨', en: 'Potassium permanganate', cas: '7722-64-7', cat: '1', item: '과망가니즈산염류', qty: 1000, unit: 'kg', col: 'r1_other', tags: ['산화', '수처리'], note: '산화성 고체. 글리세린·에틸렌글리콜 등 유기물과 접촉하면 발화합니다.' },
    { ko: '다이크로뮴산칼륨', en: 'Potassium dichromate', cas: '7778-50-9', cat: '1', item: '다이크로뮴산염류', qty: 1000, unit: 'kg', col: 'r1_other', note: '산화성 고체(6가 크로뮴). 유기물 접촉 금지, 발암성 주의.' },
    { ko: '아질산나트륨', en: 'Sodium nitrite', cas: '7632-00-0', cat: '1', item: '아질산염류(시행규칙 §3①4호)', qty: 50, unit: 'kg', col: 'r1_other', note: '시행규칙 제3조제1항제4호에 따라 별표 1 제1류 제10호(지정수량 50kg)로 분류됩니다. 산·환원제와 접촉 주의.' },
    { ko: '차아염소산칼슘', en: 'Calcium hypochlorite', cas: '7778-54-3', cat: '1', item: '차아염소산염류(시행규칙 §3①5호)', qty: 50, unit: 'kg', col: 'r1_other', tags: ['수처리', '살균'], note: '시행규칙 제3조제1항제5호에 따라 별표 1 제1류 제10호(50kg)로 분류됩니다. 유기물·산과 접촉 시 발열·발화.' },

    /* ───── 제2류 가연성고체 ───── */
    { ko: '황', en: 'Sulfur', cas: '7704-34-9', cat: '2', item: '황', qty: 100, unit: 'kg', col: 'r2_other', note: '순도 60중량% 이상인 황만 위험물입니다(불순물은 활석 등 불연성물질과 수분으로 한정). 분진 폭발 주의, 화기주의.' },
    { ko: '적린', en: 'Red phosphorus', cas: '7723-14-0', cat: '2', item: '적린', qty: 100, unit: 'kg', col: 'r2_other', note: '가연성 고체. 산화제·황과 혼합 시 발화. 화기주의.' },
    { ko: '황화인', en: 'Phosphorus sesquisulfide', cas: '1314-85-8', cat: '2', item: '황화인', qty: 100, unit: 'kg', col: 'r2_other', note: '가연성 고체. 마찰·충격에 민감하고 물과 접촉하면 유독·가연성 가스가 발생합니다.' },
    { ko: '마그네슘', en: 'Magnesium', cas: '7439-95-4', cat: '2', item: '마그네슘', qty: 500, unit: 'kg', col: 'r2_metal', tags: ['경량합금'], note: '지름 2mm 체를 통과하지 않는 덩어리 모양, 지름 2mm 이상 막대 모양은 제외됩니다. 물 접촉 시 수소 발생 — 물기엄금, 화기주의.' },
    { ko: '알루미늄분', en: 'Aluminium powder', cas: '7429-90-5', cat: '2', item: '금속분', qty: 500, unit: 'kg', col: 'r2_metal', note: '150마이크로미터 체를 통과하는 것이 50중량% 미만이면 제외됩니다. 분진 폭발 위험, 물기엄금.' },
    { ko: '아연분', en: 'Zinc dust', cas: '7440-66-6', cat: '2', item: '금속분', qty: 500, unit: 'kg', col: 'r2_metal', note: '금속분. 물·산과 접촉하면 수소가 발생합니다. 물기엄금.' },
    { ko: '철분', en: 'Iron powder', cas: '7439-89-6', cat: '2', item: '철분', qty: 500, unit: 'kg', col: 'r2_metal', note: '53마이크로미터 표준체를 통과하는 것이 50중량% 미만인 것은 제외됩니다. 물기엄금, 화기주의.' },
    { ko: '메타알데하이드(고형알코올)', en: 'Metaldehyde (solid alcohol)', cas: '9002-91-9', cat: '2', item: '인화성고체', qty: 1000, unit: 'kg', col: 'r2_flam', note: '별표 1 비고 8의 "고형알코올"에 해당하는 대표 물질입니다(1기압 인화점 40℃ 미만인 고체). 화기엄금, 밀폐 용기 보관.' },

    /* ───── 제3류 자연발화성·금수성 ───── */
    { ko: '칼륨', en: 'Potassium', cas: '7440-09-7', cat: '3', item: '칼륨', qty: 10, unit: 'kg', col: 'r3_water', note: '물과 격렬히 반응해 발화합니다. 물기엄금, 석유 속 보관.' },
    { ko: '나트륨', en: 'Sodium', cas: '7440-23-5', cat: '3', item: '나트륨', qty: 10, unit: 'kg', col: 'r3_water', tags: ['냉각재', '시약'], note: '물과 반응해 수소·열을 발생합니다. 물기엄금. 광유·등유에 보관.' },
    { ko: '리튬', en: 'Lithium', cas: '7439-93-2', cat: '3', item: '알칼리금속(칼륨·나트륨 제외)', qty: 50, unit: 'kg', col: 'r3_water', tags: ['배터리'], note: '물과 반응해 수소를 발생합니다. 물기엄금. 리튬배터리 화재는 전용 소화약제가 필요합니다.' },
    { ko: '칼슘', en: 'Calcium', cas: '7440-70-2', cat: '3', item: '알칼리토금속', qty: 50, unit: 'kg', col: 'r3_water', note: '알칼리토금속. 물과 반응해 수소를 발생합니다. 물기엄금.' },
    { ko: '트리에틸알루미늄', en: 'Triethylaluminium', cas: '97-93-8', cat: '3', item: '알킬알루미늄', qty: 10, unit: 'kg', col: 'r3_other', tags: ['촉매', '반도체'], note: '공기 중에서 자연발화합니다. 화기엄금·공기접촉엄금. 운송 시 운송책임자 감독 대상(영 제19조).' },
    { ko: '트라이메틸알루미늄', en: 'Trimethylaluminium', cas: '75-24-1', cat: '3', item: '알킬알루미늄', qty: 10, unit: 'kg', col: 'r3_other', tags: ['반도체', 'MOCVD'], note: '자연발화성 액체. 물·공기 접촉 시 격렬히 반응합니다. 공기접촉엄금.' },
    { ko: 'n-부틸리튬', en: 'n-Butyllithium', cas: '109-72-8', cat: '3', item: '알킬리튬', qty: 10, unit: 'kg', col: 'r3_other', note: '자연발화성. 통상 헥산 등 용액으로 유통되며, 용액은 제4류와의 혼재 판정도 함께 확인해야 합니다.' },
    { ko: '황린', en: 'White phosphorus', cas: '7723-14-0', cat: '3', item: '황린', qty: 20, unit: 'kg', col: 'r3_other', note: '공기 중에서 자연발화하고 물 속에 보관합니다. 연소 시 유독한 오산화인이 발생합니다.' },
    { ko: '수소화칼슘', en: 'Calcium hydride', cas: '7789-78-8', cat: '3', item: '금속의 수소화물', qty: 300, unit: 'kg', col: 'r3_water', note: '물과 반응해 수소를 발생합니다. 물기엄금.' },
    { ko: '수소화리튬알루미늄', en: 'Lithium aluminium hydride', cas: '16853-85-3', cat: '3', item: '금속의 수소화물', qty: 300, unit: 'kg', col: 'r3_water', tags: ['환원제'], note: '물·알코올과 격렬히 반응합니다. 물기엄금, 건조 상태 보관.' },
    { ko: '탄화칼슘', en: 'Calcium carbide', cas: '75-20-7', cat: '3', item: '칼슘의 탄화물', qty: 300, unit: 'kg', col: 'r3_water', note: '물과 반응해 아세틸렌(가연성 가스)을 발생합니다. 물기엄금, 화기엄금.' },
    { ko: '트라이클로로실레인', en: 'Trichlorosilane', cas: '10025-78-2', cat: '3', item: '염소화규소화합물(시행규칙 §3②)', qty: 50, unit: 'kg', col: 'r3_other', tags: ['반도체', '폴리실리콘'], note: '공기 중에서 자연발화하고 물과 반응해 염화수소를 발생합니다. 반도체 폴리실리콘 공정 원료.' },
    { ko: '디에틸아연', en: 'Diethylzinc', cas: '557-20-0', cat: '3', item: '유기금속화합물(알킬알루미늄·알킬리튬 제외)', qty: 50, unit: 'kg', col: 'r3_other', tags: ['반도체', 'CVD'], note: '자연발화성 액체. 공기·물 접촉 시 발화합니다. 공기접촉엄금.' },

    /* ───── 제4류 인화성액체 ───── */
    { ko: '아세톤', en: 'Acetone', cas: '67-64-1', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.784, col: 'r4', tags: ['세정', '시약'], note: '인화점 -20℃(1기압). 인화점 21℃ 미만이므로 제1석유류입니다. 증기가 낮은 곳에 고이므로 환기 주의.' },
    { ko: '메탄올', en: 'Methanol', cas: '67-56-1', cat: '4', item: '알코올류', qty: 400, unit: 'L', den: 0.792, col: 'r4', tags: ['세정', '합성'], note: '탄소 1개의 포화1가 알코올 — 알코올류. 인화점 11℃, 유독(중독 위험).' },
    { ko: '에탄올', en: 'Ethanol', cas: '64-17-5', cat: '4', item: '알코올류', qty: 400, unit: 'L', den: 0.789, col: 'r4', note: '인화점 13℃. 함수 에탄올은 알코올 함유량 60중량% 미만인 수용액이면 알코올류에서 제외됩니다(별표 1 비고 14).' },
    { ko: '아이소프로필알코올(IPA)', en: 'Isopropyl alcohol', cas: '67-63-0', cat: '4', item: '알코올류', qty: 400, unit: 'L', den: 0.786, col: 'r4', tags: ['세정', '반도체'], note: '인화점 12℃. 알코올류. 세정·와이퍼 공정에서 대량 사용됩니다.' },
    { ko: 'n-프로판올', en: '1-Propanol', cas: '71-23-8', cat: '4', item: '알코올류', qty: 400, unit: 'L', den: 0.803, col: 'r4', note: '인화점 15℃. 알코올류.' },
    { ko: '톨루엔', en: 'Toluene', cas: '108-88-3', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.867, col: 'r4', tags: ['도료', '세정'], note: '인화점 4℃ — 제1석유류. 증기 흡입 주의.' },
    { ko: '벤젠', en: 'Benzene', cas: '71-43-2', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.876, col: 'r4', note: '인화점 -11℃ — 제1석유류. 발암성 물질입니다.' },
    { ko: '자일렌(혼합 이성질체)', en: 'Xylene (mixed isomers)', cas: '1330-20-7', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.864, col: 'r4', tags: ['도료', '세정'], note: '인화점 약 25~32℃ — 제2석유류(21℃ 이상 70℃ 미만).' },
    { ko: '에틸벤젠', en: 'Ethylbenzene', cas: '100-41-4', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.867, col: 'r4', note: '인화점 약 15℃ — 제1석유류. 스타이렌 제조 원료.' },
    { ko: 'n-헥산', en: 'n-Hexane', cas: '110-54-3', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.655, col: 'r4', tags: ['추출', '세정'], note: '인화점 -22℃ — 제1석유류. 말초신경 장해 주의.' },
    { ko: 'n-헵탄', en: 'n-Heptane', cas: '142-82-5', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.684, col: 'r4', note: '인화점 -4℃ — 제1석유류.' },
    { ko: '사이클로헥산', en: 'Cyclohexane', cas: '110-82-7', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.779, col: 'r4', note: '인화점 -18℃ — 제1석유류.' },
    { ko: '아세트산에틸', en: 'Ethyl acetate', cas: '141-78-6', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.902, col: 'r4', tags: ['도료', '접착제'], note: '인화점 -4℃ — 제1석유류.' },
    { ko: '아세트산뷰틸', en: 'Butyl acetate', cas: '123-86-4', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.882, col: 'r4', note: '인화점 22℃ — 제2석유류.' },
    { ko: '메틸에틸케톤(MEK)', en: 'Methyl ethyl ketone', cas: '78-93-3', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.805, col: 'r4', note: '인화점 -9℃ — 제1석유류.' },
    { ko: '메틸아이소뷰틸케톤(MIBK)', en: 'Methyl isobutyl ketone', cas: '108-10-1', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.802, col: 'r4', note: '인화점 14℃ — 제1석유류.' },
    { ko: '테트라하이드로퓨란(THF)', en: 'Tetrahydrofuran', cas: '109-99-9', cat: '4', item: '제1석유류', sub: '수용성액체', qty: 400, unit: 'L', den: 0.889, col: 'r4', note: '인화점 -14℃, 물과 임의 비율로 섞입니다. 수용성 제1석유류이므로 지정수량 400L.' },
    { ko: '1,4-다이옥산', en: '1,4-Dioxane', cas: '123-91-1', cat: '4', item: '제1석유류', sub: '수용성액체', qty: 400, unit: 'L', den: 1.033, col: 'r4', note: '인화점 12℃, 수용성 — 제1석유류 수용성 400L. 과산화물 생성 주의.' },
    { ko: '다이에틸에테르', en: 'Diethyl ether', cas: '60-29-7', cat: '4', item: '특수인화물', qty: 50, unit: 'L', den: 0.713, col: 'r4', note: '인화점 -45℃, 비점 34.6℃ — 인화점 -20℃ 이하·비점 40℃ 이하로 특수인화물(50L). 정치 중 과산화물 생성 주의.' },
    { ko: '이황화탄소', en: 'Carbon disulfide', cas: '75-15-0', cat: '4', item: '특수인화물', qty: 50, unit: 'L', den: 1.263, col: 'r4', note: '발화점 90℃ 내외로 특수인화물. 증기가 매우 낮은 곳에 고입니다.' },
    { ko: '아세트알데하이드', en: 'Acetaldehyde', cas: '75-07-0', cat: '4', item: '특수인화물', qty: 50, unit: 'L', den: 0.788, col: 'r4', note: '인화점 -39℃, 비점 20℃ — 특수인화물. 발암성·자극성.' },
    { ko: '휘발유', en: 'Gasoline', cas: '86290-81-5', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.73, col: 'r4', note: '인화점 -43℃ 내외 — 제1석유류. 증기 폭발 범위가 넓습니다.' },
    { ko: '등유', en: 'Kerosene', cas: '8008-20-6', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.8, col: 'r4', note: '인화점 40℃ 내외 — 제2석유류.' },
    { ko: '경유', en: 'Diesel', cas: '68334-30-5', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.83, col: 'r4', note: '인화점 52℃ 내외 — 제2석유류.' },
    { ko: 'PGMEA(프로필렌글리콜모노메틸에테르아세테이트)', en: 'Propylene glycol monomethyl ether acetate', cas: '108-65-6', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.97, col: 'r4', tags: ['디스플레이', '포토레지스트'], note: '인화점 약 42℃ — 제2석유류. 디스플레이·반도체 포토레지스트 용제로 대량 사용됩니다.' },
    { ko: 'NMP(N-메틸-2-피롤리돈)', en: 'N-Methyl-2-pyrrolidone', cas: '872-50-4', cat: '4', item: '제3석유류', sub: '수용성액체', qty: 4000, unit: 'L', den: 1.028, col: 'r4', tags: ['배터리', '디스플레이'], note: '인화점 약 91℃ — 제3석유류(70℃ 이상 200℃ 미만). 물과 섞이므로 수용성 4,000L. 생식독성 주의.' },
    { ko: 'DMF(N,N-다이메틸폼아마이드)', en: 'N,N-Dimethylformamide', cas: '68-12-2', cat: '4', item: '제2석유류', sub: '수용성액체', qty: 2000, unit: 'L', den: 0.944, col: 'r4', tags: ['합성', '배터리'], note: '인화점 58℃ — 제2석유류 수용성 2,000L. 생식독성 주의.' },
    { ko: 'DMSO(다이메틸설폭사이드)', en: 'Dimethyl sulfoxide', cas: '67-68-5', cat: '4', item: '제3석유류', sub: '수용성액체', qty: 4000, unit: 'L', den: 1.1, col: 'r4', note: '인화점 약 89℃ — 제3석유류 수용성 4,000L.' },
    { ko: '에틸렌글리콜', en: 'Ethylene glycol', cas: '107-21-1', cat: '4', item: '제3석유류', sub: '수용성액체', qty: 4000, unit: 'L', den: 1.113, col: 'r4', tags: ['부동액'], note: '인화점 111℃ — 제3석유류 수용성 4,000L.' },
    { ko: '프로필렌글리콜', en: 'Propylene glycol', cas: '57-55-6', cat: '4', item: '제3석유류', sub: '수용성액체', qty: 4000, unit: 'L', den: 1.036, col: 'r4', note: '인화점 약 99℃ — 제3석유류 수용성 4,000L.' },
    { ko: '글리세린', en: 'Glycerol', cas: '56-81-5', cat: '4', item: '제3석유류', sub: '수용성액체', qty: 4000, unit: 'L', den: 1.261, col: 'r4', note: '인화점 약 160℃ — 제3석유류 수용성 4,000L.' },
    { ko: '아세트산(초산)', en: 'Acetic acid', cas: '64-19-7', cat: '4', item: '제2석유류', sub: '수용성액체', qty: 2000, unit: 'L', den: 1.049, col: 'r4', note: '인화점 39℃ — 제2석유류 수용성 2,000L. 부식성.' },
    { ko: '폼산(개미산)', en: 'Formic acid', cas: '64-18-6', cat: '4', item: '제2석유류', sub: '수용성액체', qty: 2000, unit: 'L', den: 1.22, col: 'r4', note: '인화점 69℃ — 제2석유류 수용성 2,000L. 부식성·자극성.' },
    { ko: '모노에탄올아민', en: 'Monoethanolamine', cas: '141-43-5', cat: '4', item: '제3석유류', sub: '수용성액체', qty: 4000, unit: 'L', den: 1.012, col: 'r4', note: '인화점 약 85℃ — 제3석유류 수용성 4,000L.' },
    { ko: '아크릴로나이트릴', en: 'Acrylonitrile', cas: '107-13-1', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.806, col: 'r4', note: '인화점 0℃ — 제1석유류. 유독·발암성, 중합 주의.' },
    { ko: '스타이렌', en: 'Styrene', cas: '100-42-5', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.909, col: 'r4', tags: ['수지'], note: '인화점 31℃ — 제2석유류. 열·빛에 의해 중합합니다.' },
    { ko: '메틸메타크릴레이트(MMA)', en: 'Methyl methacrylate', cas: '80-62-6', cat: '4', item: '제1석유류', sub: '비수용성액체', qty: 200, unit: 'L', den: 0.944, col: 'r4', note: '인화점 10℃ — 제1석유류. 중합 반응 주의.' },
    { ko: '테레빈유', en: 'Turpentine', cas: '8006-64-2', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.86, col: 'r4', note: '인화점 35℃ 내외 — 제2석유류.' },
    { ko: '사이클로헥사논', en: 'Cyclohexanone', cas: '108-94-1', cat: '4', item: '제2석유류', sub: '비수용성액체', qty: 1000, unit: 'L', den: 0.948, col: 'r4', note: '인화점 44℃ — 제2석유류.' },
    { ko: '에틸락테이트', en: 'Ethyl lactate', cas: '97-64-3', cat: '4', item: '제2석유류', sub: '수용성액체', qty: 2000, unit: 'L', den: 1.03, col: 'r4', tags: ['친환경 용제'], note: '인화점 53℃ 내외 — 제2석유류 수용성 2,000L.' },
    { ko: '기계유', en: 'Machine oil', cas: '64742-65-0', cat: '4', item: '제4석유류', qty: 6000, unit: 'L', den: 0.87, col: 'r4', note: '인화점 200℃ 이상 250℃ 미만 — 제4석유류(6,000L).' },
    { ko: '아마인유', en: 'Linseed oil', cas: '8001-26-1', cat: '4', item: '동식물유류', qty: 10000, unit: 'L', den: 0.93, col: 'r4', note: '인화점 250℃ 미만의 식물성 기름 — 동식물유류(10,000L). 걸레 등에 스며든 기름은 자연발화 주의.' },

    /* ───── 제5류 자기반응성 ───── */
    { ko: '과산화벤조일', en: 'Benzoyl peroxide', cas: '94-36-0', cat: '5', item: '유기과산화물', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], tags: ['중합개시제'], note: '유기과산화물. 마찰·충격·열에 민감하며, 건조 상태에서 폭발 위험이 큽니다. 제1종·제2종 구분은 소방청 고시(위험성 등급)에 따릅니다.' },
    { ko: '쿠멘하이드로퍼옥사이드', en: 'Cumene hydroperoxide', cas: '80-15-9', cat: '5', item: '유기과산화물', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '유기과산화물. 산·금속과 접촉하면 격렬히 분해합니다.' },
    { ko: 'AIBN(아조바이스아이소뷰티로나이트릴)', en: 'Azobisisobutyronitrile', cas: '78-67-1', cat: '5', item: '아조화합물', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '아조화합물. 가열·마찰로 분해·폭발하며 유독 가스가 발생합니다.' },
    { ko: '니트로글리세린', en: 'Nitroglycerin', cas: '55-63-0', cat: '5', item: '질산에스터류', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '질산에스터류. 충격·마찰에 극히 민감합니다. 2024년 개정으로 지정수량이 10kg(제1종)으로 강화되었습니다.' },
    { ko: 'TNT(트라이니트로톨루엔)', en: 'Trinitrotoluene', cas: '118-96-7', cat: '5', item: '나이트로화합물', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '나이트로화합물. 2024년 개정으로 제5류 제1종(지정수량 10kg)으로 명시되었습니다.' },
    { ko: '피크린산', en: 'Picric acid', cas: '88-89-1', cat: '5', item: '나이트로화합물', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '나이트로화합물. 2024년 개정으로 제1종(10kg)으로 명시되었습니다. 금속과 반응해 민감한 염을 만듭니다.' },
    { ko: '테트릴', en: 'Tetryl', cas: '479-45-8', cat: '5', item: '나이트로화합물', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '나이트로화합물. 2024년 개정으로 제1종(10kg)으로 명시되었습니다.' },
    { ko: '하이드록실아민', en: 'Hydroxylamine', cas: '7803-49-8', cat: '5', item: '하이드록실아민', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '자기반응성 물질. 가열·불순물 혼입 시 폭발적으로 분해합니다.' },
    { ko: '황산하이드록실아민', en: 'Hydroxylamine sulfate', cas: '10039-54-0', cat: '5', item: '하이드록실아민염류', qty: 10, unit: 'kg', col: 'r5', q5: ['제1종', '제2종'], note: '하이드록실아민염류. 가열·충격에 분해 폭발 위험이 있습니다.' },

    /* ───── 제6류 산화성액체 ───── */
    { ko: '과염소산', en: 'Perchloric acid', cas: '7601-90-3', cat: '6', item: '과염소산', qty: 300, unit: 'kg', den: 1.77, col: 'r6', note: '산화성 액체. 유기물·가연물과 접촉하면 발화·폭발합니다. 가연물 접촉주의.' },
    { ko: '과산화수소', en: 'Hydrogen peroxide', cas: '7722-84-1', cat: '6', item: '과산화수소', qty: 300, unit: 'kg', den: 1.2, col: 'r6', tags: ['반도체', '표백'], note: '농도 36중량% 이상인 것만 위험물입니다(별표 1 비고 22). 그 미만은 위험물이 아니지만 산화성은 유지됩니다. 비중 환산값(1.2)은 50% 수용액 기준 근사치입니다.' },
    { ko: '질산', en: 'Nitric acid', cas: '7697-37-2', cat: '6', item: '질산', qty: 300, unit: 'kg', den: 1.51, col: 'r6', note: '비중 1.49 이상(약 98% 발연질산)인 것만 위험물입니다(별표 1 비고 23). 일반 68% 질산은 이 기준 미만입니다.' },

    /* ───── 위험물이 아닌 참고 물질 ───── */
    { ko: '다이클로로메테인(DCM)', en: 'Dichloromethane', cas: '75-09-2', cat: '0', item: '위험물 아님', ref: true, note: '불연성 염소계 용제로, 위험물안전관리법상 위험물이 아닙니다. 다만 유해화학물질·산업안전보건법 규제와 환기 기준은 별도로 적용됩니다.' },
    { ko: '클로로포름', en: 'Chloroform', cas: '67-66-3', cat: '0', item: '위험물 아님', ref: true, note: '불연성. 위험물안전관리법상 위험물이 아닙니다(화관법 유해화학물질).' },
    { ko: '사염화탄소', en: 'Carbon tetrachloride', cas: '56-23-5', cat: '0', item: '위험물 아님', ref: true, note: '불연성. 위험물이 아니지만 오존층 파괴물질로 사용이 제한됩니다.' },
    { ko: '황산', en: 'Sulfuric acid', cas: '7664-93-9', cat: '0', item: '위험물 아님', ref: true, note: '부식성이 강하지만 인화성액체가 아니어서 위험물안전관리법상 위험물이 아닙니다. 화관법·산안법 기준이 적용됩니다.' },
    { ko: '수산화나트륨', en: 'Sodium hydroxide', cas: '1310-73-2', cat: '0', item: '위험물 아님', ref: true, note: '알칼리 부식성 물질. 위험물안전관리법상 위험물이 아닙니다.' },
    { ko: 'TMAH 25% 수용액', en: 'Tetramethylammonium hydroxide 25%', cas: '75-59-2', cat: '0', item: '위험물 아님', ref: true, tags: ['반도체', '현상액'], note: '인화점이 없는 수용액으로 통상 위험물이 아닙니다. 다만 강한 부식성·독성(피부 흡수)이 있어 취급 기준은 별도입니다.' },
    { ko: '에탄올 60% 미만 수용액', en: 'Ethanol solution under 60 wt%', cas: '64-17-5', cat: '0', item: '위험물 아님', ref: true, note: '별표 1 비고 14가목에 따라 포화1가 알코올 함유량이 60중량% 미만인 수용액은 알코올류에서 제외됩니다. 손소독제·세정제 상당수가 여기에 해당합니다.' },
    { ko: '요소수(애드블루)', en: 'Urea solution (AdBlue)', cas: '57-13-6', cat: '0', item: '위험물 아님', ref: true, note: '요소 32.5% 수용액. 인화점이 없어 위험물이 아닙니다.' },
    { ko: '액화질소', en: 'Liquid nitrogen', cas: '7727-37-9', cat: '0', item: '고압가스', ref: true, note: '위험물안전관리법의 위험물이 아니라 「고압가스 안전관리법」의 고압가스입니다. 저장·취급은 고압가스 기준을 따릅니다.' }
  ];

  /* 검색용 정규화 문자열 생성 */
  MATERIALS.forEach(function (m, i) {
    m.id = i;
    m.search = [m.ko, m.en, m.cas, m.item, m.sub || '', CATS[m.cat] ? CATS[m.cat].name : '', (m.tags || []).join(' ')]
      .join(' ').toLowerCase().replace(/[\s\-()]/g, '');
  });

  global.HZ = {
    CATS: CATS, A_COLS: A_COLS, A_ROWS: A_ROWS, COL_IDX: COL_IDX,
    MIX: MIX, HOLD: HOLD, ITEMS: ITEMS, MATERIALS: MATERIALS
  };
})(window);
