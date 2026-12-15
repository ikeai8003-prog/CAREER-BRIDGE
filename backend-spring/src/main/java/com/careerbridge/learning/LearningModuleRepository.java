package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LearningModuleRepository extends JpaRepository<LearningModule, String> {
    List<LearningModule> findByCourseIdOrderBySortOrderAsc(String courseId);
    List<LearningModule> findByCourseIdInOrderBySortOrderAsc(List<String> courseIds);
    void deleteByCourseId(String courseId);
}
