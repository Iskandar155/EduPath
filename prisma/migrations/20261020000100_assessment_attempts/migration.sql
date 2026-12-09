-- Additive only: no UPDATE, DELETE, or changes to existing tables.
CREATE TABLE `AssessmentAttempt` (
    `id` VARCHAR(36) NOT NULL,
    `userId` INTEGER NOT NULL,
    `activeUserId` INTEGER NULL,
    `questionnaireVersion` VARCHAR(80) NOT NULL,
    `answers` JSON NOT NULL,
    `analysis` JSON NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `revision` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `completedAt` DATETIME(3) NULL,
    UNIQUE INDEX `AssessmentAttempt_activeUserId_key`(`activeUserId`),
    INDEX `AssessmentAttempt_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `AssessmentAttempt_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
