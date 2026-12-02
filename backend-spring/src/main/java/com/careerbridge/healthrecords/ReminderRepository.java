package com.careerbridge.healthrecords;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ReminderRepository extends JpaRepository<Reminder, String> {
    List<Reminder> findByUserIdOrderByNextDueAtAsc(String userId);
    Optional<Reminder> findByIdAndUserId(String id, String userId);
    List<Reminder> findTop200ByActiveTrueAndNextDueAtLessThanEqualOrderByNextDueAtAsc(Instant now);
}
