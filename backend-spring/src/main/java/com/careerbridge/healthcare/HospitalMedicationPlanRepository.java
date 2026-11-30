package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HospitalMedicationPlanRepository extends JpaRepository<HospitalMedicationPlan, String> {
    List<HospitalMedicationPlan> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);
    List<HospitalMedicationPlan> findByHospitalIdAndPatientUserIdOrderByCreatedAtDesc(String hospitalId, String patientUserId);
    List<HospitalMedicationPlan> findByPatientUserIdOrderByCreatedAtDesc(String patientUserId);
    List<HospitalMedicationPlan> findByPatientUserIdAndStatusOrderByCreatedAtDesc(String patientUserId, String status);
    List<HospitalMedicationPlan> findByPatientUserIdAndHospitalIdOrderByCreatedAtDesc(String patientUserId, String hospitalId);
    List<HospitalMedicationPlan> findByPatientUserIdAndHospitalIdAndStatusOrderByCreatedAtDesc(String patientUserId, String hospitalId, String status);
    Optional<HospitalMedicationPlan> findByIdAndHospitalId(String id, String hospitalId);
    long countByHospitalIdAndStatus(String hospitalId, String status);
}

