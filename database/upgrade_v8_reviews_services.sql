-- IEPOMS upgrade v8: new service line (Real Estate + Wedding photo editing) and client reviews.
-- Run with:  npm run db:upgrade   (also done by npm run setup; safe to run again)
-- The prices below are DEMO prices: set the real ones on the Admin "Services" page.

INSERT IGNORE INTO services (name, category, description, unit_price, turnaround_hours, is_active, created_at, updated_at) VALUES
('HDR Blending', 'Real Estate Photo Editing', 'Several exposures merged into one bright, balanced interior photo. Demo price - set the real price on the Services page.', 1.50, 24, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('Sky Replacement', 'Real Estate Photo Editing', 'Grey or burnt-out sky replaced with a clear blue sky. Demo price - set the real price on the Services page.', 1.00, 24, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('Day to Dusk', 'Real Estate Photo Editing', 'Daytime exterior turned into a warm twilight photo with lit windows. Demo price - set the real price on the Services page.', 3.00, 48, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('Virtual Staging', 'Real Estate Photo Editing', 'Empty rooms furnished digitally to show how they can look. Demo price - set the real price on the Services page.', 15.00, 48, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('Object Removal (Real Estate)', 'Real Estate Photo Editing', 'Clutter, cars, cables and personal items removed from property photos. Demo price - set the real price on the Services page.', 2.00, 24, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('Wedding Color Correction', 'Wedding Photo Editing', 'Consistent colour and exposure across a full wedding set. Demo price - set the real price on the Services page.', 0.50, 48, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('Wedding Retouching', 'Wedding Photo Editing', 'Skin, dress and background clean-up for the key wedding portraits. Demo price - set the real price on the Services page.', 2.50, 48, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('Wedding Album Design', 'Wedding Photo Editing', 'Album pages laid out from the selected photos (price per page). Demo price - set the real price on the Services page.', 4.00, 72, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP());

CREATE TABLE reviews (
    id           INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    order_id     INT UNSIGNED     NOT NULL,
    client_id    INT UNSIGNED     NOT NULL,
    user_id      INT UNSIGNED     NOT NULL,
    rating       TINYINT UNSIGNED NOT NULL,
    comment      VARCHAR(1000)    NULL,
    is_published TINYINT(1)       NOT NULL DEFAULT 1,
    created_at   DATETIME         NOT NULL,
    updated_at   DATETIME         NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_reviews_order (order_id),
    KEY idx_reviews_public (is_published, created_at),
    CONSTRAINT fk_rev_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_rev_client FOREIGN KEY (client_id) REFERENCES clients (id),
    CONSTRAINT fk_rev_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT chk_rev_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
