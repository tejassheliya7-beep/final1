import { createClient } from '@supabase/supabase-js'

const rawUrl = import.meta.env.VITE_SUPABASE_URL || '';
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabaseConfigured = 
  rawUrl.startsWith('https://') && 
  rawUrl.includes('.supabase.co') && 
  rawKey.length > 20 && 
  rawKey !== 'your_supabase_anon_key';

export const supabaseUrl = supabaseConfigured ? rawUrl : 'https://placeholder.supabase.co';
const supabaseKey = supabaseConfigured ? rawKey : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2MjMxOTYyNDMsImV4cCI6MTkyMzE5NjI0M30.1234567890123456789012345678901234567890123';

export const supabase = createClient(
  supabaseUrl,
  supabaseKey
)
