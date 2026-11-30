package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HospitalStaffRepository extends JpaRepository<HospitalStaff, String> {
    Optional<HospitalStaff> findFirstByUserIdAndIsActiveTrue(String userId);
    Optional<HospitalStaff> findFirstByUserId(String userId);
    Optional<HospitalStaff> findFirstByHospitalIdAndStaffRole(String hospitalId, String staffRole);
    Optional<HospitalStaff> findByHospitalIdAndUserId(String hospitalId, String userId);
    Optional<HospitalStaff> findByIdAndHospitalId(String id, String hospitalId);
    List<HospitalStaff> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);
    List<HospitalStaff> findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(String hospitalId, String staffRole);
    long countByHospitalIdAndIsActiveTrue(String hospitalId);
}

