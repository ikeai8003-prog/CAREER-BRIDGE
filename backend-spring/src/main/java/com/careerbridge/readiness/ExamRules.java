package com.careerbridge.readiness;

import java.util.Map;
import java.util.Set;

/**
 * Exam modes and what each detected event means.
 * PRACTICE: nothing enforced. STANDARD: full screen, tab switch, reload, copy/paste. VERIFIED: STANDARD plus camera and microphone.
 * Only browser events count toward the limit that ends the exam; camera and microphone detection can be wrong, so it is flag only.
 */
final class ExamRules {
    static final Set<String> MODES = Set.of("PRACTICE", "STANDARD", "VERIFIED");
    static final int MAX_VIOLATIONS = 3, MAX_EVENTS = 100;

    record Rule(String label, int weight, boolean counted, boolean camera) {}

    static final Map<String, Rule> EVENTS = Map.ofEntries(
            Map.entry("tab_switch", new Rule("Left the exam window", 10, true, false)),
            Map.entry("fullscreen_exit", new Rule("Left full screen", 10, true, false)),
            Map.entry("page_reload", new Rule("Reloaded or reopened the exam", 5, true, false)),
            Map.entry("copy_paste", new Rule("Tried to copy or paste", 3, false, false)),
            Map.entry("face_missing", new Rule("No face in view", 8, false, true)),
            Map.entry("multiple_faces", new Rule("More than one face in view", 10, false, true)),
            Map.entry("look_away", new Rule("Looked away for a while", 4, false, true)),
            Map.entry("phone_detected", new Rule("Phone or book in view", 15, false, true)),
            Map.entry("talking", new Rule("Talking", 5, false, true)),
            Map.entry("camera_off", new Rule("Camera off or covered", 10, false, true)),
            Map.entry("mic_off", new Rule("Microphone off", 5, false, true)),
            Map.entry("detector_error", new Rule("Detection could not run", 10, false, true)));

    private ExamRules() {}

    static boolean enforced(String mode) { return !"PRACTICE".equals(mode); }
}
