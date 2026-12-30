import { appendFileSync } from 'node:fs';
import { ScanFailure } from "./application/update.js";
import { run } from "./run.js";
export { run };
if (import.meta.main) {
    const warnings = [];
    function warn(message) {
        console.warn('::warning::' + message);
        warnings.push('- ' + message);
    }
    try {
        const failed = await run({
            cwd: process.cwd(), env: process.env, mode: process.argv[2],
            warn,
        });
        if (process.env.GITHUB_STATE) {
            try {
                appendFileSync(process.env.GITHUB_STATE, 'complete=' + (failed.length === 0) + '\n');
            }
            catch {
                warn('Could not record update status. Check the saved files and rerun the job.');
            }
        }
        if (failed.length)
            console.warn(`::warning::Skipped accounts (previous data retained): ${failed.join(', ')}`);
    }
    catch (error) {
        console.error(error instanceof ScanFailure ? error.message
            : 'Grass could not update. Check account names, JSON inputs, Actions secrets and grass/activity.json.');
        process.exitCode = 1;
    }
    finally {
        const summary = process.env.GITHUB_STEP_SUMMARY;
        if (summary && warnings.length) {
            try {
                appendFileSync(summary, ['## Grass · Update warnings', '', ...warnings, ''].join('\n'));
            }
            catch {
                console.warn('::warning::Could not save the Grass summary. See the warnings in this step.');
            }
        }
    }
}
