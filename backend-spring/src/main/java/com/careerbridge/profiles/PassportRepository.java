package com.careerbridge.profiles;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PassportRepository extends JpaRepository<CareerGapPassportEntry, String> {
    List<CareerGapPassportEntry> findByUserIdOrderBySortOrderAscCreatedAtDesc(String userId);
    long countByUserId(String userId);
    void deleteByUserId(String userId);
}

