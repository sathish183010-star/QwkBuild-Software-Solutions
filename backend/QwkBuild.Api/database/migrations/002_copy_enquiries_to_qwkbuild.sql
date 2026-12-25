-- Run once as a MySQL administrator after applying 001_add_mobile_number.sql
-- to the existing rayasa database. The old database remains as a backup.
-- Do not run if qwkbuild.enquiries already exists.
CREATE DATABASE IF NOT EXISTS qwkbuild
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE TABLE qwkbuild.enquiries LIKE rayasa.enquiries;

START TRANSACTION;

INSERT INTO qwkbuild.enquiries (
  id,
  name,
  email,
  mobile_number,
  company,
  message,
  is_read,
  created_at_utc
)
SELECT
  id,
  name,
  email,
  mobile_number,
  company,
  message,
  is_read,
  created_at_utc
FROM rayasa.enquiries;

COMMIT;

RENAME USER 'rayasa_app'@'localhost' TO 'qwkbuild_app'@'localhost';
REVOKE INSERT ON rayasa.enquiries FROM 'qwkbuild_app'@'localhost';
GRANT INSERT ON qwkbuild.enquiries TO 'qwkbuild_app'@'localhost';
