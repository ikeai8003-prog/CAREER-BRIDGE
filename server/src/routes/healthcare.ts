import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { config } from '../config.js';
import prisma from '../prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Interface Definitions
export interface MaternityDoctor {
  name: string;
  designation: string;
  experience: string;
  qualification: string;
  avatar?: string;
}

export interface MaternityPackage {
  name: string;
  price: string;
  type: 'Normal Delivery' | 'Cesarean (C-Section)' | 'Comprehensive Care';
  features: string[];
}

export interface MaternityHospital {
  id: string;
  name: string;
  network: string;
  tagline: string;
  department: string;
  rating: number;
  reviewsCount: number;
  location: string;
  distance: string;
  phone: string;
  emergencyPhone: string;
  ambulanceContact: string;
  leadDoctors: MaternityDoctor[];
  facilities: string[];
  packages: MaternityPackage[];
  accreditations: string[];
  bedCapacity: string;
  nicuLevel: string;
  coverImage: string;
}

export interface DietMeal {
  time: string;
  mealType: string;
  title: string;
  menu: string[];
  nutritionalFocus: string;
  completedToday: boolean;
}

export interface PrescribedDietPlan {
  trimesterTarget: string;
  caloricTarget: string;
  proteinTarget: string;
  ironTarget: string;
  calciumTarget: string;
  hydrationTarget: string;
  hydrationLogged: number;
  meals: DietMeal[];
  restrictedFoods: string[];
  dietaryTips: string[];
}

export interface PrescribedMedication {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  scheduledTime: string; // e.g. "08:30 AM", "01:30 PM", "08:30 PM"
  category: 'IRON_FOLATE' | 'CALCIUM' | 'VITAMIN' | 'OMEGA3' | 'THYROID';
  instructions: string;
  prescribedBy: string;
  startDate: string;
  endDate: string;
  isTakenToday: boolean;
  takenAt?: string;
}

export interface HealthNotification {
  id: string;
  userId: string;
  type: 'MEDICATION' | 'DIET' | 'APPOINTMENT' | 'VITALS';
  title: string;
  message: string;
  scheduledTime: string;
  medicineId?: string;
  isRead: boolean;
  isActioned: boolean;
  actionedAt?: string;
  createdAt: string;
}

export interface BiometricMeasurement {
  parameter: string;
  value: string;
  normalRange: string;
  status: 'OPTIMAL' | 'NORMAL' | 'EVALUATED';
}

export interface OrganSystemCheck {
  system: string;
  status: 'NORMAL' | 'VISUALIZED_CLEAR';
  findings: string;
}

export interface ClinicalScanReport {
  id: string;
  scanType: 'ULTRASOUND_DATING' | 'ULTRASOUND_NT' | 'ULTRASOUND_ANOMALY' | 'ULTRASOUND_GROWTH' | 'FETAL_DOPPLER' | 'PATHOLOGY_LAB';
  title: string;
  gestationalWeek: number;
  scanDate: string;
  hospitalId: string;
  hospitalName: string;
  department: string;
  radiologistName: string;
  indication: string;
  fetalCount: string;
  presentation: 'Cephalic' | 'Breech' | 'Transverse';
  placentaLocation: string;
  amnioticFluidAFI: string;
  biometrics: BiometricMeasurement[];
  organSystems?: OrganSystemCheck[];
  organSystemEvaluations: OrganSystemCheck[];
  impression: string;
  recommendations: string[];
  scanStatus: 'CLEARED_NORMAL' | 'LOW_RISK' | 'OPTIMAL' | 'SATISFACTORY';
  sampleImages?: string[];
}

export interface MaternalPatientRecord {
  userId: string;
  patientName: string;
  isEnrolled: boolean;
  enrolledAt?: string;
  gestationalWeeks: number;
  trimester: 'First Trimester' | 'Second Trimester' | 'Third Trimester';
  expectedDueDate: string;
  bloodGroup: string;
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
  allergies: string;
  medicalHistory: string;
  hospitalRegistration: {
    isRegistered: boolean;
    hospitalId?: string;
    hospitalName?: string;
    hospitalUHID?: string;
    assignedDoctor?: string;
    department?: string;
    registeredAt?: string;
    nextAppointment?: {
      date: string;
      time: string;
      purpose: string;
      room: string;
    };
  };
  clinicalVitals: {
    bloodPressure: string;
    hemoglobin: string;
    fetalHeartRate: string;
    maternalWeight: string;
    weightGain: string;
    fundalHeight: string;
    glucoseScreening: string;
    ultrasoundSummary: string;
    lastChecked: string;
  };
  dietPlan: PrescribedDietPlan;
  medicationSchedule: PrescribedMedication[];
  adherenceScore: number;
  scanReports?: ClinicalScanReport[];
}

// 4 Verified Partner Hospitals Database
export const HOSPITALS_DATABASE: MaternityHospital[] = [
  {
    id: 'cloudnine-maternity-blr',
    name: 'Cloudnine Maternity & Multi-Specialty Hospital',
    network: 'Cloudnine Healthcare Group',
    tagline: 'Leading Maternal, Infant & Advanced Fetal Medicine Centre',
    department: 'Department of Obstetrics, High-Risk Pregnancy & Neonatology',
    rating: 4.9,
    reviewsCount: 1480,
    location: '#1533, 9th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru',
    distance: '3.4 km from residence',
    phone: '+91 80 4966 6900',
    emergencyPhone: '+91 80 4966 6999',
    ambulanceContact: '1066 (24/7 Obstetric SOS)',
    leadDoctors: [
      {
        name: 'Dr. Sunita Rao',
        designation: 'Senior Consultant & Chief of Obstetrics',
        experience: '19+ Years Experience',
        qualification: 'MBBS, MD, DGO, Fellow in Maternal-Fetal Medicine',
      },
      {
        name: 'Dr. Arvind Swaminathan',
        designation: 'Consultant Fetal Medicine Specialist',
        experience: '14+ Years Experience',
        qualification: 'MBBS, MS, Fellowship in Fetal Diagnostics (UK)',
      },
      {
        name: 'Dr. Anita Nair',
        designation: 'Director of Neonatology & Pediatrics',
        experience: '16+ Years Experience',
        qualification: 'MBBS, MD (Pediatrics), DNB (Neonatology)',
      },
    ],
    facilities: [
      'Level III Neonatal Intensive Care Unit (NICU) with 24/7 in-house neonatologists',
      'Luxury Labor, Delivery & Recovery (LDR) Private Suites with partner birthing',
      'Water Birthing & Painless Epidural Care Units',
      'Antenatal Lactation Counseling & Postpartum Mother-Care Lounge',
      'Stem Cell & Cord Blood Banking Services',
      'Advanced 4D Voluson Anomaly Ultrasound Suite',
    ],
    packages: [
      {
        name: 'Signature Joy Normal Delivery Package',
        price: '₹75,000',
        type: 'Normal Delivery',
        features: [
          '3 Days / 2 Nights Luxury Single Suite Stay',
          'Labour room charges & Obstetrician care',
          'Pediatrician consultation & newborn hearing screening',
          'Lactation consultation & Postpartum Diet Plan',
          'Newborn immunization baseline kit',
        ],
      },
      {
        name: 'Executive Cesarean Care Package',
        price: '₹1,15,000',
        type: 'Cesarean (C-Section)',
        features: [
          '4 Days / 3 Nights Executive Suite',
          'Operation Theatre, Anaesthesiologist & Surgical care',
          'Comprehensive postnatal wound management & physiotherapist',
          'Daily dietitian consultation & custom recovery meals',
          'Post-discharge 24/7 tele-lactation support for 6 weeks',
        ],
      },
    ],
    accreditations: ['NABH Certified Hospital', 'JCI Gold Seal International', 'Baby-Friendly Hospital Initiative (BFHI)'],
    bedCapacity: '120 Maternal & Neonatal Beds',
    nicuLevel: 'Level III Tertiary NICU',
    coverImage: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'apollo-cradle-koramangala',
    name: 'Apollo Cradle & Children’s Hospital',
    network: 'Apollo Hospitals Group',
    tagline: 'World-Class Clinical Expertise for Mother and Baby',
    department: 'Centre of Excellence in Obstetrics & Maternal-Fetal Medicine',
    rating: 4.8,
    reviewsCount: 1120,
    location: '5th Block, 100 Feet Road, Koramangala, Bengaluru',
    distance: '4.8 km from residence',
    phone: '+91 80 4400 7700',
    emergencyPhone: '+91 80 4400 7799',
    ambulanceContact: '1066 (Apollo Emergency 24/7)',
    leadDoctors: [
      {
        name: 'Dr. Meenakshi Sundaram',
        designation: 'Senior Consultant Obstetrician & Gynaecologist',
        experience: '22+ Years Experience',
        qualification: 'MBBS, MS (OB-GYN), MRCOG (London)',
      },
      {
        name: 'Dr. Priya Varma',
        designation: 'Specialist in High-Risk Pregnancies',
        experience: '15+ Years Experience',
        qualification: 'MBBS, DGO, DNB',
      },
    ],
    facilities: [
      '24/7 Dedicated Obstetric High-Dependency Unit (HDU)',
      'Continuous Wireless Fetal Heart Telemetry',
      'Prenatal Lamaze Classrooms & Prenatal Yoga Studio',
      'Comprehensive Genetic Screening & Karyotyping Laboratory',
      'In-House 24/7 Blood Bank & Emergency Surgical Theatres',
    ],
    packages: [
      {
        name: 'Cradle Bliss Normal Delivery',
        price: '₹80,000',
        type: 'Normal Delivery',
        features: [
          'Private Deluxe Birthing Room (3 Days)',
          'Complete maternal monitoring & delivery charges',
          'Newborn metabolic screening (52 disorders)',
          'Antenatal Lamaze workshops included free',
        ],
      },
      {
        name: 'Cradle High-Risk Maternity Care',
        price: '₹1,25,000',
        type: 'Comprehensive Care',
        features: [
          'Comprehensive care for gestational diabetes/hypertension',
          'Intensive fetal surveillance scans',
          'Senior consultant round twice daily',
          'Post-delivery 1-on-1 maternal mental wellbeing support',
        ],
      },
    ],
    accreditations: ['NABH Accredited', 'NABL Certified Diagnostic Lab'],
    bedCapacity: '95 Specialized Maternity Beds',
    nicuLevel: 'Level III NICU',
    coverImage: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'fortis-la-femme-richmond',
    name: 'Fortis La Femme Centre for Women & Birthing',
    network: 'Fortis Healthcare',
    tagline: 'Dedicated Exclusively to Womanhood and New Life',
    department: 'Maternal-Fetal Institute & Perinatal Health',
    rating: 4.8,
    reviewsCount: 950,
    location: 'Richmond Road, Shanthala Nagar, Bengaluru',
    distance: '6.2 km from residence',
    phone: '+91 80 6621 4444',
    emergencyPhone: '105711 (Maternity SOS)',
    ambulanceContact: '105711',
    leadDoctors: [
      {
        name: 'Dr. Aruna Muralidhar',
        designation: 'Lead Consultant Obstetrician & Gynaecologist',
        experience: '24+ Years Experience',
        qualification: 'MBBS, MD, FRCOG (UK)',
      },
      {
        name: 'Dr. Sanjay Kumar',
        designation: 'Chief of Paediatric Intensive Care',
        experience: '17+ Years Experience',
        qualification: 'MBBS, MD, Fellowship in Neonatal Critical Care',
      },
    ],
    facilities: [
      'Single-Room Maternity Care (SRMC) Suites for seamless birth journey',
      'Advanced 4D Fetal Neurosonography & Echocardiography',
      'Pelvic Floor Rehabilitation & Postnatal Physiotherapy Gym',
      '24/7 Dedicated Lactation Helpline & Breast Milk Bank',
    ],
    packages: [
      {
        name: 'La Femme Blossom Delivery',
        price: '₹85,000',
        type: 'Normal Delivery',
        features: [
          'Private Boutique Room (3 Days)',
          'Painless Epidural Analgesia with continuous monitoring',
          'Personalized gourmet postpartum nutritional menu',
          'Baby footprint keepsake certificate & professional shoot session',
        ],
      },
    ],
    accreditations: ['NABH Accredited', 'Green OT Certified'],
    bedCapacity: '70 Boutique Maternity Suites',
    nicuLevel: 'Level III Advanced NICU',
    coverImage: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'rainbow-birthright-marathahalli',
    name: 'BirthRight by Rainbow Children’s Hospital',
    network: 'Rainbow Hospitals Group',
    tagline: 'Perinatal Excellence & Comprehensive Children’s Healthcare',
    department: 'Institute of Perinatology & High-Risk Pregnancy Care',
    rating: 4.9,
    reviewsCount: 2100,
    location: 'Outer Ring Road, Doddanekkundi, Marathahalli, Bengaluru',
    distance: '5.1 km from residence',
    phone: '+91 80 4242 4242',
    emergencyPhone: '+91 80 4242 4299',
    ambulanceContact: '1066',
    leadDoctors: [
      {
        name: 'Dr. Shweta Gupta',
        designation: 'Senior Consultant High-Risk Obstetrician',
        experience: '18+ Years Experience',
        qualification: 'MBBS, DGO, DNB (Obstetrics)',
      },
      {
        name: 'Dr. C. P. Ravi Kumar',
        designation: 'Lead Consultant Neonatologist',
        experience: '20+ Years Experience',
        qualification: 'MBBS, DCH, MRCPCH (UK)',
      },
    ],
    facilities: [
      'Quaternary Level NICU for pre-term and micro-preemie care',
      'Comprehensive Fetal Anomaly Detection and Genetic Advisory Clinic',
      'Kangaroo Mother Care (KMC) Specialized Observation Suite',
      'Direct 24/7 Obstetric Emergency Triage Centre',
    ],
    packages: [
      {
        name: 'BirthRight Care Plan',
        price: '₹72,000',
        type: 'Normal Delivery',
        features: [
          '3 Days Air-Conditioned Deluxe Stay',
          'Doctor visits, fetal heart tracing & delivery charges',
          'Newborn genetic metabolic screen',
          'Breastfeeding coaching session',
        ],
      },
    ],
    accreditations: ['NABH Accredited', 'NABL Accredited Lab'],
    bedCapacity: '150 Beds (60 Intensive Care)',
    nicuLevel: 'Level IV Quaternary Care',
    coverImage: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80',
  },
];

