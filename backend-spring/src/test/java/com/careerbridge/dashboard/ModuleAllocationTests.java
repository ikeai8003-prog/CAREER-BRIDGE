package com.careerbridge.dashboard;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class ModuleAllocationTests {
    @Autowired ModuleAllocationService service;
    @Autowired JourneyModuleRepository modules;
    @Autowired JourneyModuleRuleRepository rules;

    private List<String> codes(String situation, String... needs) {
        return service.allocate(situation, List.of(needs), Set.of()).allocated().stream().map(JourneyModule::getCode).toList();
    }

    @Test
    void everySituationHasItsOwnModules() {
        assertThat(codes("PREGNANT")).contains("PREGNANCY", "CARE", "WELLNESS", "SCHEMES", "HOSPITALS").doesNotContain("JOBS", "PASSPORT");
        assertThat(codes("MATERNITY_LEAVE")).contains("LEAVE_PLANNER", "POSTPARTUM", "CHILDCARE_PLAN", "FINANCE").doesNotContain("PREGNANCY");
        assertThat(codes("NEW_MOTHER")).contains("POSTPARTUM", "INFANT_CARE", "MENTAL_HEALTH");
        assertThat(codes("CAREGIVER_FAMILY")).contains("CHILDCARE", "FAMILY");
        assertThat(codes("CAREER_BREAK_RETURN")).contains("PASSPORT", "CAREER_MENTOR", "LEARNING").doesNotContain("PREGNANCY", "POSTPARTUM");
        assertThat(codes("PLANNING_RETURN")).contains("RESUME", "JOBS", "APPLICATIONS");
        assertThat(codes("CURRENTLY_WORKING")).contains("FINANCE", "CHILDCARE", "COMMUNITY");
        assertThat(codes("OTHER")).isNotEmpty();
    }

    @Test
    void needsAddModulesWhateverTheSituation() {
        assertThat(codes("PREGNANT", "CAREER_GUIDANCE")).contains("PREGNANCY", "PASSPORT", "CAREER_MENTOR");
        assertThat(codes("MATERNITY_LEAVE", "SKILL_DEVELOPMENT")).contains("LEAVE_PLANNER", "LEARNING");
        var a = service.allocate("PREGNANT", List.of("CAREER_GUIDANCE"), Set.of());
        assertThat(a.effectiveNeeds()).startsWith("CAREER_GUIDANCE").contains("PREGNANCY_MATERNITY");
    }

    @Test
    void oneMenuEntryPerScreen() {
        String[] all = rules.findAll().stream().filter(r -> "NEED".equals(r.getTriggerType())).map(JourneyModuleRule::getTriggerCode).distinct().toArray(String[]::new);
        var allocated = service.allocate("PREGNANT", List.of(all), Set.of("PLACED")).allocated();
        assertThat(allocated).extracting(JourneyModule::getRoute).doesNotHaveDuplicates();
        assertThat(modules.findAll()).extracting(JourneyModule::getRoute).doesNotHaveDuplicates();
        assertThat(modules.findAll()).extracting(JourneyModule::getLabel).doesNotHaveDuplicates();
    }

    @Test
    void eligibilityIsSeparateFromAllocation() {
        assertThat(codes("CAREER_BREAK_RETURN")).doesNotContain("REFER");
        assertThat(service.allocate("CAREER_BREAK_RETURN", List.of(), Set.of("PLACED")).allocated()).extracting(JourneyModule::getCode).contains("REFER");
    }

    @Test
    @Transactional
    void changingARuleOrModuleInTheDatabaseChangesTheDashboard() {
        JourneyModuleRule r = new JourneyModuleRule();
        r.setTriggerType("SITUATION");
        r.setTriggerCode("PREGNANT");
        r.setModuleCode("JOBS");
        rules.saveAndFlush(r);
        assertThat(codes("PREGNANT")).contains("JOBS");
        JourneyModule m = modules.findById("HOSPITALS").orElseThrow();
        m.setActive(false);
        modules.saveAndFlush(m);
        assertThat(codes("PREGNANT")).doesNotContain("HOSPITALS");
    }
}
