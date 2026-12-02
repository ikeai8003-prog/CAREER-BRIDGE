package com.careerbridge.dashboard;

import org.springframework.stereotype.Service;

import java.util.*;
import java.util.function.Predicate;

/**
 * Dashboard allocation engine. Reads rules from the database and returns the union of:
 * life-situation defaults + every selected support need + eligibility conditions.
 * Allocation is a default view, not a restriction: the full catalogue stays available in Explore.
 */
@Service
public class ModuleAllocationService {
    private final JourneyModuleRepository modules;
    private final JourneyModuleRuleRepository rules;

    public ModuleAllocationService(JourneyModuleRepository modules, JourneyModuleRuleRepository rules) {
        this.modules = modules;
        this.rules = rules;
    }

    public record Allocation(List<JourneyModule> allocated, List<JourneyModule> available, List<String> effectiveNeeds) {}

    public Allocation allocate(String situation, List<String> needs, Set<String> conditions) {
        Map<String, JourneyModule> available = new LinkedHashMap<>();
        for (JourneyModule m : modules.findByActiveTrueOrderBySortOrderAsc()) {
            if (m.getRequiredCondition() == null || conditions.contains(m.getRequiredCondition())) available.put(m.getCode(), m);
        }
        List<JourneyModuleRule> all = rules.findByActiveTrueOrderBySortOrderAsc();
        Map<String, JourneyModule> out = new LinkedHashMap<>();
        add(out, available, all, r -> "SITUATION".equals(r.getTriggerType()) && r.getTriggerCode().equals(situation));
        for (String need : needs) {
            add(out, available, all, r -> "NEED".equals(r.getTriggerType()) && r.getTriggerCode().equals(need));
        }
        add(out, available, all, r -> "CONDITION".equals(r.getTriggerType()) && conditions.contains(r.getTriggerCode()));

        // dashboard sections: what she asked for first, then what her situation brings
        Set<String> effective = new LinkedHashSet<>(needs);
        out.values().stream().map(JourneyModule::getSectionCode).filter(Objects::nonNull).forEach(effective::add);
        return new Allocation(List.copyOf(out.values()), List.copyOf(available.values()), List.copyOf(effective));
    }

    private static void add(Map<String, JourneyModule> out, Map<String, JourneyModule> available,
                            List<JourneyModuleRule> all, Predicate<JourneyModuleRule> match) {
        for (JourneyModuleRule r : all) {
            JourneyModule m = match.test(r) ? available.get(r.getModuleCode()) : null;
            if (m != null) out.putIfAbsent(m.getCode(), m);
        }
    }

    public static Map<String, Object> toMap(JourneyModule m) {
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("id", m.getRoute());
        o.put("code", m.getCode());
        o.put("label", m.getLabel());
        o.put("description", m.getDescription());
        o.put("icon", m.getIcon());
        o.put("group", m.getModuleGroup());
        return o;
    }
}
