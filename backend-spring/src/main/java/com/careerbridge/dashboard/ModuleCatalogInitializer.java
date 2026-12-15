package com.careerbridge.dashboard;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;

/** Seeds the default modules and rules once, when the catalogue is empty. Never overwrites database changes. */
@Component
public class ModuleCatalogInitializer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ModuleCatalogInitializer.class);
    private final JourneyModuleRepository modules;
    private final JourneyModuleRuleRepository rules;
    private final ObjectMapper objectMapper;

    public ModuleCatalogInitializer(JourneyModuleRepository modules, JourneyModuleRuleRepository rules, ObjectMapper objectMapper) {
        this.modules = modules;
        this.rules = rules;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (modules.count() > 0) return;
        JsonNode root;
        try (InputStream in = new ClassPathResource("dashboard/default-modules.json").getInputStream()) {
            root = objectMapper.readTree(in);
        }
        int order = 0;
        for (JsonNode n : root.get("modules")) {
            JourneyModule m = new JourneyModule();
            m.setCode(n.get("code").asText());
            m.setLabel(n.get("label").asText());
            m.setDescription(text(n, "description"));
            m.setIcon(n.get("icon").asText());
            m.setModuleGroup(n.get("group").asText());
            m.setRoute(n.get("route").asText());
            m.setSectionCode(text(n, "section"));
            m.setRequiredCondition(text(n, "requires"));
            m.setSortOrder(order += 10);
            modules.save(m);
        }
        order = 0;
        for (JsonNode n : root.get("rules")) {
            JourneyModuleRule r = new JourneyModuleRule();
            r.setTriggerType(n.get("type").asText());
            r.setTriggerCode(n.get("trigger").asText());
            r.setModuleCode(n.get("module").asText());
            r.setSortOrder(order += 10);
            rules.save(r);
        }
        log.info("Seeded {} dashboard modules and {} allocation rules", modules.count(), rules.count());
    }

    private static String text(JsonNode n, String key) {
        JsonNode v = n.get(key);
        return v == null || v.isNull() ? null : v.asText();
    }
}
