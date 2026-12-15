package com.careerbridge.dashboard;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface JourneyModuleRuleRepository extends JpaRepository<JourneyModuleRule, String> {
    List<JourneyModuleRule> findByActiveTrueOrderBySortOrderAsc();
}
