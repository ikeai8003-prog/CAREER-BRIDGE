package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AppointmentRescheduleRequestRepository extends JpaRepository<AppointmentRescheduleRequest, String> {
    Optional<AppointmentRescheduleRequest> findFirstByAppointmentIdAndStatusOrderByCreatedAtDesc(String appointmentId, String status);
    Optional<AppointmentRescheduleRequest> findFirstByAppointmentIdOrderByCreatedAtDesc(String appointmentId);
    List<AppointmentRescheduleRequest> findByAppointmentIdOrderByCreatedAtDesc(String appointmentId);
    List<AppointmentRescheduleRequest> findByHospitalIdAndStatusOrderByCreatedAtDesc(String hospitalId, String status);
    List<AppointmentRescheduleRequest> findByPatientUserIdAndStatusOrderByCreatedAtDesc(String patientUserId, String status);
}
