package com.careerbridge.healthcare;

import com.careerbridge.config.ApiException;
import com.careerbridge.healthcare.PregnancyJournalDtos.CreateJournalEntryRequest;
import com.careerbridge.healthcare.PregnancyJournalDtos.JournalEntryDto;
import com.careerbridge.healthcare.PregnancyJournalDtos.UpdateJournalEntryRequest;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/pregnancy/journal")
public class PregnancyJournalController {

    private final PregnancyJournalRepository journalRepository;

    public PregnancyJournalController(PregnancyJournalRepository journalRepository) {
        this.journalRepository = journalRepository;
    }

    @GetMapping
    public Map<String, Object> listEntries(@RequestParam(required = false) Integer week) {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();
        String userId = currentUser.getId();

        List<PregnancyJournal> entries;
        if (week != null) {
            if (week < 1 || week > 40) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Pregnancy week must be between 1 and 40.");
            }
            entries = journalRepository.findByUserIdAndPregnancyWeekOrderByEntryDateDescCreatedAtDesc(userId, week);
        } else {
            entries = journalRepository.findByUserIdOrderByEntryDateDescCreatedAtDesc(userId);
        }

        List<JournalEntryDto> dtos = entries.stream().map(JournalEntryDto::from).toList();
        return Map.of("entries", dtos, "total", dtos.size());
    }

    @GetMapping("/{id}")
    public Map<String, Object> getEntry(@PathVariable String id) {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();
        PregnancyJournal entry = journalRepository.findByIdAndUserId(id, currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Journal entry not found."));

        return Map.of("entry", JournalEntryDto.from(entry));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createEntry(@RequestBody CreateJournalEntryRequest request) {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();

        if (request == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body is required.");
        }
        if (request.pregnancyWeek() == null || request.pregnancyWeek() < 1 || request.pregnancyWeek() > 40) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid pregnancy week (1–40) is required.");
        }
        if (request.title() == null || request.title().trim().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Journal entry title is required.");
        }
        if (request.title().trim().length() > 255) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Journal entry title cannot exceed 255 characters.");
        }
        if (request.content() == null || request.content().trim().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Journal entry content is required.");
        }

        LocalDate date = parseDateOrDefault(request.entryDate());

        PregnancyJournal entry = new PregnancyJournal(
                currentUser.getId(),
                request.pregnancyWeek(),
                date,
                request.title().trim(),
                request.content().trim()
        );

        PregnancyJournal saved = journalRepository.save(entry);
        return Map.of(
                "message", "Journal entry recorded successfully.",
                "entry", JournalEntryDto.from(saved)
        );
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> updateEntry(
            @PathVariable String id,
            @RequestBody UpdateJournalEntryRequest request
    ) {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();

        PregnancyJournal entry = journalRepository.findByIdAndUserId(id, currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Journal entry not found or unauthorized."));

        if (request == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Request body is required.");
        }
        if (request.pregnancyWeek() != null) {
            if (request.pregnancyWeek() < 1 || request.pregnancyWeek() > 40) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Pregnancy week must be between 1 and 40.");
            }
            entry.setPregnancyWeek(request.pregnancyWeek());
        }
        if (request.title() != null) {
            if (request.title().trim().isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Journal title cannot be empty.");
            }
            if (request.title().trim().length() > 255) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Journal title cannot exceed 255 characters.");
            }
            entry.setTitle(request.title().trim());
        }
        if (request.content() != null) {
            if (request.content().trim().isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Journal content cannot be empty.");
            }
            entry.setContent(request.content().trim());
        }
        if (request.entryDate() != null && !request.entryDate().trim().isBlank()) {
            entry.setEntryDate(parseDateOrDefault(request.entryDate()));
        }

        PregnancyJournal updated = journalRepository.save(entry);
        return Map.of(
                "message", "Journal entry updated successfully.",
                "entry", JournalEntryDto.from(updated)
        );
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> deleteEntry(@PathVariable String id) {
        AuthenticatedUser currentUser = SecurityUtils.requireCurrentUser();

        PregnancyJournal entry = journalRepository.findByIdAndUserId(id, currentUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Journal entry not found or unauthorized."));

        journalRepository.delete(entry);
        return Map.of("message", "Journal entry deleted successfully.", "id", id);
    }

    private LocalDate parseDateOrDefault(String dateStr) {
        if (dateStr == null || dateStr.trim().isBlank()) {
            return LocalDate.now();
        }
        try {
            return LocalDate.parse(dateStr.trim().substring(0, 10));
        } catch (DateTimeParseException | IndexOutOfBoundsException ex) {
            return LocalDate.now();
        }
    }
}

