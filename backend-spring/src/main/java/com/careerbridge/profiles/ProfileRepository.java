package com.careerbridge.profiles;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProfileRepository extends JpaRepository<Profile, String> {
    Optional<Profile> findByUserId(String userId);
    List<Profile> findByUserIdIn(List<String> userIds);
    List<Profile> findByPhoneIsNotNull();
    void deleteByUserId(String userId);
}

