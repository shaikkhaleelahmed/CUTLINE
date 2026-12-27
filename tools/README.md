# Series preflight

When someone edits a rehearsal plan in a spreadsheet, a legal fifth game can become impossible because a flex pick moved to an earlier round. Run this read-only check before sharing the revised sheet. It needs JDK 17 or newer. It reads only the named local file.

## Check a plan

1. Use the CSV export in Cutline's **Match brief**. Edit the picks or add known game bans in a spreadsheet. Save the file as UTF-8 CSV.
2. From the project root, run the following command, replacing the path with your actual file.

~~~sh
java tools/SeriesAudit.java cutline-series.csv
~~~

3. Review the printed row numbers, which count the header as row 1. Resolve duplicate slots and erroneous bans first. Apply proposed pick changes together, then run the check again. The utility never changes your file.

For a completed series where all ten standard bans should be recorded in each game, use the optional strict check.

~~~sh
java tools/SeriesAudit.java --strict cutline-series.csv
~~~

The normal check permits an unfinished ban list because future rounds in a rehearsal have unknown bans. It still checks every supplied ban. The strict check requires ten distinct bans in every included game.

## Two sample plans

~~~sh
java tools/SeriesAudit.java tools/plan.csv
java tools/SeriesAudit.java tools/review.csv
~~~

The first file is the synthetic Game 3 Poppy-ban scenario exported by Cutline. All 50 picks are unique. Poppy is available in Game 4 at row 38 because her Game 3 ban has expired.

The second command intentionally reports issues and exits with code 1.

| Row | Problem | Proposed change |
| --- | --- | --- |
| 18 | Ember picks Vi in Game 2 after Northstar picked her at row 3. | Replace Vi with Lee Sin. |
| 21 | Ember selects Rell after the Game 2 ban recorded at row 12. | Replace Rell with Gragas. |

Both slots could use Gragas. Taking him for jungle leaves support without a legal fallback. The checker finds a pair of edits that works together. The tests apply both substitutions in memory and verify the repaired plan.

## File contract

Use one physical line per pick, with a header row. Reordering rows or columns is fine. Quote CSV fields containing commas and double each embedded quote. Blank lines are ignored.

| Column | Meaning |
| --- | --- |
| game | Integer from 1 through 5. Include each game up to the final game being checked. |
| team | One of two consistent squad names. |
| role | Top, Jungle, Mid, Bot or Support. Each squad needs one of every role per game. |
| champion | The pick. Leave blank to request a replacement for a missing selection. |
| bans | Optional. Separate names with a vertical bar. Enter each standard ban once on any row of its game. Do not copy prior Fearless locks here. |
| alternatives | Optional. Separate the team's acceptable replacements for this role with a vertical bar, preferred names first. |

The export includes the practice lineups and eligible role pools. It omits scouting history, player records and historical pick rates. Treat the exported role pools as team strategy.

Champion comparisons normalize Unicode, case, spaces and curly apostrophes. The program checks repeated picks within and across games, earlier locks spent as bans, duplicate bans, holes, mismatched teams and duplicate positions. It also flags selections outside a supplied role pool for review.

Replacement suggestions keep all currently legal picks fixed. They exclude bans from the proposed round onward, so a repair cannot invalidate a later recorded ban. An augmenting-path matching algorithm covers as many problem slots as possible using distinct names from their alternative lists. List order guides its search. It does not optimize tactics or roster comfort. A partial repair indicates that additional alternatives or other changes are needed.

This checks the recorded lineups and bans under [full Fearless Draft](https://lolesports.com/en-US/news/fst-2025-primer). The sheet lacks pick order and the ownership of standard bans. Staff still need to verify these, patch legality, player assignment and tournament-specific exceptions. Exit codes are 0 for a valid recorded plan, 1 for review and 2 for an unreadable file or invalid command.

## Run the independent tests

From the project root, compile the two sources and run the test harness.

~~~sh
javac --release 17 -encoding UTF-8 -Xlint:all -Werror -d tools/.checks tools/SeriesAudit.java tools/SeriesAuditTest.java
java -cp tools/.checks SeriesAuditTest tools
node tools/test-bridge.js
~~~

The Java tests include malformed rows, missing picks, Unicode spellings, simultaneous replacement conflicts, future bans, mode-specific behavior and 100 reproducibly shuffled copies of the review. The optional Node test checks the browser engine's CSV output against the sample file and verifies escaping and separation of historical records.
