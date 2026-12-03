package com.careerbridge.community;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityMessageAttachmentRepository extends JpaRepository<CommunityMessageAttachment, String> {
    List<CommunityMessageAttachment> findByMessageIdOrderByCreatedAtAsc(String messageId);
    List<CommunityMessageAttachment> findByMessageIdIn(List<String> messageIds);
    List<CommunityMessageAttachment> findByPostIdOrderByCreatedAtAsc(String postId);
    List<CommunityMessageAttachment> findByPostIdIn(List<String> postIds);
}
