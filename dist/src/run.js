import { update } from "./application/update.js";
import { withArchive } from "./adapter/archive.js";
import { scanAccount } from "./adapter/github.js";
import { accountLabels, sources } from "./adapter/inputs.js";
import { renderPage } from "./adapter/html.js";
import { render } from "./adapter/render.js";
import { parseTheme } from "./adapter/svg-theme.js";
export async function run({ cwd, env, mode = env.INPUT_MODE || 'update', now = new Date(), scan = scanAccount, warn = () => { } }) {
    if (!['update', 'full', 'render'].includes(mode))
        throw new Error('Unknown mode');
    const offline = mode === 'render';
    const labels = accountLabels(env.INPUT_LABELS);
    const theme = parseTheme(env.INPUT_THEME || 'github');
    return withArchive(cwd, env.INPUT_TIMEZONE, offline, now, async (archive, today, day, stage) => {
        const scanners = new Map();
        if (!offline) {
            for (const { name, grants } of sources(env)) {
                scanners.set(name, request => scan({ ...request, day, grants }));
            }
        }
        const failed = offline ? [] : await update(archive, scanners, today, mode === 'full', warn);
        const endDate = Object.values(archive.accounts).map(a => a.through).sort().at(-1) ?? today;
        const options = { today: endDate, theme, labels };
        stage('all.svg', render(archive.accounts, options));
        stage('recent.svg', render(archive.accounts, { ...options, recent: true }));
        for (const [name, account] of Object.entries(archive.accounts)) {
            stage(`user-${name}.svg`, render({ [name]: account }, { ...options, today: account.through }));
        }
        stage('index.html', renderPage(archive, endDate, labels));
        return failed;
    });
}
