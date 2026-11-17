package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HealthcareFacilityRepository extends JpaRepository<HealthcareFacility, String> {
    List<HealthcareFacility> findByIsActiveTrueOrderByRatingDesc();
    List<HealthcareFacility> findAllByOrderByCreatedAtDesc();
    Optional<HealthcareFacility> findByOwnerUserId(String ownerUserId);
    Optional<HealthcareFacility> findByEmailIgnoreCase(String email);
}

