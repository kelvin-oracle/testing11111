-- Create Gems Table
CREATE TABLE IF NOT EXISTS hub_e_gems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    system_instructions TEXT NOT NULL,
    file_paths TEXT[] DEFAULT '{}', -- Array of storage paths
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Link Sessions to Gems
ALTER TABLE hub_e_sessions 
ADD COLUMN IF NOT EXISTS gem_id UUID REFERENCES hub_e_gems(id) ON DELETE SET NULL;

-- RLS Policies for Gems
ALTER TABLE hub_e_gems ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own gems" 
ON hub_e_gems FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own gems" 
ON hub_e_gems FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own gems" 
ON hub_e_gems FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own gems" 
ON hub_e_gems FOR DELETE 
USING (auth.uid() = user_id);

-- Storage Bucket for Gem Docs (if not exists)
INSERT INTO storage.buckets (id, name, public)
VALUES ('gem-docs', 'gem-docs', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies
CREATE POLICY "Gem Docs Upload" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'gem-docs' AND auth.uid() = owner);

CREATE POLICY "Gem Docs Select" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'gem-docs' AND auth.uid() = owner);

CREATE POLICY "Gem Docs Delete" 
ON storage.objects FOR DELETE 
USING (bucket_id = 'gem-docs' AND auth.uid() = owner);
