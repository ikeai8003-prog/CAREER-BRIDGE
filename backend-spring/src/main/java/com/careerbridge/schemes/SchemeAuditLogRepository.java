package com.careerbridge.schemes;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SchemeAuditLogRepository extends JpaRepository<SchemeAuditLog, String> {
    List<SchemeAuditLog> findBySchemeIdOrderByCreatedAtDesc(String schemeId);
}
