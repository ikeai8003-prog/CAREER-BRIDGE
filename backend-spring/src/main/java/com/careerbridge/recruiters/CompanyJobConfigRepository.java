package com.careerbridge.recruiters;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompanyJobConfigRepository extends JpaRepository<CompanyJobConfig, String> {
    List<CompanyJobConfig> findByCompanyIdAndConfigTypeOrderByNameAsc(String companyId, String configType);
    List<CompanyJobConfig> findByCompanyIdAndConfigTypeAndIsActiveTrueOrderByNameAsc(String companyId, String configType);
    Optional<CompanyJobConfig> findByCompanyIdAndConfigTypeAndNormalizedName(String companyId, String configType, String normalizedName);
    Optional<CompanyJobConfig> findByCompanyIdAndConfigTypeAndNormalizedNameAndIsActiveTrue(String companyId, String configType, String normalizedName);
}
