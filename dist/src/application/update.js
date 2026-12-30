import { checkArchive, mergeScan, scanWindow } from "../domain/activity.js";
// Only fixed guidance may cross the boundary into public Actions logs.
export class ScanFailure extends Error {
    constructor(hint) {
        super('GitHub request failed. ' + hint);
    }
}
export async function update(archive, scanners, today, full, warn) {
    const accounts = archive.accounts;
    const names = new Map(Object.entries(accounts).map(([name, entry]) => [entry.id, name]));
    const failed = [];
    for (const [name, scan] of scanners) {
        const previous = Object.hasOwn(accounts, name) ? accounts[name] : undefined;
        let result;
        try {
            result = await scan({ name, today, from: scanWindow(previous, today, full), repoSet: previous?.repoSet });
            if (previous && previous.id !== result.id)
                throw new ScanFailure('Account identity changed. Check the login.');
        }
        catch (error) {
            failed.push(name);
            const hint = error instanceof ScanFailure ? error.message : 'Incomplete scan. Check access and retry.';
            const checkpoint = previous ? 'last success ' + previous.through : 'no previous scan';
            warn(`${name} (${checkpoint}): ${hint}`);
            continue;
        }
        const old = names.get(result.id);
        const renamed = old !== undefined && old !== name;
        if (renamed && scanners.has(old)) {
            throw new ScanFailure('Duplicate account identity. Keep only the current login.');
        }
        accounts[name] = mergeScan(renamed ? accounts[old] : previous, result, today);
        if (renamed) {
            delete accounts[old];
            warn('Login changed. Update the per-account image link and remove the obsolete SVG.');
        }
        names.set(result.id, name);
    }
    if (failed.length === scanners.size)
        throw new Error('No accounts updated');
    checkArchive(archive, today);
    return failed;
}
