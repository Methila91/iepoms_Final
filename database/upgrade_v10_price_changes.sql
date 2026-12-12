-- IEPOMS upgrade v10: fair price changes.
-- Run with:  npm run db:upgrade   (also done by npm run setup; safe to run again)
-- Every change to an order's money is kept here:
--   applied   = changed at once (before the order was confirmed, or the total went DOWN) and the client was told;
--   pending   = the total would go UP on a confirmed order: a proposal the client must accept first;
--   accepted  = the client accepted (or the Admin recorded the client's agreement by email/phone);
--   declined  = the client declined: the old price stays;
--   withdrawn = the Admin took the proposal back.
-- old_lines / new_lines are JSON lists of {serviceId, serviceName, quantity, unitPrice, lineTotal, instructions}.

CREATE TABLE price_changes (
    id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    order_id      INT UNSIGNED  NOT NULL,
    status        VARCHAR(12)   NOT NULL,
    old_total     DECIMAL(10,2) NOT NULL,
    new_total     DECIMAL(10,2) NOT NULL,
    old_lines     TEXT          NOT NULL,
    new_lines     TEXT          NOT NULL,
    reason        VARCHAR(500)  NOT NULL,
    proposed_by   INT UNSIGNED  NOT NULL,
    decided_by    INT UNSIGNED  NULL,
    decision_note VARCHAR(500)  NULL,
    decided_at    DATETIME      NULL,
    created_at    DATETIME      NOT NULL,
    PRIMARY KEY (id),
    KEY idx_pc_order (order_id, status),
    CONSTRAINT fk_pc_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_pc_proposer FOREIGN KEY (proposed_by) REFERENCES users (id),
    CONSTRAINT fk_pc_decider FOREIGN KEY (decided_by) REFERENCES users (id),
    CONSTRAINT chk_pc_status CHECK (status IN ('applied','pending','accepted','declined','withdrawn'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
