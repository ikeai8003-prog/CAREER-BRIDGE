-- =============================================================================
-- Career Bridge — Dynamic Hospital-Specific Doctors Seed Data
-- Creates distinct, realistic doctor records for each hospital facility in MySQL
-- =============================================================================

USE `career_bridge`;

-- BCrypt hash for 'Password123!': $2a$10$w857lV.2O1777XjL25uJ/eUuJ7X2fU5rF1aV3g9aC9c.O3c2aB9rS or standard $2a$10$eACCYoNOz2VLPUg21x78c.mX1I0Gk6G2l4u9m7Q3nQz3o2p/8yX.G
-- Let's use standard bcrypt hash for Password123!:
SET @pwd = '$2a$10$EblZqNptyYvcLm/VwDCVAuBjzZOI7khzdyGPBr08PpIi0na624b8.';

-- 1. Doctors for CareerBridge Demo Maternity Simulation Facility (id: 32edc15c-db96-45a1-81fb-b20cb7e8730a)
-- Doctor 1: Dr. Meera Nambiar
INSERT INTO `user` (`id`, `email`, `password`, `role`, `status`, `createdAt`, `updatedAt`)
VALUES ('usr-doc-sim-01', 'meera.nambiar@cb-demo-maternity.org', @pwd, 'DOCTOR', 'ACTIVE', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`), `status` = 'ACTIVE';

INSERT INTO `profile` (`id`, `userId`, `fullName`, `phone`, `lifeSituation`, `headline`, `skills`, `consentAccepted`, `readinessScore`, `createdAt`, `updatedAt`)
VALUES ('prof-doc-sim-01', 'usr-doc-sim-01', 'Dr. Meera Nambiar', '+91-98450-12341', 'HOSPITAL', 'Senior Obstetrician @ CareerBridge Demo Maternity', 'Obstetrics, High-Risk Pregnancy, Antenatal Diagnostics', 1, 100, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `fullName` = VALUES(`fullName`), `headline` = VALUES(`headline`);

INSERT INTO `hospitalstaff` (
    `id`, `hospitalId`, `userId`, `staffRole`, `fullName`, `department`, `licenseNumber`,
    `specialization`, `qualifications`, `experienceYears`, `phone`, `availability`,
    `consultationDays`, `consultationTimings`, `consultationFee`, `languages`, `photoUrl`, `isActive`, `createdAt`, `updatedAt`
) VALUES (
    'staff-doc-sim-01',
    '32edc15c-db96-45a1-81fb-b20cb7e8730a',
    'usr-doc-sim-01',
    'DOCTOR',
    'Dr. Meera Nambiar',
    'Maternal-Fetal Medicine',
    'KMC-41289',
    'Obstetrics & High-Risk Pregnancy',
    'MBBS, MD (OB/GYN), FICOG',
    15,
    '+91-98450-12341',
    'Mon-Fri 09:00 AM - 04:00 PM',
    'Monday - Friday',
    '09:00 AM - 04:00 PM',
    '₹850',
    'English, Hindi, Malayalam',
    NULL,
    1,
    NOW(3),
    NOW(3)
) ON DUPLICATE KEY UPDATE
    `fullName` = VALUES(`fullName`),
    `department` = VALUES(`department`),
    `licenseNumber` = VALUES(`licenseNumber`),
    `specialization` = VALUES(`specialization`),
    `qualifications` = VALUES(`qualifications`),
    `experienceYears` = VALUES(`experienceYears`),
    `consultationDays` = VALUES(`consultationDays`),
    `consultationTimings` = VALUES(`consultationTimings`),
    `consultationFee` = VALUES(`consultationFee`),
    `languages` = VALUES(`languages`),
    `isActive` = 1;

-- Doctor 2: Dr. Rohan Deshmukh
INSERT INTO `user` (`id`, `email`, `password`, `role`, `status`, `createdAt`, `updatedAt`)
VALUES ('usr-doc-sim-02', 'rohan.deshmukh@cb-demo-maternity.org', @pwd, 'DOCTOR', 'ACTIVE', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`), `status` = 'ACTIVE';

