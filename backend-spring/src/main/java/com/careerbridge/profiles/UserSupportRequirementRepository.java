package com.careerbridge.profiles;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserSupportRequirementRepository extends JpaRepository<UserSupportRequirement, String> {
    List<UserSupportRequirement> findByUserIdOrderByCreatedAtAsc(String userId);
    void deleteByUserId(String userId);
}
