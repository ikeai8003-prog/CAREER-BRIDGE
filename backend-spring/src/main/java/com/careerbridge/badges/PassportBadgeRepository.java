package com.careerbridge.badges;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PassportBadgeRepository extends JpaRepository<PassportBadge, String> {
    List<PassportBadge> findByUserIdOrderByIssuedAtDesc(String userId);
}
