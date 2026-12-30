import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { calendar, checkArchive, record } from "../domain/activity.js";
import { parseUniqueJson } from "./inputs.js";
function loadArchive(path, zone, offline) {
    const file = lstatSync(path, { throwIfNoEntry: false });
    if (!file) {
        if (offline)
            throw new Error('No archive to render');
        return { version: 1, timeZone: zone || 'Asia/Seoul', accounts: {} };
    }
    if (!file.isFile())
        throw new Error('Expected a regular file');
    return parseUniqueJson(readFileSync(path, 'utf8'));
}
export async function withArchive(cwd, zone, offline, now, generate) {
    const dir = join(cwd, 'grass');
    mkdirSync(dir, { recursive: true });
    if (!lstatSync(dir).isDirectory())
        throw new Error('Expected an output directory');
    const staging = join(dir, '.update');
    mkdirSync(staging, { mode: 0o700 });
    try {
        const archive = loadArchive(join(dir, 'activity.json'), zone, offline);
        if (!record(archive) || typeof archive.timeZone !== 'string')
            throw new Error('Invalid archive');
        if (zone && archive.timeZone !== zone)
            throw new Error('Archive time zone changed');
        const day = calendar(archive.timeZone);
        const today = day(now);
        checkArchive(archive, today);
        const files = [];
        function stage(name, data) {
            writeFileSync(join(staging, name), data, { flag: 'wx' });
            files.push(name);
        }
        const failed = await generate(archive, today, day, stage);
        // 마지막에 기록을 교체해야 중간 실패 시 이전 체크포인트에서 재시도할 수 있다.
        if (!offline)
            stage('activity.json', JSON.stringify(archive, null, 2) + '\n');
        for (const file of files)
            renameSync(join(staging, file), join(dir, file));
        return failed;
    }
    finally {
        rmSync(staging, { recursive: true, force: true });
    }
}
