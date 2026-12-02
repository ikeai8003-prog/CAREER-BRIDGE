package com.careerbridge.admin;

import com.careerbridge.profiles.Profile;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class AdminCategoryTests {

    private static Profile profile(String situation, boolean placed) {
        Profile p = new Profile();
        p.setLifeSituation(situation);
        p.setIsPlaced(placed);
        return p;
    }

    @Test
    void onlyWomenAccountsAreCounted() {
        assertNull(AdminController.womanCategory("EMPLOYER", profile(null, false)));
        assertNull(AdminController.womanCategory("ADMIN", profile("CAREER_BREAK", false)));
        assertNull(AdminController.womanCategory("HOSPITAL_ADMIN", profile(null, false)));
        assertNull(AdminController.womanCategory("RETURNER", null));
    }

    @Test
    void situationsAreGrouped() {
        assertEquals("PREGNANT", AdminController.womanCategory("RETURNER", profile("CURRENTLY_PREGNANT", false)));
        assertEquals("MATERNITY_LEAVE", AdminController.womanCategory("RETURNER", profile("NEW_MOTHER", false)));
        assertEquals("CAREER_BREAK", AdminController.womanCategory("RETURNER", profile("CAREER_BREAK_RETURN", false)));
        assertEquals("PLACED", AdminController.womanCategory("RETURNER", profile("PREGNANT", true)));
    }
}
