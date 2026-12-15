-- Partner commission ledger: one row per billable partner event (e.g. confirmed hospital booking).
-- Women are never charged by CareerBridge; partners owe the commission.
CREATE TABLE IF NOT EXISTS `billableevent` (
  `id` varchar(191) NOT NULL,
  `partnerType` varchar(20) NOT NULL,
  `partnerId` varchar(191) NOT NULL,
  `partnerName` varchar(191) DEFAULT NULL,
  `eventType` varchar(40) NOT NULL,
  `referenceId` varchar(191) NOT NULL,
  `userId` varchar(191) DEFAULT NULL,
  `grossFee` double DEFAULT NULL,
  `userDiscountPct` double NOT NULL,
  `userSaving` double DEFAULT NULL,
  `commissionPct` double NOT NULL,
  `commissionAmount` double NOT NULL,
  `currency` varchar(3) NOT NULL DEFAULT 'INR',
  `status` varchar(20) NOT NULL DEFAULT 'ACCRUED',
  `createdAt` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_billable_event_ref` (`eventType`, `referenceId`),
  KEY `idx_billable_partner` (`partnerId`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
