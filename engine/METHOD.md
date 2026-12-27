# How Cutline evaluates a draft

## The decision

What do we give up by spending this ban now, and when could the same threat return?

Riot's [First Stand primer](https://lolesports.com/en-US/news/fst-2025-primer) describes full Fearless Draft. Each game retires both teams' ten picks for the rest of the series. Ten ordinary bans apply only to the current game. Game 3 starts with 20 champions gone and can end the series. A Game 3 ban can therefore solve an immediate problem while leaving the same champion available in Game 4.

The workspace is a pre-match scenario planner. Coaches can explore hypothetical combinations in any order, with up to ten simultaneous standard bans and five picks per team. It does not connect to a game client, automate a turn or predict the result of a match.

## A reproducible example

The bundled dataset is a deliberately constructed teaching case. All 64 games in 16 series, the teams, and 78 ratings for 72 distinct champions are simulated. The champion names identify the choices being studied. The data says nothing about actual Cloud9 matches or real players.

In Game 3, Ember chose Poppy in 14 of 16 simulated opportunities. In Games 1 and 2 combined it chose Poppy in 0 of 32. The Game 3 Wilson interval is 64.0–96.5% at 95% confidence under an independent binomial model. Treat the interval as descriptive. Team habits, patches, conditional series progression and repeated opponents can violate independence. A small or selected sample cannot establish a causal effect.

| Ember's best independent lineup | Game 3 | Game 4 | Game 5 | Weighted score |
| --- | ---: | ---: | ---: | ---: |
| No new ban | 467 | 416 | 404 | 956.2 |
| Ban Poppy in Game 3 | 440 | 443 | 404 | 948.1 |
| Points lost | 27 | −27 | 0 | 8.1 |

The opponent can bring Jarvan IV forward and delay Poppy one game. The one-round loss of 27 points becomes 8.1 over the remaining games because the model values the next game at 70% of the current one. Northstar retains all its projected comfort in this scenario. Banning Sejuani instead costs Northstar 1.8 points and costs Ember zero. Lowering Ember's Poppy ratings to 60 changes which ban leads the shortlist. This sensitivity is intentional.

## Evidence and scoring

1. Filter the scouted team's history by patch and side, if requested. A champion contributes one opportunity per game where no earlier pick in that series removed it. A standard ban during the game still counts as an opportunity at the start of that draft. A champion selected by the other team also counts. Empty samples stay unknown. Every numerator can be audited against the underlying rows.
2. Assign one champion to each team, role and remaining game. Use integer coach ratings from 1 to 100. Zero excludes an assignment. Remove earlier picks and fix both teams' current selections. Reserve those champions for the rest of the series. Apply ordinary bans only to current-game slots.
3. Use a rectangular Hungarian assignment with a dummy column for each potentially unfilled slot. A champion has exactly one column across games and roles. A flex pick cannot cover two slots at once. The optimizer first maximizes filled positions, then current-game coverage, then weighted comfort. A complete match has at most 50 slots, each worth at most 10,000 integer units. The priority increments of 10,000,000 for a filled position and 600,000 for a current-game position dominate all lower-priority terms.
4. Score the current round at full weight. Consecutive future weights are 70%, 49%, 34% and 24%. These are explicit planning preferences, roughly a 30% discount per additional game. The model assumes future rounds happen and leaves future standard bans open. It assigns no probabilities to reaching them. Each side's standalone plan is an upper bound on its own comfort, ignoring competition for still-unclaimed champions. The joint board enforces uniqueness across both teams and maximizes their combined objective. It gives a feasible rehearsal when all slots are filled. An opponent can choose differently.
5. Try every additional game-only ban. Its cost to each side equals the baseline weighted comfort minus the new weighted comfort. Display the opponent's loss minus our loss, rounded to tenths. Break ties with the lower end of the selected game's Wilson interval, then alphabetical order. History measures tendency. The editable ratings drive the modeled cost. Neither quantity represents win probability.
6. For a shortage, start from unfilled positions and follow eligible champions back to their assigned positions. The reachable positions outnumber their distinct choices. This is a checkable Hall deficiency certificate. Resolve a shortage before comparing comfort scores among plans of different sizes.

## Local data

[data.js](data.js) exports an example object under `DEMO`. Use that format for custom data. Each pool row has a name, role and integer ratings for us and them. The five role names are Top, Jungle, Mid, Bot and Support. Each practice game has separate `us` and `them` objects keyed by role. Historical games need an ID, series, game number, five `picks` by the scouted side, five `versus` picks and all prior `locked` names. Optional fields include opponent, side, date, patch, bans and againstBans. Keep names and identifiers consistent.

With the [GRID starter](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter), authorized participants can load the matching metadata files locally. The parser reads games.csv and rosters.csv in memory. It joins finished League games and valid feed sessions by series, session and game ID. It requires five distinct champions per side and no repeated pick. Missing games or broken locks end that series' usable prefix. Team names match exactly. The importer discards player identifiers. Metadata has no ban evidence, so ban counts remain unknown. Imported games change the historical evidence. Practice ratings and planned picks remain separate inputs. Supply ratings for champions absent from the practice pool before comparing their costs.

No GRID files are bundled. Respect the [starter license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/LICENSE.md) and keep restricted data out of repositories and shared exports. The importer was tested against synthetic examples with the published columns.

## Independent checks

Run `node engine/test.js` from the project root. The test uses only built-in modules.

| Test | Coverage |
| --- | ---: |
| Demo plans replayed across both standalone views and the joint view | 795 |
| Single-game comfort assignments compared with exhaustive enumeration | 1,200 |
| Three-round discounted assignments compared with exhaustive enumeration | 300 |
| Shortage certificates verified in those single-game comparisons | 1,065 |

The 795 replays cover all five starting games and every possible single additional ban in the modeled pool. The reduced exhaustive tests allow positions to remain empty, exercise overlapping roles and check the temporary nature of bans. The suite also exercises CSV quoting, invalid sessions, partial rosters, unknown evidence, illegal locks and changed ratings. These checks test arithmetic and legal assignments. Measuring actual time saved or match outcomes requires a separate study with coaches.
