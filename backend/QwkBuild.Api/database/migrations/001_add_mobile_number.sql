USE rayasa;

ALTER TABLE enquiries
  ADD COLUMN mobile_number VARCHAR(25) NULL AFTER email;
