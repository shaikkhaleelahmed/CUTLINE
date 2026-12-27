import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/**
 * Dependency-free checks for the spreadsheet bridge and repair suggestions.
 */
public final class SeriesAuditTest {
    private static int checks;

    private SeriesAuditTest() {
    }

    private static void check(boolean ok, String failure) {
        if (!ok) {
            throw new AssertionError(failure);
        }
        checks++;
    }

    private static SeriesAudit.Report inspect(String source, boolean strict) throws IOException {
        try (BufferedReader reader = new BufferedReader(new StringReader(source))) {
            return SeriesAudit.audit(reader, strict);
        }
    }

    private static SeriesAudit.Report expect(String csv, int count, String... markers) throws IOException {
        SeriesAudit.Report result = inspect(csv, false);
        check(result.issues() == count, result.text());
        for (String marker : markers) {
            check(result.text().contains(marker), "Missing " + marker + "\n" + result.text());
        }
        return result;
    }

    private static void malformed(String csv) throws IOException {
        try {
            inspect(csv, false);
            throw new AssertionError("Accepted malformed CSV");
        } catch (IllegalArgumentException expected) {
            check(!expected.getMessage().isBlank(), "Missing diagnostic");
        }
    }

    private static void testFiles(Path folder) throws IOException {
        String export = Files.readString(folder.resolve("plan.csv"));
        expect(export, 0, "distinct legal picks 50", "Legal return of Poppy at row 38", "G3 ban expired");
        check(inspect(export, true).issues() == 5, "Expected five incomplete ban lists");
        String review = Files.readString(folder.resolve("review.csv")).replace("\r\n", "\n");
        expect(review, 2, "locked by row 3", "bans it on row 12", "edits cover 2/2",
                "row 18 (G2 Ember Jungle) -> Lee Sin", "row 21 (G2 Ember Support) -> Gragas");
        String fixed = review.replace("Jungle,Vi,,Gragas", "Jungle,Lee Sin,,Gragas")
                .replace("Support,Rell,,Gragas", "Support,Gragas,,Gragas");
        expect(fixed, 0, "Legal return of Poppy");
        expect(fixed.replace("Jax,Rell", "Jax,Rell|vi"), 1, "already locked by row 3");
        expect(fixed.replace("Jax,Rell", "Jax,Rell|RELL"), 1, "repeats the G2 ban");
        expect(fixed.replace("Jax,Rell", "Jax,1|2|3|4|5|6|7|8|9|10|11"), 1, "at most ten");
        String strict = fixed.replace("Gnar,Poppy", "Gnar,Poppy|1|2|3|4|5|6|7|8|9")
                .replace("Jax,Rell", "Jax,Rell|1|2|3|4|5|6|7|8|9");
        check(inspect(strict, true).issues() == 0, "Legal repeated standard bans failed");
        expect(fixed.replace("Jungle,Lee Sin", "Jungle, WUKONG "), 1, "already selected at row 13");
        expect(fixed.replace("Support,Gragas", "Support,Kai\u2019Sa"), 1, "already selected at row 15");
        expect(fixed.replace("Bot,Ashe", "Bot,"), 1, "Choose a champion");
        expect(fixed.replace("2,Ember,Bot,Ashe,,", ""), 1, "Add a G2 Ember Bot row");
        expect(fixed + "\n2,Ember,Bot,Kog'Maw,,\n", 1, "Repeated slot");
        expect(fixed.replace("2,Ember", "3,Ember").replace("2,Northstar", "3,Northstar"),
                1, "Missing G2");
        expect(fixed.replace("Northstar", "\"Team, \"\"Left\"\"\""), 0);
        expect("\uFEFF" + fixed.replace("\n", "\r\n"), 0);
        expect(review.replace("Gragas|Lee Sin", "Gragas"), 2, "edits cover 1/2");

        // Three equally sized alternative pools force an augmenting path.
        String flex = fixed.replace("Mid,Akali,,", "Mid,,,A|B")
                .replace("Bot,Ashe,,", "Bot,,,B|C")
                .replace("Support,Gragas,,Gragas|Vi", "Support,,,A|B");
        expect(flex, 3, "edits cover 3/3", "Ember Bot) -> C");
        String future = fixed.replace("Top,Gnar,Poppy,", "Top,,Poppy,Rell|Ornn|Camille");
        expect(future, 1, "Northstar Top) -> Camille");

        // An audit must follow game numbers even if the spreadsheet is sorted by role.
        List<String> rows = new ArrayList<>(review.lines().toList());
        String header = rows.remove(0);
        Random random = new Random(131);
        for (int i = 0; i < 100; i++) {
            Collections.shuffle(rows, random);
            expect(header + "\n" + String.join("\n", rows), 2, "edits cover 2/2", "locked by row");
        }
        malformed("");
        malformed("game,team,role,team");
        malformed("game,team,role,champion\n1,Team,Top");
        malformed("game,team,role,champion\n1,Team,Top,\"broken");
        malformed("game,team,role,champion\n1,Team,Top,\"closed\"extra");
    }

    private static void testExitCodes(Path folder) {
        ByteArrayOutputStream capture = new ByteArrayOutputStream();
        try (PrintStream out = new PrintStream(capture, true, StandardCharsets.UTF_8)) {
            check(SeriesAudit.run(new String[]{folder.resolve("plan.csv").toString()}, out) == 0, "Valid plan");
            check(SeriesAudit.run(new String[]{folder.resolve("review.csv").toString()}, out) == 1, "Broken plan");
            check(SeriesAudit.run(new String[]{"--strict", folder.resolve("plan.csv").toString()}, out) == 1,
                    "Strict mode");
            check(SeriesAudit.run(new String[]{}, out) == 2, "Missing path");
        }
    }

    public static void main(String[] args) throws IOException {
        Path folder = Path.of(args.length == 0 ? "." : args[0]);
        testFiles(folder);
        testExitCodes(folder);
        System.out.println("PASS | " + checks + " assertions including 100 shuffled reviews");
    }
}
