package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface HospitalPatientTransferLogRepository extends JpaRepository<HospitalPatientTransferLog, String> {
    List<HospitalPatientTransferLog> findByPatientUserIdOrderByTransferredAtDesc(String patientUserId);
    List<HospitalPatientTransferLog> findByFromHospitalIdOrToHospitalIdOrderByTransferredAtDesc(String fromHospitalId, String toHospitalId);
    List<HospitalPatientTransferLog> findByToHospitalIdOrderByTransferredAtDesc(String toHospitalId);
    List<HospitalPatientTransferLog> findByFromHospitalIdOrderByTransferredAtDesc(String fromHospitalId);
}
