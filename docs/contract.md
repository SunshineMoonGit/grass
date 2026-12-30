# Counting, storage and rendering

Grass counts commits on the default branches of accessible, non-fork repositories. It uses the author's local calendar date in the configured time zone. The metric is distinct from the GitHub contribution graph.

| Situation | Expected result | Unacceptable result |
| --- | --- | --- |
| First run | Read all available history. Count the same commit once per login across pages and owners. | Including another author's commits or saving repository data. |
| One private login with separate owner tokens | Check each token's viewer. Use it only for its specified owner and subsequent pages. Count a shared commit once. | Sending a repository or page request with another owner's token. |
| A second token is rejected or resolves to another identity | Discard this login's entire scan and allow other logins to advance. | Storing a partially authorized count or updating the failed checkpoint. |
| Empty owner map, duplicate owner, invalid token or competing owner list | Reject the configuration before network access. | Falling back to a broad token or publishing credentials. |
| Daily run, missed days or retry within the same month | Read from seven days before the last success through today. Keep the largest observed count per login and day. | Double counting repeated snapshots or skipping a gap. |
| Less access, deletion or force push | Preserve previous daily highs. A full scan may raise a past count. | Silently reducing the archive. |
| Unavailable account, failed page or invalid credentials | Discard that account's entire scan. Preserve its previous checkpoint. Report partial success when other accounts succeeded. | Advancing a failed checkpoint or exposing tokens or response bodies. |
| Inactive account | Keep the account in the archive and graphs without querying it. | Erasing history when a token is retired. |
| Invalid state, changed time zone or reused login | Refuse incompatible data. | Blending unrelated records or replacing corrupt input with an empty file. |
| Date boundaries | Use the configured time zone, count leap days, and carry streaks across New Year. Include exactly 365 dates in the recent view. | Future cells or resetting streaks on January 1. |
| Rendering or write failure | Keep the previous complete state file. Offline rendering requires no credentials. | Partially written state or network access when offline. |
| HTML export in update, full and offline modes | Open one standalone calendar. Include display labels, counts, time zone and each account's last successful date. | Embedding archive login keys, GitHub IDs, credentials, repository names or remote scripts. |
| HTML display labels | Match labels by login. Number unlabeled accounts. Reject malformed input before scanning and display labels as text. | Guessing a login's role, exposing an unlabeled login or executing markup in a label. |
| Incomplete month or stale account | Stop at the last successful scan in the archive. Keep older checkpoints visible. Show zero for observed days with no commits. | Showing future days as inactivity or advancing a failed account's last success. |
| Daily cells and weekly bars | Include every account, even when there is only one or more than two. Group weeks from Monday within the selected year. | Dropping an account, counting an active day twice or charging a boundary week to two years. |
| HTML destination cannot be replaced | Preserve the archive, release staging and allow a retry. | Advancing the checkpoint without a new page. |

The API contract follows GitHub's [commit history](https://docs.github.com/en/graphql/reference/commits#commit) and [cursor pagination](https://docs.github.com/en/graphql/guides/using-pagination-in-the-graphql-api) documentation. The seven-day overlap and daily high-water mark are local archive policies.

## Refresh and coverage checks

| Condition | Required behavior | Regression check |
| --- | --- | --- |
| Legacy archive, newly visible repository or changed set | Scan all history. Publish only a digest of the sorted repository IDs. Stable sets keep the seven-day overlap within a month. | github.test.mjs, main.test.mjs |
| Set or identity changes during the second pass | Discard the account result. Never merge partial pages or tokens. | github.test.mjs |
| Renamed login or reused name | Move historical highs only for the same stable user ID. Block duplicate IDs and preserve the original on conflict. | main.test.mjs |
| [Managed users](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-iam/iam-configuration-reference/username-considerations-for-external-authentication) on GitHub.com | Accept a single underscore followed by 3–8 alphanumeric characters within the 39-character limit. | activity.test.mjs, main.test.mjs |
| Duplicate keys or owner names | Reject repeated keys in settings and archives before scanning or rendering, including escaped keys. Reject case variants of login keys and repeated owners in lists. | main.test.mjs |
| Month changed since last success in the archive time zone | Read all history for that login to recover late merges. Retry after failure. Resume incremental scans after success. | activity.test.mjs, main.test.mjs |
| Some scans failed or completion state is unavailable | Allow the save step, then fail the job via [action state](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#sending-values-to-the-pre-and-post-actions). CLI keeps its warning and successful exit. | main.test.mjs |
| First failure, partial failure, offline refresh | Keep diagnostics in Actions logs and the job summary. Per-account SVGs end on their own checkpoints. Combined calendars use the latest successful date. | main.test.mjs, render.test.mjs |
| 401, 403, 404, 429, server error, network failure, GraphQL errors including HTTP 200 | Issue fixed guidance. Never echo arbitrary response text. A silent omission by GitHub cannot be identified as an authorization error. | github.test.mjs, main.test.mjs |
| Concurrent writer, blocked output or retry | Reject a second writer. Publish the archive last. A retry regenerates outputs even if one had already been replaced. | main.test.mjs |

A repository inventory fingerprint is a change detector, not proof of access. It may reveal that a set changed or confirm a guessed set. The archive contains no raw repository IDs. A full scan still uses daily maxima rather than reconstructing a union across disjoint access periods.
