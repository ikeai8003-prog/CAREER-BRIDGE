-- V18: configurable dashboard modules and allocation rules (defaults are seeded by the app from dashboard/default-modules.json
-- only when journey_module is empty, so later changes made in the database are never overwritten).
CREATE TABLE IF NOT EXISTS `journey_module` (
  `code` varchar(64) NOT NULL,
  `label` varchar(128) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `icon` varchar(64) NOT NULL,
  `moduleGroup` varchar(64) NOT NULL,
  `route` varchar(64) NOT NULL,
  `sectionCode` varchar(64) DEFAULT NULL,
  `requiredCondition` varchar(64) DEFAULT NULL,
  `active` bit(1) NOT NULL DEFAULT b'1',
  `sortOrder` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `journey_module_rule` (
  `id` varchar(191) NOT NULL,
  `triggerType` varchar(32) NOT NULL,
  `triggerCode` varchar(64) NOT NULL,
  `moduleCode` varchar(64) NOT NULL,
  `active` bit(1) NOT NULL DEFAULT b'1',
  `sortOrder` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_module_rule` (`triggerType`, `triggerCode`, `moduleCode`),
  CONSTRAINT `fk_rule_module` FOREIGN KEY (`moduleCode`) REFERENCES `journey_module` (`code`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