// Helper to create the default clinical baseline for Priya Sharma
function createBaselineRecord(userId: string = 'priya-demo-user', patientName: string = 'Priya Sharma'): MaternalPatientRecord {
  return {
    userId,
    patientName,
    isEnrolled: true,
    enrolledAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    gestationalWeeks: 24,
    trimester: 'Second Trimester',
    expectedDueDate: '2026-11-18',
    bloodGroup: 'B +ve',
    emergencyContact: {
      name: 'Rahul Sharma',
      relationship: 'Spouse / Primary Emergency Contact',
      phone: '+91 98765 43210',
    },
    allergies: 'No known drug allergies. Mild seasonal pollen sensitivity.',
    medicalHistory: 'First pregnancy. Mild first-trimester morning sickness resolved. Normal glucose tolerance test.',
    hospitalRegistration: {
      isRegistered: true,
      hospitalId: 'cloudnine-maternity-blr',
      hospitalName: 'Cloudnine Maternity & Multi-Specialty Hospital',
      hospitalUHID: 'CN-MUM-2026-8942',
      assignedDoctor: 'Dr. Sunita Rao (Senior Consultant & Chief of Obstetrics)',
      department: 'Obstetrics & Maternal-Fetal Medicine (OPD Suite 204)',
      registeredAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
      nextAppointment: {
        date: 'Thursday, November 5, 2026',
        time: '10:30 AM',
        purpose: 'Routine Antenatal Checkup, Fetal Growth Ultrasound & Blood Count Review',
        room: 'OPD Consultation Suite #204, 2nd Floor',
      },
    },
    clinicalVitals: {
      bloodPressure: '118/76 mmHg (Optimal)',
      hemoglobin: '11.8 g/dL (Target: 12.0+)',
      fetalHeartRate: '144 bpm (Healthy Range: 120-160 bpm)',
      maternalWeight: '64.5 kg',
      weightGain: '+6.2 kg since conception (Steady second trimester progression)',
      fundalHeight: '24.0 cm (Appropriate for 24 weeks gestation)',
      glucoseScreening: 'Normal (92 mg/dL fasting, 126 mg/dL post-prandial)',
      ultrasoundSummary: 'Target Anomaly Scan Normal — Single active intrauterine fetus in cephalic presentation. Normal amniotic fluid (AFI 14 cm). Placenta anterior, high-lying.',
      lastChecked: 'October 15, 2026 by Dr. Sunita Rao',
    },
    dietPlan: {
      trimesterTarget: 'Second Trimester Maternal & Fetal Acceleration Nutrition',
      caloricTarget: '2,250 kcal / day (+340 kcal additional gestational energy requirement)',
      proteinTarget: '75g - 80g daily (Fetal tissue & placental cellular growth)',
      ironTarget: '27mg daily (Blood volume expansion & hemoglobin synthesis)',
      calciumTarget: '1,000mg daily (Fetal skeletal bone ossification)',
      hydrationTarget: '3.2 Liters daily (8 glasses of 400ml water / natural fluids)',
      hydrationLogged: 6,
      meals: [
        {
          time: '08:00 AM',
          mealType: 'Nutrient-Dense Breakfast',
          title: 'Sprouted Ragi / Oats Porridge with Walnuts & Farm Eggs',
          menu: [
            '1 bowl warm sprouted ragi or steel-cut oats porridge sweetened with dates',
            '2 soft-boiled farm eggs (or 60g lightly grilled paneer / tofu)',
            'Handful of soaked almonds (5) and chopped walnuts (2)',
            '1 cup fresh pomegranate kernels or ripe papaya slices (moderate)',
            '1 glass pasteurized warm milk or calcium-fortified plant milk',
          ],
          nutritionalFocus: 'Complex carbohydrates, high-biological-value protein, natural dietary fiber, early morning choline.',
          completedToday: true,
        },
        {
          time: '11:00 AM',
          mealType: 'Mid-Morning Hydration & Electrolyte Snack',
          title: 'Tender Coconut Water with Sprouted Moong Chaat',
          menu: [
            '1 fresh tender coconut water (natural potassium & magnesium)',
            '1 small bowl steamed sprouted green moong chaat with cucumber, tomatoes, lemon juice & roasted cumin',
            '1 whole sweet apple or vitamin-C rich fresh Indian guava',
          ],
          nutritionalFocus: 'Electrolyte rebalance, non-heme iron absorption booster (Vitamin C), digestive hydration.',
          completedToday: true,
        },
        {
          time: '01:30 PM',
          mealType: 'Balanced Iron & Protein Lunch',
          title: 'Multigrain Rotis, Iron-Rich Palak Dal & Probiotic Curd',
          menu: [
            '2 multigrain rotis (wheat, ragi, jowar) or 1 cup steamed organic brown rice',
            '1 large katori spinach dal (palak toor dal) cooked with garlic & tomatoes',
            '1 cup stir-fried seasonal vegetables (green beans, carrots, methi)',
            '1 cup freshly set probiotic whole curd (dahi) or spiced buttermilk (chaas)',
            'Fresh carrot and beetroot slices with lemon squeeze',
          ],
          nutritionalFocus: 'Essential plant iron, calcium from dairy curd, folic acid from leafy greens, gut microbiome flora.',
          completedToday: false,
        },
        {
          time: '05:00 PM',
          mealType: 'Evening Vitality Snack',
          title: 'Roasted Fox Nuts (Makhana) & Herbal Infusion',
          menu: [
            '1 bowl lightly roasted makhana (fox nuts) with olive oil & black salt',
            '1 boiled corn cup or handful of roasted roasted Bengal gram (chana)',
            '1 cup warm herbal fennel-ginger infusion (caffeine-free)',
          ],
          nutritionalFocus: 'Low-glycemic afternoon stamina, calcium, magnesium, nausea-prevention.',
          completedToday: false,
        },
        {
          time: '08:00 PM',
          mealType: 'Light Restorative Dinner',
          title: 'Moong Dal Vegetable Khichdi & Tomato-Beetroot Soup',
          menu: [
            '1.5 bowls light moong dal vegetable khichdi tempered with pure cow ghee & jeera',
            '1 cup warm roasted tomato and beetroot soup',
            '1 katori cucumber and mint raita',
          ],
          nutritionalFocus: 'Easy nocturnal digestion, prevent acid reflux/heartburn, steady bedtime amino acids.',
          completedToday: false,
        },
        {
          time: '09:30 PM',
          mealType: 'Bedtime Nourishment',
          title: 'Warm Golden Turmeric Milk',
          menu: [
            '1 small cup warm milk with organic ground turmeric, a pinch of black pepper, and crushed green cardamom',
          ],
          nutritionalFocus: 'Deep restorative sleep, anti-inflammatory support, nocturnal calcium assimilation.',
          completedToday: false,
        },
      ],
      restrictedFoods: [
        'Raw or semi-cooked eggs, unpasteurized milk, or soft unpasteurized cheeses (risk of Listeria)',
        'Unripe / semi-ripe raw papaya and excessive pineapple (contains latex/papain)',
        'High-mercury ocean fish (Swordfish, King Mackerel, Shark)',
        'Excessive caffeine (>200mg/day — limit coffee to max 1 small cup)',
        'Deep-fried street foods or unwashed raw salads from unverified eateries',
      ],
      dietaryTips: [
        'Never take Iron supplements with tea, coffee, or milk. Tea tannins inhibit iron uptake by up to 60%.',
        'Always pair plant-based iron meals with Vitamin C (lemon juice, oranges, amla) for maximum bioavailability.',
        'Drink water in sips throughout the day rather than large gulps during meals to prevent gastric distention.',
      ],
    },
    medicationSchedule: [
      {
        id: 'med-ifa-morning',
        medicineName: 'Iron & Folic Acid (Autrin IFA 100mg + 500mcg)',
        dosage: '1 Capsule (100mg Elemental Iron + 500mcg Folic Acid)',
        frequency: 'Once Daily (Post-Breakfast)',
        scheduledTime: '08:30 AM',
        category: 'IRON_FOLATE',
        instructions: 'Take 30 minutes after breakfast with 1 full glass of water or citrus juice (lemon/orange). Do NOT take with tea, coffee, or calcium tablet.',
        prescribedBy: 'Dr. Sunita Rao, MD (Obstetrics)',
        startDate: '2026-08-01',
        endDate: '2026-12-15',
        isTakenToday: true,
        takenAt: '08:42 AM Today',
      },
      {
        id: 'med-calcium-noon',
        medicineName: 'Calcium Carbonate (Shelcal-500) + Vitamin D3 (250 IU)',
        dosage: '1 Chewable / Swallow Tablet (500mg Calcium + 250 IU D3)',
        frequency: 'Once Daily (With Midday Lunch)',
        scheduledTime: '01:30 PM',
        category: 'CALCIUM',
        instructions: 'Take immediately with or right after lunch meal. Maintains maternal bone mineral density and builds fetal skeletal bones.',
        prescribedBy: 'Dr. Sunita Rao, MD (Obstetrics)',
        startDate: '2026-08-01',
        endDate: '2026-12-15',
        isTakenToday: false,
      },
      {
        id: 'med-omega3-night',
        medicineName: 'Prenatal Omega-3 DHA (Neuromin 200mg DHA + 50mg EPA)',
        dosage: '1 Softgel Capsule (Pure Algal DHA 200mg)',
        frequency: 'Once Daily (Post-Dinner)',
        scheduledTime: '08:30 PM',
        category: 'OMEGA3',
        instructions: 'Take with warm water after evening dinner. Vital for fetal brain, nervous system, and retinal ocular development.',
        prescribedBy: 'Dr. Sunita Rao, MD (Obstetrics)',
        startDate: '2026-09-01',
        endDate: '2026-12-15',
        isTakenToday: false,
      },
    ],
    adherenceScore: 96,
    scanReports: [
      {
        id: 'scan-w24-growth-doppler',
        scanType: 'ULTRASOUND_GROWTH',
        title: '24-Week Fetal Growth, Umbilical Doppler & Antenatal Pathology Report',
        gestationalWeek: 24,
        scanDate: 'October 16, 2026',
        hospitalId: 'cloudnine-maternity-blr',
        hospitalName: 'Cloudnine Maternity & Multi-Specialty Hospital',
        department: 'Department of Obstetrics & Perinatal Medicine',
        radiologistName: 'Dr. Ramesh Chandran, MD & Dr. Sunita Rao',
        indication: 'Routine 24-week fetal biometry progression, fetoplacental Doppler assessment & maternal metabolic screen',
        fetalCount: 'Single Active Intrauterine Pregnancy',
        presentation: 'Cephalic',
        placentaLocation: 'Anterior, Grade I Maturity, High-lying (clear of OS)',
        amnioticFluidAFI: '14.2 cm (Adequate liquor volume)',
        biometrics: [
          { parameter: 'Biparietal Diameter (BPD)', value: '61.2 mm', normalRange: '57.0 - 65.0 mm (Corresponds to 24w 2d)', status: 'OPTIMAL' },
          { parameter: 'Head Circumference (HC)', value: '224.0 mm', normalRange: '212.0 - 235.0 mm', status: 'OPTIMAL' },
          { parameter: 'Abdominal Circumference (AC)', value: '198.5 mm', normalRange: '185.0 - 210.0 mm', status: 'OPTIMAL' },
          { parameter: 'Femur Length (FL)', value: '44.0 mm', normalRange: '41.0 - 47.0 mm', status: 'OPTIMAL' },
          { parameter: 'Estimated Fetal Weight (EFW)', value: '680 grams', normalRange: '610 - 750 grams (54th Percentile)', status: 'OPTIMAL' },
          { parameter: 'Fetal Heart Rate (FHR)', value: '144 bpm', normalRange: '120 - 160 bpm (Reactive rhythm)', status: 'OPTIMAL' },
          { parameter: 'Umbilical Artery Doppler (PI)', value: '1.02', normalRange: '0.85 - 1.25 (Low resistance flow)', status: 'OPTIMAL' },
          { parameter: 'Umbilical Artery S/D Ratio', value: '2.6', normalRange: '< 3.5 (Normal fetoplacental perfusion)', status: 'OPTIMAL' },
          { parameter: 'Maternal Hemoglobin (Hb)', value: '11.8 g/dL', normalRange: 'Target: 11.5 - 13.0 g/dL', status: 'OPTIMAL' },
          { parameter: 'Fasting Blood Glucose', value: '92 mg/dL', normalRange: '< 95 mg/dL (Normal)', status: 'OPTIMAL' },
          { parameter: '2-Hour Post-Prandial OGTT', value: '126 mg/dL', normalRange: '< 140 mg/dL (Normal Gestational Glycemia)', status: 'OPTIMAL' },
        ],
        organSystems: [
          { system: 'Fetal Growth Velocity', status: 'NORMAL', findings: 'Symmetric fetal growth along the 54th percentile. Normal somatic limb and trunk movements.' },
          { system: 'Fetoplacental Hemodynamics', status: 'NORMAL', findings: 'Continuous forward diastolic flow in umbilical artery without diastolic notching or reversal.' },
          { system: 'Amniotic Fluid Dynamics', status: 'NORMAL', findings: 'Clear amniotic fluid with normal deepest vertical pocket measuring 4.8 cm.' },
          { system: 'Maternal Antenatal Panel', status: 'NORMAL', findings: 'Normal oral glucose tolerance test (OGTT cleared). Stable hemoglobin at 11.8 g/dL. Urine protein: Nil.' },
        ],
        organSystemEvaluations: [
          { system: 'Fetal Growth Velocity', status: 'NORMAL', findings: 'Symmetric fetal growth along the 54th percentile. Normal somatic limb and trunk movements.' },
          { system: 'Fetoplacental Hemodynamics', status: 'NORMAL', findings: 'Continuous forward diastolic flow in umbilical artery without diastolic notching or reversal.' },
          { system: 'Amniotic Fluid Dynamics', status: 'NORMAL', findings: 'Clear amniotic fluid with normal deepest vertical pocket measuring 4.8 cm.' },
          { system: 'Maternal Antenatal Panel', status: 'NORMAL', findings: 'Normal oral glucose tolerance test (OGTT cleared). Stable hemoglobin at 11.8 g/dL. Urine protein: Nil.' },
        ],
        impression: 'Single live active fetus in cephalic presentation demonstrating optimal interval growth (EFW 680g, 54th percentile). Normal fetoplacental Doppler hemodynamics with low-resistance umbilical arterial flow. Normal maternal glycemic and hematological profile.',
        recommendations: [
          'Continue routine daily prenatal multivitamin, calcium and iron supplements',
          'Monitor daily fetal kick counts (DFKC) after 26 weeks',
          'Next routine antenatal clinical consultation on November 5, 2026',
        ],
        scanStatus: 'CLEARED_NORMAL',
        sampleImages: ['https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=800&q=80'],
      },
      {
        id: 'scan-w20-tiffa',
        scanType: 'ULTRASOUND_ANOMALY',
        title: 'Level II Target Fetal Anomaly Ultrasound (TIFFA Scan)',
        gestationalWeek: 20,
        scanDate: 'October 02, 2026',
        hospitalId: 'cloudnine-maternity-blr',
        hospitalName: 'Cloudnine Maternity & Multi-Specialty Hospital',
        department: 'Department of Fetal Medicine & Advanced 4D Neurosonography',
        radiologistName: 'Dr. Ramesh Chandran, MD, Fetal Medicine Specialist',
        indication: 'Detailed second-trimester structural morphology evaluation, fetal echocardiography, and neurosonogram',
        fetalCount: 'Single Active Intrauterine Pregnancy',
        presentation: 'Cephalic',
        placentaLocation: 'Anterior, High-lying (3.8 cm from internal os), Grade I Maturity, Normal cord insertion',
        amnioticFluidAFI: '14.8 cm (Normal Range: 10 - 20 cm)',
        biometrics: [
          { parameter: 'Biparietal Diameter (BPD)', value: '48.2 mm', normalRange: '45.0 - 52.0 mm (Corresponds to 20w 4d)', status: 'OPTIMAL' },
          { parameter: 'Head Circumference (HC)', value: '178.5 mm', normalRange: '168.0 - 188.0 mm', status: 'OPTIMAL' },
          { parameter: 'Abdominal Circumference (AC)', value: '156.0 mm', normalRange: '145.0 - 165.0 mm', status: 'OPTIMAL' },
          { parameter: 'Femur Length (FL)', value: '33.4 mm', normalRange: '31.0 - 36.0 mm', status: 'OPTIMAL' },
          { parameter: 'Estimated Fetal Weight (EFW)', value: '380 grams', normalRange: '340 - 420 grams (52nd Percentile)', status: 'OPTIMAL' },
          { parameter: 'Amniotic Fluid Index (AFI)', value: '14.8 cm', normalRange: '10.0 - 20.0 cm (Adequate liquor volume)', status: 'OPTIMAL' },
          { parameter: 'Fetal Heart Rate (FHR)', value: '144 bpm', normalRange: '120 - 160 bpm (Regular)', status: 'OPTIMAL' },
          { parameter: 'Cervical Canal Length', value: '38.2 mm', normalRange: '> 30.0 mm (Closed internal os)', status: 'OPTIMAL' },
        ],
        organSystemEvaluations: [
          { system: 'Fetal Neurosonogram & Brain', status: 'NORMAL', findings: 'Lateral ventricles (6.2 mm, normal <10mm), cavum septum pellucidum visualized, cisterna magna 5.1 mm, intact cerebellar hemispheres.' },
          { system: 'Fetal Echocardiogram (Heart)', status: 'NORMAL', findings: 'Situs solitus, normal 4-chamber symmetry, intact ventricular septum, normal crossing of aorta and pulmonary artery, 3-vessel trachea view normal.' },
          { system: 'Fetal Spine', status: 'NORMAL', findings: 'Continuous intact skin covering over whole vertebral column from cervical to sacral spine in transverse and sagittal planes.' },
          { system: 'Fetal Face & Lip', status: 'NORMAL', findings: 'Upper lip and nostril sills intact with no clefting. Both orbits equal and retrognathia absent.' },
          { system: 'Abdomen, Kidneys & Bladder', status: 'NORMAL', findings: 'Normal stomach bubble on left, bilateral renal pelves non-dilated (AP diameter <4mm), normal bladder filling.' },
          { system: 'Musculoskeletal & Limbs', status: 'NORMAL', findings: 'All 3 segments of upper and lower limbs present bilaterally. Hands open with 5 digits each, feet at 90° angle without talipes.' },
          { system: 'Umbilical Cord Doppler', status: 'NORMAL', findings: '3-vessel umbilical cord (2 arteries, 1 vein) with normal coiling and central placental insertion.' },
        ],
        impression: 'Single viable active intrauterine fetus in cephalic presentation corresponding to 20 weeks 3 days. Complete anatomical survey reveals normal fetal intracranial, cardiac, spinal, facial, thoracic, abdominal, and skeletal structures. No gross sonographically detectable major structural anomaly. Adequate amniotic fluid and healthy anterior placenta.',
        recommendations: [
          'Continue routine prenatal visits and iron/calcium supplements',
          'Third trimester fetal growth and umbilical Doppler scan at 28-32 weeks',
          'Consult Dr. Sunita Rao for routine clinical vitals check',
        ],
        scanStatus: 'CLEARED_NORMAL',
      },
      {
        id: 'scan-w12-nt',
        scanType: 'ULTRASOUND_NT',
        title: '12-Week NT (Nuchal Translucency) Ultrasound & Genetic Screen',
        gestationalWeek: 12,
        scanDate: 'August 10, 2026',
        hospitalId: 'cloudnine-maternity-blr',
        hospitalName: 'Cloudnine Maternity & Multi-Specialty Hospital',
        department: 'Centre for Advanced Fetal Medicine & Prenatal Genetics',
        radiologistName: 'Dr. K. N. Meenakshi, Senior Consultant Fetal Medicine & Sonology',
        indication: 'First trimester aneuploidy screening (Down syndrome Trisomy 21, Trisomy 18, Trisomy 13)',
        fetalCount: 'Single Active Intrauterine Pregnancy',
        presentation: 'Cephalic',
        placentaLocation: 'Anterior, Grade 0 maturity, clear of internal os',
        amnioticFluidAFI: 'Normal volume for gestational age',
        biometrics: [
          { parameter: 'Nuchal Translucency (NT)', value: '1.40 mm', normalRange: '< 2.50 mm (Low Risk)', status: 'OPTIMAL' },
          { parameter: 'Nasal Bone (NB)', value: 'Present & Ossified (2.1 mm)', normalRange: 'Present & Distinct', status: 'OPTIMAL' },
          { parameter: 'Crown-Rump Length (CRL)', value: '58.6 mm', normalRange: '52.0 - 64.0 mm (Corresponds to 12w 3d)', status: 'OPTIMAL' },
          { parameter: 'Biparietal Diameter (BPD)', value: '20.4 mm', normalRange: '18.0 - 23.0 mm', status: 'NORMAL' },
          { parameter: 'Fetal Heart Rate (FHR)', value: '158 bpm', normalRange: '140 - 165 bpm', status: 'OPTIMAL' },
          { parameter: 'Ductus Venosus Doppler', value: 'Positive A-Wave (Normal)', normalRange: 'Forward flow throughout cardiac cycle', status: 'OPTIMAL' },
        ],
        organSystemEvaluations: [
          { system: 'Cranial Vault & Midline Falx', status: 'NORMAL', findings: 'Normal butterfly sign of choroid plexuses in both lateral ventricles.' },
          { system: 'Abdominal Wall', status: 'NORMAL', findings: 'Normal physiological bowel retraction complete. Intact anterior abdominal wall.' },
          { system: 'Fetal Extremities', status: 'VISUALIZED_CLEAR', findings: 'Both upper and lower limb buds well visualized with active spontaneous motion.' },
        ],
        impression: 'Single live fetus at 12 weeks 3 days with normal nuchal translucency (1.4mm) and visible nasal bone. Combined first-trimester screening indicates LOW RISK (< 1:10,000) for chromosomal aneuploidies (Trisomy 21, 18, 13).',
        recommendations: [
          'Routine second-trimester prenatal care',
          'Level II Targeted Anomaly Scan (TIFFA) scheduled at 18-20 weeks',
          'Start oral Calcium supplementation along with Iron-Folate',
        ],
        scanStatus: 'LOW_RISK',
      },
      {
        id: 'scan-w08-dating',
        scanType: 'ULTRASOUND_DATING',
        title: 'Early Pregnancy Dating & Viability Ultrasound Scan',
        gestationalWeek: 8,
        scanDate: 'July 12, 2026',
        hospitalId: 'cloudnine-maternity-blr',
        hospitalName: 'Cloudnine Maternity & Multi-Specialty Hospital',
        department: 'Department of Fetal Medicine & Diagnostic Ultrasonography',
        radiologistName: 'Dr. Ramesh Chandran, MD (Radiodiagnosis)',
        indication: 'Confirmation of intrauterine pregnancy, gestational sac morphology & fetal cardiac activity',
        fetalCount: 'Single Active Intrauterine Pregnancy',
        presentation: 'Transverse',
        placentaLocation: 'Posterior wall early decidual reaction, healthy trophoblastic ring',
        amnioticFluidAFI: 'Normal physiological early gestational sac fluid (MSD: 24 mm)',
        biometrics: [
          { parameter: 'Crown-Rump Length (CRL)', value: '18.2 mm', normalRange: '16.0 - 20.0 mm (Corresponds to 8w 2d)', status: 'OPTIMAL' },
          { parameter: 'Gestational Sac Diameter (MSD)', value: '24.5 mm', normalRange: '22.0 - 28.0 mm', status: 'NORMAL' },
          { parameter: 'Fetal Heart Rate (FHR)', value: '156 bpm', normalRange: '140 - 170 bpm', status: 'OPTIMAL' },
          { parameter: 'Yolk Sac Diameter', value: '4.2 mm', normalRange: '3.0 - 5.5 mm', status: 'NORMAL' },
        ],
        organSystemEvaluations: [
          { system: 'Gestational Sac', status: 'NORMAL', findings: 'Regular, round-to-oval intrauterine gestational sac located high in the uterine fundus.' },
          { system: 'Cardiac Activity', status: 'VISUALIZED_CLEAR', findings: 'Regular rhythmic cardiac flicker demonstrated with real-time M-mode tracing.' },
        ],
        impression: 'Single live intrauterine embryo of approximately 8 weeks 2 days gestation with good cardiac activity and normal decidual reaction. Normal early pregnancy dating study.',
        recommendations: [
          'Routine antenatal care with attending obstetrician',
          'Schedule First Trimester NT/Genetic Screen between 11-13 weeks',
          'Continue daily Folic Acid supplementation',
        ],
        scanStatus: 'CLEARED_NORMAL',
      },
    ],
  };
}

