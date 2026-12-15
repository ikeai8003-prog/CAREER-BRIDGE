package com.careerbridge.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public static class RegisterRequest {
        @NotBlank(message = "Valid email is required.")
        @Email(message = "Valid email is required.")
        private String email;

        @NotBlank(message = "Password must contain at least 8 characters including uppercase, lowercase, digit, and special character.")
        @Size(min = 8, message = "Password must contain at least 8 characters.")
        private String password;
        private String confirmPassword;

        @NotBlank(message = "Full name must be at least 2 characters.")
        @Size(min = 2, message = "Full name must be at least 2 characters.")
        private String fullName;

        private String phone;
        private String phoneCountryCode;
        private String phoneNationalNumber;
        private String countryIso;
        private String preferredLocation;
        private String locationCountry;
        private String locationState;
        private String locationCity;
        private String education;
        private String role = "RETURNER";
        private String lifeSituation = "CAREER_BREAK_RETURN";
        private String targetRole;
        private String previousRole;
        private String previousCompany;
        private String previousCTC;
        private String previousIndustry;
        private String previousEmploymentDetails;
        private Integer yearsExperience = 0;
        private String breakDuration;
        private String breakReason;
        private String breakReasonOther;
        private String pregnancyStage;
        private String expectedDeliveryDate;
        private String healthcareSupportPreferences;
        private String postpartumSupportPreferences;
        private String additionalSupportRequirements;
        private String leaveStartDate;
        private String expectedReturnDate;
        private String childcarePreference;
        private String preferredHospitalId;
        private String preferredHospitalName;
        private String companyName;
        private String dateOfBirth;
        private String emergencyContactName;
        private String emergencyContactPhone;
        private String emergencyContactRelation;
        private String skills = "Communication, Problem Solving";
        private Boolean consentAccepted = true;

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
        public String getConfirmPassword() { return confirmPassword; }
        public void setConfirmPassword(String confirmPassword) { this.confirmPassword = confirmPassword; }
        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
        public String getPhone() { return phone; }
        public void setPhone(String phone) { this.phone = phone; }
        public String getPhoneCountryCode() { return phoneCountryCode; }
        public void setPhoneCountryCode(String phoneCountryCode) { this.phoneCountryCode = phoneCountryCode; }
        public String getPhoneNationalNumber() { return phoneNationalNumber; }
        public void setPhoneNationalNumber(String phoneNationalNumber) { this.phoneNationalNumber = phoneNationalNumber; }
        public String getCountryIso() { return countryIso; }
        public void setCountryIso(String countryIso) { this.countryIso = countryIso; }
        public String getPreferredLocation() { return preferredLocation; }
        public void setPreferredLocation(String preferredLocation) { this.preferredLocation = preferredLocation; }
        public String getLocationCountry() { return locationCountry; }
        public void setLocationCountry(String locationCountry) { this.locationCountry = locationCountry; }
        public String getLocationState() { return locationState; }
        public void setLocationState(String locationState) { this.locationState = locationState; }
        public String getLocationCity() { return locationCity; }
        public void setLocationCity(String locationCity) { this.locationCity = locationCity; }
        public String getEducation() { return education; }
        public void setEducation(String education) { this.education = education; }
        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
        public String getLifeSituation() { return lifeSituation; }
        public void setLifeSituation(String lifeSituation) { this.lifeSituation = lifeSituation; }
        public String getTargetRole() { return targetRole; }
        public void setTargetRole(String targetRole) { this.targetRole = targetRole; }
        public String getPreviousRole() { return previousRole; }
        public void setPreviousRole(String previousRole) { this.previousRole = previousRole; }
        public String getPreviousCompany() { return previousCompany; }
        public void setPreviousCompany(String previousCompany) { this.previousCompany = previousCompany; }
        public String getPreviousCTC() { return previousCTC; }
        public void setPreviousCTC(String previousCTC) { this.previousCTC = previousCTC; }
        public String getPreviousIndustry() { return previousIndustry; }
        public void setPreviousIndustry(String previousIndustry) { this.previousIndustry = previousIndustry; }
        public String getPreviousEmploymentDetails() { return previousEmploymentDetails; }
        public void setPreviousEmploymentDetails(String previousEmploymentDetails) { this.previousEmploymentDetails = previousEmploymentDetails; }
        public Integer getYearsExperience() { return yearsExperience; }
        public void setYearsExperience(Integer yearsExperience) { this.yearsExperience = yearsExperience; }
        public String getBreakDuration() { return breakDuration; }
        public void setBreakDuration(String breakDuration) { this.breakDuration = breakDuration; }
        public String getBreakReason() { return breakReason; }
        public void setBreakReason(String breakReason) { this.breakReason = breakReason; }
        public String getBreakReasonOther() { return breakReasonOther; }
        public void setBreakReasonOther(String breakReasonOther) { this.breakReasonOther = breakReasonOther; }
        public String getPregnancyStage() { return pregnancyStage; }
        public void setPregnancyStage(String pregnancyStage) { this.pregnancyStage = pregnancyStage; }
        public String getExpectedDeliveryDate() { return expectedDeliveryDate; }
        public void setExpectedDeliveryDate(String expectedDeliveryDate) { this.expectedDeliveryDate = expectedDeliveryDate; }
        public String getHealthcareSupportPreferences() { return healthcareSupportPreferences; }
        public void setHealthcareSupportPreferences(String healthcareSupportPreferences) { this.healthcareSupportPreferences = healthcareSupportPreferences; }
        public String getPostpartumSupportPreferences() { return postpartumSupportPreferences; }
        public void setPostpartumSupportPreferences(String postpartumSupportPreferences) { this.postpartumSupportPreferences = postpartumSupportPreferences; }
        public String getAdditionalSupportRequirements() { return additionalSupportRequirements; }
        public void setAdditionalSupportRequirements(String additionalSupportRequirements) { this.additionalSupportRequirements = additionalSupportRequirements; }
        public String getLeaveStartDate() { return leaveStartDate; }
        public void setLeaveStartDate(String leaveStartDate) { this.leaveStartDate = leaveStartDate; }
        public String getExpectedReturnDate() { return expectedReturnDate; }
        public void setExpectedReturnDate(String expectedReturnDate) { this.expectedReturnDate = expectedReturnDate; }
        public String getChildcarePreference() { return childcarePreference; }
        public void setChildcarePreference(String childcarePreference) { this.childcarePreference = childcarePreference; }
        public String getPreferredHospitalId() { return preferredHospitalId; }
        public void setPreferredHospitalId(String preferredHospitalId) { this.preferredHospitalId = preferredHospitalId; }
        public String getPreferredHospitalName() { return preferredHospitalName; }
        public void setPreferredHospitalName(String preferredHospitalName) { this.preferredHospitalName = preferredHospitalName; }
        public String getCompanyName() { return companyName; }
        public void setCompanyName(String companyName) { this.companyName = companyName; }
        public String getDateOfBirth() { return dateOfBirth; }
        public void setDateOfBirth(String dateOfBirth) { this.dateOfBirth = dateOfBirth; }
        public String getEmergencyContactName() { return emergencyContactName; }
        public void setEmergencyContactName(String emergencyContactName) { this.emergencyContactName = emergencyContactName; }
        public String getEmergencyContactPhone() { return emergencyContactPhone; }
        public void setEmergencyContactPhone(String emergencyContactPhone) { this.emergencyContactPhone = emergencyContactPhone; }
        public String getEmergencyContactRelation() { return emergencyContactRelation; }
        public void setEmergencyContactRelation(String emergencyContactRelation) { this.emergencyContactRelation = emergencyContactRelation; }
        public String getSkills() { return skills; }
        public void setSkills(String skills) { this.skills = skills; }
        public Boolean getConsentAccepted() { return consentAccepted; }
        public void setConsentAccepted(Boolean consentAccepted) { this.consentAccepted = consentAccepted; }
    }

    public static class LoginRequest {
        @NotBlank(message = "Email or identifier is required.")
        private String email;

        @NotBlank(message = "Password is required.")
        private String password;

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    public static class DemoLoginRequest {
        private String role;
        private String email;
        private String journey;
        private String roleKey;
        private String persona;

        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getJourney() { return journey; }
        public void setJourney(String journey) { this.journey = journey; }
        public String getRoleKey() { return roleKey; }
        public void setRoleKey(String roleKey) { this.roleKey = roleKey; }
        public String getPersona() { return persona; }
        public void setPersona(String persona) { this.persona = persona; }
    }

    public static class ForgotPasswordRequest {
        @NotBlank
        @Email
        private String email;

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
    }

    public static class ResetPasswordRequest {
        @NotBlank
        private String token;

        @NotBlank
        @Size(min = 8, message = "New password must contain at least 8 characters.")
        private String newPassword;

        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }
        public String getNewPassword() { return newPassword; }
        public void setNewPassword(String newPassword) { this.newPassword = newPassword; }
    }
}

