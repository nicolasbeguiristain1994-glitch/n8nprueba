-- Argenbet returned original source decimals with 11 and 12 places on
-- 2026-10-01. Preserve them; the operational NUMERIC(20,2) ledger and its
-- established HALF_UP policy remain intact. Same 18 integer digits, wider scale.
ALTER TABLE casino_financial_source_records
  ALTER COLUMN monto TYPE numeric(38,20) USING monto::numeric(38,20);
