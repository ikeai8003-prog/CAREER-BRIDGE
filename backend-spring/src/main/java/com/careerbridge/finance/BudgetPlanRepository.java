package com.careerbridge.finance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BudgetPlanRepository extends JpaRepository<BudgetPlan, String> {
    List<BudgetPlan> findByUserIdOrderByMonthYearDesc(String userId);
    Optional<BudgetPlan> findByUserIdAndMonthYear(String userId, String monthYear);
    void deleteByUserId(String userId);
}

