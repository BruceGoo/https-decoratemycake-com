-- The record's contract shape (owner-accounts.md, Events): sid is the visitor's anonymous
-- session id in "session" mode, NULL otherwise. The rows already stored are kept as they are.
ALTER TABLE shipsite_events ADD COLUMN sid TEXT;
