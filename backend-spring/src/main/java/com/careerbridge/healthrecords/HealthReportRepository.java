package com.careerbridge.healthrecords;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface HealthReportRepository extends JpaRepository<HealthReport, String> {
    List<HealthReport> findByUserIdOrderByCreatedAtDesc(String userId);
    Optional<HealthReport> findByIdAndUserId(String id, String userId);
}
