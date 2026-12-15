package com.careerbridge.profiles;

import com.careerbridge.admin.AuditService;
import com.careerbridge.common.JsonUtils;
import com.careerbridge.companies.Company;
import com.careerbridge.companies.CompanyRepository;
import com.careerbridge.config.ApiException;
import com.careerbridge.healthcare.HealthcareFacility;
import com.careerbridge.healthcare.HealthcareFacilityRepository;
import com.careerbridge.healthcare.HospitalStaff;
import com.careerbridge.healthcare.HospitalStaffRepository;
import com.careerbridge.notifications.NotificationService;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
public class OrganizationProfileRevisionService {

    public static final String ORG_HOSPITAL = "HOSPITAL";
    public static final String ORG_COMPANY = "COMPANY";

    public static final String STATUS_APPROVED = "APPROVED";
    public static final String STATUS_PENDING = "PENDING_APPROVAL";
    public static final String STATUS_REJECTED = "REJECTED";
    public static final String STATUS_NOT_SUBMITTED = "NOT_SUBMITTED";

    private static final List<String> HOSPITAL_FIELDS = List.of(
            "name", "registrationNumber", "facilityType", "location", "city", "state",
            "phone", "emergencyPhone", "email", "websiteUrl", "contactPersonName",
            "description", "specialties", "facilitiesJson", "maternityServicesJson",
            "registrationCertificateUrl", "verificationDocumentsUrl"
    );

    private static final List<String> COMPANY_FIELDS = List.of(
            "name", "registrationNumber", "industry", "companySize", "address", "location",
            "contactPerson", "contactEmail", "contactPhone", "website", "description",
            "hiringInfo", "logoUrl", "verificationDocumentsUrl"
    );

    private final ProfileRevisionRepository revisionRepository;
    private final HealthcareFacilityRepository facilityRepository;
    private final CompanyRepository companyRepository;
    private final HospitalStaffRepository staffRepository;
    private final ProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final JsonUtils jsonUtils;

    public OrganizationProfileRevisionService(
            ProfileRevisionRepository revisionRepository,
            HealthcareFacilityRepository facilityRepository,
            CompanyRepository companyRepository,
            HospitalStaffRepository staffRepository,
            ProfileRepository profileRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            AuditService auditService,
            JsonUtils jsonUtils
    ) {
        this.revisionRepository = revisionRepository;
        this.facilityRepository = facilityRepository;
        this.companyRepository = companyRepository;
        this.staffRepository = staffRepository;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.jsonUtils = jsonUtils;
    }

