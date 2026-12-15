package com.careerbridge.training;

import org.springframework.stereotype.Service;

import java.util.*;

/** Read-only summary of her learning paths for the Career Gap Passport journey. */
@Service
public class TrainingSummaryService {
    private final LearningPathRepository paths;
    private final LearningModuleRepository modules;

    public TrainingSummaryService(LearningPathRepository paths, LearningModuleRepository modules) {
        this.paths = paths;
        this.modules = modules;
    }

    public List<Map<String, Object>> summaries(String userId) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (LearningPath p : paths.findByUserIdOrderByCreatedAtDesc(userId)) {
            List<LearningModule> ms = modules.findByPathIdOrderByPositionAsc(p.getId());
            List<Map<String, Object>> done = new ArrayList<>();
            for (LearningModule m : ms) {
                if ("COMPLETED".equals(m.getStatus())) {
                    Map<String, Object> d = new LinkedHashMap<>();
                    d.put("title", m.getTitle());
                    d.put("score", m.getBestScore());
                    d.put("total", m.getBestTotal());
                    d.put("completedAt", m.getCompletedAt());
                    done.add(d);
                }
            }
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("id", p.getId());
            s.put("title", p.getTitle());
            s.put("targetRole", p.getTargetRole());
            s.put("status", p.getStatus());
            s.put("createdAt", p.getCreatedAt());
            s.put("moduleCount", ms.size());
            s.put("completedModules", done);
            s.put("finalScore", p.getFinalScore());
            s.put("finalTotal", p.getFinalTotal());
            s.put("passedAt", p.getPassedAt());
            out.add(s);
        }
        return out;
    }
}
