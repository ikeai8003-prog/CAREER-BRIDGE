package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HealthcareFacilityRepository extends JpaRepository<HealthcareFacility, String> {
    List<HealthcareFacility> findByIsActiveTrueOrderByRatingDesc();
    List<HealthcareFacility> findAllByOrderByCreatedAtDesc();
}

