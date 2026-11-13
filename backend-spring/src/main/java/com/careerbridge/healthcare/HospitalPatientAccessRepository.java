package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HospitalPatientAccessRepository extends JpaRepository<HospitalPatientAccess, String> {
    Optional<HospitalPatientAccess> findByHospitalIdAndPatientUserId(String hospitalId, String patientUserId);
    List<HospitalPatientAccess> findByHospitalIdAndConsentStatusOrderByGrantedAtDesc(String hospitalId, String consentStatus);
    List<HospitalPatientAccess> findByPatientUserIdOrderByGrantedAtDesc(String patientUserId);
    long countByHospitalIdAndConsentStatus(String hospitalId, String consentStatus);
}

