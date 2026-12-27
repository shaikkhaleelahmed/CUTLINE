import java.io.BufferedReader;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * Read-only preflight for a two-team Fearless Draft rehearsal.
 * Accepts only the plan CSV. No access to match feeds or the browser is needed.
 */
public final class SeriesAudit {
    private static final List<String> ROLES = List.of("Top", "Jungle", "Mid", "Bot", "Support");
    private static final List<String> REQUIRED = List.of("game", "team", "role", "champion");

    private SeriesAudit() {
    }

    record Report(int issues, String text) {
    }

    private record Slot(int line, int game, String team, String role, String pick, List<String> pool) {
        String where() {
            return "row " + line + " (G" + game + " " + team + " " + role + ")";
        }
    }

    private record Ban(String name, int line, int game) {
    }

    private static final class Round {
        final Map<String, Slot> slots = new LinkedHashMap<>();
        final Map<String, Ban> bans = new LinkedHashMap<>();
    }

    private static final class Review {
        final Map<Integer, Round> rounds = new TreeMap<>();
        final Map<String, String> teams = new LinkedHashMap<>();
        final List<String> problems = new ArrayList<>();
        final List<String> notes = new ArrayList<>();
        final Map<String, Slot> picks = new LinkedHashMap<>();
        final List<Slot> edits = new ArrayList<>();

        void readRow(int line, Map<String, String> row) {
            String number = row.get("game");
            if (!number.matches("[1-5]")) {
                problems.add("Row " + line + " needs a game number from 1 to 5.");
                return;
            }
            int game = Integer.parseInt(number);
            Round round = rounds.computeIfAbsent(game, k -> new Round());
            for (String name : parts(row.get("bans"))) {
                Ban previous = round.bans.putIfAbsent(key(name), new Ban(name, line, game));
                if (previous != null) {
                    problems.add("Row " + line + " repeats the G" + game + " ban on " + name
                            + " from row " + previous.line + ". List each ban once.");
                }
            }
            String team = row.get("team");
            String role = ROLES.stream().filter(r -> r.equalsIgnoreCase(row.get("role"))).findFirst().orElse("");
            if (role.isEmpty() || team.isBlank()) {
                problems.add("Row " + line + " needs a team and one role from " + ROLES + ".");
                return;
            }
            teams.putIfAbsent(key(team), team);
            Slot slot = new Slot(line, game, team, role, row.get("champion"), parts(row.get("alternatives")));
            Slot previous = round.slots.putIfAbsent(key(team) + "/" + role, slot);
            if (previous != null) {
                problems.add("Repeated slot at " + slot.where() + ". Merge it with row " + previous.line + ".");
            }
        }

        Report finish(boolean strict) {
            if (teams.size() != 2) {
                problems.add("Expected two teams, found " + teams.size() + ". Check team spellings.");
            }
            int last = rounds.keySet().stream().mapToInt(Integer::intValue).max().orElse(0);
            Map<String, Ban> priorBans = new HashMap<>();
            int banCount = 0;
            for (int game = 1; game <= last; game++) {
                Round round = rounds.get(game);
                if (round == null) {
                    problems.add("Missing G" + game + ". Include all earlier games to verify locks.");
                    continue;
                }
                if (teams.size() == 2) {
                    for (Map.Entry<String, String> team : teams.entrySet()) {
                        for (String role : ROLES) {
                            if (!round.slots.containsKey(team.getKey() + "/" + role)) {
                                problems.add("Add a G" + game + " " + team.getValue() + " " + role + " row.");
                            }
                        }
                    }
                }
                int bans = round.bans.size();
                banCount += bans;
                if (bans > 10 || strict && bans != 10) {
                    problems.add("G" + game + " lists " + bans + " standard bans. "
                            + (strict ? "Record exactly ten." : "Keep at most ten."));
                }
                for (Ban ban : round.bans.values()) {
                    Slot old = picks.get(key(ban.name));
                    if (old != null) {
                        problems.add("Row " + ban.line + " spends a G" + game + " ban on " + ban.name
                                + ", already locked by " + old.where() + ". Replace the ban.");
                    }
                }
                for (Slot slot : round.slots.values()) {
                    inspect(slot, round, priorBans);
                }
                priorBans.putAll(round.bans);
            }
            List<String> lines = new ArrayList<>();
            String verdict = problems.isEmpty() ? "PASS" : "REVIEW";
            lines.add(verdict + " | games " + rounds.size() + " | distinct legal picks " + picks.size()
                    + " | recorded bans " + banCount + " | issues " + problems.size());
            for (String problem : problems) {
                lines.add("! " + problem);
            }
            if (!edits.isEmpty()) {
                suggest(lines);
            }
            for (String note : notes) {
                lines.add("  " + note);
            }
            if (banCount < rounds.size() * 10) {
                lines.add("  Only supplied bans were checked. Use --strict to require ten per game.");
            }
            return new Report(problems.size(), String.join(System.lineSeparator(), lines));
        }

        void inspect(Slot slot, Round round, Map<String, Ban> priorBans) {
            String id = key(slot.pick);
            Ban ban = round.bans.get(id);
            Slot old = picks.get(id);
            if (id.isBlank()) {
                problems.add("Choose a champion at " + slot.where() + ".");
            } else if (ban != null) {
                problems.add("Replace " + slot.pick + " at " + slot.where()
                        + ". The current game bans it on row " + ban.line + ".");
            } else if (old != null) {
                String reason = old.game == slot.game ? "already selected at " : "locked by ";
                problems.add("Replace " + slot.pick + " at " + slot.where() + ". It is " + reason + old.where() + ".");
            } else {
                picks.put(id, slot);
                Ban expired = priorBans.get(id);
                if (expired != null) {
                    notes.add("Legal return of " + slot.pick + " at " + slot.where()
                            + " after the G" + expired.game + " ban expired.");
                }
                if (!slot.pool.isEmpty() && slot.pool.stream().noneMatch(name -> key(name).equals(id))) {
                    notes.add("Review comfort for " + slot.pick + " at " + slot.where()
                            + ". It is outside this role's supplied alternatives.");
                }
                return;
            }
            edits.add(slot);
        }

