package com.amma.meal;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MealControllerTest {

    private final DishCatalogue catalogue = new DishCatalogue();
    private final MealController controller = new MealController(catalogue);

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

        MealController.PickResponse response = controller.pick(request);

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
                true,
                false
        );

        MealController.PickResponse response = controller.pick(request);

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

        MealController.PickResponse response = controller.pick(request);

        assertTrue(response.dishes().isEmpty());
        assertEquals("Try another effort level or add a vegetable.", response.message());
    }

    @Test
    void matchSupportsExactAliasSuggestionAndNew() {
        assertEquals("MATCHED", controller.match(new MealController.MatchRequest("okra")).status());
        assertEquals("Bendakaya", controller.match(new MealController.MatchRequest("okra")).name());
        assertEquals("SUGGESTION", controller.match(new MealController.MatchRequest("Bendakay")).status());
        assertEquals("NEW", controller.match(new MealController.MatchRequest("My Custom Curry")).status());
    }
}
