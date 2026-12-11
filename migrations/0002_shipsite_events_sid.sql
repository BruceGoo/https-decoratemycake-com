-- The record's contract shape (owner-accounts.md, Events): id, name, path, props
-- (JSON text), occurred_at (ISO) and sid. Existing rows are kept; sid is filled in
-- from now on for events that carry a session.
ALTER TABLE shipsite_events ADD COLUMN sid TEXT;
CREATE INDEX IF NOT EXISTS shipsite_events_sid_at ON shipsite_events (sid, occurred_at);
