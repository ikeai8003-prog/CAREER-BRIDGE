package com.careerbridge.healthcare;

import com.careerbridge.healthcare.AppointmentDtos.AppointmentDto;
import com.careerbridge.healthcare.AppointmentDtos.BookAppointmentRequest;
import com.careerbridge.healthcare.AppointmentDtos.RescheduleAppointmentRequest;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final HospitalAppointmentService appointmentService;

    public AppointmentController(HospitalAppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> bookAppointment(@RequestBody BookAppointmentRequest request) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        AppointmentDto saved = appointmentService.bookAsPatient(current, request);
        return Map.of(
                "message", "Appointment request submitted.",
                "appointmentId", saved.id(),
                "appointment", saved
        );
    }

    @GetMapping("/my")
    public Map<String, Object> myAppointments() {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<AppointmentDto> appointments = appointmentService.listPatientAppointments(current.getId());
        return Map.of("appointments", appointments, "total", appointments.size());
    }

    @GetMapping("/{appointmentId}")
    public Map<String, Object> getAppointment(@PathVariable String appointmentId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        AppointmentDto dto = appointmentService.getPatientAppointment(current.getId(), appointmentId);
        return Map.of("appointment", dto);
    }

    @PatchMapping("/{appointmentId}/cancel")
    public Map<String, Object> cancelAppointment(
            @PathVariable String appointmentId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        String reason = body != null && body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        AppointmentDto dto = appointmentService.cancelAsPatient(current, appointmentId, reason);
        return Map.of("message", "Appointment cancelled.", "appointment", dto);
    }

    @PatchMapping("/{appointmentId}/reschedule")
    public Map<String, Object> rescheduleAppointment(
            @PathVariable String appointmentId,
            @RequestBody RescheduleAppointmentRequest request
    ) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        AppointmentDto dto = appointmentService.requestRescheduleAsPatient(current, appointmentId, request);
        return Map.of("message", "Reschedule request submitted.", "appointment", dto);
    }

    @GetMapping("/alternatives")
    public Map<String, Object> getAlternatives(
            @RequestParam String hospitalId,
            @RequestParam(required = false) String doctorStaffId,
            @RequestParam String date,
            @RequestParam(required = false, defaultValue = "ANTENATAL_CHECKUP") String visitType
    ) {
        return appointmentService.getAlternatives(hospitalId, doctorStaffId, date, visitType);
    }

    @GetMapping("/doctor-schedule")
    public Map<String, Object> getDoctorSchedule(
            @RequestParam String hospitalId,
            @RequestParam String doctorStaffId
    ) {
        return appointmentService.getDoctorSchedule(hospitalId, doctorStaffId);
    }

    @GetMapping("/{appointmentId}/audit")
    public Map<String, Object> getAppointmentAudit(@PathVariable String appointmentId) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        List<AppointmentApprovalAudit> audits = appointmentService.getPatientAppointmentAudits(current.getId(), appointmentId);
        return Map.of("appointmentId", appointmentId, "audits", audits, "total", audits.size());
    }
}

