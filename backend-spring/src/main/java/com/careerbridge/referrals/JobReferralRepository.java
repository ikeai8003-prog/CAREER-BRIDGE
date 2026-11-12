package com.careerbridge.referrals;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JobReferralRepository extends JpaRepository<JobReferral, String> {
    List<JobReferral> findByReferrerIdOrderByCreatedAtDesc(String referrerId);
    List<JobReferral> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
    void deleteByReferrerId(String referrerId);
}

