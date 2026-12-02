package com.careerbridge.healthrecords;

import com.careerbridge.notifications.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

/** Every minute: turn due reminders into in-app notifications and schedule the next occurrence. */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "careerbridge.reminders.enabled", havingValue = "true", matchIfMissing = true)
public class ReminderScheduler {

    private static final Logger log = LoggerFactory.getLogger(ReminderScheduler.class);
    private final ReminderRepository reminders;
    private final NotificationService notifications;

    public ReminderScheduler(ReminderRepository reminders, NotificationService notifications) {
        this.reminders = reminders;
        this.notifications = notifications;
    }

    @Scheduled(fixedDelayString = "${careerbridge.reminders.interval-ms:60000}", initialDelay = 15000)
    @Transactional
    public void run() {
        fireDue(Instant.now());
    }

    /** Package-visible for tests. Returns number of reminders fired. */
    int fireDue(Instant now) {
        int fired = 0;
        for (Reminder r : reminders.findTop200ByActiveTrueAndNextDueAtLessThanEqualOrderByNextDueAtAsc(now)) {
            try {
                String msg = (r.getNotes() == null || r.getNotes().isBlank()) ? "It's time: " + r.getTitle() : r.getNotes();
                notifications.notifyUser(r.getUserId(), "Reminder: " + r.getTitle(), msg, "REMINDER");
                r.setLastFiredAt(now);
                Instant next = nextOccurrence(r.getNextDueAt(), r.getRepeatRule(), now);
                if (next == null) r.setActive(false); else r.setNextDueAt(next);
                reminders.save(r);
                fired++;
            } catch (Exception ex) {
                log.warn("Reminder {} failed: {}", r.getId(), ex.getMessage());
            }
        }
        return fired;
    }

    /** Next due time strictly after now (skips missed occurrences, e.g. after downtime), or null for one-off reminders. */
    static Instant nextOccurrence(Instant due, String repeat, Instant now) {
        Duration step = switch (repeat == null ? "NONE" : repeat) {
            case "DAILY" -> Duration.ofDays(1);
            case "WEEKLY" -> Duration.ofDays(7);
            default -> null;
        };
        if (step == null) return null;
        Instant next = due;
        while (!next.isAfter(now)) next = next.plus(step);
        return next;
    }
}
