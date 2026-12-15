package com.careerbridge.dashboard;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface JourneyModuleRepository extends JpaRepository<JourneyModule, String> {
    List<JourneyModule> findByActiveTrueOrderBySortOrderAsc();
}