// Helper to create default notifications for Priya
function createDefaultNotifications(userId: string = 'priya-demo-user'): HealthNotification[] {
  const now = new Date();
  return [
    {
      id: 'notif-noon-calcium',
      userId,
      type: 'MEDICATION',
      title: '💊 Medication Due for Priya: Shelcal-500 (Calcium + D3)',
      message: 'It is 1:30 PM! Time for your daily Calcium Carbonate (500mg) + Vitamin D3 tablet with your lunch meal.',
      scheduledTime: '01:30 PM',
      medicineId: 'med-calcium-noon',
      isRead: false,
      isActioned: false,
      createdAt: new Date(now.getTime() - 15 * 60 * 1000).toISOString(),
    },
    {
      id: 'notif-lunch-diet',
      userId,
      type: 'DIET',
      title: '🥗 Nutrition Reminder for Priya: Iron-Rich Midday Lunch',
      message: 'Time for your midday nutrition: 2 multigrain rotis, palak dal with lemon, curd, and fresh salad. Remember to hydrate with 1 glass of water!',
      scheduledTime: '01:15 PM',
      isRead: false,
      isActioned: false,
      createdAt: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
    },
    {
      id: 'notif-morning-ifa',
      userId,
      type: 'MEDICATION',
      title: '💊 Morning Medication Taken: Iron & Folic Acid (100mg)',
      message: 'Iron & Folic Acid capsule successfully recorded at 08:42 AM. Excellent job keeping up your 96% adherence streak, Priya!',
      scheduledTime: '08:30 AM',
      medicineId: 'med-ifa-morning',
      isRead: true,
      isActioned: true,
      actionedAt: new Date(now.getTime() - 5 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'notif-morning-diet',
      userId,
      type: 'DIET',
      title: '🥣 Breakfast Energy Fuel: Sprouted Ragi & Farm Eggs',
      message: 'Morning breakfast logged: High protein, complex fiber & calcium to start your day with stable energy.',
      scheduledTime: '08:00 AM',
      isRead: true,
      isActioned: true,
      createdAt: new Date(now.getTime() - 6.5 * 60 * 60 * 1000).toISOString(),
    },
  ];
}

// Prisma-backed Maternal Healthcare Helpers
export function createInitialRecordForUser(email: string, patientName: string): MaternalPatientRecord {
  return {
    userId: email,
    patientName: patientName || 'Expectant Mother',
    isEnrolled: false,
    gestationalWeeks: 0,
    trimester: 'First Trimester',
    expectedDueDate: '',
    bloodGroup: '',
    emergencyContact: {
      name: '',
      relationship: '',
      phone: '',
    },
    allergies: 'None recorded',
    medicalHistory: `New clinical record for ${patientName || email}`,
    hospitalRegistration: {
      isRegistered: false,
    },
    clinicalVitals: {
      bloodPressure: '--/--',
      hemoglobin: '--',
      fetalHeartRate: '--',
      maternalWeight: '--',
      weightGain: '--',
      fundalHeight: '--',
      glucoseScreening: '--',
      ultrasoundSummary: 'Awaiting clinical enrollment and obstetric examination.',
      lastChecked: 'Pending registration',
    },
    dietPlan: {
      trimesterTarget: 'Gestational Trimester Nutrition Plan (Pending Enrollment)',
      caloricTarget: 'Calculated upon enrollment',
      proteinTarget: 'Calculated upon enrollment',
      ironTarget: 'Calculated upon enrollment',
      calciumTarget: 'Calculated upon enrollment',
      hydrationTarget: '3.0 Liters daily',
      hydrationLogged: 0,
      meals: [],
      restrictedFoods: [
        'Raw or unpasteurized dairy',
        'Raw or semi-ripe papaya',
        'High-mercury seafood',
      ],
      dietaryTips: [
        'Complete your maternal health enrollment to initialize a personalized trimester diet plan.',
      ],
    },
    medicationSchedule: [],
    adherenceScore: 0,
    scanReports: [],
  };
}

function asJson<T>(val: T): Prisma.InputJsonValue {
  return val as unknown as Prisma.InputJsonValue;
}

async function findDbUserId(email: string): Promise<string | null> {
  if (!email) return null;
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true },
  });
  return user?.id || null;
}

