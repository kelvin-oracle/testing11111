-- Purge the Mail table
DROP TABLE IF EXISTS mail CASCADE;

-- Empty the entire timetable (calendar events)
TRUNCATE TABLE calendar_events RESTART IDENTITY CASCADE;

-- If you had specific AI learning tables, you can drop them here as well.
-- E.g. DROP TABLE IF EXISTS ai_conversations CASCADE;
