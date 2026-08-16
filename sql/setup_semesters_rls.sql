-- Enable Row Level Security on the semesters table
ALTER TABLE semesters ENABLE ROW LEVEL SECURITY;

-- Allow anyone (or at least authenticated users) to view semesters
CREATE POLICY "Allow public read access to semesters"
  ON semesters
  FOR SELECT
  USING (true);

-- Allow admins to insert new semesters
CREATE POLICY "Allow admins to insert semesters"
  ON semesters
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'ADMIN'
    )
  );

-- Allow admins to update existing semesters
CREATE POLICY "Allow admins to update semesters"
  ON semesters
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'ADMIN'
    )
  );

-- Allow admins to delete semesters
CREATE POLICY "Allow admins to delete semesters"
  ON semesters
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'ADMIN'
    )
  );
