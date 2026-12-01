package com.careerbridge.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MobileOtpVerificationRepository extends JpaRepository<MobileOtpVerification, String> {
    Optional<MobileOtpVerification> findTopByPhoneAndPurposeOrderByCreatedAtDesc(String phone, String purpose);
    Optional<MobileOtpVerification> findByVerificationTokenAndPhoneAndPurpose(String verificationToken, String phone, String purpose);
    void deleteByPhoneAndPurposeAndVerifiedFalse(String phone, String purpose);
    void deleteByPhoneAndPurpose(String phone, String purpose);
}
