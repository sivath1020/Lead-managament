-- CreateTable
CREATE TABLE `LeadSequence` (
    `id` VARCHAR(191) NOT NULL,
    `month_year` VARCHAR(191) NOT NULL,
    `last_number` INTEGER NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LeadSequence_month_year_key`(`month_year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

