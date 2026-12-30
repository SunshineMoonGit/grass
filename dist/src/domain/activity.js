export function login(value) {
    if (typeof value !== 'string' || value.length > 39 || !/^[a-z0-9]+(?:-[a-z0-9]+)*(?:_[a-z0-9]{3,8})?$/i.test(value)) {
        throw new Error('Invalid GitHub login');
    }
    return value.toLowerCase();
}
export function calendar(timeZone) {
    const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone });
    return (timestamp) => formatter.format(new Date(timestamp));
}
export function shiftDay(day, offset) {
    const date = new Date(day);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
}
export function scanWindow(previous, today, full = false) {
    // Late merges can have author dates older than the daily overlap.
    if (!previous || full || previous.through.slice(0, 7) !== today.slice(0, 7))
        return null;
    return shiftDay(previous.through, -7);
}
export function mergeScan(previous, { id, days, repoSet }, through) {
    if (previous && previous.id !== id)
        throw new Error('Account identity changed');
    const merged = { ...previous?.days };
    for (const [date, count] of Object.entries(days)) {
        // 권한이 줄어도 이전에 확인한 기록은 보존한다.
        merged[date] = Math.max(merged[date] ?? 0, count);
    }
    return { id, through, days: merged, ...(repoSet && { repoSet }) };
}
export function totals(accounts) {
    const combined = {};
    for (const { days } of accounts) {
        for (const [date, count] of Object.entries(days)) {
            combined[date] = (combined[date] ?? 0) + count;
        }
    }
    return combined;
}
export function record(value, keys) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        && (!keys || (Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k))));
}
function validDay(day, through) {
    return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
        && day >= '1970-01-01' && day <= through && shiftDay(day, 0) === day;
}
export function checkArchive(archive, today) {
    if (!record(archive, ['version', 'timeZone', 'accounts']) || archive.version !== 1
        || typeof archive.timeZone !== 'string' || !record(archive.accounts)) {
        throw new Error('Invalid activity archive');
    }
    calendar(archive.timeZone);
    const ids = new Set();
    for (const [name, entry] of Object.entries(archive.accounts)) {
        const fields = ['id', 'through', 'days'];
        if (record(entry) && entry.repoSet !== undefined) {
            if (typeof entry.repoSet !== 'string' || !/^[0-9a-f]{64}$/.test(entry.repoSet)) {
                throw new Error('Invalid repository set');
            }
            fields.push('repoSet');
        }
        if (login(name) !== name || !record(entry, fields)
            || typeof entry.id !== 'string' || !entry.id || !validDay(entry.through, today) || !record(entry.days)) {
            throw new Error('Invalid account in archive');
        }
        if (ids.has(entry.id))
            throw new Error('Duplicate account identity in archive');
        ids.add(entry.id);
        for (const [day, count] of Object.entries(entry.days)) {
            if (!validDay(day, entry.through) || typeof count !== 'number' || !Number.isSafeInteger(count) || count <= 0) {
                throw new Error('Invalid date or count in archive');
            }
        }
    }
}
// Each scan sees overlapping pages and owners. Keep IDs only for the duration of that scan.
export function dailyCommits(from, today) {
    const seen = new Set();
    const days = {};
    function count(id, date) {
        if ((from && date < from) || date > today || seen.has(id))
            return;
        seen.add(id);
        days[date] = (days[date] ?? 0) + 1;
    }
    return { days, count };
}
export function rangeStats(days, start, end) {
    const dates = Object.keys(days).filter(day => day >= start && day <= end).sort();
    let total = 0;
    let streak = 0;
    let longest = 0;
    let next;
    for (const day of dates) {
        total += days[day];
        streak = day === next ? streak + 1 : 1;
        longest = Math.max(longest, streak);
        next = shiftDay(day, 1);
    }
    return { total, active: dates.length, longest };
}
