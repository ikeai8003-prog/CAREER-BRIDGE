package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningSavedItemRepository extends JpaRepository<LearningSavedItem, String> {
    List<LearningSavedItem> findByUserIdOrderBySavedAtDesc(String userId);
    Optional<LearningSavedItem> findByUserIdAndItemTypeAndItemId(String userId, String itemType, String itemId);
    void deleteByUserIdAndItemTypeAndItemId(String userId, String itemType, String itemId);
}
