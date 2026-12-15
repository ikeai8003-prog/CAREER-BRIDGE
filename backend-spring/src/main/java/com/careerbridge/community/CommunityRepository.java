package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommunityRepository extends JpaRepository<Community, String> {
    List<Community> findAllByOrderByCreatedAtAsc();
    List<Community> findByStatusOrderByCreatedAtAsc(String status);
    Optional<Community> findBySlugIgnoreCase(String slug);
    Optional<Community> findByNameIgnoreCase(String name);
}
