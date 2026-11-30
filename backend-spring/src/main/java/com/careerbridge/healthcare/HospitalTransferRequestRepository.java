package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface HospitalTransferRequestRepository extends JpaRepository<HospitalTransferRequest, String> {

    List<HospitalTransferRequest> findByPatientUserIdOrderByRequestedAtDesc(String patientUserId);

    Optional<HospitalTransferRequest> findFirstByPatientUserIdAndStatus(String patientUserId, String status);

    List<HospitalTransferRequest> findByFromHospitalIdOrToHospitalIdOrderByRequestedAtDesc(String fromHospitalId, String toHospitalId);

    List<HospitalTransferRequest> findByFromHospitalIdAndStatusOrderByRequestedAtDesc(String fromHospitalId, String status);

    List<HospitalTransferRequest> findByToHospitalIdAndStatusOrderByRequestedAtDesc(String toHospitalId, String status);

    List<HospitalTransferRequest> findByToHospitalIdOrderByRequestedAtDesc(String toHospitalId);
}
