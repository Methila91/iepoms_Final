-- IEPOMS upgrade v11: a picture for each service (shown on the home page service cards).
-- Run with:  npm run db:upgrade   (also done by npm run setup; safe to run again)
-- image_url empty = the default picture from lib/siteContent.js (servicePictures / categoryPictures) is used.
-- The Admin sets it on the Services page (upload from the computer, or a link).
ALTER TABLE services ADD COLUMN image_url VARCHAR(500) NULL AFTER description;
