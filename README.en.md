# Grass

[한국어](README.md) · **English**

Show commits from your personal and work accounts on **one GitHub profile calendar**.

- **Keep your history.** Daily counts stay in your repository even if you lose access later.
- **Refresh daily.** GitHub Actions schedules a run at 00:17 UTC (09:17 in Seoul).
- **Explore by account.** View the last 365 days, your full history or a single account.

[![Recent calendar and weekly commits for two fictional accounts](docs/preview.svg)](docs/preview.svg)

[Quick start](#quick-start) · [Themes](#themes) · [Tokens](#tokens) · [Troubleshooting](#troubleshooting) · [Counting rules](#counting-rules) · [Reference](#reference)

## Quick start

For **public repositories**, [download the source](https://github.com/SunshineMoonGit/grass/archive/refs/heads/main.zip), unzip it and open `docs/index.html`. The Korean setup page can preview sample calendars inside a copy of the first account’s public profile README. It leaves the original untouched. Choose a theme and optional display names to generate a workflow. For manual setup, follow the steps below.

### 1. Open your profile repository

If your username is `alice`, open `github.com/alice/alice`. Already have a [profile README](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)? Use that repository.

<details>
<summary>Create a profile repository</summary>

1. [Create a repository](https://github.com/new) and select your account as **Owner**.
2. Enter your exact username as the **Repository name**.
3. Choose **Public** and enable **Add README**.
4. Click **Create repository**.

</details>

### 2. Choose your setup

Start with **A**. You need no installation or personal access token.

| Repositories to include | File to copy | Personal tokens |
| --- | --- | --- |
| **A** · Your public repositories | [Code in step 3](#3-save-the-workflow) | None |
| **B** · Include your private repositories | [One account](docs/workflows/private.yml) | 1 |
| **C** · Repositories owned by your personal and work logins | [Two accounts](docs/workflows/work.yml) | 2 |
| **D** · Both logins plus a work organization | [Include an organization](docs/workflows/organizations.yml) | 3 |

- **Two public accounts?** Start with A and [add a second login](#add-a-public-account).
- **Only the organization for work?** Use D with just two tokens, one personal and one for the organization.
- **Using B, C or D?** [Set up tokens](#tokens) before step 3.

> [!IMPORTANT]
> Public profiles expose **logins, GitHub user IDs and daily commit counts** even with custom labels.
> Only publish work activity you have permission to share. Removing a login from the settings leaves its history public.
> Actions logs are public in a public repository. Use `GRASS_WORK_ORG` in D to keep the organization name out of the workflow.

### 3. Save the workflow

In your profile repository, click **Add file → Create new file**. Paste this path into the file name box.

```text
.github/workflows/grass.yml
```

<details>
<summary><strong>A · Show the public repository workflow</strong> — copy it without changing your username.</summary>

```yaml
name: Update Grass
on:
  workflow_dispatch:
  schedule:
    - cron: '17 0 * * *'

permissions:
  contents: write

concurrency: grass-calendar

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: SunshineMoonGit/grass@c71edc9fb95d2d8f7d85dc36296a82255376fd38
        with:
          accounts: ${{ github.repository_owner }}
          timezone: Asia/Seoul
          theme: github
      - name: Save the archive and calendars
        run: |
          git add -- grass/activity.json grass/all.svg grass/recent.svg grass/user-*.svg
          if git diff --cached --quiet
          then
            exit 0
          fi
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git commit -m "chore: refresh commit calendars"
          git push
```

</details>

1. For A, paste the code above. For B, C or D, paste the entire file you selected.
2. Click **Commit changes** and save to the default branch.

### 4. Run and verify

1. Open **Actions → Update Grass**.
2. Click **Run workflow**, keep the default branch selected and click **Run workflow** again.
3. Check both places when the run finishes.

| Where to look | What to check |
| --- | --- |
| **Actions → the run → Summary** | Check account warnings. Search the run logs for `Skipped accounts` to see which logins failed. |
| **Code → grass → recent.svg** | Make sure the calendar includes the expected accounts. |

> [!NOTE]
> **If a scan fails**, Grass saves successful accounts and keeps previous data for failed accounts. Check the run summary for affected logins.
> GitHub may silently omit inaccessible repositories. Compare a day you know you committed to a private repository.

### 5. Add the calendar to your README

Open the root `README.md` in your profile repository. Click the pencil icon, paste this line and click **Commit changes**.

```md
[![Last 365 days](./grass/recent.svg)](./grass/all.svg)
```

Your profile now shows the last 365 days. Click the calendar for the full history.

## Themes

| GitHub · `github` | Aqua · `aqua` |
| --- | --- |
| [![Green squares](docs/themes/github.svg)](docs/themes/github.svg) | [![Mint squares](docs/themes/aqua.svg)](docs/themes/aqua.svg) |
| **Bloom** · `bloom` | **Constellation** · `constellation` |
| [![Flowers opening with activity](docs/themes/bloom.svg)](docs/themes/bloom.svg) | [![Stars connecting busy days](docs/themes/constellation.svg)](docs/themes/constellation.svg) |

In [step 3](#3-save-the-workflow), replace `github` in `theme: github` with the theme name. For example, `theme: bloom` draws larger flowers on busier days.

- **Scope** · The theme applies to the recent, full-history and per-account SVG calendars.
- **Motion** · Each calendar animates once on opening. With reduced motion enabled, the finished calendar appears immediately.

## Tokens

Skip this section for public accounts. Create and save one token for each applicable row.

| Setup | Sign in as | Resource owner | Secret name |
| --- | --- | --- | --- |
| B, C, D · Personal | Personal login | Personal account | `GRASS_PERSONAL_TOKEN` |
| C, D · Work | Work login | Work account | `GRASS_WORK_TOKEN` |
| D · Organization | Work login | Work organization | `GRASS_ORG_TOKEN` |

### Create a read-only token

Sign in as the login in the table and open the [fine-grained token form](https://github.com/settings/personal-access-tokens/new?name=Grass&contents=read).

1. Set **Token name** and **Expiration**.
2. Choose the **Resource owner** from the table.
3. Under **Repository access → Only select repositories**, select the private repositories to include.
4. Set **Permissions → Repositories → Contents** to **Read-only**. Keep the default **Metadata** read permission.
5. Click **Generate token** and copy the value.

A **Pending** token can only read public data until [your organization approves it](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens).

### Save the token in your profile repository

1. Return to your personal account. Open **Profile repository → Settings → Secrets and variables → Actions**.
2. Click **Secrets → New repository secret**.
3. Paste the name from the table into **Name** and the token into **Secret**. Click **Add secret**.

> [!WARNING]
> Store tokens only in **Secrets**. Never paste them into Variables, YAML or Markdown.
> The workflow uses `contents: write` for GitHub’s built-in token to save calendars in your profile repository.

### Edit the file you copied

- **[B · One account](docs/workflows/private.yml)** — use the file as is.
- **[C · Two accounts](docs/workflows/work.yml)** — replace every `alice` with your personal login and `bob` with your work login.
- **[D · Organization](docs/workflows/organizations.yml)** — follow C and replace `example-org` with your organization login.

<details>
<summary>D · Include only organization repositories for the work login</summary>

Skip `GRASS_WORK_TOKEN`. If you replaced `bob`, look for your work login instead. Delete just the line with `GRASS_WORK_TOKEN` and keep the `GRASS_ORG_TOKEN` line.

```yaml
                "bob": ${{ toJSON(secrets.GRASS_WORK_TOKEN) }},
```

</details>

<details>
<summary>D · Keep the organization name out of the workflow</summary>

1. Save the organization login in a secret named `GRASS_WORK_ORG`.
2. Replace the entire quoted key `"example-org"` with `${{ toJSON(secrets.GRASS_WORK_ORG) }}`.

</details>

[Return to step 3 to save the workflow →](#3-save-the-workflow)

## Add a public account

1. In the workflow for A, replace the `accounts:` line in `.github/workflows/grass.yml` with these two lines.
2. Replace every `alice` and `bob` with the actual logins. Match the indentation of `theme:`.
3. Save and run **Update Grass** again.

```yaml
          accounts: alice, bob
          labels: '{"alice":"Personal Account","bob":"Work Account"}'
```

`labels` changes only the displayed names. The filenames and archive still identify both accounts.

<details>
<summary>Show expandable calendars for each account</summary>

Paste this below the image in step 5. Replace `alice` and `bob` in the paths with **lowercase** logins.

```md
<details>
<summary>Personal Account</summary>

![Personal Account](./grass/user-alice.svg)

</details>

<details>
<summary>Work Account</summary>

![Work Account](./grass/user-bob.svg)

</details>
```

</details>

## Troubleshooting

| Symptom | Check first |
| --- | --- |
| No **Run workflow** button | Check that Actions is enabled and the workflow is on the [default branch](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). |
| **Save the archive and calendars** fails | Check `contents: write` and whether branch rules allow pushes. |
| Broken image | Verify `grass/recent.svg` exists in your profile repository and check the path in step 5. |
| Archive error | Check `grass/activity.json` for repeated logins or dates. Back up the file and compare it with the last known good version. |
| Authentication failure | Verify the secret name and token expiration. Replace an expired value in the same secret. |
| Permission error or missing private activity | Check owner, repository selection and organization approval. |
| Rate limit or network error | Wait for the limit to reset or check [GitHub Status](https://www.githubstatus.com/) before retrying. |

<details>
<summary>Older commits are missing or were merged late</summary>

Grass scans all history on the first refresh of each month. To check sooner, follow these steps.

1. Add `mode: full` directly below `theme:` at the same indentation.
2. Run **Update Grass** once and verify each account.
3. After success, remove the `mode: full` line. Keep `grass/activity.json`.

</details>

<details>
<summary>Why do the totals differ from GitHub?</summary>

Grass counts your commits on default branches of non-fork repositories. By default it scans public repositories you own. Issues, reviews and pull requests do not count separately. Your built-in contribution graph stays unchanged.

</details>

## Counting rules

- **First run** · Grass reads all available history. A change to the visible repository set triggers a full scan.
- **Daily refresh** · Within a month, scans start seven days before each account’s last success. A new month triggers a full scan until that account succeeds. [Scheduled runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) may start late.
- **Duplicates** · The same commit ID counts once per login. A commit attributed to two logins can count for both.
- **Retention** · Grass keeps the highest daily count per login. If it observes three commits and later sees two for the same day, it keeps three.
- **Limits** · A completely different set of repositories cannot reconstruct the union of earlier and later commits. A full scan never lowers past counts.
- **Failures** · Failed accounts keep their last successful data. Even one failed scan marks the Actions job as failed after the save step. If all accounts fail, no files change.

## Reference

<details>
<summary>Scheduling, account changes and upgrades</summary>

- **Manual runs only** · Delete the `schedule:` and `- cron:` lines.
- **Rename a login** · Replace the old name in your inputs and image paths. Grass keeps history for the same GitHub user ID. Remove obsolete SVGs yourself.
- **Retire a login** · Remove it from `accounts`, `owners` and `tokens`. If all are retired, use `render`. Existing history remains visible.
- **Upgrade** · Back up `grass/activity.json`, then replace the `uses: SunshineMoonGit/grass@...` line with the one from step 3. Older versions reject the new fields.
- **Privacy** · A digest of each account’s repository IDs can reveal changes in the set. The archive excludes repository names, commit IDs, messages and tokens. Public repository Actions logs and summaries are public.
- **Interrupted runs** · Check for another active writer before clearing a leftover `grass/.update` directory.

</details>

<details>
<summary>Inputs and defaults</summary>

Duplicate keys in the same JSON object in `labels`, `owners` or `tokens` stop the scan before network access. Keys are case-insensitive. Each owner list must also contain unique logins.

| Input | Behavior |
| --- | --- |
| `accounts` | Active GitHub logins separated by commas, spaces or newlines. Managed users such as `mona-cat_octo` are supported. |
| `labels` | Optional JSON object mapping each login to its display label in the HTML and SVG calendars. |
| `owners` | Optional JSON map from login to the list of repository owners to scan. An explicit list replaces the default of the login itself. |
| `token` | Shared token used for public repositories only. Defaults to `github.token` in Actions and falls back to `GH_TOKEN` locally. |
| `tokens` | Optional JSON map from login to a read token or a nested map of repository owners and their read tokens. |
| `timezone` | IANA time zone for commit author dates. Defaults to `Asia/Seoul` for a new archive. Existing archives keep their time zone. |
| `theme` | [SVG theme](#themes). Defaults to `github`. |
| `mode` | `update` by default, `full` for a complete scan or `render` to redraw the archive offline. Locally, pass the mode after `node dist/src/main.js`. |

</details>

<details>
<summary>Run locally and publish an interactive HTML calendar</summary>

Use [Node.js 24.2 or later](https://nodejs.org/api/esm.html#importmetamain). No package installation is needed. Supply a GitHub token through the `GH_TOKEN` environment variable using your normal secret manager. The default scan covers public repositories owned by each login.

```sh
git clone https://github.com/SunshineMoonGit/grass.git
cd grass
INPUT_ACCOUNTS=octocat node dist/src/main.js
node dist/src/main.js render
```

Open `grass/index.html` in a browser. The page includes its data and runs offline. To include more accounts, set `INPUT_ACCOUNTS` to a comma-separated list. Local output is ignored by Git in this source repository.

| File in the working directory | Contents |
| --- | --- |
| `grass/activity.json` | Time zone, lowercase logins, GitHub user IDs, last successful dates and daily counts |
| `grass/index.html` | Interactive calendar with account filters, daily counts and weekly bars |
| `grass/all.svg` | Combined calendar by year, newest first |
| `grass/recent.svg` | Animated calendar and weekly bars for the last 365 dates including today |
| `grass/user-<login>.svg` | Full history for one account |

### Explore the calendar

- **Explore** · Choose a year and account. Select a day or weekly bar to see counts by account.
- **Navigate** · Use the arrow keys or swipe horizontally on small screens.
- **Weekly totals** · Weeks start on Monday and include only days in the selected year.

The HTML file uses `Account 1`, `Account 2` and so on by default. To give each login a public label, pass the same mapping on every run, including offline renders. The labels stay attached to their logins when the input order changes.

```sh
INPUT_LABELS='{"alice":"Personal Account","bob":"Work Account"}' node dist/src/main.js render
```

The page displays the last saved snapshot. Open the information panel to see each login's last successful scan. Rerun Grass to refresh the file. Offline rendering uses the latest checkpoint in the archive, even if you reopen it months later.

### Link from a profile

GitHub [filters scripts and iframes in Markdown](https://github.github.com/gfm/#disallowed-raw-html-extension-).

1. Publish just `grass/index.html` at the root of a static site such as [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).
2. You can link the profile image to the calendar using `[![Commit history](./grass/recent.svg)](https://example.github.io/history/)`. Replace the sample address with your published URL.

The HTML page contains labels, last scan dates and daily counts for all saved accounts, including retired ones. It needs no token or separate JSON file. **The filenames and activity archive still identify the accounts.** SVGs show the login when no label is set. Keep the mapping in a secret if you want to hide it from readers of a public workflow.

The workflow in step 3 saves the SVG files and archive only. To share the interactive page, publish the generated `grass/index.html` separately after each refresh. A push made with `GITHUB_TOKEN` [does not trigger a branch-based Pages build](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).

</details>

For development, run `npm ci`, then `npm test` to compile and test. Include `dist/src` in release commits. See the [architecture guide (Korean)](docs/architecture.md) and the [counting and storage contract](docs/contract.md) for edge cases.
