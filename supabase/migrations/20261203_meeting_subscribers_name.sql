-- Add a display name to meeting_subscribers so email greetings can use the
-- recipient's real name instead of falling back to the email username.
ALTER TABLE public.meeting_subscribers
  ADD COLUMN IF NOT EXISTS name TEXT;
