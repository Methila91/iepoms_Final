-- IEPOMS upgrade v7: allows an Admin to remove an order. Run with:  npm run db:upgrade   (safe to run again)
-- The audit log keeps the history of a removed order, so its link to the orders table is removed.
-- (The audit log stays locked: its rows still cannot be changed or deleted.)
ALTER TABLE audit_logs DROP FOREIGN KEY fk_audit_order;
