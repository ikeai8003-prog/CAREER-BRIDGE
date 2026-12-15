package com.careerbridge.profiles;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProfileRevisionRepository extends JpaRepository<ProfileRevision, String> {

    List<ProfileRevision> findAllByOrderBySubmittedAtDesc();

    List<ProfileRevision> findByOrganizationTypeAndOrganizationIdOrderByRevisionNumberDesc(
            String organizationType, String organizationId);

    Optional<ProfileRevision> findFirstByOrganizationTypeAndOrganizationIdAndStatusOrderByRevisionNumberDesc(
            String organizationType, String organizationId, String status);

    Optional<ProfileRevision> findFirstByOrganizationTypeAndOrganizationIdOrderByRevisionNumberDesc(
            String organizationType, String organizationId);

    long countByStatus(String status);
}
