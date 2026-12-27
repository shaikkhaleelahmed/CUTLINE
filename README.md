# CUTLINE

**A pre-match Fearless Draft planner for League of Legends coaching staff.** [Category 2 · Macro Scouting & Draft Management](https://cloud9.devpost.com/details/submission-specifics)

Would you spend a ban on Poppy if the opponent could bring her back next game?

Across 16 practice series, Ember picked Poppy in **14 of 16 eligible Game 3s**. A ban costs Ember 27 comfort points immediately. But Jarvan IV can cover jungle now, and Poppy can return in Game 4. The modeled cost across the remaining series falls to **8.1 points**. Northstar gives up zero.

Every match, team and rating in this example is synthetic. The points describe a coach's preferences. They do not predict wins.

## Try the decision

Open [index.html](index.html) in a modern browser. The app runs locally without a build, account or server. Reloading restores the demo.

1. In **Ban lab**, start on **G3**. Open **20 locked** to see both teams' earlier picks. Select **View evidence** to inspect the 16 drafts behind Poppy's 87.5% pick rate.
2. Choose **Compare with Sejuani**. Banning Sejuani would cost Northstar 1.8 points while leaving Ember's best score intact.
3. Select **Ban Poppy**. In **Draft board**, check Ember's jungle replacement. Open **Series plan** to see all 30 remaining positions and Poppy's return in G4.
4. In **Match brief**, edit the staff notes and save the text. **Audit CSV** exports the underlying lineups and alternatives separately for spreadsheet review.

**Challenge the result.** Reload, open **Data → Edit ratings**, set all three Ember ratings for Poppy to 60 and save. Rell takes first place. The match history stays at 14 of 16. A coach can dispute an assumption without rewriting the evidence.

## Why the ranking changes

Under [full Fearless Draft](https://lolesports.com/en-US/news/fst-2025-primer), each team's picks retire for both teams. Standard bans expire after one game. By Game 3, twenty champions are already unavailable. CUTLINE compares each of the remaining 52 candidates in the practice pool against the same baseline.

| Game 3 candidate | Ember picks when unlocked | Ember cost | Northstar cost | Net edge |
| --- | ---: | ---: | ---: | ---: |
| Poppy | 14/16 | 8.1 | 0 | +8.1 |
| Rell | 6/13 | 2.1 | 0 | +2.1 |
| Jax | 5/12 | 2.1 | 0 | +2.1 |
| Sejuani | 0/14 | 0 | 1.8 | −1.8 |

For each candidate, the engine finds each team's best remaining lineup with and without that ban. **Net edge equals the opponent's loss minus our loss.** Current comfort counts at full weight, then 70% and 49% for the next two games. For Poppy, Ember loses 27 now but recovers 27 next game. That leaves 27 − 0.70 × 27 = 8.1.

The historical sample includes games where a champion was available before standard bans. Patch and side filters change that sample. To break a tie, CUTLINE compares the lower ends of the 95% Wilson intervals for pick rate. Rell's 23.2% beats Jax's 19.3%. Alphabetical order settles any remaining ties.

The two teams' individual best plans may compete for the same pick. **Draft board** resolves that conflict by assigning each champion to at most one role across both teams and all remaining games. It prioritizes filled positions, then current coverage, then weighted comfort. Future rounds assume no additional bans. Staff still need to assess matchups, pick order and tournament rules. [Read the full method and data contract](engine/METHOD.md).

## Bring a practice plan

Use **Data → Demo template** to start a custom JSON dataset. Authorized users can also load the [GRID starter](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) games and rosters CSVs locally. This replaces scouting history while retaining the practice ratings and series. The metadata does not provide historical bans. No GRID records are bundled. Protect your exported team strategy and respect the data license.

## Verify the work

Run these independent checks from the project folder. Node.js runs the engine tests. JDK 17 runs the optional spreadsheet audit.

~~~sh
node engine/test.js
node tools/test-bridge.js
java tools/SeriesAudit.java tools/plan.csv
~~~

The tests replay 795 plans and compare 1,500 small optimization problems against exhaustive searches. The [Java audit](tools/README.md) also includes a deliberately broken sheet. It locates a reused pick and a banned selection, then proposes two compatible replacements by row. Its test suite includes 100 shuffled copies of the sheet.

## Attribution

The interface uses original geometric symbols. Champion names identify draft options. Cutline is an independent project. Riot Games owns its trademarks. The [required Riot notice](https://developer.riotgames.com/policies/general) appears in **How scoring works → Attribution** in the app.


[JetBrains workflow, test output and independent real-series check](ENGINEERING.md) · [MIT license for original code](LICENSE)