        void suggest(List<String> lines) {
            // Protect valid picks in every game. A new pick must also leave
            // every later recorded ban usable. Earlier one-game bans expire.
            Map<Slot, Map<String, String>> options = new LinkedHashMap<>();
            for (Slot slot : edits) {
                Set<String> blocked = new HashSet<>(picks.keySet());
                for (Map.Entry<Integer, Round> entry : rounds.entrySet()) {
                    if (entry.getKey() >= slot.game) {
                        blocked.addAll(entry.getValue().bans.keySet());
                    }
                }
                Map<String, String> possible = new LinkedHashMap<>();
                for (String name : slot.pool) {
                    String id = key(name);
                    if (!blocked.contains(id)) {
                        possible.putIfAbsent(id, name);
                    }
                }
                options.put(slot, possible);
            }
            List<Slot> order = new ArrayList<>(edits);
            order.sort(Comparator.comparingInt(slot -> options.get(slot).size()));
            Map<String, Slot> owners = new HashMap<>();
            for (Slot slot : order) {
                assign(slot, options, owners, new HashSet<>());
            }
            Map<Slot, String> chosen = new HashMap<>();
            owners.forEach((id, slot) -> chosen.put(slot, options.get(slot).get(id)));
            lines.add("Proposed edits cover " + chosen.size() + "/" + edits.size()
                    + " problem slots. Apply together and rerun. No file was changed.");
            for (Slot slot : edits) {
                String name = chosen.get(slot);
                lines.add("  " + slot.where() + " -> "
                        + (name == null ? "add another legal alternative for this role" : name));
            }
        }
    }

    // Augmenting paths preserve scarce flex picks. Each champion can repair
    // only one slot across both teams and all games.
    private static boolean assign(Slot slot, Map<Slot, Map<String, String>> options,
                                  Map<String, Slot> owners, Set<String> visited) {
        for (String id : options.get(slot).keySet()) {
            if (visited.add(id)) {
                Slot old = owners.get(id);
                if (old == null || assign(old, options, owners, visited)) {
                    owners.put(id, slot);
                    return true;
                }
            }
        }
        return false;
    }

    private static String key(String name) {
        return Normalizer.normalize(name, Normalizer.Form.NFKC)
                .replace('\u2019', '\'').strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static List<String> parts(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        List<String> names = new ArrayList<>();
        for (String part : text.split("\\|")) {
            if (!part.isBlank()) {
                names.add(part.strip());
            }
        }
        return names;
    }

    private static List<String> fields(String line, int number) {
        List<String> values = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;
        boolean closed = false;
        for (int i = 0; i <= line.length(); i++) {
            char c = i < line.length() ? line.charAt(i) : ',';
            if (Character.isISOControl(c)) {
                throw new IllegalArgumentException("Control character on row " + number + ".");
            }
            if (quoted) {
                if (c != '"') {
                    cell.append(c);
                } else if (i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    cell.append('"');
                    i++;
                } else {
                    quoted = false;
                    closed = true;
                }
            } else if (c == ',') {
                values.add(cell.toString().strip());
                cell.setLength(0);
                closed = false;
            } else if (c == '"' && !closed && cell.isEmpty()) {
                quoted = true;
            } else if (c == '"' || closed) {
                throw new IllegalArgumentException("Invalid quoting on row " + number + ".");
            } else {
                cell.append(c);
            }
        }
        if (quoted) {
            throw new IllegalArgumentException("Unclosed quote on row " + number + ". Keep one pick per line.");
        }
        return values;
    }

    static Report audit(BufferedReader reader, boolean strict) throws IOException {
        String header = reader.readLine();
        if (header == null) {
            throw new IllegalArgumentException("The plan is empty.");
        }
        List<String> columns = fields(header.replaceFirst("^\uFEFF", ""), 1);
        columns.replaceAll(SeriesAudit::key);
        if (!columns.containsAll(REQUIRED) || columns.size() != new HashSet<>(columns).size()) {
            throw new IllegalArgumentException("Use unique headers including " + REQUIRED + ".");
        }
        Review review = new Review();
        int line = 1;
        String record;
        while ((record = reader.readLine()) != null) {
            line++;
            if (record.isBlank()) {
                continue;
            }
            List<String> values = fields(record, line);
            if (values.size() != columns.size()) {
                throw new IllegalArgumentException("Wrong number of columns on row " + line + ".");
            }
            Map<String, String> row = new HashMap<>();
            for (int i = 0; i < values.size(); i++) {
                row.put(columns.get(i), values.get(i));
            }
            review.readRow(line, row);
        }
        return review.finish(strict);
    }

    static int run(String[] args, PrintStream output) {
        boolean strict = args.length == 2 && args[0].equals("--strict");
        if (!strict && (args.length != 1 || args[0].startsWith("--"))) {
            output.println("Usage: java SeriesAudit.java [--strict] plan.csv");
            return 2;
        }
        try (BufferedReader reader = Files.newBufferedReader(Path.of(args[args.length - 1]), StandardCharsets.UTF_8)) {
            Report report = audit(reader, strict);
            output.println(report.text());
            return report.issues() == 0 ? 0 : 1;
        } catch (IOException | IllegalArgumentException ex) {
            output.println("Cannot read draft plan. " + ex.getMessage());
            return 2;
        }
    }

    public static void main(String[] args) {
        System.exit(run(args, System.out));
    }
}
