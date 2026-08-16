CREATE TABLE app_mail (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    recipient_ids UUID[] NOT NULL DEFAULT '{}',
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    parent_id UUID REFERENCES app_mail(id) ON DELETE CASCADE,
    is_broadcast BOOLEAN DEFAULT false,
    read_by UUID[] DEFAULT '{}',
    archived_by UUID[] DEFAULT '{}',
    deleted_by UUID[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE app_mail ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view mail they sent or received"
ON app_mail FOR SELECT
USING (
    auth.uid() = sender_id OR 
    auth.uid() = ANY(recipient_ids) OR
    is_broadcast = true
);

CREATE POLICY "Users can insert mail"
ON app_mail FOR INSERT
WITH CHECK (
    auth.uid() = sender_id
);

CREATE POLICY "Users can update mail they received (for read/archive)"
ON app_mail FOR UPDATE
USING (
    auth.uid() = ANY(recipient_ids) OR auth.uid() = sender_id OR is_broadcast = true
);

-- Enable realtime
alter publication supabase_realtime add table app_mail;