function mapDbScanToClient(row: any): ClinicalScanReport {
  return {
    id: row.id,
    scanType: row.scanType,
    title: row.title,
    gestationalWeek: row.gestationalWeek,
    scanDate: row.scanDate,
    hospitalId: row.hospitalId || '',
    hospitalName: row.hospitalName,
    department: row.department || 'Department of Fetal Medicine & Diagnostic Imaging',
    radiologistName: row.radiologistName || '',
    indication: row.indication || '',
    fetalCount: row.fetalCount || 'Single Active Intrauterine Pregnancy',
    presentation: row.presentation || 'Cephalic',
    placentaLocation: row.placentaLocation || '',
    amnioticFluidAFI: row.amnioticFluidAFI || '',
    biometrics: Array.isArray(row.biometricsJson) ? row.biometricsJson : [],
    organSystems: Array.isArray(row.organSystemsJson) ? row.organSystemsJson : [],
    organSystemEvaluations: Array.isArray(row.organSystemEvaluationsJson) ? row.organSystemEvaluationsJson : [],
    impression: row.impression,
    recommendations: Array.isArray(row.recommendationsJson) ? row.recommendationsJson : [],
    scanStatus: row.scanStatus || 'CLEARED_NORMAL',
    sampleImages: Array.isArray(row.sampleImagesJson) ? row.sampleImagesJson : undefined,
  };
}

