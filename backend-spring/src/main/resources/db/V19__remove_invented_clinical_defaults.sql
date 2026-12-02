-- V19: remove clinical values that older code invented at maternal enrolment (never measured or prescribed).
-- Only the exact generated values are touched; anything a patient or care provider entered is kept.
-- Safe to re-run.

-- 1. Generated vitals / ultrasound summary -> "not recorded yet"
UPDATE maternalpatient
SET clinicalVitalsJson = '{"bloodPressure":"--/--","hemoglobin":"--","fetalHeartRate":"--","maternalWeight":"--","weightGain":"--","fundalHeight":"--","glucoseScreening":"--","ultrasoundSummary":"Awaiting clinical enrollment and obstetric examination.","lastChecked":"Pending registration"}'
WHERE clinicalVitalsJson LIKE '%118/76 mmHg (Optimal)%'
  AND clinicalVitalsJson LIKE '%144 bpm (Healthy Range: 120-160 bpm)%';

-- 2. Generated medicines (fixed ids) are removed; medicines the patient added herself stay
UPDATE maternalpatient p
JOIN (
  SELECT m.id,
         COALESCE((SELECT JSON_ARRAYAGG(j.obj)
                   FROM JSON_TABLE(m.medicationScheduleJson, '$[*]' COLUMNS (mid VARCHAR(100) PATH '$.id', obj JSON PATH '$')) j
                   WHERE j.mid IS NULL OR j.mid NOT IN ('med-ifa-morning', 'med-calcium-noon', 'med-omega3-night')),
                  JSON_ARRAY()) AS meds
  FROM maternalpatient m
  WHERE JSON_VALID(m.medicationScheduleJson) AND m.medicationScheduleJson LIKE '%med-ifa-morning%'
) x ON x.id = p.id
SET p.medicationScheduleJson = x.meds;

-- 3. Generated diet plan -> empty plan (a care provider assigns a real one)
UPDATE maternalpatient
SET dietPlanJson = '{"trimesterTarget":"Gestational Trimester Nutrition Plan (Pending Enrollment)","caloricTarget":"Calculated upon enrollment","proteinTarget":"Calculated upon enrollment","ironTarget":"Calculated upon enrollment","calciumTarget":"Calculated upon enrollment","hydrationTarget":"3.0 Liters daily","hydrationLogged":0,"meals":[],"restrictedFoods":["Raw or unpasteurized dairy","Raw or semi-ripe papaya","High-mercury seafood"],"dietaryTips":["Your care provider will add a personalised diet plan."]}'
WHERE dietPlanJson LIKE '%Maternal & Fetal Acceleration Nutrition%';

-- 4. Adherence that was set to 96 at enrolment (or the old default 100) without any medicine log -> 0 (no data)
UPDATE maternalpatient
SET adherenceScore = 0
WHERE adherenceScore IN (96, 100)
  AND (medicationScheduleJson IS NULL OR medicationScheduleJson NOT LIKE '%"isTakenToday": true%' AND medicationScheduleJson NOT LIKE '%"isTakenToday":true%');
