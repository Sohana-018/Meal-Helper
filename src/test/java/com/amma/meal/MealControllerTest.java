package com.amma.meal;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MealControllerTest {

    private final DishCatalogue catalogue = new DishCatalogue();
    private final MealController weekdayController = new MealController(
            catalogue,
            Clock.fixed(Instant.parse("2026-12-23T06:00:00Z"), AmmaMealHelperApplication.INDIA_ZONE)
    );
    private final MealController sundayController = new MealController(
            catalogue,
            Clock.fixed(Instant.parse("2026-12-27T06:00:00Z"), AmmaMealHelperApplication.INDIA_ZONE)
    );

    @Test
    void picksTwoDistinctDishesAndExcludesYesterdayAndToday() {
        MealController.PickRequest request = new MealController.PickRequest(
                List.of("Tomato Pappu", "Aalu Fry", "Bendakaya", "Vankaya"),
                Meal.DINNER,
                null,
                List.of("Vankaya"),
                List.of("Tomato Pappu"),
                null,
                null
        );

        MealController.PickResponse response = weekdayController.pick(request);

        assertNull(response.ask());
        assertEquals(2, response.dishes().size());
        assertTrue(response.dishes().containsAll(List.of("Aalu Fry", "Bendakaya")));
        assertTrue(response.nonVegOptions().isEmpty());
    }

    @Test
    void includesCustomDishWithMediumEffort() {
        MealController.PickRequest request = new MealController.PickRequest(
                List.of("Amma Special Fry"),
                Meal.LUNCH,
                Effort.MEDIUM,
                List.of(),
                List.of(),
                null,
                null
        );

        MealController.PickResponse response = weekdayController.pick(request);

        assertEquals(List.of("Amma Special Fry"), response.dishes());
        assertTrue(response.message().contains("Only 1"));
    }

    @Test
    void returnsEmptyMessageWhenNoDishMatchesEffort() {
        MealController.PickRequest request = new MealController.PickRequest(
                List.of("Tomato Pappu"),
                Meal.BREAKFAST,
                Effort.HIGH,
                List.of(),
                List.of(),
                null,
                null
        );

        MealController.PickResponse response = weekdayController.pick(request);

        assertTrue(response.dishes().isEmpty());
        assertEquals("Try another effort level or add a vegetable.", response.message());
    }

    @Test
    void matchSupportsExactAliasSuggestionAndNew() {
        assertEquals("MATCHED", weekdayController.match(new MealController.MatchRequest("okra")).status());
        assertEquals("Bendakaya", weekdayController.match(new MealController.MatchRequest("okra")).name());
        assertEquals("SUGGESTION", weekdayController.match(new MealController.MatchRequest("Bendakay")).status());
        assertEquals("NEW", weekdayController.match(new MealController.MatchRequest("My Custom Curry")).status());
    }

    @Test
    void sundayAsksChickenThisWeekWhenNull() {
        MealController.PickRequest request = new MealController.PickRequest(
                List.of("Tomato Pappu", "Aalu Fry", "Chicken Curry", "Mutton Curry"),
                Meal.LUNCH,
                null,
                List.of(),
                List.of(),
                null,
                null
        );

        MealController.PickResponse response = sundayController.pick(request);

        assertEquals("CHICKEN_THIS_WEEK", response.ask());
        assertTrue(response.dishes().isEmpty());
        assertTrue(response.nonVegOptions().isEmpty());
    }

    @Test
    void sundayAteChickenTrueReturnsTwoVegDishesAndNonVegOptions() {
        MealController.PickRequest request = new MealController.PickRequest(
                List.of("Tomato Pappu", "Aalu Fry", "Chicken Curry", "Mutton Curry"),
                Meal.LUNCH,
                null,
                List.of(),
                List.of(),
                true,
                null
        );

        MealController.PickResponse response = sundayController.pick(request);

        assertNull(response.ask());
        assertEquals(2, response.dishes().size());
        assertTrue(response.dishes().containsAll(List.of("Tomato Pappu", "Aalu Fry")));
        assertEquals(List.of("Chicken Curry", "Mutton Curry"), response.nonVegOptions());
    }

    @Test
    void sundayAteChickenFalseNullTodayAsksChickenToday() {
        MealController.PickRequest request = new MealController.PickRequest(
                List.of("Tomato Pappu", "Aalu Fry", "Chicken Curry", "Mutton Curry"),
                Meal.DINNER,
                null,
                List.of(),
                List.of(),
                false,
                null
        );

        MealController.PickResponse response = sundayController.pick(request);

        assertEquals("CHICKEN_TODAY", response.ask());
        assertTrue(response.dishes().isEmpty());
        assertTrue(response.nonVegOptions().isEmpty());
    }

    @Test
    void sundayHasChickenTodayTrueReturnsOnlyNonVegOptions() {
        MealController.PickRequest request = new MealController.PickRequest(
                List.of("Tomato Pappu", "Aalu Fry", "Chicken Curry", "Mutton Curry"),
                Meal.DINNER,
                null,
                List.of(),
                List.of(),
                false,
                true
        );

        MealController.PickResponse response = sundayController.pick(request);

        assertNull(response.ask());
        assertTrue(response.dishes().isEmpty());
        assertEquals(List.of("Chicken Curry", "Mutton Curry"), response.nonVegOptions());
    }
}
