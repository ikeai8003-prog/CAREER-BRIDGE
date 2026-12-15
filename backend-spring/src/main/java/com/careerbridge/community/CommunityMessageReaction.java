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
@Table(name = "community_message_reactions", uniqueConstraints = {
        @UniqueConstraint(name = "uq_cmreact_msg_user_emoji", columnNames = {"messageId", "userId", "emoji"})
})
public class CommunityMessageReaction {

    @Id
    @Column(name = "id", length = 191, nullable = false)
    private String id;

    @Column(name = "messageId", length = 191, nullable = false)
    private String messageId;

    @Column(name = "userId", length = 191, nullable = false)
    private String userId;

    @Column(name = "emoji", length = 32, nullable = false)
    private String emoji;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void onCreate() {
        if (this.id == null || this.id.isBlank()) this.id = UUID.randomUUID().toString();
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getMessageId() { return messageId; }
    public void setMessageId(String messageId) { this.messageId = messageId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getEmoji() { return emoji; }
    public void setEmoji(String emoji) { this.emoji = emoji; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
