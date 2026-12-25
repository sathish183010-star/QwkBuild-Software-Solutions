CREATE TABLE enquiries (
  id NUMBER(19, 0) GENERATED ALWAYS AS IDENTITY,
  name VARCHAR2(120 CHAR) NOT NULL,
  email VARCHAR2(254 CHAR) NOT NULL,
  mobile_number VARCHAR2(25 CHAR) NOT NULL,
  company VARCHAR2(160 CHAR),
  message CLOB NOT NULL,
  is_read NUMBER(1, 0) DEFAULT 0 NOT NULL,
  created_at_utc TIMESTAMP(6) NOT NULL,
  CONSTRAINT ck_enquiries_is_read CHECK (is_read IN (0, 1))
);

CREATE UNIQUE INDEX pk_enquiries ON enquiries (id);

ALTER TABLE enquiries ADD CONSTRAINT pk_enquiries PRIMARY KEY (id) USING INDEX pk_enquiries;

CREATE INDEX idx_enquiries_is_read ON enquiries (is_read);
CREATE INDEX idx_enquiries_created_at ON enquiries (created_at_utc);