    public Map<String, Object> buildHospitalSnapshot(HealthcareFacility f) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", nullToEmpty(f.getName()));
        m.put("registrationNumber", nullToEmpty(f.getRegistrationNumber()));
        m.put("facilityType", nullToEmpty(f.getFacilityType() != null ? f.getFacilityType() : "HOSPITAL"));
        m.put("location", nullToEmpty(f.getLocation()));
        m.put("city", nullToEmpty(f.getCity()));
        m.put("state", nullToEmpty(f.getState()));
        m.put("phone", nullToEmpty(f.getPhone()));
        m.put("emergencyPhone", nullToEmpty(f.getEmergencyPhone()));
        m.put("email", nullToEmpty(f.getEmail()));
        m.put("websiteUrl", nullToEmpty(f.getWebsiteUrl()));
        m.put("contactPersonName", nullToEmpty(f.getContactPersonName()));
        m.put("description", nullToEmpty(f.getDescription()));
        m.put("specialties", nullToEmpty(f.getSpecialties()));
        m.put("facilitiesJson", nullToEmpty(f.getFacilitiesJson()));
        m.put("maternityServicesJson", nullToEmpty(f.getMaternityServicesJson()));
        m.put("registrationCertificateUrl", nullToEmpty(f.getRegistrationCertificateUrl()));
        m.put("verificationDocumentsUrl", nullToEmpty(f.getVerificationDocumentsUrl()));
        return m;
    }

    public Map<String, Object> buildCompanySnapshot(Company c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", nullToEmpty(c.getName()));
        m.put("registrationNumber", nullToEmpty(c.getRegistrationNumber()));
        m.put("industry", nullToEmpty(c.getIndustry()));
        m.put("companySize", nullToEmpty(c.getCompanySize()));
        m.put("address", nullToEmpty(c.getAddress()));
        m.put("location", nullToEmpty(c.getLocation()));
        m.put("contactPerson", nullToEmpty(c.getContactPerson()));
        m.put("contactEmail", nullToEmpty(c.getContactEmail()));
        m.put("contactPhone", nullToEmpty(c.getContactPhone()));
        m.put("website", nullToEmpty(c.getWebsite()));
        m.put("description", nullToEmpty(c.getDescription()));
        m.put("hiringInfo", nullToEmpty(c.getHiringInfo()));
        m.put("logoUrl", nullToEmpty(c.getLogoUrl()));
        m.put("verificationDocumentsUrl", nullToEmpty(c.getVerificationDocumentsUrl()));
        return m;
    }

    public Map<String, Object> getHospitalProfileState(HealthcareFacility facility, HospitalStaff staff) {
        List<ProfileRevision> history = revisionRepository
                .findByOrganizationTypeAndOrganizationIdOrderByRevisionNumberDesc(ORG_HOSPITAL, facility.getId());
        ProfileRevision pending = history.stream()
                .filter(r -> STATUS_PENDING.equalsIgnoreCase(r.getStatus()))
                .findFirst().orElse(null);
        ProfileRevision latest = history.isEmpty() ? null : history.get(0);

        String profileStatus = resolveHospitalProfileStatus(facility, pending, latest);
        List<HospitalStaff> activeDoctors = staffRepository
                .findByHospitalIdAndStaffRoleAndIsActiveTrueOrderByFullNameAsc(facility.getId(), "DOCTOR");

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("hospital", facility);
        res.put("approvedProfile", buildHospitalSnapshot(facility));
        res.put("profileStatus", profileStatus);
        res.put("pendingRevision", pending != null ? toRevisionDto(pending) : null);
        res.put("latestRevision", latest != null ? toRevisionDto(latest) : null);
        res.put("history", history.stream().map(this::toRevisionDto).toList());
        res.put("doctors", activeDoctors);
        res.put("staff", staff);
        return res;
    }

    public Map<String, Object> getCompanyProfileState(Company company, Profile ownerProfile) {
        List<ProfileRevision> history = revisionRepository
                .findByOrganizationTypeAndOrganizationIdOrderByRevisionNumberDesc(ORG_COMPANY, company.getId());
        ProfileRevision pending = history.stream()
                .filter(r -> STATUS_PENDING.equalsIgnoreCase(r.getStatus()))
                .findFirst().orElse(null);
        ProfileRevision latest = history.isEmpty() ? null : history.get(0);

        String profileStatus = resolveCompanyProfileStatus(company, pending, latest);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("company", company);
        res.put("approvedProfile", buildCompanySnapshot(company));
        res.put("profileStatus", profileStatus);
        res.put("pendingRevision", pending != null ? toRevisionDto(pending) : null);
        res.put("latestRevision", latest != null ? toRevisionDto(latest) : null);
        res.put("history", history.stream().map(this::toRevisionDto).toList());
        res.put("profile", ownerProfile);
        return res;
    }

    @Transactional
    public Map<String, Object> submitHospitalRevision(
            HealthcareFacility facility,
            AuthenticatedUser submitter,
            String submitterDisplayName,
            Map<String, Object> body
    ) {
        revisionRepository.findFirstByOrganizationTypeAndOrganizationIdAndStatusOrderByRevisionNumberDesc(
                        ORG_HOSPITAL, facility.getId(), STATUS_PENDING)
                .ifPresent(existing -> {
                    throw new ApiException(HttpStatus.CONFLICT,
                            "A hospital profile revision (#" + existing.getRevisionNumber() + ") is already pending admin approval. Please wait for review before submitting another change.");
                });

        Map<String, Object> previous = buildHospitalSnapshot(facility);
        Map<String, Object> proposed = new LinkedHashMap<>(previous);

        mergeField(proposed, body, "name", "name");
        mergeField(proposed, body, "registrationNumber", "registrationNumber");
        mergeField(proposed, body, "facilityType", "facilityType");
        mergeField(proposed, body, "location", "location");
        mergeField(proposed, body, "city", "city");
        mergeField(proposed, body, "state", "state");
        mergeField(proposed, body, "phone", "phone");
        mergeField(proposed, body, "emergencyPhone", "emergencyPhone");
        mergeField(proposed, body, "email", "email");
        mergeField(proposed, body, "websiteUrl", "websiteUrl");
        mergeField(proposed, body, "contactPersonName", "contactPersonName");
        mergeField(proposed, body, "description", "description");
        mergeField(proposed, body, "specialties", "specialties");
        mergeField(proposed, body, "facilitiesJson", "facilities");
        mergeField(proposed, body, "facilitiesJson", "facilitiesJson");
        mergeField(proposed, body, "maternityServicesJson", "maternityServices");
        mergeField(proposed, body, "maternityServicesJson", "maternityServicesJson");
        mergeField(proposed, body, "registrationCertificateUrl", "registrationCertificateUrl");
        mergeField(proposed, body, "verificationDocumentsUrl", "verificationDocumentsUrl");

        // Validate required hospital fields
        requireNonBlank(proposed.get("name"), "Hospital Name is required.");
        requireNonBlank(proposed.get("registrationNumber"), "Hospital Registration Number is required.");
        requireNonBlank(proposed.get("location"), "Hospital Address/Location is required.");
        requireNonBlank(proposed.get("city"), "City is required.");
        requireNonBlank(proposed.get("phone"), "Primary Contact Phone is required.");
        validateOptionalEmail(proposed.get("email"), "Official Hospital Email");
        validateOptionalUrl(proposed.get("websiteUrl"), "Hospital Website URL");

        List<String> changedFields = computeChangedFields(HOSPITAL_FIELDS, previous, proposed);
        if (changedFields.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "No changes detected compared to your currently approved hospital profile.");
        }

        int nextRev = revisionRepository
                .findFirstByOrganizationTypeAndOrganizationIdOrderByRevisionNumberDesc(ORG_HOSPITAL, facility.getId())
                .map(r -> (r.getRevisionNumber() == null ? 0 : r.getRevisionNumber()) + 1)
                .orElse(1);

        ProfileRevision rev = new ProfileRevision();
        rev.setOrganizationType(ORG_HOSPITAL);
        rev.setOrganizationId(facility.getId());
        rev.setOrganizationName(String.valueOf(proposed.get("name")));
        rev.setRevisionNumber(nextRev);
        rev.setStatus(STATUS_PENDING);
        rev.setPreviousDataJson(jsonUtils.toJson(previous));
        rev.setProposedDataJson(jsonUtils.toJson(proposed));
        rev.setChangedFieldsJson(jsonUtils.toJson(changedFields));
        rev.setSubmittedByUserId(submitter.getId());
        rev.setSubmittedByName(submitterDisplayName != null && !submitterDisplayName.isBlank() ? submitterDisplayName : submitter.getEmail());
        rev.setSubmittedByEmail(submitter.getEmail());
        rev.setSubmittedAt(Instant.now());
        rev = revisionRepository.save(rev);

        // Keep existing approved profile fields untouched; only mark revision status pending
        facility.setProfileApprovalStatus(STATUS_PENDING);
        facility = facilityRepository.save(facility);

        notificationService.notifyRole(
                "ADMIN",
                "ADMIN",
                "Profile Approvals",
                "Hospital Profile Approval Request: " + facility.getName(),
                rev.getSubmittedByName() + " submitted profile revision #" + nextRev + " (" + String.join(", ", changedFields) + ") for review.",
                "PROFILE_REVISION_SUBMITTED",
                rev.getId(),
                submitter.getId(),
                rev.getSubmittedByName()
        );

        auditService.log(submitter.getId(), "HOSPITAL_PROFILE_REVISION_SUBMITTED",
                "Submitted hospital profile revision #" + nextRev + " for " + facility.getName() + " (fields: " + String.join(", ", changedFields) + ")");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Hospital profile update submitted for Admin approval. Your existing approved profile remains live until approved.");
        out.put("hospital", facility);
        out.put("approvedProfile", previous);
        out.put("profileStatus", STATUS_PENDING);
        out.put("revision", toRevisionDto(rev));
        return out;
    }

    @Transactional
    public Map<String, Object> submitCompanyRevision(
            Company company,
            AuthenticatedUser submitter,
            String submitterDisplayName,
            Map<String, Object> body
    ) {
        revisionRepository.findFirstByOrganizationTypeAndOrganizationIdAndStatusOrderByRevisionNumberDesc(
                        ORG_COMPANY, company.getId(), STATUS_PENDING)
                .ifPresent(existing -> {
                    throw new ApiException(HttpStatus.CONFLICT,
                            "A company profile revision (#" + existing.getRevisionNumber() + ") is already pending admin approval. Please wait for review before submitting another update.");
                });

        Map<String, Object> previous = buildCompanySnapshot(company);
        Map<String, Object> proposed = new LinkedHashMap<>(previous);

        mergeField(proposed, body, "name", "name");
        mergeField(proposed, body, "name", "companyName");
        mergeField(proposed, body, "registrationNumber", "registrationNumber");
        mergeField(proposed, body, "industry", "industry");
        mergeField(proposed, body, "companySize", "companySize");
        mergeField(proposed, body, "companySize", "size");
        mergeField(proposed, body, "address", "address");
        mergeField(proposed, body, "location", "location");
        mergeField(proposed, body, "contactPerson", "contactPerson");
        mergeField(proposed, body, "contactEmail", "contactEmail");
        mergeField(proposed, body, "contactEmail", "email");
        mergeField(proposed, body, "contactPhone", "contactPhone");
        mergeField(proposed, body, "website", "website");
        mergeField(proposed, body, "description", "description");
        mergeField(proposed, body, "hiringInfo", "hiringInfo");
        mergeField(proposed, body, "logoUrl", "logoUrl");
        mergeField(proposed, body, "verificationDocumentsUrl", "verificationDocumentsUrl");

        requireNonBlank(proposed.get("name"), "Company Name is required.");
        requireNonBlank(proposed.get("industry"), "Industry is required.");
        if (isBlank(proposed.get("address")) && isBlank(proposed.get("location"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Company Address or Location is required.");
        }
        validateOptionalEmail(proposed.get("contactEmail"), "Company Contact Email");
        validateOptionalUrl(proposed.get("website"), "Company Website URL");

        List<String> changedFields = computeChangedFields(COMPANY_FIELDS, previous, proposed);
        if (changedFields.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "No changes detected compared to your currently approved company profile.");
        }

        int nextRev = revisionRepository
                .findFirstByOrganizationTypeAndOrganizationIdOrderByRevisionNumberDesc(ORG_COMPANY, company.getId())
                .map(r -> (r.getRevisionNumber() == null ? 0 : r.getRevisionNumber()) + 1)
                .orElse(1);

        ProfileRevision rev = new ProfileRevision();
        rev.setOrganizationType(ORG_COMPANY);
        rev.setOrganizationId(company.getId());
        rev.setOrganizationName(String.valueOf(proposed.get("name")));
        rev.setRevisionNumber(nextRev);
        rev.setStatus(STATUS_PENDING);
        rev.setPreviousDataJson(jsonUtils.toJson(previous));
        rev.setProposedDataJson(jsonUtils.toJson(proposed));
        rev.setChangedFieldsJson(jsonUtils.toJson(changedFields));
        rev.setSubmittedByUserId(submitter.getId());
        rev.setSubmittedByName(submitterDisplayName != null && !submitterDisplayName.isBlank() ? submitterDisplayName : submitter.getEmail());
        rev.setSubmittedByEmail(submitter.getEmail());
        rev.setSubmittedAt(Instant.now());
        rev = revisionRepository.save(rev);

        // Keep existing approved company details intact while revision awaits Admin review
        company.setProfileApprovalStatus(STATUS_PENDING);
        company = companyRepository.save(company);

        notificationService.notifyRole(
                "ADMIN",
                "ADMIN",
                "Profile Approvals",
                "Company Profile Approval Request: " + company.getName(),
                rev.getSubmittedByName() + " submitted company profile revision #" + nextRev + " (" + String.join(", ", changedFields) + ") for review.",
                "PROFILE_REVISION_SUBMITTED",
                rev.getId(),
                submitter.getId(),
                rev.getSubmittedByName()
        );

        auditService.log(submitter.getId(), "COMPANY_PROFILE_REVISION_SUBMITTED",
                "Submitted company profile revision #" + nextRev + " for " + company.getName() + " (fields: " + String.join(", ", changedFields) + ")");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Company profile update submitted for Admin approval. Your currently approved profile remains active until approved.");
        out.put("company", company);
        out.put("approvedProfile", previous);
        out.put("profileStatus", STATUS_PENDING);
        out.put("revision", toRevisionDto(rev));
        return out;
    }

    public Map<String, Object> listRevisionsForAdmin(String orgType, String status, String search) {
        List<ProfileRevision> all = revisionRepository.findAllByOrderBySubmittedAtDesc();

        long pendingCount = all.stream().filter(r -> STATUS_PENDING.equalsIgnoreCase(r.getStatus())).count();
        long approvedCount = all.stream().filter(r -> STATUS_APPROVED.equalsIgnoreCase(r.getStatus())).count();
        long rejectedCount = all.stream().filter(r -> STATUS_REJECTED.equalsIgnoreCase(r.getStatus())).count();
        long hospitalCount = all.stream().filter(r -> ORG_HOSPITAL.equalsIgnoreCase(r.getOrganizationType())).count();
        long companyCount = all.stream().filter(r -> ORG_COMPANY.equalsIgnoreCase(r.getOrganizationType())).count();

        String typeFilter = orgType != null ? orgType.trim().toUpperCase() : "ALL";
        String statusFilter = status != null ? status.trim().toUpperCase() : "ALL";
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> filtered = all.stream()
                .filter(r -> "ALL".equals(typeFilter) || typeFilter.equalsIgnoreCase(r.getOrganizationType()))
                .filter(r -> "ALL".equals(statusFilter)
                        || statusFilter.equalsIgnoreCase(r.getStatus())
                        || ("PENDING".equals(statusFilter) && STATUS_PENDING.equalsIgnoreCase(r.getStatus())))
                .filter(r -> {
                    if (q.isEmpty()) return true;
                    return (r.getOrganizationName() != null && r.getOrganizationName().toLowerCase().contains(q))
                            || (r.getSubmittedByName() != null && r.getSubmittedByName().toLowerCase().contains(q))
                            || (r.getSubmittedByEmail() != null && r.getSubmittedByEmail().toLowerCase().contains(q));
                })
                .sorted(Comparator
                        .comparingInt((ProfileRevision r) -> STATUS_PENDING.equalsIgnoreCase(r.getStatus()) ? 0 : 1)
                        .thenComparing(ProfileRevision::getSubmittedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toRevisionDto)
                .toList();

        Map<String, Object> counts = Map.of(
                "total", all.size(),
                "pending", pendingCount,
                "approved", approvedCount,
                "rejected", rejectedCount,
                "hospitals", hospitalCount,
                "companies", companyCount
        );
        return Map.of(
                "revisions", filtered,
                "summary", counts,
                "counts", counts
        );
    }

    public Map<String, Object> getRevisionDetails(String revisionId) {
        ProfileRevision rev = revisionRepository.findById(revisionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profile revision request not found."));
        Map<String, Object> dto = toRevisionDto(rev);
        Map<String, Object> comparison = new LinkedHashMap<>();
        comparison.put("previous", dto.get("previousData"));
        comparison.put("proposed", dto.get("proposedData"));
        comparison.put("changedFields", dto.get("changedFields"));
        return Map.of("revision", dto, "comparison", comparison);
    }

    @Transactional
    public Map<String, Object> approveRevision(String revisionId, AuthenticatedUser adminUser, String adminNotes) {
        ensureAdminReviewer(adminUser);
        ProfileRevision rev = revisionRepository.findById(revisionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profile revision request not found."));

        if (adminUser.getId().equals(rev.getSubmittedByUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Submitters cannot approve their own profile changes.");
        }
        if (!STATUS_PENDING.equalsIgnoreCase(rev.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Only PENDING_APPROVAL revisions can be approved. Current status: " + rev.getStatus());
        }

        Map<String, Object> proposed = jsonUtils.parseMap(rev.getProposedDataJson());
        String adminName = resolveUserDisplayName(adminUser);
        Instant now = Instant.now();

        if (ORG_HOSPITAL.equalsIgnoreCase(rev.getOrganizationType())) {
            HealthcareFacility facility = facilityRepository.findById(rev.getOrganizationId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Target hospital facility not found."));
            applyHospitalSnapshot(facility, proposed);
            facility.setProfileApprovalStatus(STATUS_APPROVED);
            facility = facilityRepository.save(facility);

            rev.setOrganizationName(facility.getName());
            rev.setStatus(STATUS_APPROVED);
            rev.setReviewedByUserId(adminUser.getId());
            rev.setReviewedByName(adminName);
            rev.setReviewedAt(now);
            rev.setAdminNotes(adminNotes);
            rev.setRejectionReason(null);
            rev = revisionRepository.save(rev);

            notificationService.notifyHospitalCareTeam(
                    facility.getId(),
                    "HOSPITAL_ADMIN",
                    null,
                    "Profile Updates",
                    "Hospital Profile Update Approved: " + facility.getName(),
                    "Your submitted hospital profile revision #" + rev.getRevisionNumber() + " was approved by " + adminName + " and is now published live.",
                    "PROFILE_REVISION_APPROVED",
                    rev.getId(),
                    adminUser.getId(),
                    adminName
            );
            auditService.log(adminUser.getId(), "HOSPITAL_PROFILE_REVISION_APPROVED",
                    "Approved hospital profile revision #" + rev.getRevisionNumber() + " for " + facility.getName());

            return Map.of(
                    "message", "Hospital profile changes approved and published.",
                    "revision", toRevisionDto(rev),
                    "hospital", facility
            );
        } else {
            Company company = companyRepository.findById(rev.getOrganizationId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Target company profile not found."));
            applyCompanySnapshot(company, proposed);
            company.setProfileApprovalStatus(STATUS_APPROVED);
            company = companyRepository.save(company);

            // Keep linked employer Profile summary synchronized after approval
            final String compName = company.getName();
            final String compDesc = company.getDescription();
            final String compInd = company.getIndustry();
            final String compLoc = company.getLocation();
            profileRepository.findByUserId(company.getOwnerUserId()).ifPresent(p -> {
                p.setHeadline("Hiring Partner @ " + compName);
                if (compDesc != null) p.setBio(compDesc);
                if (compInd != null) p.setPreviousIndustry(compInd);
                if (compLoc != null) p.setPreferredLocation(compLoc);
                profileRepository.save(p);
            });

            rev.setOrganizationName(company.getName());
            rev.setStatus(STATUS_APPROVED);
            rev.setReviewedByUserId(adminUser.getId());
            rev.setReviewedByName(adminName);
            rev.setReviewedAt(now);
            rev.setAdminNotes(adminNotes);
            rev.setRejectionReason(null);
            rev = revisionRepository.save(rev);

            notificationService.createNotification(
                    company.getOwnerUserId(),
                    "EMPLOYER",
                    "Company Updates",
                    "Company Profile Approved: " + company.getName(),
                    "Your submitted company profile revision #" + rev.getRevisionNumber() + " was approved by " + adminName + " and is now live.",
                    "PROFILE_REVISION_APPROVED",
                    rev.getId(),
                    adminUser.getId(),
                    adminName,
                    "EMPLOYER"
            );
            auditService.log(adminUser.getId(), "COMPANY_PROFILE_REVISION_APPROVED",
                    "Approved company profile revision #" + rev.getRevisionNumber() + " for " + company.getName());

            return Map.of(
                    "message", "Company profile changes approved and published.",
                    "revision", toRevisionDto(rev),
                    "company", company
            );
        }
    }

    @Transactional
    public Map<String, Object> rejectRevision(String revisionId, AuthenticatedUser adminUser, String rejectionReason) {
        ensureAdminReviewer(adminUser);
        if (rejectionReason == null || rejectionReason.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "An admin rejection reason is required when rejecting a profile revision.");
        }

        ProfileRevision rev = revisionRepository.findById(revisionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Profile revision request not found."));

        if (adminUser.getId().equals(rev.getSubmittedByUserId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Submitters cannot review their own profile changes.");
        }
        if (!STATUS_PENDING.equalsIgnoreCase(rev.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Only PENDING_APPROVAL revisions can be rejected. Current status: " + rev.getStatus());
        }

        String adminName = resolveUserDisplayName(adminUser);
        Instant now = Instant.now();
        String trimmedReason = rejectionReason.trim();

        rev.setStatus(STATUS_REJECTED);
        rev.setRejectionReason(trimmedReason);
        rev.setReviewedByUserId(adminUser.getId());
        rev.setReviewedByName(adminName);
        rev.setReviewedAt(now);
        rev = revisionRepository.save(rev);

        if (ORG_HOSPITAL.equalsIgnoreCase(rev.getOrganizationType())) {
            HealthcareFacility facility = facilityRepository.findById(rev.getOrganizationId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Target hospital facility not found."));
            // Retain existing approved profile untouched; mark status REJECTED so admin team can edit and resubmit
            facility.setProfileApprovalStatus(STATUS_REJECTED);
            facilityRepository.save(facility);

            notificationService.notifyHospitalCareTeam(
                    facility.getId(),
                    "HOSPITAL_ADMIN",
                    null,
                    "Profile Updates",
                    "Hospital Profile Revision Rejected",
                    "Your profile revision #" + rev.getRevisionNumber() + " for " + facility.getName()
                            + " was rejected. Reason: " + trimmedReason
                            + ". Your previous approved profile remains live. Please update and resubmit from Settings > Hospital Profile.",
                    "PROFILE_REVISION_REJECTED",
                    rev.getId(),
                    adminUser.getId(),
                    adminName
            );
            auditService.log(adminUser.getId(), "HOSPITAL_PROFILE_REVISION_REJECTED",
                    "Rejected hospital profile revision #" + rev.getRevisionNumber() + " for " + facility.getName() + ". Reason: " + trimmedReason);
        } else {
            Company company = companyRepository.findById(rev.getOrganizationId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Target company profile not found."));
            // Retain existing approved company profile untouched
            company.setProfileApprovalStatus(STATUS_REJECTED);
            companyRepository.save(company);

            notificationService.createNotification(
                    company.getOwnerUserId(),
                    "EMPLOYER",
                    "Company Updates",
                    "Company Profile Revision Rejected",
                    "Your company profile revision #" + rev.getRevisionNumber() + " for " + company.getName()
                            + " was rejected. Reason: " + trimmedReason
                            + ". Your previous approved profile remains active. Please update and resubmit from Settings > Company Profile.",
                    "PROFILE_REVISION_REJECTED",
                    rev.getId(),
                    adminUser.getId(),
                    adminName,
                    "EMPLOYER"
            );
            auditService.log(adminUser.getId(), "COMPANY_PROFILE_REVISION_REJECTED",
                    "Rejected company profile revision #" + rev.getRevisionNumber() + " for " + company.getName() + ". Reason: " + trimmedReason);
        }

        return Map.of(
                "message", "Profile revision rejected with feedback sent to the organization.",
                "revision", toRevisionDto(rev)
        );
    }

    private void applyHospitalSnapshot(HealthcareFacility f, Map<String, Object> data) {
        if (hasValue(data, "name")) f.setName(str(data.get("name")));
        if (hasValue(data, "registrationNumber")) f.setRegistrationNumber(str(data.get("registrationNumber")));
        if (hasValue(data, "facilityType")) f.setFacilityType(str(data.get("facilityType")));
        if (hasValue(data, "location")) f.setLocation(str(data.get("location")));
        if (hasValue(data, "city")) f.setCity(str(data.get("city")));
        if (data.containsKey("state")) f.setState(str(data.get("state")));
        if (hasValue(data, "phone")) f.setPhone(str(data.get("phone")));
        if (data.containsKey("emergencyPhone")) f.setEmergencyPhone(str(data.get("emergencyPhone")));
        if (data.containsKey("email")) f.setEmail(str(data.get("email")));
        if (data.containsKey("websiteUrl")) f.setWebsiteUrl(str(data.get("websiteUrl")));
        if (data.containsKey("contactPersonName")) f.setContactPersonName(str(data.get("contactPersonName")));
        if (data.containsKey("description")) f.setDescription(str(data.get("description")));
        if (data.containsKey("specialties") && !isBlank(data.get("specialties"))) f.setSpecialties(str(data.get("specialties")));
        if (data.containsKey("facilitiesJson")) f.setFacilitiesJson(str(data.get("facilitiesJson")));
        if (data.containsKey("maternityServicesJson")) f.setMaternityServicesJson(str(data.get("maternityServicesJson")));
        if (data.containsKey("registrationCertificateUrl")) f.setRegistrationCertificateUrl(str(data.get("registrationCertificateUrl")));
        if (data.containsKey("verificationDocumentsUrl")) f.setVerificationDocumentsUrl(str(data.get("verificationDocumentsUrl")));
    }

    private void applyCompanySnapshot(Company c, Map<String, Object> data) {
        if (hasValue(data, "name")) c.setName(str(data.get("name")));
        if (data.containsKey("registrationNumber")) c.setRegistrationNumber(str(data.get("registrationNumber")));
        if (data.containsKey("industry")) c.setIndustry(str(data.get("industry")));
        if (data.containsKey("companySize")) c.setCompanySize(str(data.get("companySize")));
        if (data.containsKey("address")) c.setAddress(str(data.get("address")));
        if (data.containsKey("location")) c.setLocation(str(data.get("location")));
        if (data.containsKey("contactPerson")) c.setContactPerson(str(data.get("contactPerson")));
        if (data.containsKey("contactEmail")) c.setContactEmail(str(data.get("contactEmail")));
        if (data.containsKey("contactPhone")) c.setContactPhone(str(data.get("contactPhone")));
        if (data.containsKey("website")) c.setWebsite(str(data.get("website")));
        if (data.containsKey("description")) c.setDescription(str(data.get("description")));
        if (data.containsKey("hiringInfo")) c.setHiringInfo(str(data.get("hiringInfo")));
        if (data.containsKey("logoUrl")) c.setLogoUrl(str(data.get("logoUrl")));
        if (data.containsKey("verificationDocumentsUrl")) c.setVerificationDocumentsUrl(str(data.get("verificationDocumentsUrl")));
    }

    private String resolveHospitalProfileStatus(HealthcareFacility facility, ProfileRevision pending, ProfileRevision latest) {
        if (pending != null) return STATUS_PENDING;
        if (latest != null) {
            if (STATUS_REJECTED.equalsIgnoreCase(latest.getStatus())) return STATUS_REJECTED;
            if (STATUS_APPROVED.equalsIgnoreCase(latest.getStatus())) return STATUS_APPROVED;
        }
        if (facility.isVerificationApproved()) {
            return STATUS_APPROVED;
        }
        return STATUS_NOT_SUBMITTED;
    }

    private String resolveCompanyProfileStatus(Company company, ProfileRevision pending, ProfileRevision latest) {
        if (pending != null) return STATUS_PENDING;
        if (latest != null) {
            if (STATUS_REJECTED.equalsIgnoreCase(latest.getStatus())) return STATUS_REJECTED;
            if (STATUS_APPROVED.equalsIgnoreCase(latest.getStatus())) return STATUS_APPROVED;
        }
        String ver = company.getVerificationStatus();
        if ("VERIFIED".equalsIgnoreCase(ver) || "APPROVED".equalsIgnoreCase(ver)) {
            if ("Partner Organization".equalsIgnoreCase(company.getName()) && isBlank(company.getIndustry())) {
                return STATUS_NOT_SUBMITTED;
            }
            return STATUS_APPROVED;
        }
        return STATUS_NOT_SUBMITTED;
    }

    public Map<String, Object> toRevisionDto(ProfileRevision rev) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", rev.getId());
        dto.put("organizationType", rev.getOrganizationType());
        dto.put("organizationId", rev.getOrganizationId());
        dto.put("organizationName", rev.getOrganizationName());
        dto.put("revisionNumber", rev.getRevisionNumber());
        dto.put("status", rev.getStatus());
        dto.put("previousData", jsonUtils.parseMap(rev.getPreviousDataJson()));
        dto.put("proposedData", jsonUtils.parseMap(rev.getProposedDataJson()));
        dto.put("changedFields", jsonUtils.parseStringList(rev.getChangedFieldsJson()));
        dto.put("submittedByUserId", rev.getSubmittedByUserId());
        dto.put("submittedByName", rev.getSubmittedByName());
        dto.put("submittedByEmail", rev.getSubmittedByEmail());
        dto.put("submittedAt", rev.getSubmittedAt());
        dto.put("reviewedByUserId", rev.getReviewedByUserId());
        dto.put("reviewedByName", rev.getReviewedByName());
        dto.put("reviewedAt", rev.getReviewedAt());
        dto.put("rejectionReason", rev.getRejectionReason());
        dto.put("adminNotes", rev.getAdminNotes());
        return dto;
    }

    private List<String> computeChangedFields(List<String> keys, Map<String, Object> prev, Map<String, Object> prop) {
        List<String> changed = new ArrayList<>();
        for (String key : keys) {
            String a = nullToEmpty(prev.get(key));
            String b = nullToEmpty(prop.get(key));
            if (!Objects.equals(a, b)) {
                changed.add(key);
            }
        }
        return changed;
    }

    private void mergeField(Map<String, Object> target, Map<String, Object> body, String targetKey, String bodyKey) {
        if (body != null && body.containsKey(bodyKey)) {
            target.put(targetKey, nullToEmpty(body.get(bodyKey)));
        }
    }

    private void ensureAdminReviewer(AuthenticatedUser user) {
        if (user == null || !"ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only authorized administrators can review profile revisions.");
        }
    }

    private String resolveUserDisplayName(AuthenticatedUser user) {
        return profileRepository.findByUserId(user.getId())
                .map(Profile::getFullName)
                .filter(n -> n != null && !n.isBlank())
                .orElse(user.getEmail() != null ? user.getEmail() : "Platform Admin");
    }

    private void requireNonBlank(Object val, String message) {
        if (isBlank(val)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, message);
        }
    }

    private void validateOptionalEmail(Object val, String label) {
        String s = nullToEmpty(val);
        if (!s.isEmpty() && !s.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, label + " must be a valid email address.");
        }
    }

    private void validateOptionalUrl(Object val, String label) {
        String s = nullToEmpty(val);
        if (!s.isEmpty() && !s.matches("^(https?://|/uploads/|data:).*$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, label + " must start with http:// or https://.");
        }
    }

    private boolean hasValue(Map<String, Object> m, String key) {
        return m.containsKey(key) && !isBlank(m.get(key));
    }

    private boolean isBlank(Object o) {
        return o == null || o.toString().trim().isEmpty();
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private String nullToEmpty(Object o) {
        if (o == null) return "";
        if (o instanceof Collection<?> || o instanceof Map<?, ?>) {
            return jsonUtils.toJson(o);
        }
        return o.toString().trim();
    }
}
