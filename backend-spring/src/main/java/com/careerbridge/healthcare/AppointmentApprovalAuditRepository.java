package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AppointmentApprovalAuditRepository extends JpaRepository<AppointmentApprovalAudit, String> {
    List<AppointmentApprovalAudit> findByAppointmentIdOrderByCreatedAtDesc(String appointmentId);
    List<AppointmentApprovalAudit> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);
    List<AppointmentApprovalAudit> findByDoctorStaffIdOrderByCreatedAtDesc(String doctorStaffId);
}
