package com.careerbridge.community;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "community_message_reads", uniqueConstraints = {
        @UniqueConstraint(name = "uq_cmread_comm_user", columnNames = {"communityId", "userId"})
})
public class CommunityMessageRead {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "communityId", length = 191, nullable = false)
    private String communityId;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "lastReadMessageId", length = 191)
    private String lastReadMessageId;

    @Column(name = "lastReadAt", nullable = false)
    private Instant lastReadAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.lastReadAt == null) this.lastReadAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getCommunityId() { return communityId; }
    public void setCommunityId(String communityId) { this.communityId = communityId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getLastReadMessageId() { return lastReadMessageId; }
    public void setLastReadMessageId(String lastReadMessageId) { this.lastReadMessageId = lastReadMessageId; }
    public Instant getLastReadAt() { return lastReadAt; }
    public void setLastReadAt(Instant lastReadAt) { this.lastReadAt = lastReadAt; }
}
