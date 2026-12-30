# Counting, storage and rendering

Grass counts commits on the default branches of accessible, non-fork repositories. It uses the author's local calendar date in the configured time zone. The metric is distinct from the GitHub contribution graph.

| Situation | Expected result | Unacceptable result |
| --- | --- | --- |
| First run | Read all available history. Count the same commit once per login across pages and owners. | Including another author's commits or saving repository data. |
| Daily run, missed days or retry | Read from seven days before the last success through today. Keep the largest observed count per login and day. | Double counting repeated snapshots or skipping a gap. |
| Less access, deletion or force push | Preserve previous daily highs. A full scan may raise a past count. | Silently reducing the archive. |
| Unavailable account, failed page or invalid credentials | Discard that account's entire scan. Preserve its previous checkpoint. Report partial success when other accounts succeeded. | Advancing a failed checkpoint or exposing tokens or response bodies. |
| Inactive account | Keep the account in the archive and graphs without querying it. | Erasing history when a token is retired. |
| Invalid state, changed time zone or reused login | Refuse incompatible data. | Blending unrelated records or replacing corrupt input with an empty file. |
| Date boundaries | Use the configured time zone, count leap days, and carry streaks across New Year. Include exactly 365 dates in the recent view. | Future cells or resetting streaks on January 1. |
| Rendering or write failure | Keep the previous complete state file. Offline rendering requires no credentials. | Partially written state or network access when offline. |

The API contract follows GitHub's [commit history](https://docs.github.com/en/graphql/reference/commits#commit) and [cursor pagination](https://docs.github.com/en/graphql/guides/using-pagination-in-the-graphql-api) documentation. The seven-day overlap and daily high-water mark are local archive policies.
