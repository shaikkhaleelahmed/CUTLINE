# Audit and development record

## JetBrains workflow

I used the command-line interface of IntelliJ IDEA Community 2025.2.6.6, build IC-252.28539.187 on Windows, on the Java code that checks the CSV export. The IDE [formatted](https://www.jetbrains.com/help/idea/command-line-formatter.html) both SeriesAudit.java and SeriesAuditTest.java. Its bundled JetBrains Runtime 21.0.9 compiled both files against the Java 17 API with all lint checks and warnings treated as errors. The same runtime executed the regression suite, the intentionally invalid plan and the actual app export. The browser client uses plain HTML, CSS and JavaScript.

Reproduce from the project root in PowerShell with IDEA set to the extracted IntelliJ installation directory. Close other instances before formatting. The formatter changes source layout.

~~~powershell
& "$env:IDEA\bin\idea64.exe" format -allowDefaults -m '*.java' tools
& "$env:IDEA\jbr\bin\javac.exe" -Xlint:all -Werror --release 17 -encoding UTF-8 -d build tools/SeriesAudit.java tools/SeriesAuditTest.java
& "$env:IDEA\jbr\bin\java.exe" -cp build SeriesAuditTest tools
& "$env:IDEA\jbr\bin\java.exe" -cp build SeriesAudit tools/plan.csv
& "$env:IDEA\jbr\bin\java.exe" -cp build SeriesAudit tools/review.csv
~~~

The last command intentionally exits 1. The browser supplies the alternative pools. The Java checker independently validates duplicates and bans, then searches for a compatible group of repairs. It cannot validate whether a coach's ratings are sensible. The ordinary mode only evaluates supplied bans.

## Selected observed output

~~~
IntelliJ IDEA 2025.2.6.6, build IC-252.28539.187 Formatter
2 file(s) scanned.
2 file(s) formatted.
PASS | 350 assertions including 100 shuffled reviews
PASS | games 5 | distinct legal picks 50 | recorded bans 1 | issues 0
REVIEW | games 2 | distinct legal picks 18 | recorded bans 2 | issues 2
~~~

## Independent real-series check

In a separate legality exercise I used the published draft lists for the 2025 First Stand final. [Game 1](https://www.youtube.com/watch?v=K04jGtSPeEk) · [Game 2](https://www.youtube.com/watch?v=SDxALth51LY) · [Game 3](https://www.youtube.com/watch?v=av0kDQ7-ofs) · [Game 4](https://www.youtube.com/watch?v=ETH4A5-XKpQ).

Give each of the 40 distinct picks equal eligibility in all five roles to isolate the lock rule. Feed each game its actual picks and all earlier games. The engine accepted all 40. For each slot in each game, replace the champion in turn with each earlier pick, each other current pick or a deliberately banned copy of itself. The engine rejected 300 same-team reuses, 300 opponent reuses, 360 within-game duplicates and 40 artificial ban violations. The starter practice pool covers only 34 of the 40 observed champion-role pairs. This check says nothing about win probability. No match records, video or GRID data are bundled.

AI tools helped design and implement the app, challenge the model with alternate inputs, write tests and prepare the walkthrough. The design separates a coach's subjective scores, observable historical counts and hard legality checks so each can be challenged on its own.
