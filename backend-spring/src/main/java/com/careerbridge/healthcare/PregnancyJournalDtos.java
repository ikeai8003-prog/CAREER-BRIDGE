package com.careerbridge.healthcare;

import java.time.Instant;
import java.time.LocalDate;

public final class PregnancyJournalDtos {

    private PregnancyJournalDtos() {
    }

    public record JournalEntryDto(
            String id,
            String userId,
            Integer pregnancyWeek,
            String entryDate,
            String title,
            String content,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static JournalEntryDto from(PregnancyJournal j) {
            return new JournalEntryDto(
                    j.getId(),
                    j.getUserId(),
                    j.getPregnancyWeek(),
                    j.getEntryDate() != null ? j.getEntryDate().toString() : LocalDate.now().toString(),
                    j.getTitle(),
                    j.getContent(),
                    j.getCreatedAt(),
                    j.getUpdatedAt()
            );
        }
    }

    public record CreateJournalEntryRequest(
            Integer pregnancyWeek,
            String entryDate,
            String title,
            String content
    ) {
    }

    public record UpdateJournalEntryRequest(
            Integer pregnancyWeek,
            String entryDate,
            String title,
            String content
    ) {
    }
}

