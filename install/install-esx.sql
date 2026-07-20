-- ─────────────────────────────────────────────────────────────────────────
-- nexdev_dealerships — manual schema install (ESX)
--
-- The resource auto-creates these tables on start, so running this is
-- optional. Use it if you want to inspect the schema before booting,
-- pre-grant permissions, or split the migration across maintenance windows.
-- Safe to re-run; every statement uses IF NOT EXISTS / pcall-style guards.
-- ─────────────────────────────────────────────────────────────────────────

-- Catalog: every vehicle the script knows about.
CREATE TABLE IF NOT EXISTS `nexdev_dealership_vehicles` (
    `model`       VARCHAR(64)  NOT NULL,
    `name`        VARCHAR(128),
    `brand`       VARCHAR(128),
    `price`       INT          NOT NULL DEFAULT 0,
    `category`    VARCHAR(64)  NOT NULL DEFAULT 'sedans',
    `dealerships` TEXT,
    `min_build`   INT          NOT NULL DEFAULT 0,
    `deleted`     TINYINT(1)   NOT NULL DEFAULT 0,
    `created_at`  BIGINT       NOT NULL DEFAULT 0,
    `updated_at`  BIGINT       NOT NULL DEFAULT 0,
    PRIMARY KEY (`model`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Per-dealership settings, owner, hidden models, display vehicles, balance.
CREATE TABLE IF NOT EXISTS `nexdev_dealership_settings` (
    `dealership_key`   VARCHAR(64)  NOT NULL,
    `settings`         TEXT,
    `hidden_models`    TEXT,
    `display_vehicles` TEXT,
    `owner_identifier` VARCHAR(64),
    `owner_name`       VARCHAR(128),
    `bank_balance`     INT          NOT NULL DEFAULT 0,
    `updated_at`       BIGINT       NOT NULL DEFAULT 0,
    PRIMARY KEY (`dealership_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Active financed loans (one row per financed vehicle).
CREATE TABLE IF NOT EXISTS `nexdev_dealership_loans` (
    `id`                  INT          NOT NULL AUTO_INCREMENT,
    `identifier`          VARCHAR(64)  NOT NULL,
    `dealership_key`      VARCHAR(64),
    `vehicle_model`       VARCHAR(64)  NOT NULL,
    `vehicle_name`        VARCHAR(128),
    `plate`               VARCHAR(16)  NOT NULL,
    `total_price`         INT          NOT NULL,
    `down_payment`        INT          NOT NULL,
    `financed_amount`     INT          NOT NULL,
    `interest_percent`    FLOAT        NOT NULL,
    `total_with_interest` INT          NOT NULL,
    `term`                INT          NOT NULL,
    `payments_made`       INT          NOT NULL DEFAULT 0,
    `payment_amount`      INT          NOT NULL,
    `remaining`           INT          NOT NULL,
    `interval_seconds`    INT          NOT NULL,
    `next_due_at`         BIGINT       NOT NULL,
    `late_count`          INT          NOT NULL DEFAULT 0,
    `status`              VARCHAR(16)  NOT NULL DEFAULT 'active',
    `created_at`          BIGINT       NOT NULL,
    `updated_at`          BIGINT       NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uniq_plate` (`plate`),
    INDEX `idx_identifier` (`identifier`),
    INDEX `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Loan installment ledger.
CREATE TABLE IF NOT EXISTS `nexdev_dealership_payments` (
    `id`      INT          NOT NULL AUTO_INCREMENT,
    `loan_id` INT          NOT NULL,
    `amount`  INT          NOT NULL,
    `kind`    VARCHAR(16)  NOT NULL,
    `account` VARCHAR(16),
    `paid_at` BIGINT       NOT NULL,
    PRIMARY KEY (`id`),
    INDEX `idx_loan` (`loan_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Every transaction (paid-in-full + financed) for the management Sales tab.
CREATE TABLE IF NOT EXISTS `nexdev_dealership_sales` (
    `id`             INT          NOT NULL AUTO_INCREMENT,
    `identifier`     VARCHAR(64)  NOT NULL,
    `player_name`    VARCHAR(64),
    `dealership_key` VARCHAR(64),
    `vehicle_model`  VARCHAR(64),
    `vehicle_name`   VARCHAR(128),
    `plate`          VARCHAR(16),
    `base_price`     INT,
    `final_price`    INT,
    `payment_kind`   VARCHAR(16),
    `account`        VARCHAR(16),
    `loan_id`        INT,
    `created_at`     BIGINT       NOT NULL,
    PRIMARY KEY (`id`),
    INDEX `idx_identifier` (`identifier`),
    INDEX `idx_dealership` (`dealership_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Per-dealership employees (with optional commission %).
CREATE TABLE IF NOT EXISTS `nexdev_dealership_employees` (
    `id`             INT          NOT NULL AUTO_INCREMENT,
    `dealership_key` VARCHAR(64)  NOT NULL,
    `identifier`     VARCHAR(64)  NOT NULL,
    `display_name`   VARCHAR(128),
    `role`           VARCHAR(32)  NOT NULL DEFAULT 'employee',
    `commission_pct` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `hired_at`       BIGINT       NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uniq_employee` (`dealership_key`, `identifier`),
    INDEX `idx_dealership` (`dealership_key`),
    INDEX `idx_identifier` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Stocked SKUs per dealership (with optional price override).
CREATE TABLE IF NOT EXISTS `nexdev_dealership_stock` (
    `dealership_key` VARCHAR(64)  NOT NULL,
    `model`          VARCHAR(64)  NOT NULL,
    `stock`          INT          NOT NULL DEFAULT 0,
    `price_override` INT,
    `updated_at`     BIGINT       NOT NULL,
    PRIMARY KEY (`dealership_key`, `model`),
    INDEX `idx_model` (`model`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Restock orders awaiting delivery.
CREATE TABLE IF NOT EXISTS `nexdev_dealership_orders` (
    `id`               INT          NOT NULL AUTO_INCREMENT,
    `dealership_key`   VARCHAR(64)  NOT NULL,
    `model`            VARCHAR(64)  NOT NULL,
    `quantity`         INT          NOT NULL DEFAULT 1,
    `cost_total`       INT          NOT NULL DEFAULT 0,
    `placed_by`        VARCHAR(64),
    `placed_at`        BIGINT       NOT NULL,
    `delivery_seconds` INT          NOT NULL DEFAULT 0,
    `fulfilled_at`     BIGINT,
    `status`           VARCHAR(16)  NOT NULL DEFAULT 'pending',
    PRIMARY KEY (`id`),
    INDEX `idx_dealership` (`dealership_key`),
    INDEX `idx_status` (`status`),
    INDEX `idx_model` (`model`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Display vehicles persisted (interactive, queryable; replaces the
-- JSON blob that used to live on nexdev_dealership_settings).
CREATE TABLE IF NOT EXISTS `nexdev_dealership_dispveh` (
    `id`             INT          NOT NULL AUTO_INCREMENT,
    `dealership_key` VARCHAR(64)  NOT NULL,
    `model`          VARCHAR(64)  NOT NULL,
    `coords`         TEXT         NOT NULL,
    `colour`         VARCHAR(64),
    `rgb`            VARCHAR(64),
    PRIMARY KEY (`id`),
    INDEX `idx_dealership` (`dealership_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Optional: financing visibility on owned_vehicles. Lets garages /
-- inspections see at-a-glance whether a vehicle is under finance.
ALTER TABLE `owned_vehicles` ADD COLUMN IF NOT EXISTS `financed`     TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `owned_vehicles` ADD COLUMN IF NOT EXISTS `finance_data` LONGTEXT   DEFAULT NULL;
