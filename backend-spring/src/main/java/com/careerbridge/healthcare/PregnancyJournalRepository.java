package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PregnancyJournalRepository extends JpaRepository<PregnancyJournal, String> {

    List<PregnancyJournal> findByUserIdOrderByEntryDateDescCreatedAtDesc(String userId);

    List<PregnancyJournal> findByUserIdAndPregnancyWeekOrderByEntryDateDescCreatedAtDesc(String userId, Integer pregnancyWeek);

    Optional<PregnancyJournal> findByIdAndUserId(String id, String userId);

    void deleteByIdAndUserId(String id, String userId);
}

