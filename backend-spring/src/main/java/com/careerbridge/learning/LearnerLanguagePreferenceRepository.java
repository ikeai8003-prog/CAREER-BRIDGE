package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface LearnerLanguagePreferenceRepository extends JpaRepository<LearnerLanguagePreference, String> {
    Optional<LearnerLanguagePreference> findByUserId(String userId);
}
