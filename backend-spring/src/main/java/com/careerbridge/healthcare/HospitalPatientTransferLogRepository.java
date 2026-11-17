package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HospitalPatientTransferLogRepository extends JpaRepository<HospitalPatientTransferLog, String> {
    List<HospitalPatientTransferLog> findByPatientUserIdOrderByTransferredAtDesc(String patientUserId);
    List<HospitalPatientTransferLog> findByToHospitalIdOrderByTransferredAtDesc(String toHospitalId);
    List<HospitalPatientTransferLog> findByFromHospitalIdOrderByTransferredAtDesc(String fromHospitalId);
}
