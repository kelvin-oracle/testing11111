-- Add support for multiple models and temporary chats
ALTER TABLE hub_e_sessions 
ADD COLUMN IF NOT EXISTS model text DEFAULT 'gemini-3-flash-preview',
ADD COLUMN IF NOT EXISTS is_temporary boolean DEFAULT false;

-- Create an index for faster lookups on temporary chats (optional but good for cleanup)
CREATE INDEX IF NOT EXISTS idx_hub_e_sessions_is_temporary ON hub_e_sessions(is_temporary);
