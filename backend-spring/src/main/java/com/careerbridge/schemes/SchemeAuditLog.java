package com.careerbridge.schemes;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "scheme_audit_logs")
public class SchemeAuditLog {

    @Id
    @Column(name = "id", length = 64)
    private String id;

    @Column(name = "scheme_id", length = 64, nullable = false)
    private String schemeId;

    @Column(name = "admin_user_id", length = 191, nullable = false)
    private String adminUserId;

    @Column(name = "action", length = 64, nullable = false)
    private String action;

    @Column(name = "config_version", nullable = false)
    private Integer configVersion = 1;

    @Column(name = "change_summary", columnDefinition = "TEXT", nullable = false)
    private String changeSummary;

    @Lob
    @Column(name = "snapshot_json", columnDefinition = "LONGTEXT")
    private String snapshotJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    public void prePersist() {
        if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = Instant.now();
        if (configVersion == null) configVersion = 1;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getSchemeId() { return schemeId; }
    public void setSchemeId(String schemeId) { this.schemeId = schemeId; }

    public String getAdminUserId() { return adminUserId; }
    public void setAdminUserId(String adminUserId) { this.adminUserId = adminUserId; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public Integer getConfigVersion() { return configVersion; }
    public void setConfigVersion(Integer configVersion) { this.configVersion = configVersion; }

    public String getChangeSummary() { return changeSummary; }
    public void setChangeSummary(String changeSummary) { this.changeSummary = changeSummary; }

    public String getSnapshotJson() { return snapshotJson; }
    public void setSnapshotJson(String snapshotJson) { this.snapshotJson = snapshotJson; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
