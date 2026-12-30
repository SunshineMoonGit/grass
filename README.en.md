# Grass

[한국어](README.md) · **English**

Combine personal and work commits on one calendar. **Your repository keeps the daily counts you already collected even if you lose access later.**

[![Recent commits and weekly totals from two fictional accounts](docs/preview.svg)](docs/preview.svg)

Grass counts commits you authored on default branches of non-fork repositories. It leaves your built-in contribution graph unchanged.

## Add Grass to your profile

| Choose your setup | Copy one complete file | What you need |
| --- | --- | --- |
| A. My public repositories | [Step 2](#2-copy-the-workflow) | Nothing to install, no personal token |
| B. Include my private repositories | [One account](docs/workflows/private.yml) | One personal token |
| C. Personal and work accounts | [Two accounts](docs/workflows/work.yml) | One token per login |
| D. Both accounts and a work organization | [Include an organization](docs/workflows/organizations.yml) | C plus an organization token |

Start with A. For two public accounts, [add a second login](#add-a-second-account) after setup. For B–D, [prepare tokens](#prepare-tokens) after step 1. C counts repositories owned directly by each login. D also scans repositories the organization owns.

### 1. Open your profile repository

If your username is `alice`, open `github.com/alice/alice`. Already have a [profile README](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)? Use that repository.

Otherwise, [create a repository](https://github.com/new) under your account. Give it **your exact username**, choose **Public**, enable **Add README**, then click **Create repository**.

### 2. Copy the workflow

In that repository, click **Add file → Create new file**. Enter this full path in the file name box.

```text
.github/workflows/grass.yml
```

For A, paste the whole block below unchanged. For B–D, paste the entire linked file from the table instead. Click **Commit changes** and save to the default branch.

> **Before you run it**, check that you are comfortable publishing your login, GitHub user ID and daily commit counts. Grass saves them in `grass/activity.json`. It does not save repository names, commit IDs, messages or tokens in the archive.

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
      - uses: SunshineMoonGit/grass@d6b517ae5dee98c46bdfcb14dffe6ee858cb5d00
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

### 3. Run it once

1. Open **Actions** in your profile repository and select **Update Grass** on the left.
2. Click **Run workflow**, keep the default branch selected, then click **Run workflow** again.
3. Wait for a green check. Open **Code → grass → recent.svg** to see your calendar.

The first run scans all available history. GitHub [schedules updates](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) for 00:17 UTC daily (09:17 in Seoul). Runs may start later. For manual updates only, remove both the `schedule:` and `- cron:` lines. Keep `grass/activity.json` so the next run can reuse your history.

### 4. Add one line to your README

Open `README.md` at the top of your profile repository. Click the pencil icon, paste this line wherever you want the calendar, then click **Commit changes**.

```md
[![Last 365 days](./grass/recent.svg)](./grass/all.svg)
```

Visit your GitHub profile. You should see the last 365 days. Click the image to open the full history.

### If something looks wrong

| What you see | What to check |
| --- | --- |
| No **Run workflow** button | Check that Actions is enabled and `.github/workflows/grass.yml` is on the [default branch](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow). |
| **Save the archive and calendars** failed | Open the failed step. If GitHub rejected the push, check `contents: write` and whether your branch rules allow the workflow to push. |
| A broken image | Check that `grass/recent.svg` exists in the same repository as your root `README.md`. Copy the line in step 4 again. |
| Different totals from GitHub | Grass counts your commits on the default branches of public, non-fork repositories you own by default. Issues, reviews and pull requests do not count separately. GitHub’s own contribution graph stays unchanged. |

## Add a second account

In `.github/workflows/grass.yml`, replace the `accounts:` line with these two lines, keeping the same indentation under `with:`. Replace `alice` and `bob` in both lines with the two GitHub usernames. Save and run **Update Grass** again.

```yaml
          accounts: alice, bob
          labels: '{"alice":"Personal Account","bob":"Work Account"}'
```

Both accounts now share one calendar. Labels change what readers see on the calendar. **The archive and filenames still identify both accounts.** Only include activity you have permission to publish.

For [private or organization repositories](#prepare-tokens), follow the token instructions below.

### Expand individual calendars

Optionally, paste this below the image from step 4. Use lowercase usernames in the file paths.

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

## Configure accounts

Action inputs map to uppercase environment variables with the `INPUT_` prefix, for example `INPUT_THEME=aqua`.

| Input | Behavior |
| --- | --- |
| `accounts` | Active GitHub logins separated by commas, spaces or newlines. Required for scanning. |
| `labels` | Optional JSON object mapping each login to its display label in the HTML and SVG calendars. |
| `owners` | Optional JSON map from login to the list of repository owners to scan. An explicit list replaces the default of the login itself. |
| `token` | Shared token used for public repositories only. Defaults to `github.token` in Actions and falls back to `GH_TOKEN` locally. |
| `tokens` | Optional JSON map from login to a read token or a nested map of repository owners and their read tokens. |
| `timezone` | IANA time zone for commit author dates. Defaults to `Asia/Seoul` for a new archive. Existing archives keep their time zone. |
| `theme` | SVG palette, `github` or `aqua`. Both respond to light and dark mode. |
| `mode` | `update` by default, `full` for a complete scan or `render` to redraw the archive offline. Locally, pass the mode after `node src/main.mjs`. |

## Prepare tokens

Use only activity you have permission to publish. Labels do not hide logins in the public archive.

| Setup | Sign in as | Resource owner | Repository secret |
| --- | --- | --- | --- |
| B, C, D | Personal login | Personal login | `GRASS_PERSONAL_TOKEN` |
| C, D | Work login | Work login | `GRASS_WORK_TOKEN` |
| D | Work login | Work organization | `GRASS_ORG_TOKEN` |

1. Sign in as the login for each row. Open the [fine-grained token form](https://github.com/settings/personal-access-tokens/new?name=Grass&contents=read). Choose a unique name, expiration and **Resource owner**.
2. Under **Repository access → Only select repositories**, select the private repositories to include. Public repositories are already readable. Set **Permissions → Repositories → Contents → Read-only**. Keep the automatic Metadata read permission. Click **Generate token**. A [pending organization token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) can only read public data until approved.
3. Return to the personal profile repository. Open **Settings → Secrets and variables → Actions → Secrets → New repository secret**. Paste the name from the table into **Name** and the token into **Secret**. Click **Add secret**. Repeat for each row. **Never paste tokens into Variables, YAML or Markdown.** The workflow’s write permission is for GitHub’s built-in token to save files in your profile repository.
4. Copy [B](docs/workflows/private.yml) as is. In [C](docs/workflows/work.yml) and [D](docs/workflows/organizations.yml) replace every `alice` and `bob` with the personal and work logins respectively. In D replace `example-org` with your organization. To keep it out of the workflow, replace the entire quoted key with `${{ toJSON(secrets.GRASS_WORK_ORG) }}` and store the organization login in that secret. To scan only the organization for Bob, remove the line containing `GRASS_WORK_TOKEN` and skip that token.
5. Return to [step 2](#2-copy-the-workflow).

## Frequently asked questions

**Did every account update?** Check the run for `Skipped accounts` and compare a known day with the account calendars. Failed accounts retain their previous data. If all fail, nothing updates. GitHub may silently omit inaccessible repositories. Check repository selection and organization approval.

**Missing older commits?** Grass rescans when the set of visible repositories changes. For older commits pushed later to an existing repository, add `mode: full` directly under `theme:` at the same indentation. Run once and remove that line after success. Keep your archive.

**How do I recover?** For authentication errors check expiry and secret names. For access issues check owner, permissions and approval. Wait for rate limits to reset. For network errors check [GitHub Status](https://www.githubstatus.com/) before retrying.

## Try it locally

Use [Node.js 24.2 or later](https://nodejs.org/api/esm.html#importmetamain). No package installation is needed. Supply a GitHub token through the `GH_TOKEN` environment variable using your normal secret manager. The default scan covers public repositories owned by each login.

```sh
git clone https://github.com/SunshineMoonGit/grass.git
cd grass
INPUT_ACCOUNTS=octocat node src/main.mjs
node src/main.mjs render
```

Open `grass/index.html` in a browser. The page includes its data and runs offline. To include more accounts, set `INPUT_ACCOUNTS` to a comma-separated list. Local output is ignored by Git in this source repository.

| File in the working directory | Contents |
| --- | --- |
| `grass/activity.json` | Time zone, lowercase logins, GitHub user IDs, last successful dates and daily counts |
| `grass/index.html` | Interactive calendar with account filters, daily counts and weekly bars |
| `grass/all.svg` | Combined calendar by year, newest first |
| `grass/recent.svg` | Animated calendar and weekly bars for the last 365 dates including today |
| `grass/user-<login>.svg` | Full history for one account |

## Explore the calendar

Choose a year and filter by account. Select a day or the weekly bar below it to see the counts by account. Use the arrow keys to move between dates. Weeks start on Monday and include only days in the selected year. On small screens, swipe horizontally to see earlier weeks.

The HTML file uses `Account 1`, `Account 2` and so on by default. To give each login a public label, pass the same mapping on every run, including offline renders. The labels stay attached to their logins when the input order changes.

```sh
INPUT_LABELS='{"alice":"Personal Account","bob":"Work Account"}' node src/main.mjs render
```

The page displays the last saved snapshot. Open the information panel to see each login's last successful scan. Rerun Grass to refresh the file. Offline rendering uses the latest checkpoint in the archive, even if you reopen it months later.

### Link from a profile

GitHub [filters scripts and iframes in Markdown](https://github.github.com/gfm/#disallowed-raw-html-extension-). Publish just `grass/index.html` at the root of a static site such as [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). You can link the profile image to the calendar using `[![Commit history](./grass/recent.svg)](https://example.github.io/history/)`. Replace the sample address with your published URL.

The HTML page contains labels, last scan dates and daily counts for all saved accounts, including retired ones. It needs no token or separate JSON file. **The filenames and activity archive still identify the accounts.** SVGs show the login when no label is set. Keep the mapping in a secret if you want to hide it from readers of a public workflow.

The workflow in step 2 saves the SVG files and archive only. To share the interactive page, publish the generated `grass/index.html` separately after each refresh. A push made with `GITHUB_TOKEN` [does not trigger a branch-based Pages build](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).

## How history is preserved

### Upgrading an existing workflow

Replace the `uses: SunshineMoonGit/grass@...` line with the one from step 2. Keep your existing inputs and archive.

- The calendar shows commit history. For failed accounts, last successful dates and recovery steps, open **Actions → Update Grass → the run → Summary**. Run summaries and logs are public in public repositories.
- When a login changes, replace it in the inputs and image links. Grass carries over history for the same GitHub user ID. Remove obsolete SVGs yourself.
- The first update and changes to the visible repository set trigger a full scan. Use `mode: full` for older commits pushed later.
- The archive adds a digest of the repository IDs per login. The digest can reveal changes in the set. Keep a backup of the original archive for rollback because older revisions reject the new fields.

### Counting rules

- A first scan reads all available history. Later runs fetch a window starting seven days before each account's last successful date, covering missed runs. Grass enumerates the selected repositories on every scan.
- Within one account, the same commit ID counts once across owners and pages. The combined view sums account counts by date. A shared commit attributed to two logins can count for both.
- For each login and date, Grass keeps the highest observed daily count. A retry cannot double the count. Deleting a commit or losing access does not lower it. This also means a later scan of a disjoint set of repositories cannot reconstruct the union of old and new commits.
- Use `full` after a late push, a history rewrite, an ownership change or restored access. A full scan can raise historical counts, never lower them.
- Remove a retired login from `accounts`, `owners` and `tokens` to stop queries while keeping its history visible. If all accounts are retired, use `render`. Removing a login from the inputs does **not** erase already published data.
- A rejected account keeps its previous checkpoint. Other accounts can still advance. If every account fails, the command fails without replacing the archive. A hard interruption may leave `grass/.update` behind. Check that no other writer is running before clearing that temporary directory.

Run `npm test` for the offline tests. See the [counting and storage contract](docs/contract.md) for edge cases.
