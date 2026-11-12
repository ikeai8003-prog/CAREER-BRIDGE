package com.careerbridge.resources;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SupportResourceRepository extends JpaRepository<SupportResource, String> {
    List<SupportResource> findAllByOrderByIsVerifiedDescCreatedAtDesc();
}

