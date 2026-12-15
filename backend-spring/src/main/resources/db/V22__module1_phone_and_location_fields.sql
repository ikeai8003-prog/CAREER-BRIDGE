-- Migration V22: Structured Phone Country Calling Code / National Number & Structured Location Fields

ALTER TABLE `user`
    ADD COLUMN `phoneCountryCode` VARCHAR(16) NULL,
    ADD COLUMN `phoneNationalNumber` VARCHAR(32) NULL;

ALTER TABLE `profile`
    ADD COLUMN `phoneCountryCode` VARCHAR(16) NULL,
    ADD COLUMN `phoneNationalNumber` VARCHAR(32) NULL,
    ADD COLUMN `locationCountry` VARCHAR(128) NULL,
    ADD COLUMN `locationState` VARCHAR(128) NULL,
    ADD COLUMN `locationCity` VARCHAR(128) NULL;
