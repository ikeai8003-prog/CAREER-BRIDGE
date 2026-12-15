package com.careerbridge.wellness;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

interface MedicationScheduleRepository extends JpaRepository<MedicationSchedule, String> {
    List<MedicationSchedule> findByUserIdOrderByCreatedAtAsc(String userId);
    Optional<MedicationSchedule> findByIdAndUserId(String id, String userId);
}

interface DoseLogRepository extends JpaRepository<DoseLog, String> {
    List<DoseLog> findByUserIdAndDoseDate(String userId, String doseDate);
    Optional<DoseLog> findByScheduleIdAndDoseDateAndDoseTime(String scheduleId, String doseDate, String doseTime);
    void deleteByScheduleId(String scheduleId);
}

interface HydrationEntryRepository extends JpaRepository<HydrationEntry, String> {
    List<HydrationEntry> findByUserIdAndEntryDateOrderByLoggedAtAsc(String userId, String entryDate);
}

interface WellnessGoalRepository extends JpaRepository<WellnessGoal, String> {
}
