package com.careerbridge.healthcare;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MaternalPatientRepository extends JpaRepository<MaternalPatient, String> {
    Optional<MaternalPatient> findByUserEmail(String userEmail);
    Optional<MaternalPatient> findByUserId(String userId);
    void deleteByUserId(String userId);
}