function mapDbPatientToClient(row: any, email: string): MaternalPatientRecord {
  const initial = createInitialRecordForUser(email, row.patientName);
  return {
    userId: row.userEmail || email,
    patientName: row.patientName || initial.patientName,
    isEnrolled: Boolean(row.isEnrolled),
    enrolledAt: row.enrolledAt ? new Date(row.enrolledAt).toISOString() : undefined,
    gestationalWeeks: row.gestationalWeeks ?? initial.gestationalWeeks,
    trimester: row.trimester || initial.trimester,
    expectedDueDate: row.expectedDueDate || '',
    bloodGroup: row.bloodGroup || '',
    emergencyContact: (row.emergencyContactJson as any) || initial.emergencyContact,
    allergies: row.allergies || initial.allergies,
    medicalHistory: row.medicalHistory || initial.medicalHistory,
    hospitalRegistration: (row.hospitalRegistrationJson as any) || initial.hospitalRegistration,
    clinicalVitals: (row.clinicalVitalsJson as any) || initial.clinicalVitals,
    dietPlan: (row.dietPlanJson as any) || initial.dietPlan,
    medicationSchedule: Array.isArray(row.medicationScheduleJson) ? row.medicationScheduleJson : [],
    adherenceScore: row.adherenceScore ?? 0,
    scanReports: Array.isArray(row.scanReports) ? row.scanReports.map(mapDbScanToClient) : [],
  };
}

function mapDbNotifToClient(row: any): HealthNotification {
  return {
    id: row.id,
    userId: row.userEmail,
    type: row.type,
    title: row.title,
    message: row.message,
    scheduledTime: row.scheduledTime || 'Immediate',
    medicineId: row.medicineId || undefined,
    isRead: Boolean(row.isRead),
    isActioned: Boolean(row.isActioned),
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    actionedAt: row.actionedAt ? new Date(row.actionedAt).toISOString() : undefined,
  };
}

async function getOrCreateDbPatient(email: string, fullName: string): Promise<{ record: MaternalPatientRecord; dbId: string; dbUserId: string | null }> {
  const normalizedEmail = email.toLowerCase();
  const dbUserId = await findDbUserId(normalizedEmail);
  let row = await prisma.maternalPatient.findUnique({
    where: { userEmail: normalizedEmail },
    include: { scanReports: { orderBy: { createdAt: 'desc' } } },
  });

  if (!row) {
    const initial = createInitialRecordForUser(normalizedEmail, fullName);
    row = await prisma.maternalPatient.create({
      data: {
        userId: dbUserId,
        userEmail: normalizedEmail,
        patientName: initial.patientName,
        isEnrolled: false,
        gestationalWeeks: initial.gestationalWeeks,
        trimester: initial.trimester,
        expectedDueDate: initial.expectedDueDate,
        bloodGroup: initial.bloodGroup,
        emergencyContactJson: asJson(initial.emergencyContact),
        allergies: initial.allergies,
        medicalHistory: initial.medicalHistory,
        hospitalRegistrationJson: asJson(initial.hospitalRegistration),
        clinicalVitalsJson: asJson(initial.clinicalVitals),
        dietPlanJson: asJson(initial.dietPlan),
        medicationScheduleJson: asJson(initial.medicationSchedule),
        adherenceScore: initial.adherenceScore,
      },
      include: { scanReports: { orderBy: { createdAt: 'desc' } } },
    });
  } else if (dbUserId && !row.userId) {
    row = await prisma.maternalPatient.update({
      where: { id: row.id },
      data: { userId: dbUserId },
      include: { scanReports: { orderBy: { createdAt: 'desc' } } },
    });
  }

  return { record: mapDbPatientToClient(row, normalizedEmail), dbId: row.id, dbUserId };
}

async function savePatientToDb(email: string, patient: MaternalPatientRecord, dbUserId?: string | null): Promise<MaternalPatientRecord> {
  const normalizedEmail = email.toLowerCase();
  const resolvedUserId = dbUserId !== undefined ? dbUserId : await findDbUserId(normalizedEmail);
  const row = await prisma.maternalPatient.upsert({
    where: { userEmail: normalizedEmail },
    update: {
      userId: resolvedUserId,
      patientName: patient.patientName,
      isEnrolled: patient.isEnrolled,
      enrolledAt: patient.enrolledAt ? new Date(patient.enrolledAt) : null,
      gestationalWeeks: patient.gestationalWeeks,
      trimester: patient.trimester,
      expectedDueDate: patient.expectedDueDate,
      bloodGroup: patient.bloodGroup,
      emergencyContactJson: asJson(patient.emergencyContact),
      allergies: patient.allergies,
      medicalHistory: patient.medicalHistory,
      hospitalRegistrationJson: asJson(patient.hospitalRegistration),
      clinicalVitalsJson: asJson(patient.clinicalVitals),
      dietPlanJson: asJson(patient.dietPlan),
      medicationScheduleJson: asJson(patient.medicationSchedule),
      adherenceScore: patient.adherenceScore,
    },
    create: {
      userId: resolvedUserId,
      userEmail: normalizedEmail,
      patientName: patient.patientName,
      isEnrolled: patient.isEnrolled,
      enrolledAt: patient.enrolledAt ? new Date(patient.enrolledAt) : null,
      gestationalWeeks: patient.gestationalWeeks,
      trimester: patient.trimester,
      expectedDueDate: patient.expectedDueDate,
      bloodGroup: patient.bloodGroup,
      emergencyContactJson: asJson(patient.emergencyContact),
      allergies: patient.allergies,
      medicalHistory: patient.medicalHistory,
      hospitalRegistrationJson: asJson(patient.hospitalRegistration),
      clinicalVitalsJson: asJson(patient.clinicalVitals),
      dietPlanJson: asJson(patient.dietPlan),
      medicationScheduleJson: asJson(patient.medicationSchedule),
      adherenceScore: patient.adherenceScore,
    },
    include: { scanReports: { orderBy: { createdAt: 'desc' } } },
  });
  return mapDbPatientToClient(row, normalizedEmail);
}

async function createDbNotification(
  email: string,
  payload: Omit<HealthNotification, 'id' | 'userId' | 'createdAt'>
): Promise<HealthNotification> {
  const normalizedEmail = email.toLowerCase();
  const dbUserId = await findDbUserId(normalizedEmail);
  const row = await prisma.healthNotification.create({
    data: {
      userId: dbUserId,
      userEmail: normalizedEmail,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      scheduledTime: payload.scheduledTime,
      medicineId: payload.medicineId,
      isRead: payload.isRead,
      isActioned: payload.isActioned,
      actionedAt: payload.actionedAt ? new Date(payload.actionedAt) : null,
    },
  });
  return mapDbNotifToClient(row);
}

