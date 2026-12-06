-- #44: one set of business and bank details per restaurant (Settings › General).
-- Already there and reused: address (street), city, phone, email, bank_name, bank_iban.

ALTER TABLE public.restaurants
  ADD COLUMN business_name    text,
  ADD COLUMN postal_code      text,
  ADD COLUMN vat_id           text,
  ADD COLUMN upn_purpose_code text NOT NULL DEFAULT 'OTHR';

-- The account holder is the business. bank_account_holder and bank_bic are no longer used; they stay until this
-- release is live, because the previous one still reads them, and are dropped in a later migration.
UPDATE public.restaurants SET business_name = bank_account_holder;
