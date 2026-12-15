package com.careerbridge.profiles;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PassportRepository extends JpaRepository<CareerGapPassportEntry, String> {
    List<CareerGapPassportEntry> findByUserIdOrderBySortOrderAscCreatedAtDesc(String userId);
    Optional<CareerGapPassportEntry> findFirstByUserIdAndCourseIdAndModuleId(String userId, String courseId, String moduleId);
    long countByUserId(String userId);
    void deleteByUserId(String userId);
}

