-- AlterTable
ALTER TABLE `Reminder` ADD COLUMN `systemKey` VARCHAR(100) NULL,
    ADD COLUMN `templateKey` VARCHAR(24) NULL;

-- AlterTable
ALTER TABLE `User` ADD COLUMN `reminderState` JSON NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Reminder_userId_systemKey_key` ON `Reminder`(`userId`, `systemKey`);
