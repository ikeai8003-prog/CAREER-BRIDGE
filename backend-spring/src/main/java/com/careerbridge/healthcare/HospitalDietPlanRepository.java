package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HospitalDietPlanRepository extends JpaRepository<HospitalDietPlan, String> {
    List<HospitalDietPlan> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);
    List<HospitalDietPlan> findByHospitalIdAndPatientUserIdOrderByCreatedAtDesc(String hospitalId, String patientUserId);
    List<HospitalDietPlan> findByPatientUserIdOrderByCreatedAtDesc(String patientUserId);
    List<HospitalDietPlan> findByPatientUserIdAndStatusOrderByCreatedAtDesc(String patientUserId, String status);
    List<HospitalDietPlan> findByPatientUserIdAndHospitalIdOrderByCreatedAtDesc(String patientUserId, String hospitalId);
    List<HospitalDietPlan> findByPatientUserIdAndHospitalIdAndStatusOrderByCreatedAtDesc(String patientUserId, String hospitalId, String status);
    Optional<HospitalDietPlan> findByIdAndHospitalId(String id, String hospitalId);
    long countByHospitalIdAndStatus(String hospitalId, String status);
}

