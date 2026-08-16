-- Add push_token to profiles if it doesn't exist
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS push_token TEXT;
