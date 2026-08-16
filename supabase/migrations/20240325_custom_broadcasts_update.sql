ALTER TABLE custom_broadcasts ADD COLUMN recipient_ids UUID[] DEFAULT '{}';
ALTER TABLE custom_broadcasts ADD COLUMN audience TEXT DEFAULT 'ALL';