INSERT INTO `profile` (`id`, `userId`, `fullName`, `phone`, `lifeSituation`, `headline`, `skills`, `consentAccepted`, `readinessScore`, `createdAt`, `updatedAt`)
VALUES ('prof-doc-sim-02', 'usr-doc-sim-02', 'Dr. Rohan Deshmukh', '+91-98450-12342', 'HOSPITAL', 'Fetal Medicine Specialist @ CareerBridge Demo Maternity', 'Fetal Imaging, Ultrasound, Perinatal Counseling', 1, 100, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `fullName` = VALUES(`fullName`), `headline` = VALUES(`headline`);

INSERT INTO `hospitalstaff` (
    `id`, `hospitalId`, `userId`, `staffRole`, `fullName`, `department`, `licenseNumber`,
    `specialization`, `qualifications`, `experienceYears`, `phone`, `availability`,
    `consultationDays`, `consultationTimings`, `consultationFee`, `languages`, `photoUrl`, `isActive`, `createdAt`, `updatedAt`
) VALUES (
    'staff-doc-sim-02',
    '32edc15c-db96-45a1-81fb-b20cb7e8730a',
    'usr-doc-sim-02',
    'DOCTOR',
    'Dr. Rohan Deshmukh',
    'Fetal Imaging & Diagnostics',
    'MMC-78192',
    'Fetal Medicine & Ultrasound Diagnostics',
    'MBBS, MS (OB/GYN), Fellowship in Fetal Medicine',
    9,
    '+91-98450-12342',
    'Tue-Sat 10:00 AM - 03:00 PM',
    'Tuesday - Saturday',
    '10:00 AM - 03:00 PM',
    '₹950',
    'English, Hindi, Marathi',
    NULL,
    1,
    NOW(3),
    NOW(3)
) ON DUPLICATE KEY UPDATE
    `fullName` = VALUES(`fullName`),
    `department` = VALUES(`department`),
    `licenseNumber` = VALUES(`licenseNumber`),
    `specialization` = VALUES(`specialization`),
    `qualifications` = VALUES(`qualifications`),
    `experienceYears` = VALUES(`experienceYears`),
    `consultationDays` = VALUES(`consultationDays`),
    `consultationTimings` = VALUES(`consultationTimings`),
    `consultationFee` = VALUES(`consultationFee`),
    `languages` = VALUES(`languages`),
    `isActive` = 1;


-- 2. Doctors for Fortis La Femme Hospital (id: b343d74b-47be-4d76-ac5a-871772072813)
-- Doctor 1: Dr. Sunita Rao
INSERT INTO `user` (`id`, `email`, `password`, `role`, `status`, `createdAt`, `updatedAt`)
VALUES ('usr-doc-fortis-01', 'dr.sunita.rao@fortislafemme.example.com', @pwd, 'DOCTOR', 'ACTIVE', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`), `status` = 'ACTIVE';

INSERT INTO `profile` (`id`, `userId`, `fullName`, `phone`, `lifeSituation`, `headline`, `skills`, `consentAccepted`, `readinessScore`, `createdAt`, `updatedAt`)
VALUES ('prof-doc-fortis-01', 'usr-doc-fortis-01', 'Dr. Sunita Rao', '+91-80-4567-8911', 'HOSPITAL', 'Chief Maternal Care Consultant @ Fortis La Femme', 'High-Risk Pregnancy, Normal Delivery, Antenatal Management', 1, 100, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `fullName` = VALUES(`fullName`), `headline` = VALUES(`headline`);

INSERT INTO `hospitalstaff` (
    `id`, `hospitalId`, `userId`, `staffRole`, `fullName`, `department`, `licenseNumber`,
    `specialization`, `qualifications`, `experienceYears`, `phone`, `availability`,
    `consultationDays`, `consultationTimings`, `consultationFee`, `languages`, `photoUrl`, `isActive`, `createdAt`, `updatedAt`
) VALUES (
    'staff-doc-fortis-01',
    'b343d74b-47be-4d76-ac5a-871772072813',
    'usr-doc-fortis-01',
    'DOCTOR',
    'Dr. Sunita Rao',
    'Obstetrics & Gynecology',
    'KMC-32104',
    'Chief Maternal Care Consultant',
    'MBBS, MD (OB/GYN), DGO',
    18,
    '+91-80-4567-8911',
    'Mon-Sat 08:30 AM - 02:30 PM',
    'Monday - Saturday',
    '08:30 AM - 02:30 PM',
    '₹1,100',
    'English, Hindi, Kannada',
    NULL,
    1,
    NOW(3),
    NOW(3)
) ON DUPLICATE KEY UPDATE
    `fullName` = VALUES(`fullName`),
    `department` = VALUES(`department`),
    `licenseNumber` = VALUES(`licenseNumber`),
    `specialization` = VALUES(`specialization`),
    `qualifications` = VALUES(`qualifications`),
    `experienceYears` = VALUES(`experienceYears`),
    `consultationDays` = VALUES(`consultationDays`),
    `consultationTimings` = VALUES(`consultationTimings`),
    `consultationFee` = VALUES(`consultationFee`),
    `languages` = VALUES(`languages`),
    `isActive` = 1;

-- Doctor 2: Dr. Shalini Kulkarni
INSERT INTO `user` (`id`, `email`, `password`, `role`, `status`, `createdAt`, `updatedAt`)
VALUES ('usr-doc-fortis-02', 'dr.shalini.kulkarni@fortislafemme.example.com', @pwd, 'DOCTOR', 'ACTIVE', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`), `status` = 'ACTIVE';

INSERT INTO `profile` (`id`, `userId`, `fullName`, `phone`, `lifeSituation`, `headline`, `skills`, `consentAccepted`, `readinessScore`, `createdAt`, `updatedAt`)
VALUES ('prof-doc-fortis-02', 'usr-doc-fortis-02', 'Dr. Shalini Kulkarni', '+91-80-4567-8912', 'HOSPITAL', 'Perinatal & Lactation Consultant @ Fortis La Femme', 'Antenatal Education, Postpartum Care, Lactation Guidance', 1, 100, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `fullName` = VALUES(`fullName`), `headline` = VALUES(`headline`);

INSERT INTO `hospitalstaff` (
    `id`, `hospitalId`, `userId`, `staffRole`, `fullName`, `department`, `licenseNumber`,
    `specialization`, `qualifications`, `experienceYears`, `phone`, `availability`,
    `consultationDays`, `consultationTimings`, `consultationFee`, `languages`, `photoUrl`, `isActive`, `createdAt`, `updatedAt`
) VALUES (
    'staff-doc-fortis-02',
    'b343d74b-47be-4d76-ac5a-871772072813',
    'usr-doc-fortis-02',
    'DOCTOR',
    'Dr. Shalini Kulkarni',
    'Perinatal & Maternal Wellness',
    'KMC-56712',
    'Antenatal & Postnatal Care Specialist',
    'MBBS, DNB (OB/GYN), IBCLC',
    12,
    '+91-80-4567-8912',
    'Mon-Fri 11:00 AM - 05:00 PM',
    'Monday - Friday',
    '11:00 AM - 05:00 PM',
    '₹900',
    'English, Hindi, Kannada, Telugu',
    NULL,
    1,
    NOW(3),
    NOW(3)
) ON DUPLICATE KEY UPDATE
    `fullName` = VALUES(`fullName`),
    `department` = VALUES(`department`),
    `licenseNumber` = VALUES(`licenseNumber`),
    `specialization` = VALUES(`specialization`),
    `qualifications` = VALUES(`qualifications`),
    `experienceYears` = VALUES(`experienceYears`),
    `consultationDays` = VALUES(`consultationDays`),
    `consultationTimings` = VALUES(`consultationTimings`),
    `consultationFee` = VALUES(`consultationFee`),
    `languages` = VALUES(`languages`),
    `isActive` = 1;

-- Doctor 3: Dr. Vikramaditya Sen
INSERT INTO `user` (`id`, `email`, `password`, `role`, `status`, `createdAt`, `updatedAt`)
VALUES ('usr-doc-fortis-03', 'dr.vikramaditya.sen@fortislafemme.example.com', @pwd, 'DOCTOR', 'ACTIVE', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`), `status` = 'ACTIVE';

INSERT INTO `profile` (`id`, `userId`, `fullName`, `phone`, `lifeSituation`, `headline`, `skills`, `consentAccepted`, `readinessScore`, `createdAt`, `updatedAt`)
VALUES ('prof-doc-fortis-03', 'usr-doc-fortis-03', 'Dr. Vikramaditya Sen', '+91-80-4567-8913', 'HOSPITAL', 'Senior Fetal Medicine Specialist @ Fortis La Femme', 'High-Risk Pregnancy, Advanced Perinatology, Amniocentesis', 1, 100, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `fullName` = VALUES(`fullName`), `headline` = VALUES(`headline`);

INSERT INTO `hospitalstaff` (
    `id`, `hospitalId`, `userId`, `staffRole`, `fullName`, `department`, `licenseNumber`,
    `specialization`, `qualifications`, `experienceYears`, `phone`, `availability`,
    `consultationDays`, `consultationTimings`, `consultationFee`, `languages`, `photoUrl`, `isActive`, `createdAt`, `updatedAt`
) VALUES (
    'staff-doc-fortis-03',
    'b343d74b-47be-4d76-ac5a-871772072813',
    'usr-doc-fortis-03',
    'DOCTOR',
    'Dr. Vikramaditya Sen',
    'Advanced Maternal-Fetal Medicine',
    'MCI-19485',
    'Perinatology & Fetal Therapy',
    'MBBS, MS (OB/GYN), MCh, FRCOG',
    20,
    '+91-80-4567-8913',
    'Mon, Wed, Fri 09:00 AM - 01:00 PM',
    'Monday, Wednesday, Friday',
    '09:00 AM - 01:00 PM',
    '₹1,500',
    'English, Bengali, Hindi',
    NULL,
    1,
    NOW(3),
    NOW(3)
) ON DUPLICATE KEY UPDATE
    `fullName` = VALUES(`fullName`),
    `department` = VALUES(`department`),
    `licenseNumber` = VALUES(`licenseNumber`),
    `specialization` = VALUES(`specialization`),
    `qualifications` = VALUES(`qualifications`),
    `experienceYears` = VALUES(`experienceYears`),
    `consultationDays` = VALUES(`consultationDays`),
    `consultationTimings` = VALUES(`consultationTimings`),
    `consultationFee` = VALUES(`consultationFee`),
    `languages` = VALUES(`languages`),
    `isActive` = 1;


-- 3. Doctors for harsha super specality hospital (id: b43b5cd7-00a0-4e47-8840-f7fd5a1dffa1)
-- Doctor 1: Dr. Ananya Mukherjee
INSERT INTO `user` (`id`, `email`, `password`, `role`, `status`, `createdAt`, `updatedAt`)
VALUES ('usr-doc-harsha-01', 'dr.ananya.mukherjee@harshahospital.org', @pwd, 'DOCTOR', 'ACTIVE', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`), `status` = 'ACTIVE';

INSERT INTO `profile` (`id`, `userId`, `fullName`, `phone`, `lifeSituation`, `headline`, `skills`, `consentAccepted`, `readinessScore`, `createdAt`, `updatedAt`)
VALUES ('prof-doc-harsha-01', 'usr-doc-harsha-01', 'Dr. Ananya Mukherjee', '+91-94401-88201', 'HOSPITAL', 'Perinatal Care Lead @ Harsha Super Speciality', 'Obstetrics, Infertility, Antenatal Diagnostics', 1, 100, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `fullName` = VALUES(`fullName`), `headline` = VALUES(`headline`);

INSERT INTO `hospitalstaff` (
    `id`, `hospitalId`, `userId`, `staffRole`, `fullName`, `department`, `licenseNumber`,
    `specialization`, `qualifications`, `experienceYears`, `phone`, `availability`,
    `consultationDays`, `consultationTimings`, `consultationFee`, `languages`, `photoUrl`, `isActive`, `createdAt`, `updatedAt`
) VALUES (
    'staff-doc-harsha-01',
    'b43b5cd7-00a0-4e47-8840-f7fd5a1dffa1',
    'usr-doc-harsha-01',
    'DOCTOR',
    'Dr. Ananya Mukherjee',
    'Obstetrics & Gynecology',
    'APMC-63219',
    'Maternal Health & Infertility Specialist',
    'MBBS, MS (OB/GYN)',
    11,
    '+91-94401-88201',
    'Mon-Sat 10:00 AM - 06:00 PM',
    'Monday - Saturday',
    '10:00 AM - 06:00 PM',
    '₹800',
    'English, Telugu, Hindi',
    NULL,
    1,
    NOW(3),
    NOW(3)
) ON DUPLICATE KEY UPDATE
    `fullName` = VALUES(`fullName`),
    `department` = VALUES(`department`),
    `licenseNumber` = VALUES(`licenseNumber`),
    `specialization` = VALUES(`specialization`),
    `qualifications` = VALUES(`qualifications`),
    `experienceYears` = VALUES(`experienceYears`),
    `consultationDays` = VALUES(`consultationDays`),
    `consultationTimings` = VALUES(`consultationTimings`),
    `consultationFee` = VALUES(`consultationFee`),
    `languages` = VALUES(`languages`),
    `isActive` = 1;

-- Doctor 2: Dr. Rajeshwar Reddy
INSERT INTO `user` (`id`, `email`, `password`, `role`, `status`, `createdAt`, `updatedAt`)
VALUES ('usr-doc-harsha-02', 'dr.rajeshwar.reddy@harshahospital.org', @pwd, 'DOCTOR', 'ACTIVE', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `email` = VALUES(`email`), `status` = 'ACTIVE';

INSERT INTO `profile` (`id`, `userId`, `fullName`, `phone`, `lifeSituation`, `headline`, `skills`, `consentAccepted`, `readinessScore`, `createdAt`, `updatedAt`)
VALUES ('prof-doc-harsha-02', 'usr-doc-harsha-02', 'Dr. Rajeshwar Reddy', '+91-94401-88202', 'HOSPITAL', 'Critical Care Obstetrician @ Harsha Super Speciality', 'High-Risk Antenatal, Gestational Diabetes, Emergency Obstetrics', 1, 100, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `fullName` = VALUES(`fullName`), `headline` = VALUES(`headline`);

INSERT INTO `hospitalstaff` (
    `id`, `hospitalId`, `userId`, `staffRole`, `fullName`, `department`, `licenseNumber`,
    `specialization`, `qualifications`, `experienceYears`, `phone`, `availability`,
    `consultationDays`, `consultationTimings`, `consultationFee`, `languages`, `photoUrl`, `isActive`, `createdAt`, `updatedAt`
) VALUES (
    'staff-doc-harsha-02',
    'b43b5cd7-00a0-4e47-8840-f7fd5a1dffa1',
    'usr-doc-harsha-02',
    'DOCTOR',
    'Dr. Rajeshwar Reddy',
    'Maternal Critical Care',
    'TSMC-49210',
    'Obstetric Emergencies & Prenatal Diagnostics',
    'MBBS, DNB (Obstetrics & Gynaecology), FICM',
    14,
    '+91-94401-88202',
    'Mon-Fri 09:00 AM - 03:00 PM',
    'Monday - Friday',
    '09:00 AM - 03:00 PM',
    '₹850',
    'English, Telugu, Kannada',
    NULL,
    1,
    NOW(3),
    NOW(3)
) ON DUPLICATE KEY UPDATE
    `fullName` = VALUES(`fullName`),
    `department` = VALUES(`department`),
    `licenseNumber` = VALUES(`licenseNumber`),
    `specialization` = VALUES(`specialization`),
    `qualifications` = VALUES(`qualifications`),
    `experienceYears` = VALUES(`experienceYears`),
    `consultationDays` = VALUES(`consultationDays`),
    `consultationTimings` = VALUES(`consultationTimings`),
    `consultationFee` = VALUES(`consultationFee`),
    `languages` = VALUES(`languages`),
    `isActive` = 1;

