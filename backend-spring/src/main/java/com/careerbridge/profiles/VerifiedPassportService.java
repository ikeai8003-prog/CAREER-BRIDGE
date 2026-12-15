package com.careerbridge.profiles;

import com.careerbridge.common.ResponseMapper;
import com.careerbridge.learning.Course;
import com.careerbridge.learning.LearningAssignmentSubmission;
import com.careerbridge.learning.LearningModule;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

/**
 * Generates verified Career Gap Passport entries strictly from validated passing
 * assignment submissions — replacing manual self-reported passport creation.
 */
@Service
public class VerifiedPassportService {

    private final PassportRepository passportRepository;
    private final ProfileRepository profileRepository;

    public VerifiedPassportService(PassportRepository passportRepository, ProfileRepository profileRepository) {
        this.passportRepository = passportRepository;
        this.profileRepository = profileRepository;
    }

    @Transactional
    public CareerGapPassportEntry recordVerifiedAssignmentCompletion(
            String userId,
            Course course,
            LearningModule module,
            LearningAssignmentSubmission submission
    ) {
        if (submission == null || !Boolean.TRUE.equals(submission.getPassed())) {
            throw new IllegalArgumentException("Passport entry can only be generated for passing assignment submissions.");
        }

        String courseId = course != null ? course.getId() : submission.getCourseId();
        String moduleId = module != null ? module.getId() : submission.getModuleId();

        CareerGapPassportEntry entry = passportRepository
                .findFirstByUserIdAndCourseIdAndModuleId(userId, courseId, moduleId)
                .orElseGet(CareerGapPassportEntry::new);

        String courseTitle = course != null && course.getTitle() != null ? course.getTitle() : "Verified Course";
        String modTitle = module != null && module.getTitle() != null ? module.getTitle() : "Assessment";
        String skillName = course != null && course.getSkillName() != null && !course.getSkillName().isBlank()
                ? course.getSkillName()
                : (course != null ? course.getCategory() : "Verified Skill");

        entry.setUserId(userId);
        entry.setCategory("CERTIFICATION");
        entry.setTitle(courseTitle + " — " + modTitle);
        entry.setOrganization(course != null && course.getProvider() != null ? course.getProvider() : "CareerBridge Academy");
        entry.setStartDate(LocalDate.now(ZoneOffset.UTC).toString());
        entry.setEndDate(LocalDate.now(ZoneOffset.UTC).toString());
        entry.setIsOngoing(false);
        entry.setSkillsDemonstrated(skillName);
        entry.setDescription(
                "Verified by CareerBridge assignment evaluation: achieved "
                        + submission.getScorePercent() + "% (passing threshold "
                        + submission.getPassingPercentage() + "%)."
        );
        entry.setVerifiedByAssignment(true);
        entry.setCourseId(courseId);
        entry.setModuleId(moduleId);
        entry.setAssignmentSubmissionId(submission.getId());
        entry.setScorePercent(submission.getScorePercent());
        entry.setPassingThresholdPercent(submission.getPassingPercentage());
        entry.setCompletedAt(submission.getSubmittedAt() != null ? submission.getSubmittedAt() : Instant.now());

        CareerGapPassportEntry saved = passportRepository.save(entry);

        profileRepository.findByUserId(userId).ifPresent(profile -> {
            long count = passportRepository.countByUserId(userId);
            profile.setReadinessScore(ResponseMapper.computeReadinessScore(profile, count));
            profileRepository.save(profile);
        });

        return saved;
    }
}
