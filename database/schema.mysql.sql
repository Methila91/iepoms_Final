-- Image Editing Project & Order Management System
-- Database schema for MySQL 8 / MariaDB 10.4+ (XAMPP).
-- Creates the tables only (no data). Loaded by:  npm run db:setup   (demo data: npm run db:setup -- --demo)
-- All datetimes are stored in UTC.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS price_changes;
DROP TABLE IF EXISTS password_resets;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS media_files;
DROP TABLE IF EXISTS site_settings;
DROP TABLE IF EXISTS portfolio_items;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS login_attempts;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS deliveries;
DROP TABLE IF EXISTS order_files;
DROP TABLE IF EXISTS qc_reviews;
DROP TABLE IF EXISTS revisions;
DROP TABLE IF EXISTS assignments;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS clients;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE clients (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        VARCHAR(150) NOT NULL,
    email       VARCHAR(190) NULL,
    phone       VARCHAR(40)  NULL,
    country     VARCHAR(80)  NULL,
    timezone    VARCHAR(60)  NULL,
    notes       TEXT         NULL,
    is_active   TINYINT(1)   NOT NULL DEFAULT 1,
    created_at  DATETIME     NOT NULL,
    updated_at  DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_clients_email (email),
    KEY idx_clients_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        VARCHAR(120) NOT NULL,
    email       VARCHAR(190) NOT NULL,
    password    VARCHAR(255) NOT NULL,
    role        ENUM('admin','editor','qc','client') NOT NULL,
    client_id   INT UNSIGNED NULL,
    is_active   TINYINT(1)   NOT NULL DEFAULT 1,
    created_at  DATETIME     NOT NULL,
    updated_at  DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_client (client_id),
    CONSTRAINT fk_users_client FOREIGN KEY (client_id) REFERENCES clients (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE services (
    id               INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    name             VARCHAR(120)  NOT NULL,
    category         VARCHAR(60)   NOT NULL,
    description      TEXT          NULL,
    unit_price       DECIMAL(10,2) NOT NULL,
    turnaround_hours INT UNSIGNED  NOT NULL,
    is_active        TINYINT(1)    NOT NULL DEFAULT 1,
    created_at       DATETIME      NOT NULL,
    updated_at       DATETIME      NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_services_name (name),
    CONSTRAINT chk_services_turnaround CHECK (turnaround_hours > 0),
    CONSTRAINT chk_services_price CHECK (unit_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE orders (
    id                 INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    order_code         VARCHAR(20)   NOT NULL,
    client_id          INT UNSIGNED  NOT NULL,
    title              VARCHAR(150)  NOT NULL,
    instructions       TEXT          NULL,
    status             ENUM('new','assigned','in_progress','in_qc','revision_required','approved','delivered','cancelled') NOT NULL DEFAULT 'new',
    previous_status    VARCHAR(20)   NULL,
    source             ENUM('staff','portal') NOT NULL DEFAULT 'staff',
    priority           ENUM('low','normal','high','urgent') NOT NULL DEFAULT 'normal',
    return_format      ENUM('JPG','PNG','PSD','TIFF') NOT NULL,
    received_at        DATETIME      NOT NULL,
    due_at             DATETIME      NOT NULL,
    due_overridden     TINYINT(1)    NOT NULL DEFAULT 0,
    delivered_at       DATETIME      NULL,
    is_on_time         TINYINT(1)    NULL,
    revision_count     INT UNSIGNED  NOT NULL DEFAULT 0,
    total_amount       DECIMAL(10,2) NOT NULL DEFAULT 0,
    assigned_editor_id INT UNSIGNED  NULL,
    created_by         INT UNSIGNED  NOT NULL,
    created_at         DATETIME      NOT NULL,
    updated_at         DATETIME      NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_orders_code (order_code),
    KEY idx_orders_status (status),
    KEY idx_orders_due_at (due_at),
    KEY idx_orders_client (client_id),
    KEY idx_orders_editor (assigned_editor_id),
    KEY idx_orders_delivered (delivered_at),
    CONSTRAINT fk_orders_client  FOREIGN KEY (client_id) REFERENCES clients (id),
    CONSTRAINT fk_orders_editor  FOREIGN KEY (assigned_editor_id) REFERENCES users (id),
    CONSTRAINT fk_orders_creator FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
    id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    order_id     INT UNSIGNED  NOT NULL,
    service_id   INT UNSIGNED  NOT NULL,
    quantity     INT UNSIGNED  NOT NULL,
    unit_price   DECIMAL(10,2) NOT NULL,
    line_total   DECIMAL(10,2) NOT NULL,
    instructions TEXT          NULL,
    created_at   DATETIME      NOT NULL,
    updated_at   DATETIME      NOT NULL,
    PRIMARY KEY (id),
    KEY idx_items_order (order_id),
    CONSTRAINT fk_items_order   FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_items_service FOREIGN KEY (service_id) REFERENCES services (id),
    CONSTRAINT chk_items_quantity CHECK (quantity >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE assignments (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id    INT UNSIGNED NOT NULL,
    editor_id   INT UNSIGNED NOT NULL,
    assigned_by INT UNSIGNED NOT NULL,
    assigned_at DATETIME     NOT NULL,
    ended_at    DATETIME     NULL,
    PRIMARY KEY (id),
    KEY idx_assignments_order (order_id),
    KEY idx_assignments_editor (editor_id),
    CONSTRAINT fk_assign_order  FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_assign_editor FOREIGN KEY (editor_id) REFERENCES users (id),
    CONSTRAINT fk_assign_by     FOREIGN KEY (assigned_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE revisions (
    id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id     INT UNSIGNED NOT NULL,
    round_no     INT UNSIGNED NOT NULL,
    source       ENUM('qc','client') NOT NULL DEFAULT 'qc',
    reason       TEXT         NOT NULL,
    requested_by INT UNSIGNED NOT NULL,
    requested_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_revisions_round (order_id, round_no),
    CONSTRAINT fk_revisions_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_revisions_user  FOREIGN KEY (requested_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE qc_reviews (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id    INT UNSIGNED NOT NULL,
    round_no    INT UNSIGNED NOT NULL,
    reviewer_id INT UNSIGNED NOT NULL,
    decision    ENUM('approved','revision_required') NOT NULL,
    comments    TEXT         NULL,
    reviewed_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_reviews_round (order_id, round_no),
    KEY idx_reviews_reviewer (reviewer_id),
    CONSTRAINT fk_reviews_order    FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_reviews_reviewer FOREIGN KEY (reviewer_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_files (
    id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    order_id      INT UNSIGNED  NOT NULL,
    round_no      INT UNSIGNED  NOT NULL,
    kind          ENUM('source','output') NOT NULL,
    url           VARCHAR(2048) NOT NULL,
    original_name VARCHAR(255)  NOT NULL,
    file_format   ENUM('JPG','PNG','PSD','TIFF','RAW','OTHER') NOT NULL,
    size_bytes    BIGINT UNSIGNED NULL,
    added_by      INT UNSIGNED  NOT NULL,
    created_at    DATETIME      NOT NULL,
    PRIMARY KEY (id),
    KEY idx_files_order (order_id),
    CONSTRAINT fk_files_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_files_user  FOREIGN KEY (added_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE deliveries (
    id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id           INT UNSIGNED NOT NULL,
    round_no           INT UNSIGNED NOT NULL DEFAULT 1,
    delivered_by       INT UNSIGNED NOT NULL,
    delivery_reference VARCHAR(255) NOT NULL,
    notes              TEXT         NULL,
    delivered_at       DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_deliveries_round (order_id, round_no),
    CONSTRAINT fk_deliveries_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_deliveries_user  FOREIGN KEY (delivered_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
    id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id    INT UNSIGNED NULL,
    actor_id    INT UNSIGNED NULL,
    action      VARCHAR(60)  NOT NULL,
    entity_type VARCHAR(30)  NULL,
    entity_id   INT UNSIGNED NULL,
    from_status VARCHAR(20)  NULL,
    to_status   VARCHAR(20)  NULL,
    details     TEXT         NULL,
    ip_address  VARCHAR(45)  NULL,
    created_at  DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_audit_order (order_id, created_at),
    KEY idx_audit_created (created_at),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The audit trail is append-only: the database itself refuses UPDATE and DELETE.
CREATE TRIGGER audit_logs_no_update BEFORE UPDATE ON audit_logs FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only';
CREATE TRIGGER audit_logs_no_delete BEFORE DELETE ON audit_logs FOR EACH ROW
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only';

CREATE TABLE login_attempts (
    id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    email        VARCHAR(190) NOT NULL,
    ip_address   VARCHAR(45)  NOT NULL,
    attempted_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_login_attempts (email, ip_address, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
    id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id    INT UNSIGNED NOT NULL,
    order_id   INT UNSIGNED NULL,
    type       VARCHAR(40)  NOT NULL,
    title      VARCHAR(200) NOT NULL,
    link       VARCHAR(255) NULL,
    is_read    TINYINT(1)   NOT NULL DEFAULT 0,
    created_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_notifications_user (user_id, is_read, created_at),
    CONSTRAINT fk_notifications_user  FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_notifications_order FOREIGN KEY (order_id) REFERENCES orders (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- v5 website additions (same as upgrade_v5_website.sql)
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

-- v6 uploaded pictures (same as upgrade_v6_media.sql)
CREATE TABLE media_files (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    storage_path  VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type     VARCHAR(50)  NOT NULL,
    size_bytes    INT UNSIGNED NOT NULL,
    order_id      INT UNSIGNED NULL,
    source_url    VARCHAR(500) NULL,
    uploaded_by   INT UNSIGNED NULL,
    created_at    DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_media_path (storage_path),
    KEY idx_media_order (order_id),
    KEY idx_media_source (source_url(191)),
    CONSTRAINT fk_media_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_media_user FOREIGN KEY (uploaded_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

