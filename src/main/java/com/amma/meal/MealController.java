package com.amma.meal;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class MealController {

    private static final String EMPTY_MESSAGE = "Try another effort level or add a vegetable.";

    private final DishCatalogue catalogue;
    private final Clock clock;

    @Autowired
    public MealController(DishCatalogue catalogue) {
        this(catalogue, Clock.system(AmmaMealHelperApplication.INDIA_ZONE));
    }

    public MealController(DishCatalogue catalogue, Clock clock) {
        this.catalogue = catalogue;
        this.clock = clock;
    }

    @GetMapping("/dishes")
    public List<DishCatalogue.CatalogueEntry> getDishes() {
        return catalogue.getAll();
    }

    @PostMapping("/match")
    public DishCatalogue.MatchResult match(@RequestBody MatchRequest request) {
        String name = request == null ? "" : request.name();
        return catalogue.match(name);
    }

    @PostMapping("/pick")
    public PickResponse pick(@RequestBody PickRequest request) {
        List<String> availableNames = request.available() == null ? List.of() : request.available();
        Set<String> cookedYesterday = toLowerSet(request.cookedYesterday());
        Set<String> pickedToday = toLowerSet(request.pickedToday());

        // 1. Start from available, mapped to catalogue entries (deduplicated).
        //    Unknown names are kept as custom dishes with MEDIUM effort and nonVeg = false.
        Map<String, DishCatalogue.CatalogueEntry> availableMap = new LinkedHashMap<>();
        for (String name : availableNames) {
            if (name == null || name.isBlank()) {
                continue;
            }
            String trimmed = name.trim();
            DishCatalogue.CatalogueEntry entry = catalogue.findByName(trimmed)
                    .orElseGet(() -> new DishCatalogue.CatalogueEntry(trimmed, "", Effort.MEDIUM, false));
            availableMap.putIfAbsent(entry.name().toLowerCase(Locale.ROOT), entry);
        }

        // Remove cookedYesterday and pickedToday from available pool for non-veg options too.
        List<DishCatalogue.CatalogueEntry> availableNonVegEntries = availableMap.values().stream()
                .filter(DishCatalogue.CatalogueEntry::nonVeg)
                .filter(entry -> !isExcluded(entry, cookedYesterday, pickedToday))
                .toList();

        // 2. If effort is not null, keep only dishes with that effort.
        // 3. Remove anything in cookedYesterday.
        // 4. Remove anything in pickedToday.
        List<DishCatalogue.CatalogueEntry> remaining = availableMap.values().stream()
                .filter(entry -> request.effort() == null || entry.effort() == request.effort())
                .filter(entry -> !isExcluded(entry, cookedYesterday, pickedToday))
                .collect(Collectors.toCollection(ArrayList::new));

        // 5. Sunday rule in Asia/Kolkata for LUNCH or DINNER
        LocalDate today = LocalDate.now(clock);
        boolean isSundayMeal = today.getDayOfWeek() == DayOfWeek.SUNDAY
                && (request.meal() == Meal.LUNCH || request.meal() == Meal.DINNER);

        if (isSundayMeal) {
            List<String> nonVegOptions = availableNonVegEntries.stream()
                    .map(DishCatalogue.CatalogueEntry::name)
                    .toList();

            if (request.ateChickenThisWeek() == null) {
                return new PickResponse(
                        "CHICKEN_THIS_WEEK",
                        List.of(),
                        List.of(),
                        "Did you eat chicken earlier this week?"
                );
            }

            if (Boolean.TRUE.equals(request.ateChickenThisWeek())) {
                List<DishCatalogue.CatalogueEntry> vegOnly = remaining.stream()
                        .filter(entry -> !entry.nonVeg())
                        .collect(Collectors.toCollection(ArrayList::new));
                return chooseTwo(vegOnly, nonVegOptions);
            }

            // ateChickenThisWeek is false
            if (request.hasChickenToday() == null) {
                return new PickResponse(
                        "CHICKEN_TODAY",
                        List.of(),
                        List.of(),
                        "Do we have chicken or mutton today?"
                );
            }

            if (Boolean.TRUE.equals(request.hasChickenToday())) {
                String msg = nonVegOptions.isEmpty()
                        ? EMPTY_MESSAGE
                        : "Pick your Sunday non-veg dish.";
                return new PickResponse(null, List.of(), nonVegOptions, msg);
            }

            // hasChickenToday is false
            List<DishCatalogue.CatalogueEntry> vegOnly = remaining.stream()
                    .filter(entry -> !entry.nonVeg())
                    .collect(Collectors.toCollection(ArrayList::new));
            return chooseTwo(vegOnly, List.of());
        }

        // On every other day (or Sunday breakfast): ask is null, nonVegOptions is empty,
        // and chicken/mutton are never suggested.
        List<DishCatalogue.CatalogueEntry> regularPool = remaining.stream()
                .filter(entry -> !catalogue.isChickenOrMutton(entry))
                .collect(Collectors.toCollection(ArrayList::new));
        return chooseTwo(regularPool, List.of());
    }

    private PickResponse chooseTwo(List<DishCatalogue.CatalogueEntry> pool, List<String> nonVegOptions) {
        if (pool.isEmpty()) {
            return new PickResponse(null, List.of(), nonVegOptions, EMPTY_MESSAGE);
        }

        Collections.shuffle(pool);
        if (pool.size() == 1) {
            return new PickResponse(
                    null,
                    List.of(pool.get(0).name()),
                    nonVegOptions,
                    "Only 1 dish is left for this choice."
            );
        }

        return new PickResponse(
                null,
                List.of(pool.get(0).name(), pool.get(1).name()),
                nonVegOptions,
                "Here are 2 dishes for today."
        );
    }

    private boolean isExcluded(
            DishCatalogue.CatalogueEntry entry,
            Set<String> cookedYesterday,
            Set<String> pickedToday
    ) {
        String lower = entry.name().toLowerCase(Locale.ROOT);
        return cookedYesterday.contains(lower) || pickedToday.contains(lower);
    }

    private Set<String> toLowerSet(List<String> names) {
        if (names == null || names.isEmpty()) {
            return Set.of();
        }
        return names.stream()
                .filter(n -> n != null && !n.isBlank())
                .map(n -> n.trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
    }

    public record MatchRequest(String name) {
    }

    public record PickRequest(
            List<String> available,
            Meal meal,
            Effort effort,
            List<String> cookedYesterday,
            List<String> pickedToday,
            Boolean ateChickenThisWeek,
            Boolean hasChickenToday
    ) {
    }

    public record PickResponse(
            String ask,
            List<String> dishes,
            List<String> nonVegOptions,
            String message
    ) {
    }
}
