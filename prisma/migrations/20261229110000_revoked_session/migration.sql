-- CreateTable
CREATE TABLE `RevokedSession` (
    `digest` CHAR(64) NOT NULL,
    `userId` INTEGER NOT NULL,
    `revokedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `RevokedSession_expiresAt_idx`(`expiresAt`),
    INDEX `RevokedSession_userId_idx`(`userId`),
    PRIMARY KEY (`digest`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RevokedSession` ADD CONSTRAINT `RevokedSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
