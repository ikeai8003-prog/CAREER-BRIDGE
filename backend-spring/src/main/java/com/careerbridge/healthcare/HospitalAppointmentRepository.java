package com.careerbridge.healthcare;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface HospitalAppointmentRepository extends JpaRepository<HospitalAppointment, String> {
    List<HospitalAppointment> findByHospitalIdOrderByAppointmentDateAscAppointmentTimeAsc(String hospitalId);
    List<HospitalAppointment> findByHospitalIdAndStatusOrderByAppointmentDateAscAppointmentTimeAsc(String hospitalId, String status);
    List<HospitalAppointment> findByHospitalIdAndStatusInOrderByAppointmentDateAscAppointmentTimeAsc(String hospitalId, Collection<String> statuses);
    List<HospitalAppointment> findByHospitalIdAndAppointmentDateOrderByAppointmentTimeAsc(String hospitalId, String appointmentDate);
    List<HospitalAppointment> findByHospitalIdAndAppointmentDateAndStatusNotIn(String hospitalId, String appointmentDate, Collection<String> excludedStatuses);
    List<HospitalAppointment> findByDoctorStaffIdAndAppointmentDateAndStatusNotIn(String doctorStaffId, String appointmentDate, Collection<String> excludedStatuses);
    List<HospitalAppointment> findByHospitalIdAndPatientUserIdOrderByAppointmentDateDescAppointmentTimeDesc(String hospitalId, String patientUserId);
    List<HospitalAppointment> findByPatientUserIdOrderByAppointmentDateDescAppointmentTimeDesc(String patientUserId);
    Optional<HospitalAppointment> findByIdAndHospitalId(String id, String hospitalId);
    Optional<HospitalAppointment> findByIdAndPatientUserId(String id, String patientUserId);
    long countByHospitalIdAndStatus(String hospitalId, String status);
    long countByHospitalIdAndAppointmentDate(String hospitalId, String appointmentDate);
    long countByDoctorStaffIdAndAppointmentDateAndStatusNotIn(String doctorStaffId, String appointmentDate, Collection<String> excludedStatuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT a FROM HospitalAppointment a
        WHERE a.hospitalId = :hospitalId
          AND a.doctorStaffId = :doctorStaffId
          AND a.appointmentDate = :appointmentDate
          AND a.appointmentTime = :appointmentTime
          AND a.status NOT IN ('CANCELLED', 'REJECTED')
        """)
    List<HospitalAppointment> lockDoctorSlotBookings(
            @Param("hospitalId") String hospitalId,
            @Param("doctorStaffId") String doctorStaffId,
            @Param("appointmentDate") String appointmentDate,
            @Param("appointmentTime") String appointmentTime
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT a FROM HospitalAppointment a
        WHERE a.hospitalId = :hospitalId
          AND a.appointmentDate = :appointmentDate
          AND a.appointmentTime = :appointmentTime
          AND a.status NOT IN ('CANCELLED', 'REJECTED')
        """)
    List<HospitalAppointment> lockActiveSlotBookings(
            @Param("hospitalId") String hospitalId,
            @Param("appointmentDate") String appointmentDate,
            @Param("appointmentTime") String appointmentTime
    );
}

