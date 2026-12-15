package com.careerbridge.healthcare;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class MaternalDefaults {

    private MaternalDefaults() {
    }

    public static List<Map<String, Object>> hospitals() {
        List<Map<String, Object>> list = new ArrayList<>();

        list.add(hospital(
                "cloudnine-maternity-blr",
                "Cloudnine Maternity & Multi-Specialty Hospital",
                "Cloudnine Healthcare Group",
                "Leading Maternal, Infant & Advanced Fetal Medicine Centre",
                "Department of Obstetrics, High-Risk Pregnancy & Neonatology",
                4.9, 1480,
                "#1533, 9th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru",
                "3.4 km from residence",
                "+91 80 4966 6900", "+91 80 4966 6999", "1066 (24/7 Obstetric SOS)",
                List.of(
                        doctor("Dr. Sunita Rao", "Senior Consultant & Chief of Obstetrics", "19+ Years Experience", "MBBS, MD, DGO, Fellow in Maternal-Fetal Medicine"),
                        doctor("Dr. Arvind Swaminathan", "Consultant Fetal Medicine Specialist", "14+ Years Experience", "MBBS, MS, Fellowship in Fetal Diagnostics (UK)"),
                        doctor("Dr. Anita Nair", "Director of Neonatology & Pediatrics", "16+ Years Experience", "MBBS, MD (Pediatrics), DNB (Neonatology)")
                ),
                List.of(
                        "Level III Neonatal Intensive Care Unit (NICU) with 24/7 in-house neonatologists",
                        "Luxury Labor, Delivery & Recovery (LDR) Private Suites with partner birthing",
                        "Water Birthing & Painless Epidural Care Units",
                        "Antenatal Lactation Counseling & Postpartum Mother-Care Lounge",
                        "Advanced 4D Voluson Anomaly Ultrasound Suite"
                ),
                List.of(
                        pkg("Signature Joy Normal Delivery Package", "₹75,000", "Normal Delivery",
                                List.of("3 Days / 2 Nights Luxury Single Suite Stay", "Labour room charges & Obstetrician care", "Pediatrician consultation & newborn screening", "Lactation consultation & Postpartum Diet Plan")),
                        pkg("Executive Cesarean Care Package", "₹1,15,000", "Cesarean (C-Section)",
                                List.of("4 Days / 3 Nights Executive Suite", "OT, Anaesthesiologist & Surgical care", "Postnatal wound management & physiotherapy", "Post-discharge 24/7 tele-lactation support for 6 weeks"))
                ),
                List.of("NABH Certified Hospital", "JCI Gold Seal International", "Baby-Friendly Hospital Initiative (BFHI)"),
                "120 Maternal & Neonatal Beds", "Level III Tertiary NICU",
                "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80"
        ));

        list.add(hospital(
                "apollo-cradle-koramangala",
                "Apollo Cradle & Children's Hospital",
                "Apollo Hospitals Group",
                "World-Class Clinical Expertise for Mother and Baby",
                "Centre of Excellence in Obstetrics & Maternal-Fetal Medicine",
                4.8, 1120,
                "5th Block, 100 Feet Road, Koramangala, Bengaluru",
                "4.8 km from residence",
                "+91 80 4400 7700", "+91 80 4400 7799", "1066 (Apollo Emergency 24/7)",
                List.of(
                        doctor("Dr. Meenakshi Sundaram", "Senior Consultant Obstetrician & Gynaecologist", "22+ Years Experience", "MBBS, MS (OB-GYN), MRCOG (London)"),
                        doctor("Dr. Priya Varma", "Specialist in High-Risk Pregnancies", "15+ Years Experience", "MBBS, DGO, DNB")
                ),
                List.of(
                        "24/7 Dedicated Obstetric High-Dependency Unit (HDU)",
                        "Continuous Wireless Fetal Heart Telemetry",
                        "Prenatal Lamaze Classrooms & Prenatal Yoga Studio",
                        "In-House 24/7 Blood Bank & Emergency Surgical Theatres"
                ),
                List.of(
                        pkg("Cradle Bliss Normal Delivery", "₹80,000", "Normal Delivery",
                                List.of("Private Deluxe Birthing Room (3 Days)", "Complete maternal monitoring", "Newborn metabolic screening", "Antenatal Lamaze workshops included")),
                        pkg("Cradle High-Risk Maternity Care", "₹1,25,000", "Comprehensive Care",
                                List.of("Gestational diabetes/hypertension care", "Intensive fetal surveillance scans", "Senior consultant rounds twice daily", "Post-delivery maternal wellbeing support"))
                ),
                List.of("NABH Accredited", "NABL Certified Diagnostic Lab"),
                "95 Specialized Maternity Beds", "Level III NICU",
                "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80"
        ));

        list.add(hospital(
                "fortis-la-femme-richmond",
                "Fortis La Femme Centre for Women & Birthing",
                "Fortis Healthcare",
                "Dedicated Exclusively to Womanhood and New Life",
                "Maternal-Fetal Institute & Perinatal Health",
                4.8, 950,
                "Richmond Road, Shanthala Nagar, Bengaluru",
                "6.2 km from residence",
                "+91 80 6621 4444", "105711 (Maternity SOS)", "105711",
                List.of(
                        doctor("Dr. Aruna Muralidhar", "Lead Consultant Obstetrician & Gynaecologist", "24+ Years Experience", "MBBS, MD, FRCOG (UK)"),
                        doctor("Dr. Sanjay Kumar", "Chief of Paediatric Intensive Care", "17+ Years Experience", "MBBS, MD, Fellowship in Neonatal Critical Care")
                ),
                List.of(
                        "Single-Room Maternity Care (SRMC) Suites",
                        "Advanced 4D Fetal Neurosonography & Echocardiography",
                        "Pelvic Floor Rehabilitation & Postnatal Physiotherapy Gym",
                        "24/7 Dedicated Lactation Helpline & Breast Milk Bank"
                ),
                List.of(
                        pkg("La Femme Blossom Delivery", "₹85,000", "Normal Delivery",
                                List.of("Private Boutique Room (3 Days)", "Painless Epidural Analgesia", "Personalized postpartum nutritional menu", "Baby footprint keepsake certificate"))
                ),
                List.of("NABH Accredited", "Green OT Certified"),
                "70 Boutique Maternity Suites", "Level III Advanced NICU",
                "https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80"
        ));

        list.add(hospital(
                "rainbow-birthright-marathahalli",
                "BirthRight by Rainbow Children's Hospital",
                "Rainbow Hospitals Group",
                "Perinatal Excellence & Comprehensive Children's Healthcare",
                "Institute of Perinatology & High-Risk Pregnancy Care",
                4.9, 2100,
                "Outer Ring Road, Doddanekkundi, Marathahalli, Bengaluru",
                "5.1 km from residence",
                "+91 80 4242 4242", "+91 80 4242 4299", "1066",
                List.of(
                        doctor("Dr. Shweta Gupta", "Senior Consultant High-Risk Obstetrician", "18+ Years Experience", "MBBS, DGO, DNB (Obstetrics)"),
                        doctor("Dr. C. P. Ravi Kumar", "Lead Consultant Neonatologist", "20+ Years Experience", "MBBS, DCH, MRCPCH (UK)")
                ),
                List.of(
                        "Quaternary Level NICU for pre-term and micro-preemie care",
                        "Comprehensive Fetal Anomaly Detection and Genetic Advisory Clinic",
                        "Kangaroo Mother Care (KMC) Specialized Observation Suite",
                        "Direct 24/7 Obstetric Emergency Triage Centre"
                ),
                List.of(
                        pkg("BirthRight Care Plan", "₹72,000", "Normal Delivery",
                                List.of("3 Days Air-Conditioned Deluxe Stay", "Doctor visits & fetal heart tracing", "Newborn genetic metabolic screen", "Breastfeeding coaching session"))
                ),
                List.of("NABH Accredited", "NABL Accredited Lab"),
                "150 Beds (60 Intensive Care)", "Level IV Quaternary Care",
                "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80"
        ));

        return list;
    }

    public static Map<String, Object> defaultEmergencyContact() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", "");
        m.put("relationship", "");
        m.put("phone", "");
        return m;
    }

    public static Map<String, Object> defaultHospitalRegistration() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("isRegistered", false);
        return m;
    }

    public static Map<String, Object> initialVitals(boolean enrolled, int weeks) {
        Map<String, Object> m = new LinkedHashMap<>();
        if (!enrolled) {
            m.put("bloodPressure", "--/--");
            m.put("hemoglobin", "--");
            m.put("fetalHeartRate", "--");
            m.put("maternalWeight", "--");
            m.put("weightGain", "--");
            m.put("fundalHeight", "--");
            m.put("glucoseScreening", "--");
            m.put("ultrasoundSummary", "Awaiting clinical enrollment and obstetric examination.");
            m.put("lastChecked", "Pending registration");
        } else {
            m.put("bloodPressure", "118/76 mmHg (Optimal)");
            m.put("hemoglobin", "11.8 g/dL (Target: 12.0+)");
            m.put("fetalHeartRate", "144 bpm (Healthy Range: 120-160 bpm)");
            m.put("maternalWeight", "64.5 kg");
            m.put("weightGain", "+5.8 kg since conception");
            m.put("fundalHeight", Math.max(12, weeks) + ".0 cm");
            m.put("glucoseScreening", "Normal (92 mg/dL fasting)");
            m.put("ultrasoundSummary", "Single active intrauterine fetus in cephalic presentation with normal AFI.");
            m.put("lastChecked", Instant.now().toString());
        }
        return m;
    }

    public static Map<String, Object> enrolledDietPlan(String trimester) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("trimesterTarget", trimester + " Maternal & Fetal Acceleration Nutrition");
        m.put("caloricTarget", "2,250 kcal / day");
        m.put("proteinTarget", "75g - 80g daily");
        m.put("ironTarget", "27mg daily");
        m.put("calciumTarget", "1,000mg daily");
        m.put("hydrationTarget", "3.2 Liters daily (8 glasses)");
        m.put("hydrationLogged", 4);
        m.put("meals", List.of(
                meal("08:00 AM", "Nutrient-Dense Breakfast", "Sprouted Ragi / Oats Porridge with Walnuts & Farm Eggs",
                        List.of("1 bowl warm sprouted ragi or oats porridge", "2 soft-boiled eggs or grilled paneer", "Soaked almonds & walnuts"),
                        "Complex carbohydrates, high-biological-value protein, choline", false),
                meal("11:00 AM", "Mid-Morning Hydration & Electrolyte Snack", "Tender Coconut Water with Sprouted Moong Chaat",
                        List.of("1 fresh tender coconut water", "1 small bowl steamed sprouted green moong chaat", "1 fresh guava or apple"),
                        "Electrolyte rebalance, Vitamin C for iron absorption", false),
                meal("01:30 PM", "Balanced Iron & Protein Lunch", "Multigrain Rotis, Iron-Rich Palak Dal & Probiotic Curd",
                        List.of("2 multigrain rotis", "1 large katori spinach dal with lemon", "Seasonal vegetables & probiotic curd"),
                        "Plant iron, calcium, folic acid, gut flora", false),
                meal("05:00 PM", "Evening Vitality Snack", "Roasted Fox Nuts (Makhana) & Herbal Infusion",
                        List.of("1 bowl roasted makhana", "Handful roasted chana", "Warm herbal fennel-ginger infusion"),
                        "Low-glycemic stamina, calcium, magnesium", false),
                meal("08:00 PM", "Light Restorative Dinner", "Moong Dal Vegetable Khichdi & Tomato Soup",
                        List.of("1.5 bowls moong dal khichdi", "1 cup roasted tomato-beetroot soup", "Cucumber mint raita"),
                        "Easy digestion, reflux prevention, amino acids", false)
        ));
        m.put("restrictedFoods", List.of(
                "Raw or unpasteurized dairy products",
                "Raw/semi-ripe papaya and excessive caffeine (>200mg/day)",
                "High-mercury seafood"
        ));
        m.put("dietaryTips", List.of(
                "Avoid tea/coffee within 60 minutes of Iron & Folic Acid tablets.",
                "Pair iron-rich meals with Vitamin C (lemon/amla) for better absorption."
        ));
        return m;
    }

    public static Map<String, Object> emptyDietPlan() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("trimesterTarget", "Gestational Trimester Nutrition Plan (Pending Enrollment)");
        m.put("caloricTarget", "Calculated upon enrollment");
        m.put("proteinTarget", "Calculated upon enrollment");
        m.put("ironTarget", "Calculated upon enrollment");
        m.put("calciumTarget", "Calculated upon enrollment");
        m.put("hydrationTarget", "3.0 Liters daily");
        m.put("hydrationLogged", 0);
        m.put("meals", List.of());
        m.put("restrictedFoods", List.of("Raw or unpasteurized dairy", "Raw or semi-ripe papaya", "High-mercury seafood"));
        m.put("dietaryTips", List.of("Complete your maternal health enrollment to initialize a personalized trimester diet plan."));
        return m;
    }

    public static List<Map<String, Object>> defaultMedications() {
        List<Map<String, Object>> meds = new ArrayList<>();
        meds.add(medication("med-ifa-morning", "Iron & Folic Acid (Autrin IFA 100mg + 500mcg)",
                "1 Capsule", "Once Daily (Post-Breakfast)", "08:30 AM", "IRON_FOLATE",
                "Take 30 minutes after breakfast with citrus water. Do not mix with calcium or tea.",
                "Attending Obstetrician", false));
        meds.add(medication("med-calcium-noon", "Calcium Carbonate (Shelcal-500) + Vitamin D3",
                "1 Tablet (500mg)", "Once Daily (With Midday Lunch)", "01:30 PM", "CALCIUM",
                "Take with lunch meal to support maternal bone density & fetal skeletal growth.",
                "Attending Obstetrician", false));
        meds.add(medication("med-omega3-night", "Prenatal Omega-3 DHA (200mg)",
                "1 Softgel", "Once Daily (Post-Dinner)", "08:30 PM", "OMEGA3",
                "Take after dinner for fetal brain & ocular development.",
                "Attending Obstetrician", false));
        return meds;
    }

    public static String computeTrimester(int weeks) {
        if (weeks <= 13) return "First Trimester";
        if (weeks <= 27) return "Second Trimester";
        return "Third Trimester";
    }

    private static Map<String, Object> meal(String time, String mealType, String title, List<String> menu, String focus, boolean completed) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("time", time);
        m.put("mealType", mealType);
        m.put("title", title);
        m.put("menu", menu);
        m.put("nutritionalFocus", focus);
        m.put("completedToday", completed);
        return m;
    }

    private static Map<String, Object> medication(String id, String name, String dosage, String freq, String time,
                                                  String category, String instructions, String doctor, boolean taken) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("medicineName", name);
        m.put("dosage", dosage);
        m.put("frequency", freq);
        m.put("scheduledTime", time);
        m.put("category", category);
        m.put("instructions", instructions);
        m.put("prescribedBy", doctor);
        java.time.LocalDate todayDate = java.time.LocalDate.now(DoctorScheduleHelper.resolveZone(null));
        m.put("startDate", todayDate.minusDays(7).toString());
        m.put("endDate", todayDate.plusDays(90).toString());
        m.put("isTakenToday", taken);
        return m;
    }

    private static Map<String, Object> hospital(
            String id, String name, String network, String tagline, String department,
            double rating, int reviewsCount, String location, String distance,
            String phone, String emergencyPhone, String ambulanceContact,
            List<Map<String, Object>> doctors, List<String> facilities, List<Map<String, Object>> packages,
            List<String> accreditations, String bedCapacity, String nicuLevel, String coverImage
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("name", name);
        m.put("network", network);
        m.put("tagline", tagline);
        m.put("department", department);
        m.put("rating", rating);
        m.put("reviewsCount", reviewsCount);
        m.put("location", location);
        m.put("distance", distance);
        m.put("phone", phone);
        m.put("emergencyPhone", emergencyPhone);
        m.put("ambulanceContact", ambulanceContact);
        m.put("leadDoctors", doctors);
        m.put("facilities", facilities);
        m.put("packages", packages);
        m.put("accreditations", accreditations);
        m.put("bedCapacity", bedCapacity);
        m.put("nicuLevel", nicuLevel);
        m.put("coverImage", coverImage);
        return m;
    }

    private static Map<String, Object> doctor(String name, String designation, String experience, String qualification) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name);
        m.put("designation", designation);
        m.put("experience", experience);
        m.put("qualification", qualification);
        return m;
    }

    private static Map<String, Object> pkg(String name, String price, String type, List<String> features) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name);
        m.put("price", price);
        m.put("type", type);
        m.put("features", features);
        return m;
    }
}

