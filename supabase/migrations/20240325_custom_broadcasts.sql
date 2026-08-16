CREATE TABLE custom_broadcasts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE custom_broadcasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read custom broadcasts"
ON custom_broadcasts FOR SELECT
USING (true);

CREATE POLICY "Admins can insert custom broadcasts"
ON custom_broadcasts FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid() AND profiles.role = 'ADMIN'
    )
);

alter publication supabase_realtime add table custom_broadcasts;
