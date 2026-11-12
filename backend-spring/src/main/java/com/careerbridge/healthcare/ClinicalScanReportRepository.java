package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ClinicalScanReportRepository extends JpaRepository<ClinicalScanReport, String> {
    List<ClinicalScanReport> findByPatientIdOrderByGestationalWeekAsc(String patientId);
    void deleteByPatientId(String patientId);
}

