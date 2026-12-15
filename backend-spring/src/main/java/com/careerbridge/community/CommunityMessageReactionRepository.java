package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommunityMessageReactionRepository extends JpaRepository<CommunityMessageReaction, String> {
    List<CommunityMessageReaction> findByMessageIdIn(List<String> messageIds);
    Optional<CommunityMessageReaction> findByMessageIdAndUserIdAndEmoji(String messageId, String userId, String emoji);
}
