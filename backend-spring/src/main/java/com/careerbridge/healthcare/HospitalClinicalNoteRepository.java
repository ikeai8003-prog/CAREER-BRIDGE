package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HospitalClinicalNoteRepository extends JpaRepository<HospitalClinicalNote, String> {
    List<HospitalClinicalNote> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);
    List<HospitalClinicalNote> findByHospitalIdAndPatientUserIdOrderByCreatedAtDesc(String hospitalId, String patientUserId);
    List<HospitalClinicalNote> findByPatientUserIdOrderByCreatedAtDesc(String patientUserId);
    List<HospitalClinicalNote> findByPatientUserIdAndHospitalIdOrderByCreatedAtDesc(String patientUserId, String hospitalId);
}

