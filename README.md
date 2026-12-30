# Grass

Turn commits from several GitHub accounts into one calendar for your README. Keep a daily archive in your own repository, show each login separately, and redraw the graphs offline.

![Example calendar generated from two fictional activity histories](docs/preview.svg)

Grass counts commits authored on the default branches of accessible, non-fork repositories. Your built-in GitHub contribution graph stays unchanged. Issues, reviews and pull requests do not count separately.

## Try it locally

Use [Node.js 24.2 or later](https://nodejs.org/api/esm.html#importmetamain). No package installation is needed. Supply a GitHub token through the `GH_TOKEN` environment variable using your normal secret manager. The default scan covers public repositories owned by each login.

```sh
git clone https://github.com/SunshineMoonGit/grass.git
cd grass
INPUT_ACCOUNTS=octocat node src/main.mjs
node src/main.mjs render
```

Open `grass/recent.svg`. To include more accounts, set `INPUT_ACCOUNTS` to a comma-separated list. Local output is ignored by Git in this source repository.

| File in the working directory | Contents |
| --- | --- |
| `grass/activity.json` | Time zone, lowercase logins, GitHub user IDs, last successful dates and daily counts |
| `grass/all.svg` | Combined calendar by year, newest first |
| `grass/recent.svg` | Combined calendar for the last 365 dates including today |
| `grass/user-<login>.svg` | Full history for one account |

## Use it in your profile

**Check what you are publishing.** In a public repository, anyone can see which accounts belong together, the dates you worked and your daily counts. The archive and images contain no repository names, commit IDs, messages or tokens. Use only activity you have permission to share.

1. In your own profile repository, save the following example as `.github/workflows/grass.yml`. Replace `octocat` with your logins. The example commits generated files only. The action itself never runs Git.
2. Run the workflow manually once and review the files. The optional schedule requests a daily update at 00:17 UTC. Remove the `schedule` block for manual runs only.
3. Embed the image with `![Commit history](./grass/recent.svg)` in your profile README. Link to `./grass/all.svg` or individual calendars for more detail.

```yaml
name: Refresh commit calendars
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
      - uses: SunshineMoonGit/grass@9f92ffd148b8b3e16f8b3abc44a960d749993206
        with:
          accounts: octocat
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

The final step needs permission to push to the selected branch. Follow your repository's branch rules. [Scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) run on the default branch and can be delayed. Keep `grass/activity.json` between runs.

## Configure accounts

Action inputs map to uppercase environment variables with the `INPUT_` prefix, for example `INPUT_THEME=aqua`.

| Input | Behavior |
| --- | --- |
| `accounts` | Active GitHub logins separated by commas, spaces or newlines. Required for scanning. |
| `owners` | Optional JSON map from login to the list of repository owners to scan. An explicit list replaces the default of the login itself. |
| `token` | Shared token used for public repositories only. Defaults to `github.token` in Actions and falls back to `GH_TOKEN` locally. |
| `tokens` | Optional JSON map from login to a read token or a nested map of repository owners and their read tokens. |
| `timezone` | IANA time zone for commit author dates. Defaults to `Asia/Seoul` for a new archive. Existing archives keep their time zone. |
| `theme` | `github` or `aqua`. Both respond to light and dark mode. |
| `mode` | `update` by default, `full` for a complete scan or `render` to redraw the archive offline. Locally, pass the mode after `node src/main.mjs`. |

### Include an organization or private repositories

For example, Alice wants to count public commits under her own login and Bob wants to include private commits under an organization. Replace the `with` block above with the following, using real logins and an authorized [Actions secret](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).

```yaml
with:
  accounts: alice, bob
  owners: '{"bob":["example-org"]}'
  tokens: |
    {"bob": ${{ toJSON(secrets.BOB_READ_TOKEN) }}}
```

The [built-in token](https://docs.github.com/en/actions/concepts/security/github_token) is scoped to the workflow's repository. For other private repositories, use the narrowest authorized read access. Grass checks the token owner's login before a private scan. If an organization's name is sensitive, keep `owners` in a secret as well. Use [pinned actions](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions) in a trusted workflow. Never put token values in Git or a pull request.

### One login, several owners

Bob may write commits in both his own private repositories and an organization's repositories. A [fine-grained token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) targets one resource owner. Bob can supply a separate read token for each owner while keeping a single calendar. Store the tokens as separate secrets. Only grant read access to repositories you are permitted to include.

```yaml
with:
  accounts: alice, bob
  tokens: |
    {
      "alice": ${{ toJSON(secrets.ALICE_READ_TOKEN) }},
      "bob": {
        "bob": ${{ toJSON(secrets.BOB_READ_TOKEN) }},
        "example-org": ${{ toJSON(secrets.BOB_ORG_READ_TOKEN) }}
      }
    }
```

The nested keys specify the owners, so omit `owners` for Bob. Both of Bob's tokens must belong to his login. A failed request for either owner keeps Bob's previous counts and checkpoint. Alice can still update. A missing secret or malformed configuration stops the run before any requests.

## How history is preserved

- A first scan reads all available history. Later runs fetch a window starting seven days before each account's last successful date, covering missed runs. Grass enumerates the selected repositories on every scan.
- Within one account, the same commit ID counts once across owners and pages. The combined view sums account counts by date. A shared commit attributed to two logins can count for both.
- For each login and date, Grass keeps the highest observed daily count. A retry cannot double the count. Deleting a commit or losing access does not lower it. This also means a later scan of a disjoint set of repositories cannot reconstruct the union of old and new commits.
- Use `full` after a late push, a history rewrite, an ownership change or restored access. A full scan can raise historical counts, never lower them.
- Remove a retired login from `accounts`, `owners` and `tokens` to stop queries while keeping its history visible. If all accounts are retired, use `render`. Removing a login from the inputs does **not** erase already published data.
- A rejected account keeps its previous checkpoint. Other accounts can still advance. If every account fails, the command fails without replacing the archive. A hard interruption may leave `grass/.update` behind. Check that no other writer is running before clearing that temporary directory.

Run `npm test` for the offline tests. See the [counting and storage contract](docs/contract.md) for edge cases.
