package com.careerbridge.users;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, String> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByPhone(String phone);
    Optional<User> findFirstByRoleOrderByCreatedAtAsc(String role);
    List<User> findByRoleOrderByCreatedAtDesc(String role);
    long countByRole(String role);
}
