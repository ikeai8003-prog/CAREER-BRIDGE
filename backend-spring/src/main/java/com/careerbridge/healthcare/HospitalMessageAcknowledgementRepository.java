package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HospitalMessageAcknowledgementRepository extends JpaRepository<HospitalMessageAcknowledgement, String> {
    Optional<HospitalMessageAcknowledgement> findByMessageIdAndPatientUserId(String messageId, String patientUserId);
    Optional<HospitalMessageAcknowledgement> findByMessageId(String messageId);
    List<HospitalMessageAcknowledgement> findByHospitalIdOrderByAcknowledgedAtDesc(String hospitalId);
    List<HospitalMessageAcknowledgement> findByHospitalIdAndPatientUserIdOrderByAcknowledgedAtDesc(String hospitalId, String patientUserId);
    List<HospitalMessageAcknowledgement> findByPatientUserIdOrderByAcknowledgedAtDesc(String patientUserId);
    long countByHospitalId(String hospitalId);
}

