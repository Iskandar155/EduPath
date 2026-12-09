-- AlterTable
ALTER TABLE `DegreeProgramme` ADD COLUMN `catalogueKey` VARCHAR(64) NULL,
    ADD COLUMN `catalogueMetadata` JSON NULL,
    ADD COLUMN `categories` JSON NULL,
    ADD COLUMN `faculty` VARCHAR(200) NULL,
    ADD COLUMN `nameBm` VARCHAR(300) NULL,
    ADD COLUMN `nameEn` VARCHAR(300) NULL,
    ADD COLUMN `officialCode` VARCHAR(80) NULL,
    ADD COLUMN `providerId` INTEGER NULL,
    ADD COLUMN `verificationStatus` VARCHAR(30) NOT NULL DEFAULT 'UNKNOWN',
    MODIFY `name` VARCHAR(300) NOT NULL,
    MODIFY `duration` VARCHAR(100) NULL;

-- CreateTable
CREATE TABLE `EducationProvider` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `type` VARCHAR(40) NOT NULL,

    UNIQUE INDEX `EducationProvider_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProgrammeOffering` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `identityKey` VARCHAR(64) NOT NULL,
    `programmeId` INTEGER NOT NULL,
    `academicSession` VARCHAR(80) NULL,
    `intake` VARCHAR(100) NULL,
    `campus` VARCHAR(200) NULL,
    `studyMode` VARCHAR(50) NULL,
    `managingUnit` VARCHAR(100) NULL,
    `applicationRoute` VARCHAR(150) NULL,
    `applicationStatus` VARCHAR(30) NOT NULL DEFAULT 'UNKNOWN',
    `verificationStatus` VARCHAR(30) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    `verifiedAt` DATETIME(3) NULL,
    `sourceId` INTEGER NOT NULL,
    `contentHash` VARCHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProgrammeOffering_identityKey_key`(`identityKey`),
    INDEX `ProgrammeOffering_academicSession_verificationStatus_idx`(`academicSession`, `verificationStatus`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProgrammeSource` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `identityKey` VARCHAR(64) NOT NULL,
    `url` TEXT NOT NULL,
    `title` VARCHAR(300) NOT NULL,
    `retrievedAt` DATETIME(3) NOT NULL,
    `contentHash` VARCHAR(64) NULL,
    `scope` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `ProgrammeSource_identityKey_key`(`identityKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProgrammeEntryRequirement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `offeringId` INTEGER NOT NULL,
    `qualificationRoute` VARCHAR(40) NOT NULL,
    `scope` VARCHAR(40) NOT NULL DEFAULT 'PROGRAMME_SPECIFIC',
    `verificationStatus` VARCHAR(30) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    `sourceUrl` TEXT NOT NULL,
    `academicSession` VARCHAR(80) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `conditions` JSON NOT NULL,

    UNIQUE INDEX `ProgrammeEntryRequirement_offeringId_qualificationRoute_scop_key`(`offeringId`, `qualificationRoute`, `scope`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PathwayProgrammeRelation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `fromOfferingId` INTEGER NOT NULL,
    `toOfferingId` INTEGER NOT NULL,
    `sourceUrl` TEXT NOT NULL,
    `academicSession` VARCHAR(80) NOT NULL,
    `verifiedAt` DATETIME(3) NOT NULL,
    `conditions` JSON NOT NULL,
    `verificationStatus` VARCHAR(30) NOT NULL DEFAULT 'PENDING_VERIFICATION',

    UNIQUE INDEX `PathwayProgrammeRelation_fromOfferingId_toOfferingId_academi_key`(`fromOfferingId`, `toOfferingId`, `academicSession`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProgrammeImportLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `manifestHash` VARCHAR(64) NOT NULL,
    `actor` VARCHAR(100) NOT NULL,
    `mode` VARCHAR(30) NOT NULL,
    `summary` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `DegreeProgramme_catalogueKey_key` ON `DegreeProgramme`(`catalogueKey`);

-- AddForeignKey
ALTER TABLE `DegreeProgramme` ADD CONSTRAINT `DegreeProgramme_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `EducationProvider`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProgrammeOffering` ADD CONSTRAINT `ProgrammeOffering_programmeId_fkey` FOREIGN KEY (`programmeId`) REFERENCES `DegreeProgramme`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProgrammeOffering` ADD CONSTRAINT `ProgrammeOffering_sourceId_fkey` FOREIGN KEY (`sourceId`) REFERENCES `ProgrammeSource`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProgrammeEntryRequirement` ADD CONSTRAINT `ProgrammeEntryRequirement_offeringId_fkey` FOREIGN KEY (`offeringId`) REFERENCES `ProgrammeOffering`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PathwayProgrammeRelation` ADD CONSTRAINT `PathwayProgrammeRelation_fromOfferingId_fkey` FOREIGN KEY (`fromOfferingId`) REFERENCES `ProgrammeOffering`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PathwayProgrammeRelation` ADD CONSTRAINT `PathwayProgrammeRelation_toOfferingId_fkey` FOREIGN KEY (`toOfferingId`) REFERENCES `ProgrammeOffering`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


