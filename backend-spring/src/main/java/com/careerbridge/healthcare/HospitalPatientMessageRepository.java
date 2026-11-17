package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HospitalPatientMessageRepository extends JpaRepository<HospitalPatientMessage, String> {
    List<HospitalPatientMessage> findByHospitalIdAndPatientUserIdOrderByCreatedAtAsc(String hospitalId, String patientUserId);
    List<HospitalPatientMessage> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);
    List<HospitalPatientMessage> findByPatientUserIdOrderByCreatedAtDesc(String patientUserId);
    List<HospitalPatientMessage> findByReplyToMessageId(String replyToMessageId);
    List<HospitalPatientMessage> findByHospitalIdAndSenderTypeOrderByCreatedAtDesc(String hospitalId, String senderType);
    List<HospitalPatientMessage> findByPatientUserIdAndSenderTypeOrderByCreatedAtDesc(String patientUserId, String senderType);
    long countByHospitalIdAndIsReadByHospitalFalse(String hospitalId);
    long countByHospitalIdAndPatientUserIdAndIsReadByHospitalFalse(String hospitalId, String patientUserId);
    long countByPatientUserIdAndIsReadByPatientFalse(String patientUserId);
}
