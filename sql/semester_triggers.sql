-- Function to handle semester archiving
CREATE OR REPLACE FUNCTION archive_semester_records() 
RETURNS TRIGGER AS $$
BEGIN
  -- When a semester is marked inactive, archive all its records
  IF OLD.status = 'ACTIVE' AND NEW.status = 'COMPLETED' THEN
     UPDATE course_modules SET is_archived = true WHERE semester_id = NEW.id;
     
     -- For resources, set to archived
     UPDATE resources SET is_archived = true, status = 'ARCHIVED' WHERE semester_id = NEW.id;
     
     UPDATE assignments SET is_archived = true WHERE semester_id = NEW.id;
     UPDATE submissions SET is_archived = true WHERE semester_id = NEW.id;
     UPDATE calendar_events SET is_archived = true WHERE semester_id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to fire after update on semesters
DROP TRIGGER IF EXISTS trg_archive_semester ON semesters;
CREATE TRIGGER trg_archive_semester
AFTER UPDATE OF status ON semesters
FOR EACH ROW
WHEN (OLD.status = 'ACTIVE' AND NEW.status = 'COMPLETED')
EXECUTE FUNCTION archive_semester_records();

-- Function to ensure only one semester is active at a time
CREATE OR REPLACE FUNCTION ensure_single_active_semester()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'ACTIVE' THEN
    UPDATE semesters SET status = 'COMPLETED' WHERE id != NEW.id AND status = 'ACTIVE';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_single_active_semester ON semesters;
CREATE TRIGGER trg_single_active_semester
BEFORE INSERT OR UPDATE OF status ON semesters
FOR EACH ROW
WHEN (NEW.status = 'ACTIVE')
EXECUTE FUNCTION ensure_single_active_semester();
