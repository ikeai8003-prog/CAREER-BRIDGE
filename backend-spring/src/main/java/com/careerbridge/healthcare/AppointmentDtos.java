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
            String hospitalAddress,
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
            String timezone,
            Instant scheduledAtUtc,
            Instant createdAt,
            Instant updatedAt,
            String rescheduleRequestStatus,
            String pendingRescheduleId,
            String pendingRescheduleDate,
            String pendingRescheduleTime,
            String pendingRescheduleReason,
            String rescheduleRejectionReason
    ) {
        public AppointmentDto(
                String id,
                String hospitalId,
                String hospitalName,
                String hospitalCity,
                String hospitalAddress,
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
                String timezone,
                Instant scheduledAtUtc,
                Instant createdAt,
                Instant updatedAt
        ) {
            this(id, hospitalId, hospitalName, hospitalCity, hospitalAddress, patientUserId, patientName, patientEmail, patientPhone, gestationalWeeks, trimester, doctorStaffId, doctorName, appointmentDate, appointmentTime, visitType, purpose, status, roomNumber, notes, approvalType, failureReason, timezone, scheduledAtUtc, createdAt, updatedAt, null, null, null, null, null, null);
        }

        public AppointmentDto(
                String id,
                String hospitalId,
                String hospitalName,
                String hospitalCity,
                String hospitalAddress,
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
            this(id, hospitalId, hospitalName, hospitalCity, hospitalAddress, patientUserId, patientName, patientEmail, patientPhone, gestationalWeeks, trimester, doctorStaffId, doctorName, appointmentDate, appointmentTime, visitType, purpose, status, roomNumber, notes, approvalType, failureReason, DoctorScheduleHelper.DEFAULT_HOSPITAL_TIMEZONE, null, createdAt, updatedAt);
        }

        public AppointmentDto(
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
                Instant createdAt,
                Instant updatedAt
        ) {
            this(id, hospitalId, hospitalName, hospitalCity, null, patientUserId, patientName, patientEmail, patientPhone, gestationalWeeks, trimester, doctorStaffId, doctorName, appointmentDate, appointmentTime, visitType, purpose, status, roomNumber, notes, null, null, DoctorScheduleHelper.DEFAULT_HOSPITAL_TIMEZONE, null, createdAt, updatedAt);
        }
    }

    public record DoctorSummaryDto(
            String id,
            String fullName,
            String department,
            String specialization,
            String availability,
            String licenseNumber,
            String qualifications,
            Integer experienceYears,
            String consultationDays,
            String consultationTimings,
            String languages,
            String photoUrl,
            String consultationFee
    ) {
        public DoctorSummaryDto(
                String id,
                String fullName,
                String department,
                String specialization,
                String availability,
                String licenseNumber
        ) {
            this(id, fullName, department, specialization, availability, licenseNumber, null, null, null, null, null, null, null);
        }

        public DoctorSummaryDto(
                String id,
                String fullName,
                String department,
                String specialization,
                String availability,
                String licenseNumber,
                String qualifications,
                Integer experienceYears,
                String consultationDays,
                String consultationTimings,
                String languages,
                String photoUrl
        ) {
            this(id, fullName, department, specialization, availability, licenseNumber, qualifications, experienceYears, consultationDays, consultationTimings, languages, photoUrl, null);
        }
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
            String timezone,
            List<SlotDto> slots,
            String availabilityMessage
    ) {
        public SlotAvailabilityResponse(
                String hospitalId,
                String hospitalName,
                String date,
                String doctorStaffId,
                String timezone,
                List<SlotDto> slots
        ) {
            this(hospitalId, hospitalName, date, doctorStaffId, timezone, slots, null);
        }

        public SlotAvailabilityResponse(
                String hospitalId,
                String hospitalName,
                String date,
                String doctorStaffId,
                List<SlotDto> slots
        ) {
            this(hospitalId, hospitalName, date, doctorStaffId, DoctorScheduleHelper.DEFAULT_HOSPITAL_TIMEZONE, slots, null);
        }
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

