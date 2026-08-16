-- 1. Create Semesters Table
CREATE TABLE IF NOT EXISTS semesters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,          -- e.g. "Year 2 Semester 1"
  year TEXT,                   -- e.g. "2024/2025"
  start_date DATE,
  end_date DATE,
  status TEXT DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Insert a default active semester so existing data has something to map to
INSERT INTO semesters (name, year, status)
VALUES ('Semester 1 — 2024/2025', '2024/2025', 'ACTIVE');

-- 3. Add semester references to existing tables
ALTER TABLE course_modules ADD COLUMN IF NOT EXISTS semester_id UUID REFERENCES semesters(id);
ALTER TABLE resources ADD COLUMN IF NOT EXISTS semester_id UUID REFERENCES semesters(id);
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS semester_id UUID REFERENCES semesters(id);
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS semester_id UUID REFERENCES semesters(id);
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS semester_id UUID REFERENCES semesters(id);

-- 4. Add the archive flag to keep records hidden when a semester is closed
ALTER TABLE course_modules ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;
ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false;

-- 5. Backfill existing records to the default semester to prevent null-reference UI breaks
UPDATE course_modules 
SET semester_id = (SELECT id FROM semesters WHERE status = 'ACTIVE' LIMIT 1) 
WHERE semester_id IS NULL;

UPDATE resources 
SET semester_id = (SELECT id FROM semesters WHERE status = 'ACTIVE' LIMIT 1) 
WHERE semester_id IS NULL;

UPDATE assignments 
SET semester_id = (SELECT id FROM semesters WHERE status = 'ACTIVE' LIMIT 1) 
WHERE semester_id IS NULL;

UPDATE submissions 
SET semester_id = (SELECT id FROM semesters WHERE status = 'ACTIVE' LIMIT 1) 
WHERE semester_id IS NULL;

UPDATE calendar_events 
SET semester_id = (SELECT id FROM semesters WHERE status = 'ACTIVE' LIMIT 1) 
WHERE semester_id IS NULL;

-- 6. Setup Retakers Support for Profiles
-- (This allows students to take courses from an older/archived semester)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS retaker_courses TEXT[] DEFAULT '{}';
