function $(sel, root = document) {
    const element = root.querySelector(sel);
    if (!(element instanceof HTMLElement))
        throw new Error('Missing calendar element');
    return element;
}
const app = $('main');
const fmt = (n) => n.toLocaleString('ko-KR');
const pad = (n) => String(n).padStart(2, '0');
const dayLabel = (s) => `${Number(s.slice(5, 7))}월 ${+s.slice(-2)}일 (${'월화수목금토일'[weekday(s)]})`;
const monthDay = (s) => `${Number(s.slice(5, 7))}.${pad(+s.slice(-2))}`;
const icons = {
    left: '<path d="m14 6-6 6 6 6"/>',
    right: '<path d="m10 6 6 6-6 6"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5m11-11L19 5"/>',
    moon: '<path d="M20.6 14.2A9 9 0 1 1 9.8 3.4a7.4 7.4 0 0 0 10.8 10.8Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    bar: '<path d="M4 20v-7m5 7V4m5 16V9m5 11V6" stroke-width="3"/>',
    stack: '<path d="m3 7 9-4 9 4-9 4zm0 5 9 4 9-4M3 17l9 4 9-4"/>',
};
const icon = (k) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" class="ic">${icons[k]}</svg>`;
const iconButton = (action, symbol, name, disabled = false) => `<button type="button" data-act="${action}" class="ibtn" aria-label="${name}" title="${name}" ${disabled ? 'disabled' : ''}>${icon(symbol)}</button>`;
const color = (i) => (i === 1 ? 'var(--aSolid)' : i === 2 ? 'var(--bSolid)' : `hsl(${(i * 137 + 26) % 360} 67% 55%)`);
const accountLabel = (i) => `<span class="key" style="--dot:${color(i)}"><i class="dot"></i>${names[i - 1]}</span>`;
const { accounts, timeZone, endDate } = JSON.parse($('#data').textContent);
const names = accounts.map(({ label }) => {
    const text = document.createElement('span');
    text.textContent = label;
    return text.innerHTML;
});
const accountIndexes = names.map((_, i) => i + 1);
const { years, dayMap } = timeline({ accounts, endDate });
const getYear = (y) => years.find(row => row.number === y);
const rowTotals = (days) => [0, ...accountIndexes].map(a => total(days, a));
const isMissing = (d, i) => i > 0 && d.date > accounts[i - 1].through;
let year = years[0];
let account = 0;
let selected = year.days[year.days.length - 1];
let focusWeek = false;
function appearance(mode) {
    document.documentElement.dataset.mode = mode;
    $('#theme').innerHTML = icon(mode === 'dark' ? 'sun' : 'moon');
    $('#theme').title = mode === 'dark' ? '밝게 보기' : '어둡게 보기';
    $('#theme').setAttribute('aria-label', $('#theme').title);
}
function yearControl() {
    return `<div class="year">${iconButton('prev', 'left', '이전 연도', year === years.at(-1))}<select aria-label="연도 선택">${years.map(t => `<option value="${t.number}" ${year === t ? 'selected' : ''}>${t.number}년</option>`).join('')}</select>${iconButton('next', 'right', '다음 연도', year === years[0])}</div>`;
}
function filters(choices) {
    if (names.length <= 1)
        return names.length ? accountLabel(1) : '';
    return `<div class="filters" role="group" aria-label="표시할 계정">${['전체', ...names].map((l, i) => `<button type="button" class="choice" data-account="${i}" data-act="filter" aria-pressed="${account === i}">${i ? `<i style="--dot:${color(i)}" class="dot"></i>` : icon('stack')}${l}${i ? `<span class="amount">${isMissing(choices[0], i) ? '미집계' : fmt(total(choices, i))}</span>` : ''}</button>`).join('')}</div>`;
}
function summary(days) {
    const nums = stats(days, account);
    return `<div class="metrics"><div class="headTotal"><strong>${isMissing(days[0], account) ? '미집계' : fmt(nums.total)}</strong> <span>커밋</span></div><div class="quick"><span>활동일</span><b>${fmt(nums.active)}일</b></div><div class="quick"><span>최장 연속</span><b>${fmt(nums.best)}일</b></div></div>`;
}
function changeYear(number) {
    const next = getYear(number);
    if (!next)
        return;
    year = next;
    selected = year.days[year.days.length - 1];
    focusWeek = false;
    render();
}
function dayBreakdown(rows, who = 0) {
    const parts = rowTotals(rows);
    return `<div class="values">${accountIndexes
        .filter(i => !who || i === who)
        .map(i => `<span class="val">${accountLabel(i)}<b>${isMissing(rows[0], i) ? '미집계' : fmt(parts[i])}</b></span>`)
        .join('')}</div>`;
}
function render() {
    app.innerHTML = calendarView();
    setupCalendar();
}
const weekText = (days) => monthDay(days[0].date) + ' – ' + monthDay(days[days.length - 1].date);
function calendarView() {
    const weeks = year.weeks;
    const peak = Math.max(...weeks.map(w => total(w, account)));
    const cap = weekCap(peak);
    const levels = scale
        .map((v, i) => `<i style="background:var(--c${i})" title="${v}${i === scale.length - 1 ? ' 이상' : i ? '–' + (scale[i + 1] - 1) : ''}건"></i>`)
        .join('');
    const months = year.monthStarts
        .map((m, i) => `<span class="mt" style="grid-area:1/${m.weekIndex + 2}">${i + 1}월</span>`)
        .join('');
    const weekdays = [0, 2, 4, 6]
        .map(w => `<span class="wd" style="grid-area:${w + 2}/1">${'월화수목금토일'[w]}</span>`)
        .join('');
    const days = year.days
        .map(d => `<button class="cell" data-day="${d.date}" aria-label="${dayLabel(d.date)} ${isMissing(d, account) ? '미집계' : fmt(d.counts[account]) + '건'}" style="--col:${d.weekIndex};grid-area:${d.weekday + 2}/${d.weekIndex + 2};--level:${isMissing(d, account) ? 'transparent' : `var(--c${intensity(d.counts[account])})`}" tabindex="-1"></button>`)
        .join('');
    const bars = weeks
        .map((rows, i) => {
        const values = rowTotals(rows);
        const parts = accountIndexes
            .filter(k => (!account || account === k) && values[k])
            .map(k => `<i data-account="${k}" style="--dot:${color(k)};height:${(100 * values[k]) / cap}%"></i>`)
            .join('');
        return `<button class="wbar" data-week="${i}" aria-label="${weekText(rows)} 주간 커밋 ${isMissing(rows[0], account) ? '미집계' : fmt(values[account]) + '건'}" style="grid-column:${i + 2}" tabindex="-1">${parts}</button>`;
    })
        .join('');
    const axis = [cap, cap / 2, 0]
        .map(n => `<div class="axisLabel" style="bottom:${(n * 100) / cap}%"><span>${n}</span></div>`)
        .join('');
    return `<section class="calendar heat" data-account="${account}" aria-label="일별 잔디와 주간 커밋">
  <div class="spread calHead">${summary(year.days)}${yearControl()}</div>
  <div class="spread calOptions">${filters(year.days)}
   <div class="legend">0건<div class="ramp">${levels}</div>100건 이상</div><span class="swipe">좌우로 밀어 보기 ↔</span>
  </div>
  <div class="scroller"><div class="chart" style="--columns:${Math.max(53, weeks.length)}">
   <div class="map" role="group" aria-label="날짜별 커밋. 방향키로 이동">${months}${weekdays}${days}</div>
   <div class="weekArea"><div class="wkTitle">${icon('bar')}주간 커밋</div>
    <div class="weekChart" role="group" aria-label="주간 커밋. 좌우 방향키로 이동">${bars}${axis}</div>
   </div>
  </div></div>
  <div class="focusline" aria-live="polite"></div>
 </section>`;
}
function dateFocus(rows, first, last) {
    const label = rows.length === 1 ? dayLabel(rows[0].date) : weekText(rows);
    return `<div class="dates">${iconButton('earlier', 'left', '이전 ' + (focusWeek ? '주' : '날짜'), first)}<time>${label}</time>${iconButton('later', 'right', '다음 ' + (focusWeek ? '주' : '날짜'), last)}<strong>${isMissing(rows[0], account) ? '미집계' : fmt(total(rows, account))}</strong><span class="muted">커밋</span></div>${dayBreakdown(rows, account)}`;
}
function showCalendar(d, byWeek) {
    const rows = byWeek ? year.weeks[d.weekIndex] : [d];
    $('.focusline').innerHTML = dateFocus(rows, rows[0].dayIndex === 0, rows.at(-1) === year.days[year.days.length - 1]);
}
function setupCalendar(scroll = true) {
    const chart = $('.chart');
    const cell = $(`[data-day="${selected.date}"]`, chart);
    const bar = $(`[data-week="${selected.weekIndex}"]`, chart);
    for (const e of chart.querySelectorAll('[tabindex="0"]')) {
        e.setAttribute('tabindex', '-1');
        e.setAttribute('aria-pressed', 'false');
        e.classList.remove('here');
    }
    cell.tabIndex = bar.tabIndex = 0;
    cell.setAttribute('aria-pressed', String(!focusWeek));
    bar.setAttribute('aria-pressed', String(focusWeek));
    bar.classList.add('here');
    showCalendar(selected, focusWeek);
    if (!scroll)
        return;
    const el = $('.scroller'), left = cell.getBoundingClientRect().left - el.getBoundingClientRect().left;
    if (left < 37 || left > el.clientWidth - 24)
        el.scrollLeft += left - el.clientWidth * 0.52;
}
function chartTarget(el, commit) {
    const byWeek = el.dataset.week !== undefined;
    const d = byWeek ? year.weeks[Number(el.dataset.week)][0] : dayMap.get(el.dataset.day ?? '');
    if (!d)
        return;
    if (!commit)
        return showCalendar(d, byWeek);
    selected = d;
    focusWeek = byWeek;
    setupCalendar(false);
}
function moveBy(offset) {
    const next = focusWeek ? year.weeks[selected.weekIndex + offset]?.[0] : year.days[selected.dayIndex + offset];
    if (!next)
        return;
    selected = next;
    setupCalendar();
}
app.addEventListener('click', event => {
    if (!(event.target instanceof Element))
        return;
    const target = event.target.closest('button');
    if (!(target instanceof HTMLElement))
        return;
    const action = target.dataset.act;
    if (!action)
        return chartTarget(target, true);
    if (action === 'filter') {
        account = Number(target.dataset.account);
        render();
    }
    else if (action === 'prev' || action === 'next') {
        changeYear(year.number + (action === 'prev' ? -1 : 1));
    }
    else {
        moveBy(action === 'earlier' ? -1 : 1);
    }
    const next = action === 'filter' ? $('.choice[aria-pressed=true]') : $(`[data-act="${action}"]`);
    if (!next.hasAttribute('disabled'))
        next.focus({ preventScroll: true });
});
function previewPoint(event) {
    if (event.pointerType === 'touch')
        return;
    if (!(event.target instanceof Element))
        return;
    const target = event.target.closest('[data-day], [data-week]');
    if (!(target instanceof HTMLElement) || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)))
        return;
    if (event.type === 'pointerout')
        showCalendar(selected, focusWeek);
    else
        chartTarget(target, false);
}
app.addEventListener('pointerover', previewPoint);
app.addEventListener('pointerout', previewPoint);
app.addEventListener('change', event => {
    if (event.target instanceof HTMLSelectElement)
        changeYear(Number(event.target.value));
    $('.year select').focus({ preventScroll: true });
});
app.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey)
        return;
    if (!(event.target instanceof Element))
        return;
    const target = event.target.closest('[data-day], [data-week]');
    if (!(target instanceof HTMLElement))
        return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step)
        return;
    event.preventDefault();
    chartTarget(target, true);
    const horizontal = ['ArrowLeft', 'ArrowRight'].includes(event.key);
    moveBy(!focusWeek && horizontal ? step * 7 : step);
    $(focusWeek ? '.wbar[aria-pressed=true]' : '.cell[aria-pressed=true]').focus({ preventScroll: true });
});
$('#theme').onclick = () => appearance(document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark');
$('#about').innerHTML = icon('info');
$('#about').onclick = () => document.querySelector('dialog')?.showModal();
$('#close').innerHTML = icon('close');
$('#close').onclick = () => document.querySelector('dialog')?.close();
$('#sourceInfo').innerHTML = accountIndexes.map(i => {
    const count = years.reduce((sum, row) => sum + total(row.days, i), 0);
    return `<div class="line">${accountLabel(i)}<time>${accounts[i - 1].through}</time><b>${fmt(count)}건</b></div>`;
}).join('');
$('#asOf').textContent = endDate.replaceAll('-', '.');
$('#asOf').setAttribute('datetime', endDate);
$('.tz').textContent = '· ' + timeZone;
appearance('light');
render();
export {};
