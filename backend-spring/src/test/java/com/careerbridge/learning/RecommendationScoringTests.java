package com.careerbridge.learning;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class RecommendationScoringTests {

    @Test
    void weakQuizTopicRanksHighestAndEveryPickHasAReason() {
        var s = new RecommendationService.Signals(List.of("sql"), "QA Tester", Set.of("testing", "automation"), Set.of("excel"));
        var qa = RecommendationService.score(s, "Software Testing Refresher testing, test cases, sql", "QA Tester, Test Engineer", "");
        var react = RecommendationService.score(s, "Modern React & TypeScript react, typescript", "Frontend Developer", "");
        assertTrue(qa.points() > 0 && react.points() == 0);
        assertTrue(qa.reasons().stream().anyMatch(r -> r.contains("quiz showed sql")));
        assertTrue(qa.reasons().stream().anyMatch(r -> r.contains("QA Tester")));
    }

    @Test
    void planWordsMustBeWholeWordsAndAtLeastTwo() {
        var s = new RecommendationService.Signals(List.of(), null, Set.of("java", "testing", "automation"), Set.of());
        assertEquals(0, RecommendationService.score(s, "TypeScript Handbook for JavaScript Engineers", "", "").points());
        assertEquals(0, RecommendationService.score(s, "Agile testing rituals", "", "").points());          // only one shared word
        assertTrue(RecommendationService.score(s, "Testing automation with Playwright", "", "").points() > 0);
    }

    @Test
    void noSignalsMeansNoInventedMatch() {
        var empty = new RecommendationService.Signals(List.of(), null, Set.of(), Set.of());
        assertEquals(0, RecommendationService.score(empty, "Anything at all", "Any role", "desc").points());
    }

    @Test
    void wordsMatchWholeTermsOnly() {
        var s = new RecommendationService.Signals(List.of("sql"), null, Set.of(), Set.of());
        assertEquals(0, RecommendationService.score(s, "mysqladmin tools", "", "").points());   // "sql" inside another word is not a match
    }
}
