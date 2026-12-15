package com.careerbridge.learning;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface YouTubeApiQuotaLogRepository extends JpaRepository<YouTubeApiQuotaLog, String> {
    List<YouTubeApiQuotaLog> findByUsageDateOrderByCreatedAtDesc(String usageDate);

    @Query("SELECT COALESCE(SUM(y.quotaCost), 0) FROM YouTubeApiQuotaLog y WHERE y.usageDate = :usageDate")
    Integer sumQuotaCostByUsageDate(@Param("usageDate") String usageDate);
}
