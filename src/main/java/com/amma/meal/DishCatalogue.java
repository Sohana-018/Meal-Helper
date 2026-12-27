package com.amma.meal;

import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
public class DishCatalogue {

    private final List<CatalogueEntry> entries;
    private final Map<String, CatalogueEntry> byLowerName;

    public DishCatalogue() {
        this.entries = List.of(
                new CatalogueEntry("Tomato Pappu", "tomato dal, tomato pappu", Effort.EASY, false),
                new CatalogueEntry("Aalu Fry", "aloo fry, potato fry, aalu", Effort.EASY, false),
                new CatalogueEntry("Chikkudu Kaya", "chikkudukaya, chikkudu, broad beans, avarakkai", Effort.MEDIUM, false),
                new CatalogueEntry("Beerakaya", "ridge gourd, beerakaya curry", Effort.MEDIUM, false),
                new CatalogueEntry("Goru Chikkudu Kaya", "goru chikkudukaya, goru chikkudu", Effort.MEDIUM, false),
                new CatalogueEntry("Kakarakaya", "bitter gourd, karela, kakarakaya curry", Effort.MEDIUM, false),
                new CatalogueEntry("Tomato Curry", "tomato curry", Effort.MEDIUM, false),
                new CatalogueEntry("Cauliflower", "cauliflower curry, gobi", Effort.MEDIUM, false),
                new CatalogueEntry("Pudina Chutney", "mint chutney, pudina", Effort.EASY, false),
                new CatalogueEntry("Tomato Chutney", "tomato pachadi", Effort.EASY, false),
                new CatalogueEntry("Egg Curry", "egg", Effort.HIGH, true),
                new CatalogueEntry("Chicken Curry", "chicken", Effort.HIGH, true),
                new CatalogueEntry("Mutton Curry", "mutton, goat", Effort.HIGH, true),
                new CatalogueEntry("Soya Chunks", "soya, meal maker", Effort.EASY, false),
                new CatalogueEntry("Vankaya", "brinjal, eggplant, baingan, vankaya curry", Effort.MEDIUM, false),
                new CatalogueEntry("Bendakaya", "okra, ladies finger, bhendi, bendakaya curry", Effort.MEDIUM, false),
                new CatalogueEntry("Palakura Pappu", "palakura, spinach dal, palak dal", Effort.EASY, false),
                new CatalogueEntry("Thotakura", "amaranth, thotakura curry", Effort.MEDIUM, false),
                new CatalogueEntry("Donda Kaya", "dondakaya, ivy gourd, tindora", Effort.MEDIUM, false),
                new CatalogueEntry("Gongura Pachadi", "gongura, sorrel chutney", Effort.EASY, false),
                new CatalogueEntry("Gonguralu Pappu", "gongura pappu, gonguralu", Effort.EASY, false),
                new CatalogueEntry("Papu Charu", "dal rasam", Effort.EASY, false),
                new CatalogueEntry("Drumsticks", "munagakaya, drumstick curry", Effort.MEDIUM, false),
                new CatalogueEntry("Red Pappu", "red dal, red pappu", Effort.EASY, false),
                new CatalogueEntry("Fried Rice", "fried rice", Effort.EASY, false),
                new CatalogueEntry("Pulihora", "tamarind rice", Effort.EASY, false),
                new CatalogueEntry("Guthi Vankaya", "stuffed brinjal, gutti vankaya", Effort.HIGH, false)
        );
        this.byLowerName = this.entries.stream()
                .collect(Collectors.toUnmodifiableMap(
                        e -> e.name().toLowerCase(Locale.ROOT),
                        Function.identity()
                ));
    }

    public List<CatalogueEntry> getAll() {
        return entries;
    }

    public Optional<CatalogueEntry> findByName(String name) {
        if (name == null || name.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(byLowerName.get(name.trim().toLowerCase(Locale.ROOT)));
    }

    public MatchResult match(String rawName) {
        String trimmed = rawName == null ? "" : rawName.trim();
        if (trimmed.isEmpty()) {
            return new MatchResult("NEW", "");
        }
        String normalized = trimmed.toLowerCase(Locale.ROOT);

        // 1. Compare case-insensitively against names first
        for (CatalogueEntry entry : entries) {
            if (entry.name().toLowerCase(Locale.ROOT).equals(normalized)) {
                return new MatchResult("MATCHED", entry.name());
            }
        }

        // 2. Compare case-insensitively against aliases
        for (CatalogueEntry entry : entries) {
            if (hasAlias(entry.aliases(), normalized)) {
                return new MatchResult("MATCHED", entry.name());
            }
        }

        // 3. Closest name within edit distance 2
        String closestName = null;
        int bestDistance = 3;
        for (CatalogueEntry entry : entries) {
            String candidate = entry.name().toLowerCase(Locale.ROOT);
            int distance = levenshteinDistance(normalized, candidate);
            if (distance <= 2 && distance < bestDistance) {
                bestDistance = distance;
                closestName = entry.name();
            }
        }
        if (closestName != null) {
            return new MatchResult("SUGGESTION", closestName);
        }

        return new MatchResult("NEW", trimmed);
    }

    public boolean isChickenOrMutton(CatalogueEntry entry) {
        String name = entry.name().toLowerCase(Locale.ROOT);
        String aliases = entry.aliases().toLowerCase(Locale.ROOT);
        return name.contains("chicken") || aliases.contains("chicken")
                || name.contains("mutton") || aliases.contains("mutton");
    }

    private boolean hasAlias(String aliases, String normalized) {
        if (aliases == null || aliases.isBlank()) {
            return false;
        }
        return Arrays.stream(aliases.split(","))
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .anyMatch(normalized::equals);
    }

    private int levenshteinDistance(String a, String b) {
        int m = a.length();
        int n = b.length();
        int[][] dp = new int[m + 1][n + 1];

        for (int i = 0; i <= m; i++) {
            dp[i][0] = i;
        }
        for (int j = 0; j <= n; j++) {
            dp[0][j] = j;
        }

        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                dp[i][j] = Math.min(
                        Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1),
                        dp[i - 1][j - 1] + cost
                );
            }
        }
        return dp[m][n];
    }

    public record CatalogueEntry(String name, String aliases, Effort effort, boolean nonVeg) {
    }

    public record MatchResult(String status, String name) {
    }
}
