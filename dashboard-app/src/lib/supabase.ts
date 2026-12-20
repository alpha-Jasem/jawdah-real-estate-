import { createClient } from '@supabase/supabase-js'

// مفتاح anon عام بطبيعته، والحماية الفعلية من سياسات RLS في القاعدة.
export const supabase = createClient(
  'https://checwxcpfwbvjfvbujaw.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNoZWN3eGNwZndidmpmdmJ1amF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2Mjc0NDQsImV4cCI6MjA5MzIwMzQ0NH0.52n-Mg8_JxoWdDompJ2c9q2-LkRuc7bX0IB7XblGdgw',
)
