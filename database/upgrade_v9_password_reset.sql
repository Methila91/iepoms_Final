-- IEPOMS upgrade v9: "Forgot password" — one-time links to choose a new password.
-- Run with:  npm run db:upgrade   (also done by npm run setup; safe to run again)
-- Only a SHA-256 hash of each link's secret is stored, so a copy of the database cannot be used to reset
-- anyone's password. A link works once and only until expires_at (30 minutes).

CREATE TABLE password_resets (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id     INT UNSIGNED NOT NULL,
    token_hash  CHAR(64)     NOT NULL,
    created_by  INT UNSIGNED NULL,          -- NULL = the user asked on the "Forgot password" page; else the Admin who made the link
    ip_address  VARCHAR(45)  NULL,
    expires_at  DATETIME     NOT NULL,
    used_at     DATETIME     NULL,
    created_at  DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_pwreset_token (token_hash),
    KEY idx_pwreset_user (user_id),
    KEY idx_pwreset_ip (ip_address, created_at),
    CONSTRAINT fk_pwreset_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_pwreset_by FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
