package com.careerbridge.billing;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BillableEventRepository extends JpaRepository<BillableEvent, String> {
    Optional<BillableEvent> findByEventTypeAndReferenceId(String eventType, String referenceId);
    List<BillableEvent> findAllByOrderByCreatedAtDesc();
}
