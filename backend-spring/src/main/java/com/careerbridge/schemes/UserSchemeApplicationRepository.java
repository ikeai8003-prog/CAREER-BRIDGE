package com.careerbridge.schemes;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserSchemeApplicationRepository extends JpaRepository<UserSchemeApplication, String> {
    Optional<UserSchemeApplication> findByUserIdAndSchemeId(String userId, String schemeId);
    List<UserSchemeApplication> findByUserIdOrderByUpdatedAtDesc(String userId);
}
