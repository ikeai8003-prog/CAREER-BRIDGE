package com.careerbridge.finance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SavingsGoalRepository extends JpaRepository<SavingsGoal, String> {
    List<SavingsGoal> findByUserIdOrderByCreatedAtDesc(String userId);
    void deleteByUserId(String userId);
}