export async function resetStore(email?: string): Promise<void> {
  if (email) {
    const normalized = email.toLowerCase();
    await prisma.healthNotification.deleteMany({ where: { userEmail: normalized } });
    await prisma.maternalPatient.deleteMany({ where: { userEmail: normalized } });
  }
}

export interface UserIdentity {
  email: string;
  userId: string;
  fullName: string;
}

export function resolveUserIdentity(req: Request): UserIdentity {
  let email = '';
  let userId = '';
  let fullName = '';

  // 1. Authorization: Bearer <token>
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as any;
      if (decoded) {
        if (decoded.email) email = decoded.email;
        if (decoded.id) userId = decoded.id;
      }
    } catch {
      // Token verification failed or expired, proceed to headers/query/body
    }
  }

  // 2. Custom headers
  if (!email && req.headers['x-user-email']) {
    email = String(req.headers['x-user-email']);
  }
  if (!userId && req.headers['x-user-id']) {
    userId = String(req.headers['x-user-id']);
  }
  if (!fullName && req.headers['x-user-name']) {
    fullName = String(req.headers['x-user-name']);
  }

  // 3. Query params or body params
  if (!email && req.query.email) email = String(req.query.email);
  if (!email && req.body?.email) email = String(req.body.email);
  if (!userId && req.query.userId) userId = String(req.query.userId);
  if (!userId && req.body?.userId) userId = String(req.body.userId);
  if (!fullName && req.query.patientName) fullName = String(req.query.patientName);
  if (!fullName && req.body?.patientName) fullName = String(req.body.patientName);

  email = (email || '').trim().toLowerCase() || 'guest@careerbridge.local';

  if (!userId) {
    userId = email;
  }

  if (!fullName) {
    const prefix = email.split('@')[0];
    fullName =
      prefix
        .replace(/[._-]/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ') || 'Expectant Mother';
  }

  return { email, userId, fullName };
}

// ==========================================
// ROUTES
// ==========================================

// 1. GET /api/healthcare/status - Get current patient status, enrollment, hospital, vitals & schedule from MySQL
router.get('/status', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { record: patient } = await getOrCreateDbPatient(
      email,
      (req.query.patientName as string) || fullName
    );
    const notifRows = await prisma.healthNotification.findMany({
      where: { userEmail: email },
      orderBy: { createdAt: 'desc' },
    });
    const hospitalsCount = await prisma.healthcareFacility.count();

    res.json({
      email,
      patient,
      notifications: notifRows.map(mapDbNotifToClient),
      hospitalsCount: hospitalsCount || HOSPITALS_DATABASE.length,
    });
  } catch (err) {
    console.error('Healthcare status error:', err);
    res.status(500).json({ error: 'Failed to load healthcare status' });
  }
});

function mapDbFacilityToMaternityHospital(f: any): MaternityHospital {
  const firstWord = (f.name || '').split(/\s+/)[0]?.toLowerCase() || '';
  const template = HOSPITALS_DATABASE.find(
    (h) =>
      h.id === f.id ||
      h.name.toLowerCase() === (f.name || '').toLowerCase() ||
      (firstWord.length > 3 && h.name.toLowerCase().includes(firstWord))
  );

  const facilities = f.specialties
    ? String(f.specialties)
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean)
    : template?.facilities || ['Obstetrics', 'Neonatal Care'];

  return {
    id: f.id,
    name: f.name,
    network: template?.network || `${f.name} Network`,
    tagline: template?.tagline || 'Accredited Maternal, Fetal & Neonatal Care Centre',
    department: template?.department || 'Department of Obstetrics, Gynecology & Neonatology',
    rating: f.rating ?? template?.rating ?? 4.8,
    reviewsCount: template?.reviewsCount ?? 120,
    location: f.city && !String(f.location || '').includes(f.city) ? `${f.location}, ${f.city}` : f.location,
    distance: f.distanceEstimate || template?.distance || '3.0 km',
    phone: f.phone || template?.phone || '+91 80 4000 0000',
    emergencyPhone: f.emergencyPhone || f.phone || template?.emergencyPhone || '1066',
    ambulanceContact: template?.ambulanceContact || f.emergencyPhone || '1066 (24/7 Obstetric SOS)',
    leadDoctors: template?.leadDoctors || [
      {
        name: 'Dr. Ananya Rao',
        designation: 'Chief Obstetrician & Gynecologist',
        experience: '16+ Years Experience',
        qualification: 'MBBS, MD (OB/GYN)',
      },
    ],
    facilities,
    packages: template?.packages || [
      {
        name: 'Comprehensive Antenatal & Delivery Package',
        price: '₹65,000',
        type: 'Comprehensive Care',
        features: [
          'Routine Antenatal OB/GYN Consultations',
          'Normal / Painless Delivery Suite & Neonatal Screening',
          'Lactation & Postnatal Recovery Support',
        ],
      },
    ],
    accreditations: template?.accreditations || ['NABH Accredited', '24x7 Obstetric Emergency'],
    bedCapacity: template?.bedCapacity || '80+ Maternity Beds',
    nicuLevel: template?.nicuLevel || 'Level III NICU',
    coverImage: template?.coverImage || '',
  };
}

// 2. GET /api/healthcare/hospitals - List all accredited maternity hospitals (Database-backed)
router.get('/hospitals', async (req: Request, res: Response) => {
  try {
    const { q } = req.query;
    const dbFacilities = await prisma.healthcareFacility.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    let results: MaternityHospital[] = dbFacilities.map(mapDbFacilityToMaternityHospital);

    if (results.length === 0) {
      results = [...HOSPITALS_DATABASE];
    }

    if (q) {
      const term = String(q).toLowerCase();
      results = results.filter(
        (h) =>
          h.name.toLowerCase().includes(term) ||
          h.location.toLowerCase().includes(term) ||
          (h.facilities || []).some((fac: string) => fac.toLowerCase().includes(term))
      );
    }

    res.json({
      hospitals: results,
      total: results.length,
    });
  } catch (err) {
    res.json({
      hospitals: HOSPITALS_DATABASE,
      total: HOSPITALS_DATABASE.length,
    });
  }
});

