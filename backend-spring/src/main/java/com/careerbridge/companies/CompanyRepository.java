package com.careerbridge.companies;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompanyRepository extends JpaRepository<Company, String> {
    Optional<Company> findByOwnerUserId(String ownerUserId);
    List<Company> findAllByOrderByUpdatedAtDesc();
    List<Company> findByVerificationStatusOrderByUpdatedAtDesc(String verificationStatus);
}

