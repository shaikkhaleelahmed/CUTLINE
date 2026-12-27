# One champion, two jobs

**CUTLINE · Cloud9 × JetBrains · Category 2**

A coach sorts a spreadsheet by role, fixes the first red cell, and leaves a teammate with no legal pick. Can the draft tool find a repair that survives the trip through a spreadsheet?

[Watch the audit at 1:00](https://youtu.be/wYP_W1YsJGo?t=60) · [Open the broken plan](tools/review.csv) · [Reproduce the build](ENGINEERING.md)

## Two rows explain the problem

Take the deliberately broken Game 2 sheet. Vi was picked in Game 1. Rell is banned in Game 2.

| Slot | Current pick | Alternatives in the file | Legal choices |
| --- | --- | --- | --- |
| Row 18, Ember jungle | Vi | Gragas, Lee Sin | Gragas, Lee Sin |
| Row 21, Ember support | Rell | Gragas, Vi | Gragas |

Fix row 18 first with the first legal alternative and support runs out of choices. Read the two rows together and the answer is simple. Give **Lee Sin to jungle** and **Gragas to support**.

Scarcity alone is a tempting shortcut. The harder test gives three slots two alternatives each. Mid can take A or B, bot can take B or C, and support can take A or B. One valid plan requires bot to relinquish B for C. The [Java matcher](tools/SeriesAudit.java#L191-L222) can move an earlier assignment when another slot needs it. [The regression test](tools/SeriesAuditTest.java#L79-L96) makes that case executable.

## How the work was divided

I used OpenAI Codex agents to build the browser workspace, challenge the assignment engine with exhaustive comparisons, and implement an independent Java checker. The shared artifact was a CSV. This gave the interface and the checker a precise handoff. The checker receives no access to the JavaScript engine's internal state.

An agent could generate hundreds of plausible drafts. A better use for it was to build a much slower, simple reference search for small cases and compare the optimized engine against it. The engine passed 1,500 such comparisons. A separate [bridge test](tools/test-bridge.js) ties the sample plan to the browser export.

## What IntelliJ IDEA did

The Java work used **IntelliJ IDEA Community 2025.2.6.6**, build IC-252.28539.187, through its command-line interface. I ran the IDE formatter on [SeriesAudit.java](tools/SeriesAudit.java) and [SeriesAuditTest.java](tools/SeriesAuditTest.java). The IDE's bundled JetBrains Runtime 21.0.9 provided both javac and java. The compiler targeted Java 17 with every lint warning treated as an error.

The independent path then had to pass three checks.

1. Run the Java test suite. It passed 350 assertions, including 100 seeded row shuffles. A coach sorting the sheet must not change which game locked a champion.
2. Run against the file exported in the walkthrough. It verified 50 distinct legal picks. Poppy could return after a one-game ban. Only bans present in the file were checked.
3. Run against the broken sheet. It had to fail, identify the two rows and propose the compatible pair. The test applies both edits in memory and checks the repaired plan again.

The [exact commands and observed output](ENGINEERING.md#jetbrains-workflow) are available for reproduction. The separate IntelliJ inspection run logged a tooling warning, so the evidence here rests on the formatter, strict compilation and executable checks. No Junie or JetBrains Air session is claimed.

## What changed in the product

The export now carries alternatives, and the audit reports the earlier conflicting row. It proposes a set of changes for a coach to review and never rewrites the sheet. Removing Lee Sin from the example deliberately reduces repair coverage from two of two to one of two. In that case, asking for another option is the correct output.

That is the most useful lesson from the build. Let an AI suggest a fix, then make it supply a small case where the fix must refuse to guess.