// 2b. GET /api/healthcare/facilities - Find Hospitals & Healthcare Facilities Directory (Database-backed)
router.get('/facilities', async (req: Request, res: Response) => {
  try {
    const { q, city, facilityType } = req.query;

    // Check count; seed baseline if empty
    const count = await prisma.healthcareFacility.count();
    if (count === 0) {
      await prisma.healthcareFacility.createMany({
        data: [
          {
            name: 'Cloudnine Maternity & Multi-Specialty Hospital',
            facilityType: 'HOSPITAL',
            location: '#1533, 9th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru',
            city: 'Bengaluru',
            specialties: 'High-Risk Obstetrics, Level III NICU, Fetal Diagnostics, 4D Ultrasound, Lactation Support',
            phone: '+91 80 4966 6900',
            emergencyPhone: '1066 (24/7 Obstetric SOS)',
            websiteUrl: 'https://www.cloudninecare.com',
            appointmentUrl: 'https://www.cloudninecare.com/book-appointment',
            distanceEstimate: '3.4 km',
            rating: 4.9,
            isVerified: true,
            isActive: true,
          },
          {
            name: 'Apollo Cradle & Children’s Hospital',
            facilityType: 'HOSPITAL',
            location: 'No. 58, 5th Cross, 18th Main, 6th Block, Koramangala, Bengaluru',
            city: 'Bengaluru',
            specialties: 'Painless Labor & Delivery, High-Risk Pregnancy Care, Level III NICU, Postnatal Physiotherapy',
            phone: '+91 80 4424 4424',
            emergencyPhone: '1066',
            websiteUrl: 'https://www.apollocradle.com',
            appointmentUrl: 'https://www.apollocradle.com/appointments',
            distanceEstimate: '5.1 km',
            rating: 4.8,
            isVerified: true,
            isActive: true,
          },
          {
            name: 'Rainbow Children’s Hospital & BirthRight Centre',
            facilityType: 'HOSPITAL',
            location: 'Survey No. 8/5, Marathahalli - Sarjapur Outer Ring Road, Kadubeesanahalli, Bengaluru',
            city: 'Bengaluru',
            specialties: 'Fetal Medicine, Perinatology, Level IV Quaternary NICU, Pre-Conception Genetic Counseling',
            phone: '+91 80 4242 5000',
            emergencyPhone: '1800 2122',
            websiteUrl: 'https://www.rainbowhospitals.in',
            appointmentUrl: 'https://www.rainbowhospitals.in/book-appointment',
            distanceEstimate: '6.8 km',
            rating: 4.85,
            isVerified: true,
            isActive: true,
          },
          {
            name: 'Fortis La Femme Centre for Women',
            facilityType: 'MATERNITY_CENTER',
            location: 'No. 62, Richmond Road, Behind Sacred Heart Church, Bengaluru',
            city: 'Bengaluru',
            specialties: 'Boutique Birthing Suites, Midwifery-Led Care, Postpartum Mental Wellness, Lactation Consultation',
            phone: '+91 80 6621 4444',
            emergencyPhone: '+91 80 6621 4000',
            websiteUrl: 'https://www.fortishealthcare.com',
            appointmentUrl: 'https://www.fortishealthcare.com/book-appointment',
            distanceEstimate: '4.2 km',
            rating: 4.75,
            isVerified: true,
            isActive: true,
          },
          {
            name: 'Fernandez Hospital Stork Home',
            facilityType: 'HOSPITAL',
            location: 'Plot No. 769, Road No. 44, Jubilee Hills, Hyderabad',
            city: 'Hyderabad',
            specialties: 'Natural Birthing, Kangaroo Mother Care, Perinatal Mental Health, Kangaroo Ward',
            phone: '+91 40 4063 2000',
            emergencyPhone: '+91 40 4063 2108',
            websiteUrl: 'https://www.fernandez.foundation',
            appointmentUrl: 'https://www.fernandez.foundation/appointment',
            distanceEstimate: '7.5 km',
            rating: 4.9,
            isVerified: true,
            isActive: true,
          },
          {
            name: 'Surya Hospitals Women & Child Care',
            facilityType: 'HOSPITAL',
            location: '101, Khira Industrial Estate, SV Road, Santacruz West, Mumbai',
            city: 'Mumbai',
            specialties: 'High Risk Obstetrics, Advance Fetal Echo, NICU Level III, Fertility Support',
            phone: '+91 22 6153 8989',
            emergencyPhone: '+91 22 6153 8900',
            websiteUrl: 'https://suryahospitals.com',
            appointmentUrl: 'https://suryahospitals.com/book-appointment',
            distanceEstimate: '8.0 km',
            rating: 4.8,
            isVerified: true,
            isActive: true,
          },
        ],
      });
    }

    const where: any = { isActive: true };

    if (city && city !== 'ALL') {
      where.city = { contains: String(city) };
    }

    if (facilityType && facilityType !== 'ALL') {
      where.facilityType = String(facilityType);
    }

    if (q) {
      const term = String(q).toLowerCase();
      where.OR = [
        { name: { contains: term } },
        { location: { contains: term } },
        { city: { contains: term } },
        { specialties: { contains: term } },
      ];
    }

    const facilities = await prisma.healthcareFacility.findMany({
      where,
      orderBy: [{ isVerified: 'desc' }, { rating: 'desc' }],
    });

    res.json({ facilities, total: facilities.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch healthcare facilities' });
  }
});

// 2c. POST /api/healthcare/preferred-facility - Select or save a preferred hospital voluntarily
router.post('/preferred-facility', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { facilityId, facilityName } = req.body;

    const updated = await prisma.profile.update({
      where: { userId: req.user!.id },
      data: {
        preferredHospitalId: facilityId || null,
        preferredHospitalName: facilityName || null,
      },
      select: {
        id: true,
        userId: true,
        preferredHospitalId: true,
        preferredHospitalName: true,
      },
    });

    res.json({
      message: facilityName
        ? `Preferred hospital set to ${facilityName}. You can update or skip this anytime.`
        : 'Hospital preference cleared.',
      preference: updated,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update preferred hospital' });
  }
});

// 3. GET /api/healthcare/hospitals/:id - Get specific hospital details
router.get('/hospitals/:id', (req: Request, res: Response) => {
  const hospital = HOSPITALS_DATABASE.find((h) => h.id === req.params.id);
  if (!hospital) {
    return res.status(404).json({ error: 'Hospital not found' });
  }
  res.json({ hospital });
});

// 4. POST /api/healthcare/enroll - Enroll individual email patient as a pregnant woman
router.post('/enroll', async (req: Request, res: Response) => {
  const { email, fullName } = resolveUserIdentity(req);
  const {
    patientName,
    gestationalWeeks,
    trimester,
    expectedDueDate,
    bloodGroup,
    emergencyContactName,
    emergencyContactPhone,
    allergies,
    medicalHistory,
  } = req.body;

  const resolvedName = patientName || fullName || 'Expectant Mother';
  try {
    const weeks = Number(gestationalWeeks) || 24;
    let computedTrimester: 'First Trimester' | 'Second Trimester' | 'Third Trimester' = 'Second Trimester';
    if (weeks <= 12) computedTrimester = 'First Trimester';
    else if (weeks <= 27) computedTrimester = 'Second Trimester';
    else computedTrimester = 'Third Trimester';

    const { record: existingPatient, dbUserId } = await getOrCreateDbPatient(email, resolvedName);
    const baseline = createBaselineRecord(email, resolvedName);

    const newPatient: MaternalPatientRecord = {
      userId: email,
      patientName: resolvedName,
      isEnrolled: true,
      enrolledAt: new Date().toISOString(),
      gestationalWeeks: weeks,
      trimester: trimester || computedTrimester,
      expectedDueDate: expectedDueDate || '2026-11-18',
      bloodGroup: bloodGroup || 'B +ve',
      emergencyContact: {
        name: emergencyContactName || 'Family Contact',
        relationship: 'Primary Emergency Contact',
        phone: emergencyContactPhone || '',
      },
      allergies: allergies || 'None reported',
      medicalHistory: medicalHistory || 'Enrolled in personalized maternal healthcare tracking.',
      hospitalRegistration: existingPatient.hospitalRegistration || { isRegistered: false },
      clinicalVitals: {
        bloodPressure: '118/76 mmHg',
        hemoglobin: '11.8 g/dL',
        fetalHeartRate: '144 bpm',
        maternalWeight: '64.5 kg',
        weightGain: '+6.2 kg',
        fundalHeight: `${weeks}.0 cm`,
        glucoseScreening: 'Normal',
        ultrasoundSummary: 'Single viable active intrauterine pregnancy with normal cardiac activity.',
        lastChecked: 'Enrolled Today',
      },
      dietPlan: baseline.dietPlan,
      medicationSchedule: baseline.medicationSchedule,
      adherenceScore: 100,
      scanReports: existingPatient.scanReports || [],
    };

    const savedPatient = await savePatientToDb(email, newPatient, dbUserId);

    const welcomeNotif = await createDbNotification(email, {
      type: 'APPOINTMENT',
      title: `🌸 Maternal Care Enrollment Complete for ${resolvedName}`,
      message: `You are now enrolled in the ${savedPatient.trimester} Maternal Health Program. Please select an accredited maternity hospital below to initialize your clinical records and doctor assignment.`,
      scheduledTime: 'Immediate',
      isRead: false,
      isActioned: false,
    });

    res.json({
      message: 'Successfully enrolled in Maternal Healthcare Program',
      patient: savedPatient,
      notification: welcomeNotif,
    });
  } catch (err) {
    console.error('Enroll error:', err);
    res.status(500).json({ error: 'Failed to enroll in maternal healthcare program' });
  }
});

// 5. POST /api/healthcare/register-hospital - Register patient in selected hospital for individual email
router.post('/register-hospital', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { hospitalId } = req.body;

    let hospital = HOSPITALS_DATABASE.find((h) => h.id === hospitalId);
    if (!hospital && hospitalId) {
      const dbFacility = await prisma.healthcareFacility.findUnique({ where: { id: String(hospitalId) } });
      if (dbFacility) {
        hospital = mapDbFacilityToMaternityHospital(dbFacility);
      }
    }
    if (!hospital) {
      hospital = HOSPITALS_DATABASE[0];
    }

    const { record: patient, dbUserId } = await getOrCreateDbPatient(email, fullName);

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const nameKey = `${hospital.id} ${hospital.name}`.toLowerCase();
    const prefix = nameKey.includes('cloudnine')
      ? 'CN-MUM-2026'
      : nameKey.includes('apollo')
      ? 'APC-BLR-2026'
      : nameKey.includes('fortis')
      ? 'FT-LFM-2026'
      : 'RB-BR-2026';
    const hospitalUHID = `${prefix}-${randomSuffix}`;

    const leadDoctor = hospital.leadDoctors[0]?.name || 'Dr. Sunita Rao';

    patient.hospitalRegistration = {
      isRegistered: true,
      hospitalId: hospital.id,
      hospitalName: hospital.name,
      hospitalUHID,
      assignedDoctor: `${leadDoctor} (${hospital.leadDoctors[0]?.designation})`,
      department: hospital.department,
      registeredAt: new Date().toISOString(),
      nextAppointment: {
        date: 'Thursday, November 5, 2026',
        time: '10:30 AM',
        purpose: 'First Antenatal Consultation, Routine Blood Panel & Growth Scan',
        room: 'OPD Suite #204, Maternal Health Wing',
      },
    };

    patient.medicationSchedule.forEach((m) => {
      m.prescribedBy = `${leadDoctor}, ${hospital.name}`;
    });

    const savedPatient = await savePatientToDb(email, patient, dbUserId);

    await createDbNotification(email, {
      type: 'APPOINTMENT',
      title: `🏥 Hospital Registration Confirmed: ${hospital.name}`,
      message: `${savedPatient.patientName} is now registered with Patient UHID: ${hospitalUHID}. Attending Obstetrician: ${leadDoctor}. Next antenatal visit scheduled for Nov 5 at 10:30 AM.`,
      scheduledTime: 'Immediate',
      isRead: false,
      isActioned: true,
    });

    res.json({
      message: `Successfully registered at ${hospital.name}`,
      patient: savedPatient,
      hospital,
    });
  } catch (err) {
    console.error('Register hospital error:', err);
    res.status(500).json({ error: 'Failed to register hospital' });
  }
});

// 6. POST /api/healthcare/log-hydration - Update water intake for individual email
router.post('/log-hydration', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { glasses } = req.body;

    const { record: patient, dbUserId } = await getOrCreateDbPatient(email, fullName);
    const current = patient.dietPlan.hydrationLogged || 0;
    const updated = typeof glasses === 'number' ? glasses : Math.min(8, current + 1);
    patient.dietPlan.hydrationLogged = updated;

    await savePatientToDb(email, patient, dbUserId);

    res.json({
      message: 'Hydration logged successfully',
      hydrationLogged: updated,
      hydrationTarget: patient.dietPlan.hydrationTarget,
    });
  } catch (err) {
    console.error('Log hydration error:', err);
    res.status(500).json({ error: 'Failed to log hydration' });
  }
});

// 7. POST /api/healthcare/mark-meal-eaten - Toggle meal as eaten today for individual email
router.post('/mark-meal-eaten', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { mealTime } = req.body;

    const { record: patient, dbUserId } = await getOrCreateDbPatient(email, fullName);
    const meal = patient.dietPlan.meals.find((m) => m.time === mealTime);
    if (meal) {
      meal.completedToday = !meal.completedToday;
    }

    await savePatientToDb(email, patient, dbUserId);

    res.json({
      message: 'Meal status updated',
      dietPlan: patient.dietPlan,
    });
  } catch (err) {
    console.error('Mark meal error:', err);
    res.status(500).json({ error: 'Failed to update meal status' });
  }
});

