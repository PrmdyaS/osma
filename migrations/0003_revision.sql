-- Stock tracking is paused: its tables stay so no history is lost, and the app no longer reads them.
ALTER TABLE addon ADD COLUMN cogs INTEGER NOT NULL DEFAULT 0;
ALTER TABLE promo ADD COLUMN type TEXT NOT NULL DEFAULT 'bxgy';
ALTER TABLE promo ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'percent';
ALTER TABLE promo ADD COLUMN discount_value INTEGER NOT NULL DEFAULT 0;
-- People now sign in with their name. The login address is derived from it (see domain/login.ts).
UPDATE OR IGNORE "user" SET email = lower(hex(lower(trim(name)))) || '@posperam.local';
