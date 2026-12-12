-- IEPOMS upgrade for the Next.js website (v5): run ONCE on your existing "iepoms" database.
-- It only ADDS columns and tables. No existing row is changed or deleted.
--   * users.signup_status       : new client sign-ups wait for admin approval
--   * orders.confirmation       : client orders wait until the company confirms or declines them
--   * portfolio_items           : "Our Work" before/after pictures (image links), managed by Admin
--   * site_settings             : home-page texts and pictures, managed by Admin
-- Existing users stay approved and existing orders stay confirmed (the defaults).
-- Run it with:  npm run db:upgrade   (safe to run again: parts that already exist are skipped)

SET NAMES utf8mb4;

ALTER TABLE users
    ADD COLUMN signup_status ENUM('approved','pending','declined') NOT NULL DEFAULT 'approved' AFTER is_active,
    ADD COLUMN signup_note   VARCHAR(500) NULL AFTER signup_status;

ALTER TABLE orders
    ADD COLUMN confirmation   ENUM('confirmed','pending','declined') NOT NULL DEFAULT 'confirmed' AFTER status,
    ADD COLUMN confirmed_at   DATETIME NULL AFTER confirmation,
    ADD COLUMN confirmed_by   INT UNSIGNED NULL AFTER confirmed_at,
    ADD COLUMN decline_reason VARCHAR(1000) NULL AFTER confirmed_by,
    ADD KEY idx_orders_confirmation (confirmation),
    ADD CONSTRAINT fk_orders_confirmed_by FOREIGN KEY (confirmed_by) REFERENCES users (id);

CREATE TABLE portfolio_items (
    id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    title        VARCHAR(150)  NOT NULL,
    category     VARCHAR(80)   NOT NULL,
    description  VARCHAR(1000) NULL,
    before_url   VARCHAR(1000) NULL,
    after_url    VARCHAR(1000) NOT NULL,
    is_published TINYINT(1)    NOT NULL DEFAULT 1,
    is_featured  TINYINT(1)    NOT NULL DEFAULT 0,
    sort_order   INT           NOT NULL DEFAULT 0,
    created_by   INT UNSIGNED  NULL,
    created_at   DATETIME      NOT NULL,
    updated_at   DATETIME      NOT NULL,
    PRIMARY KEY (id),
    KEY idx_portfolio_public (is_published, sort_order),
    CONSTRAINT fk_portfolio_user FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_settings (
    setting_key   VARCHAR(60)  NOT NULL,
    setting_value TEXT         NOT NULL,
    updated_by    INT UNSIGNED NULL,
    updated_at    DATETIME     NOT NULL,
    PRIMARY KEY (setting_key),
    CONSTRAINT fk_settings_user FOREIGN KEY (updated_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
