/* 피에이치클린 휴무·대체 방문 시뮬레이션 엔진
   - 브라우저: window.PHSim, node: module.exports
   - 요일 번호: 0=월 … 6=일 (월요일 시작)
   - 2027년은 앱 공휴일 표(ph.holidays)와 같은 날짜. 2028년 뒤는 규칙으로 만든 '가상(추정) 공휴일'. */
(function (root) {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const mk = (y, m, d) => new Date(y, m - 1, d);
  const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dow = d => (d.getDay() + 6) % 7;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return mk(y, m, d); };
  const DOW = ['월', '화', '수', '목', '금', '토', '일'];

  // 음력 공휴일 '당일' (설날·추석·부처님오신날). 2027년 뒤는 추정치.
  const LUNAR = {
    2027: ['2027-02-07', '2027-09-15', '2027-05-13'],
    2028: ['2028-01-26', '2028-10-03', '2028-05-02'],
    2029: ['2029-02-13', '2029-09-22', '2029-05-20'],
    2030: ['2030-02-03', '2030-09-12', '2030-05-09'],
    2031: ['2031-01-23', '2031-10-01', '2031-05-28'],
    2032: ['2032-02-11', '2032-09-19', '2032-05-16'],
    2033: ['2033-01-31', '2033-09-08', '2033-05-06'],
    2034: ['2034-02-19', '2034-09-27', '2034-05-25'],
    2035: ['2035-02-08', '2035-09-16', '2035-05-15'],
    2036: ['2036-01-28', '2036-10-04', '2036-05-03']
  };
  const YEARS = Object.keys(LUNAR).map(Number);

  // 공휴일 표 만들기: { 'YYYY-MM-DD': 이름 }, 명절 연휴 목록
  function holidays(y) {
    const H = {}, put = (d, n) => { const k = key(d); H[k] = H[k] ? H[k] + '·' + n : n; };
    const fixed = [[1, 1, '신정', 0], [3, 1, '삼일절', 1], [5, 1, '노동절', 1], [5, 5, '어린이날', 1], [6, 6, '현충일', 0],
      [7, 17, '제헌절', 1], [8, 15, '광복절', 1], [10, 3, '개천절', 1], [10, 9, '한글날', 1], [12, 25, '성탄절', 1]];
    const [seol, chuseok, buddha] = LUNAR[y].map(parse);
    const subs = []; // [날짜, 이름, 토요일도 대체하는지]
    for (const [m, d, n, s] of fixed) { const t = mk(y, m, d); put(t, n); if (s) subs.push([t, n, true]); }
    put(buddha, '부처님오신날'); subs.push([buddha, '부처님오신날', true]);
    const blocks = [];
    for (const [c, n] of [[seol, '설날'], [chuseok, '추석']]) {
      const b = [add(c, -1), c, add(c, 1)];
      b.forEach((d, i) => put(d, i === 1 ? n : n + ' 연휴'));
      blocks.push({ name: n, day: c, days: b });
      // 명절은 일요일(또는 다른 공휴일)과 겹칠 때 대체
      if (b.some(d => dow(d) === 6 || (H[key(d)] || '').includes('·'))) subs.push([b[2], n, false, true]);
    }
    const blockKeys = new Set(blocks.flatMap(b => b.days.map(key)));
    for (const [t, n, sat, block] of subs) {
      const need = block ? true : (dow(t) >= 5 || ((H[key(t)] || '').includes('·') && !blockKeys.has(key(t))));
      if (!need) continue;
      let s = add(t, 1);
      while (H[key(s)] || dow(s) >= 5) s = add(s, 1);
      H[key(s)] = n + ' 대체공휴일';
      const bl = blocks.find(b => b.name === n); if (bl) bl.days.push(s);
    }
    return { H, blocks };
  }

  // 명절 주간: 명절 당일이 든 월~금 주. 당일이 주말이면 연휴 평일이 더 많은 주(같으면 뒤 주).
  function holidayWeeks(blocks) {
    const weeks = [];
    for (const b of blocks) {
      const monOf = d => add(d, -dow(d));
      let mon;
      if (dow(b.day) < 5) mon = monOf(b.day);
      else {
        const cnt = {};
        b.days.filter(d => dow(d) < 5).forEach(d => { const k = key(monOf(d)); cnt[k] = (cnt[k] || 0) + 1; });
        const ks = Object.keys(cnt).sort();
        let best = ks[0]; for (const k of ks) if (cnt[k] >= cnt[best]) best = k;
        mon = parse(best);
      }
      const wd = [0, 1, 2, 3, 4].map(i => add(mon, i));
      // 주말 현장 휴무: 연휴 안의 토·일, 없으면 연휴 바로 뒤 토·일
      let we = b.days.filter(d => dow(d) >= 5);
      if (!we.length) { let s = b.days[b.days.length - 1]; while (dow(s) !== 5) s = add(s, 1); we = [s, add(s, 1)]; }
      weeks.push({ name: b.name, weekdays: wd.map(key), weekend: we.map(key), lastHoliday: key(b.days.reduce((a, c) => c > a ? c : a)) });
    }
    return weeks;
  }

  const RULES = {
    A: { name: '대체 없음', short: '지금 기준' },
    D: { name: '연속 휴무 때만', short: '앱 지금 규칙' },
    B2: { name: '2번 이상 모자랄 때', short: '느슨한 월 기준' },
    C: { name: '1년 합계 맞추기', short: '연간 기준' },
    B: { name: '월 기준 맞추기', short: '월 횟수만' },
    BD: { name: '월 기준 + 2주 공백 막기', short: '고객 쪽 최대' },
    PH: { name: '주 1회 연속 휴무 때 앞뒤 1회 청소 · 주 2회 이상 쓰레기 배출', short: '1/1 최종' }
  };

  // 한 해 시뮬레이션
  // opt: { year, days:[0..6], rule:'A'|'B'|'B2'|'C'|'D', hosp:bool }
  function simulate(opt) {
    const y = opt.year, days = new Set(opt.days), k = days.size;
    const { H, blocks } = holidays(y);
    const weeks = holidayWeeks(blocks);
    const MW = new Map(), MWE = new Map();
    // 12-30 대표님 정정: 설·추석은 연휴 날만 쉬고 그 주 나머지 평일은 계약대로 방문. 대명절 주간의 주말 방문만 쉼.
    // 그래서 평일 '명절 주간 휴무'(MW)는 비워 두고 주말(MWE)만 써요. 병원 명절 1회 방문도 필요 없어져 꺼 둬요.
    weeks.forEach(w => { w.weekend.forEach(d => MWE.set(d, w.name)); });
    const cell = {}; // key -> {t, note}
    // t: visit | hol | mw | make | boost | hosp | off
    for (let d = mk(y, 1, 1); d.getFullYear() === y; d = add(d, 1)) {
      const kk = key(d), w = dow(d);
      if (!days.has(w)) continue;
      if (w < 5 && MW.has(kk)) cell[kk] = { t: 'mw', note: MW.get(kk) + ' 주간' };
      else if (w >= 5 && MWE.has(kk)) cell[kk] = { t: 'mw', note: MWE.get(kk) + ' 주말' };
      else if (w < 5 && H[kk]) cell[kk] = { t: 'hol', note: H[kk] };
      else cell[kk] = { t: 'visit' };
    }
    const weekdayPattern = [...days].some(x => x < 5);
    if (false && opt.hosp && weekdayPattern) {
      for (const w of weeks) {
        // 연휴가 끝난 뒤 첫 진료일, 그 주에 없으면 연휴 전 마지막 진료일
        const after = w.weekdays.find(d => d > w.lastHoliday && !H[d]);
        const before = w.weekdays.filter(d => d < w.lastHoliday && !H[d]).pop();
        const at = after || before;
        if (at && days.size && [...days].some(x => x < 5)) {
          const prevT = cell[at] ? cell[at].t : undefined;
          cell[at] = { t: 'hosp', note: w.name + (after ? ' 연휴 뒤 첫 진료일' : ' 연휴 전 마지막 진료일'), was: prevT };
        }
      }
    }
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const ks = Object.keys(cell).filter(x => +x.slice(5, 7) === m).sort();
      const contract = ks.filter(x => cell[x].was !== undefined ? cell[x].was : true);
      const sched = ks.filter(x => cell[x].t !== 'hosp' || cell[x].was).length;
      const mw = ks.filter(x => cell[x].t === 'mw' || cell[x].was === 'mw').length;
      const hol = ks.filter(x => cell[x].t === 'hol').map(x => x);
      const visits = ks.filter(x => cell[x].t === 'visit' || cell[x].t === 'hosp').length;
      const base = Math.max(0, 4 * k - mw);
      months.push({ m, sched, mw, hol, visits, base, make: [], boost: [], trash: [], keys: ks, contract });
    }
    // 대체 날짜 찾기: 휴무 다음 평일(계약 요일·공휴일·명절 주간·이미 잡힌 날 빼고), 없으면 앞쪽, 그래도 없으면 '보강'
    const free = d => { const kk = key(d); return dow(d) < 5 && !days.has(dow(d)) && !H[kk] && !MW.has(kk) && !cell[kk]; };
    function place(hk, mo) {
      const h = parse(hk);
      for (let s = add(h, 1); s.getMonth() === h.getMonth(); s = add(s, 1)) if (free(s)) return key(s);
      for (let s = add(h, -1); s.getMonth() === h.getMonth(); s = add(s, -1)) if (free(s)) return key(s);
      return null;
    }
    function makeUp(mo, hk, why) {
      const at = place(hk, mo);
      if (at) { cell[at] = { t: 'make', note: (+hk.slice(5, 7)) + '/' + (+hk.slice(8)) + ' 휴무 대신' + (why === '연속 휴무' ? ', 2주 공백 막기' : '') }; mo.make.push(at); }
      else {
        // 쉬는 평일이 없으면 다음 방문일 작업을 늘림
        const nx = mo.keys.find(x => x > hk && cell[x].t === 'visit') || mo.keys.filter(x => cell[x].t === 'visit').pop();
        if (nx) { cell[nx] = { t: 'boost', note: (+hk.slice(5, 7)) + '/' + (+hk.slice(8)) + ' 휴무분 보강(작업 시간 늘림)' }; mo.boost.push(nx); }
      }
    }
    const rule0 = opt.rule;
    // 12-30 대표님: 월 횟수(월 4회 등)를 맞추려는 대체 청소는 하지 않음. 주 1회는 휴무 두 번 이어지면 한 번 청소, 주 2회 이상은 연속 2회 휴무 때 쓰레기 배출만
    const rule = rule0 === 'PH' ? (k <= 1 ? 'W1' : 'TRASH') : rule0;
    const md = kk => (+kk.slice(5, 7)) + '/' + (+kk.slice(8));
    const res_has = (x, kk) => cell[x] && cell[x].note && cell[x].note.startsWith((+kk.slice(5, 7)) + '/' + (+kk.slice(8)) + ' ');
    if (rule === 'B' || rule === 'B2') {
      for (const mo of months) {
        let need = mo.base - mo.visits; if (rule === 'B2') need = need >= 2 ? need - 1 : 0;
        const hs = mo.hol.slice().sort().reverse();
        for (let i = 0; i < need && i < hs.length; i++) makeUp(mo, hs[i], '월 기준');
      }
    }
    if (rule === 'BD') {
      for (const mo of months) {
        const need = mo.base - mo.visits, hs = mo.hol.slice().sort().reverse();
        for (let i = 0; i < need && i < hs.length; i++) makeUp(mo, hs[i], '월 기준');
      }
    }
    if (rule === 'W1') {
      // 12-30 대표님: 주 1회는 휴무가 두 번 이어지면 두 번째 휴무 대신 한 번은 청소하러 감(다음 비계약 평일, 그 달 안에 없으면 앞쪽, 그래도 없으면 다음 방문 보강)
      let run = 0;
      for (const kk of Object.keys(cell).sort()) {
        const t = cell[kk].t;
        if (t === 'hol' || t === 'mw') { run++; if (run % 2 === 0) makeUp(months[+kk.slice(5, 7) - 1], kk, '연속 2회'); }
        else run = 0;
      }
    }
    if (rule === 'TRASH') {
      // 주 2회 이상: 공휴일·명절 휴무는 다 쉬고, 두 번 연속 쉬면 두 번째 날은 쓰레기 배출만
      let run = 0;
      for (const kk of Object.keys(cell).sort()) {
        const t = cell[kk].t;
        if (t === 'hol' || t === 'mw') {
          run++;
          if (run % 2 === 0) {
            // 쓰레기 배출은 공휴일·명절 주간이 아닌 다음 평일에. 다음 정기 청소가 바로 다음 날이면 생략
            let d = add(parse(kk), 1);
            while (dow(d) >= 5 || H[key(d)] || MW.has(key(d))) d = add(d, 1);
            const dk = key(d), nextClean = Object.keys(cell).sort().find(x => x > kk && ['visit', 'hosp'].includes(cell[x].t));
            const daysTo = nextClean ? Math.round((parse(nextClean) - d) / 864e5) : 99;
            if (daysTo >= 2 && !cell[dk] && dk.slice(0, 4) == y) { cell[dk] = { t: 'trash', note: md(kk) + ' 휴무가 두 번 이어져 쓰레기 배출만' }; months[+dk.slice(5, 7) - 1].trash.push(dk); }
          }
        }
        else run = 0;
      }
      // 불만 막는 선: 한 달에 기준보다 2번 이상 모자라면 1번만 청소로 대체(쓰레기만 가던 날은 대체 청소로 바꿈)
      if (!opt.noGuard && rule0 !== 'PH') for (const mo of months) {
        const need = mo.base - mo.visits >= 2 ? mo.base - mo.visits - 1 : 0;
        const hs = mo.hol.slice().sort().reverse();
        for (let i = 0; i < need && i < hs.length; i++) {
          const h = hs[i];
          makeUp(mo, h, '월 2번 이상 부족');
          // 대체 청소가 들어가면 그 무렵 쓰레기 배출은 뺌
          const mk = mo.make[mo.make.length - 1];
          if (mk) for (const tr of mo.trash.slice()) if (Math.abs(parse(tr) - parse(mk)) <= 3 * 864e5) { delete cell[tr]; mo.trash = mo.trash.filter(x => x !== tr); }
        }
      }
    }
    if (rule === 'D' || rule === 'BD') {
      // 앞 방문일도 공휴일이면(연속 휴무) 두 번째 휴무를 협의 방문
      const all = Object.keys(cell).sort();
      let run = 0, prevSkip = null;
      for (const kk of all) {
        const t = cell[kk].t;
        // D: 공휴일 휴무가 두 번 이어질 때. BD: 명절 주간 휴무까지 이어서 세되, 대체는 공휴일 쪽만
        const skip = t === 'hol' || (rule === 'BD' && t === 'mw');
        if (skip) {
          run++;
          if (run % 2 === 0) {
            const target = t === 'hol' ? kk : (prevSkip && cell[prevSkip].t === 'hol' ? prevSkip : null);
            if (target) { const mo = months[+target.slice(5, 7) - 1]; const done = Object.keys(cell).some(x => res_has(x, target)); if (!done) makeUp(mo, target, '연속 휴무'); }
          }
          prevSkip = kk;
        }
        else if (t === 'visit' || t === 'hosp' || t === 'make' || t === 'boost') { run = 0; prevSkip = null; }
      }
    } else if (rule === 'C') {
      const baseY = months.reduce((a, mo) => a + mo.base, 0), vY = months.reduce((a, mo) => a + mo.visits, 0);
      let need = baseY - vY;
      const hs = months.flatMap(mo => mo.hol.map(h => [mo, h])).reverse();
      for (let i = 0; i < need && i < hs.length; i++) makeUp(hs[i][0], hs[i][1], '연간 기준');
    }
    // 결과
    let gap = 0, gapFrom = null, prev = null, long3 = 0;
    const cleanDays = Object.keys(cell).filter(x => ['visit', 'make', 'boost', 'hosp'].includes(cell[x].t)).sort();
    for (const x of cleanDays) { if (prev) { const g = Math.round((parse(x) - parse(prev)) / 864e5); if (g >= 18) long3++; if (g > gap) { gap = g; gapFrom = [prev, x]; } } prev = x; }
    for (const mo of months) {
      mo.actual = mo.visits + mo.make.length + mo.boost.length;
      mo.short = Math.max(0, mo.base - mo.actual);
    }
    const sum = f => months.reduce((a, mo) => a + f(mo), 0);
    return {
      year: y, days: [...days].sort(), rule: rule0, hosp: !!opt.hosp, H, weeks, cell, months,
      total: {
        sched: sum(m => m.sched), mw: sum(m => m.mw), hol: sum(m => m.hol.length),
        visits: sum(m => m.visits), make: sum(m => m.make.length), boost: sum(m => m.boost.length),
        hosp: Object.values(cell).filter(c => c.t === 'hosp').length,
        trash: Object.values(cell).filter(c => c.t === 'trash').length,
        actual: sum(m => m.actual), base: sum(m => m.base),
        shortMonths: months.filter(m => m.short > 0).length, shortVisits: sum(m => m.short),
        gap, gapFrom, long3
      }
    };
  }

  // 여러 해 × 요일 조합 × 규칙을 돌려 점수 매기기
  const PATTERNS = [[0], [1], [2], [3], [4], [5], [6], [0, 2], [1, 3], [0, 3], [2, 4], [0, 2, 4], [0, 1, 2, 3, 4]];
  // 고르는 기준(대표님 12/29 "고객 불만 없으면서 나도 괜찮은 방안"):
  //  고객 불만 = 기준보다 2번 이상 모자란 달 + 1년 합계 미달 + 청소 없이 18일 넘게 빈 경우. 이게 0인 규칙 중에서
  //  대표님 부담(대체 청소 1 + 쓰레기만 0.3)이 가장 적은 규칙. 1번 모자란 달은 5번 든 달·연간 기준으로 메워져 불만에서 뺌.
  function complaints(a) { return a.short2 + a.yshort + a.long3; }
  function burden(a) { return a.make + a.trash * 0.3; }
  function score(a) { return complaints(a) * 100 + burden(a); }
  function blank() { return { runs: 0, make: 0, trash: 0, short1: 0, short2: 0, yshort: 0, long3: 0 }; }
  function addRun(acc, x) {
    const t = x.total;
    acc.runs++; acc.make += t.make + t.boost; acc.trash += t.trash || 0; acc.long3 += t.long3;
    acc.short1 += x.months.filter(m => m.short === 1).length; acc.short2 += x.months.filter(m => m.short >= 2).length;
    if (t.actual < t.base) acc.yshort++;
  }
  function tournament(onStep) {
    const res = {}, keys = Object.keys(RULES), all = keys.length * PATTERNS.length * YEARS.length;
    let n = 0;
    for (const r of keys) {
      const acc = blank();
      for (const p of PATTERNS) for (const y of YEARS) { addRun(acc, simulate({ year: y, days: p, rule: r })); n++; if (onStep) onStep(n, all); }
      acc.score = score(acc); res[r] = acc;
    }
    const best = Object.keys(res).sort((a, b) => res[a].score - res[b].score)[0];
    return { res, best, years: YEARS, patterns: PATTERNS };
  }

  const api = { holidays, holidayWeeks, simulate, tournament, score, complaints, burden, blank, addRun, RULES, YEARS, PATTERNS, DOW, key, parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PHSim = api;
})(typeof window !== 'undefined' ? window : this);
