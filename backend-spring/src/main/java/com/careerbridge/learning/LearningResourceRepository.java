package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningResourceRepository extends JpaRepository<LearningResource, Integer> {
    List<LearningResource> findAllByOrderByCreatedAtDesc();
}

