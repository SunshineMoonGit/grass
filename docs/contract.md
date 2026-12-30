# Counting, storage and rendering

Grass counts commits on the default branches of accessible, non-fork repositories. It uses the author's local calendar date in the configured time zone. The metric is distinct from the GitHub contribution graph.

| Situation | Expected result | Unacceptable result |
| --- | --- | --- |
| First run | Read all available history. Count the same commit once per login across pages and owners. | Including another author's commits or saving repository data. |
| One private login with separate owner tokens | Check each token's viewer. Use it only for its specified owner and subsequent pages. Count a shared commit once. | Sending a repository or page request with another owner's token. |
| A second token is rejected or resolves to another identity | Discard this login's entire scan and allow other logins to advance. | Storing a partially authorized count or updating the failed checkpoint. |
| Empty owner map, duplicate owner, invalid token or competing owner list | Reject the configuration before network access. | Falling back to a broad token or publishing credentials. |
| Daily run, missed days or retry | Read from seven days before the last success through today. Keep the largest observed count per login and day. | Double counting repeated snapshots or skipping a gap. |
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
