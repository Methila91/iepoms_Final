-- IEPOMS upgrade v6: uploaded pictures. Run with:  npm run db:upgrade   (safe to run again)
-- The picture FILES are saved on disk (folder set by UPLOAD_DIR in .env, default storage/uploads).
-- This table records each file; Prisma model: MediaFile.
--   order_id NULL  → public picture (Our Work gallery, home page), anyone can see it
--   order_id set   → order photo, only staff and that order's client can see it

SET NAMES utf8mb4;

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