// 8. POST /api/healthcare/mark-medication-taken - Mark prescribed medicine as taken today for individual email
router.post('/mark-medication-taken', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { medicineId } = req.body;

    const { record: patient, dbUserId } = await getOrCreateDbPatient(email, fullName);
    const med = patient.medicationSchedule.find((m) => m.id === medicineId);
    if (!med) {
      return res.status(404).json({ error: 'Medication not found in schedule' });
    }

    med.isTakenToday = true;
    med.takenAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' Today';

    await prisma.healthNotification.updateMany({
      where: { userEmail: email, medicineId, isActioned: false },
      data: { isActioned: true, actionedAt: new Date() },
    });

    const totalMeds = patient.medicationSchedule.length;
    const takenMeds = patient.medicationSchedule.filter((m) => m.isTakenToday).length;
    patient.adherenceScore = totalMeds > 0 ? Math.round((takenMeds / totalMeds) * 100) : 100;

    await savePatientToDb(email, patient, dbUserId);

    res.json({
      message: `Recorded ${med.medicineName} as taken`,
      medication: med,
      adherenceScore: patient.adherenceScore,
    });
  } catch (err) {
    console.error('Mark medication error:', err);
    res.status(500).json({ error: 'Failed to update medication status' });
  }
});

// 9. GET /api/healthcare/notifications - Fetch notification history for individual email
router.get('/notifications', async (req: Request, res: Response) => {
  try {
    const { email } = resolveUserIdentity(req);
    const rows = await prisma.healthNotification.findMany({
      where: { userEmail: email },
      orderBy: { createdAt: 'desc' },
    });
    const notifications = rows.map(mapDbNotifToClient);
    res.json({
      email,
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
    });
  } catch (err) {
    console.error('Get healthcare notifications error:', err);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// 10. POST /api/healthcare/notifications/send - Send diet or medication notification for individual email
router.post('/notifications/send', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { type, customTitle, customMessage, scheduledTime, medicineId } = req.body;

    const existing = await prisma.maternalPatient.findUnique({
      where: { userEmail: email },
      select: { patientName: true },
    });
    const patientName = existing?.patientName || fullName || 'Expectant Mother';

    let title = customTitle;
    let message = customMessage;
    const time = scheduledTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (!title) {
      if (type === 'MEDICATION') {
        title = `💊 Medication Time for ${patientName}: Shelcal-500 (Calcium + D3)`;
        message = `It is ${time}! Please take your Calcium Carbonate (500mg) + Vitamin D3 tablet with your lunch meal to support fetal bone development.`;
      } else if (type === 'DIET') {
        title = `🥗 Diet Alert for ${patientName}: Midday Balanced Nutrition`;
        message = `Time for your iron-rich lunch! Enjoy 2 multigrain rotis, palak dal with lemon, curd, and fresh salad. Remember your 3.2L hydration goal!`;
      } else {
        title = `⏰ Antenatal Health Alert for ${patientName}`;
        message = `Stay hydrated and rest for 15 minutes with feet elevated to relieve gestational pressure.`;
      }
    }

    const newNotification = await createDbNotification(email, {
      type: type || 'MEDICATION',
      title,
      message,
      scheduledTime: time,
      medicineId: medicineId || (type === 'MEDICATION' ? 'med-calcium-noon' : undefined),
      isRead: false,
      isActioned: false,
    });

    res.json({
      message: 'Notification dispatched successfully',
      notification: newNotification,
    });
  } catch (err) {
    console.error('Send notification error:', err);
    res.status(500).json({ error: 'Failed to send notification' });
  }
});

// 11. PATCH /api/healthcare/notifications/:id/read - Mark notification as read for individual email
router.patch('/notifications/:id/read', async (req: Request, res: Response) => {
  try {
    const { email } = resolveUserIdentity(req);
    const notifId = String(req.params.id);

    const existing = await prisma.healthNotification.findFirst({
      where: { id: notifId, userEmail: email },
    });
    let updated: HealthNotification | undefined;
    if (existing) {
      const row = await prisma.healthNotification.update({
        where: { id: existing.id },
        data: { isRead: true },
      });
      updated = mapDbNotifToClient(row);
    }

    res.json({ success: true, notification: updated });
  } catch (err) {
    console.error('Mark notification read error:', err);
    res.status(500).json({ error: 'Failed to mark notification read' });
  }
});

// 12. POST /api/healthcare/reset-demo - Reset individual user's record
router.post('/reset-demo', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    await prisma.healthNotification.deleteMany({ where: { userEmail: email } });
    await prisma.maternalPatient.deleteMany({ where: { userEmail: email } });

    const { record: fresh } = await getOrCreateDbPatient(email, fullName);

    res.json({
      message: `Healthcare data reset to baseline for ${email}`,
      patient: fresh,
    });
  } catch (err) {
    console.error('Reset healthcare data error:', err);
    res.status(500).json({ error: 'Failed to reset healthcare data' });
  }
});

// 13. GET /api/healthcare/scan-reports - Fetch all clinical scan reports for individual email
router.get('/scan-reports', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { record: patient } = await getOrCreateDbPatient(email, fullName);
    const scanReports = patient.scanReports || [];
    res.json({
      email,
      patientName: patient.patientName || 'Expectant Mother',
      totalScans: scanReports.length,
      scanReports,
    });
  } catch (err) {
    console.error('Get scan reports error:', err);
    res.status(500).json({ error: 'Failed to fetch scan reports' });
  }
});

// 14. GET /api/healthcare/scan-reports/:id - Fetch single detailed clinical scan report
router.get('/scan-reports/:id', async (req: Request, res: Response) => {
  try {
    const { email } = resolveUserIdentity(req);
    const row = await prisma.clinicalScanReport.findFirst({
      where: {
        id: String(req.params.id),
        patient: { userEmail: email },
      },
    });
    if (!row) {
      return res.status(404).json({ error: 'Clinical scan report not found' });
    }
    res.json({ scanReport: mapDbScanToClient(row) });
  } catch (err) {
    console.error('Get scan report detail error:', err);
    res.status(500).json({ error: 'Failed to fetch scan report' });
  }
});

// 15. POST /api/healthcare/scan-reports - Log / Add a new clinical scan report for individual email
router.post('/scan-reports', async (req: Request, res: Response) => {
  try {
    const { email, fullName } = resolveUserIdentity(req);
    const { record: patient, dbId } = await getOrCreateDbPatient(email, fullName);

    const {
      scanType,
      title,
      gestationalWeek,
      scanDate,
      hospitalName,
      radiologistName,
      indication,
      presentation,
      placentaLocation,
      amnioticFluidAFI,
      biometrics,
      organSystemEvaluations,
      impression,
      recommendations,
      scanStatus,
      sampleImages,
    } = req.body;

    const defaultBiometrics =
      Array.isArray(biometrics) && biometrics.length > 0
        ? biometrics
        : [
            { parameter: 'Fetal Heart Rate (FHR)', value: '144 bpm', normalRange: '120 - 160 bpm', status: 'OPTIMAL' },
            { parameter: 'Estimated Fetal Weight (EFW)', value: '680 g', normalRange: '600 - 750 g', status: 'OPTIMAL' },
            { parameter: 'Amniotic Fluid Index (AFI)', value: '14.2 cm', normalRange: '10.0 - 20.0 cm', status: 'OPTIMAL' },
          ];
    const defaultOrganSystems =
      Array.isArray(organSystemEvaluations) && organSystemEvaluations.length > 0
        ? organSystemEvaluations
        : [
            { system: 'Fetal Cardiac Motion', status: 'NORMAL', findings: 'Regular rhythm, no arrhythmia, normal 4-chamber orientation.' },
            { system: 'Somatic Movements', status: 'NORMAL', findings: 'Good active fetal flexion, limb extension, and breathing movements.' },
            { system: 'Placenta & Liquor', status: 'NORMAL', findings: 'Adequate clear amniotic fluid, healthy placental echotexture.' },
          ];
    const defaultRecommendations =
      Array.isArray(recommendations) && recommendations.length > 0
        ? recommendations
        : [
            'Continue prescribed trimester diet and medications',
            'Follow up for routine antenatal review as scheduled',
          ];

    const resolvedWeek = Number(gestationalWeek) || patient.gestationalWeeks || 24;
    const resolvedTitle = title || `Week ${resolvedWeek} Clinical Ultrasound Scan`;
    const resolvedHospitalName =
      hospitalName || patient.hospitalRegistration?.hospitalName || 'Cloudnine Maternity & Multi-Specialty Hospital';
    const resolvedRadiologist = radiologistName || 'Dr. Ramesh Chandran, MD (Radiodiagnosis)';
    const resolvedStatus = scanStatus || 'CLEARED_NORMAL';

    const createdRow = await prisma.clinicalScanReport.create({
      data: {
        patientId: dbId,
        scanType: scanType || 'ULTRASOUND_GROWTH',
        title: resolvedTitle,
        gestationalWeek: resolvedWeek,
        scanDate: scanDate || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        hospitalId: patient.hospitalRegistration?.hospitalId || 'cloudnine-maternity-blr',
        hospitalName: resolvedHospitalName,
        department: 'Department of Fetal Medicine & Diagnostic Imaging',
        radiologistName: resolvedRadiologist,
        indication: indication || 'Routine antenatal fetal wellbeing & biometric surveillance',
        fetalCount: 'Single Active Intrauterine Pregnancy',
        presentation: presentation || 'Cephalic',
        placentaLocation: placentaLocation || 'Anterior, Grade I Maturity, Clear of OS',
        amnioticFluidAFI: amnioticFluidAFI || '14.0 cm (Normal)',
        biometricsJson: asJson(defaultBiometrics),
        organSystemsJson: asJson(defaultOrganSystems),
        organSystemEvaluationsJson: asJson(defaultOrganSystems),
        impression: impression || 'Single live active intrauterine fetus with normal biometry for gestational age and good physiological wellbeing.',
        recommendationsJson: asJson(defaultRecommendations),
        scanStatus: resolvedStatus,
        sampleImagesJson: Array.isArray(sampleImages) ? asJson(sampleImages) : Prisma.JsonNull,
      },
    });

    const newReport = mapDbScanToClient(createdRow);

    const scanNotif = await createDbNotification(email, {
      type: 'VITALS',
      title: `📋 New Diagnostic Scan Report Logged: ${newReport.title}`,
      message: `${patient.patientName} (${newReport.gestationalWeek} Weeks): Official report published by ${newReport.radiologistName} at ${newReport.hospitalName}. Status: ${newReport.scanStatus}.`,
      scheduledTime: 'Immediate',
      isRead: false,
      isActioned: false,
    });

    res.status(200).json({
      message: 'Clinical scan report recorded successfully',
      scanReport: newReport,
      notification: scanNotif,
    });
  } catch (err) {
    console.error('Create scan report error:', err);
    res.status(500).json({ error: 'Failed to record clinical scan report' });
  }
});

export default router;
