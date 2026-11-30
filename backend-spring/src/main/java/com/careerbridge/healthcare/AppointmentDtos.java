package com.careerbridge.healthcare;

import java.time.Instant;
import java.util.List;

public final class AppointmentDtos {

    private AppointmentDtos() {
    }

    public record AppointmentDto(
            String id,
            String hospitalId,
            String hospitalName,
            String hospitalCity,
            String patientUserId,
            String patientName,
            String patientEmail,
            String patientPhone,
            Integer gestationalWeeks,
            String trimester,
            String doctorStaffId,
            String doctorName,
            String appointmentDate,
            String appointmentTime,
            String visitType,
            String purpose,
            String status,
            String roomNumber,
            String notes,
            String approvalType,
            String failureReason,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record DoctorSummaryDto(
            String id,
            String fullName,
            String department,
            String specialization,
            String availability,
            String licenseNumber
    ) {
    }

    public record SlotDto(
            String time,
            boolean available,
            boolean bookedByCurrentUser,
            String statusNote
    ) {
    }

    public record SlotAvailabilityResponse(
            String hospitalId,
            String hospitalName,
            String date,
            String doctorStaffId,
            List<SlotDto> slots
    ) {
    }

    public record BookAppointmentRequest(
            String hospitalId,
            String doctorStaffId,
            String doctorName,
            String appointmentDate,
            String appointmentTime,
            String visitType,
            String purpose,
            String notes
    ) {
    }

    public record HospitalCreateAppointmentRequest(
            String patientUserId,
            String doctorStaffId,
            String doctorName,
            String appointmentDate,
            String appointmentTime,
            String visitType,
            String purpose,
            String status,
            String roomNumber,
            String notes
    ) {
    }

    public record UpdateAppointmentStatusRequest(
            String status,
            String appointmentDate,
            String appointmentTime,
            String doctorStaffId,
            String doctorName,
            String roomNumber,
            String notes
    ) {
    }

    public record RescheduleAppointmentRequest(
            String appointmentDate,
            String appointmentTime,
            String doctorStaffId,
            String doctorName,
            String roomNumber,
            String notes
    ) {
    }
}

