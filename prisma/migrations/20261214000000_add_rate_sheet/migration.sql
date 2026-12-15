CREATE TABLE `RateSheetAccess` (
    `user_id` VARCHAR(191) NOT NULL,
    `session_hash` VARCHAR(191) NULL,
    `code_hash` VARCHAR(191) NULL,
    `expires_at` DATETIME(3) NULL,
    `requested_at` DATETIME(3) NULL,
    `verified_until` DATETIME(3) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (`user_id`),
    CONSTRAINT `RateSheetAccess_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RateSheetEntry` (
    `id` VARCHAR(191) NOT NULL,
    `destination` VARCHAR(191) NOT NULL,
    `service` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'INR',
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
