package com.careerbridge.schemes;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GovernmentSchemeRepository extends JpaRepository<GovernmentScheme, String> {
    List<GovernmentScheme> findByCategoryIgnoreCase(String category);
    List<GovernmentScheme> findByLevelIgnoreCase(String level);
    Optional<GovernmentScheme> findByIdAndIsVerifiedTrue(String id);
}
