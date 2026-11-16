package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MaternalPatientRepository extends JpaRepository<MaternalPatient, String> {
    Optional<MaternalPatient> findByUserEmail(String userEmail);
    Optional<MaternalPatient> findByUserId(String userId);
    java.util.List<MaternalPatient> findByAssignedHospitalId(String assignedHospitalId);
    java.util.List<MaternalPatient> findByAssignedHospitalIdAndHospitalRegistrationStatus(String assignedHospitalId, String hospitalRegistrationStatus);
    long countByAssignedHospitalId(String assignedHospitalId);
    long countByAssignedHospitalIdAndHospitalRegistrationStatus(String assignedHospitalId, String hospitalRegistrationStatus);
    Optional<MaternalPatient> findByUserIdAndAssignedHospitalId(String userId, String assignedHospitalId);
    void deleteByUserId(String userId);
}

