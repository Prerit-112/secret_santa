-- Fix: tables existed with RLS but without GRANTs, so anon got "permission denied".
-- Run this in Supabase SQL Editor if you already applied 001_init.sql earlier.

grant select, insert, update, delete on table public.ss_events to anon, authenticated;
grant select, insert, update, delete on table public.ss_tokens to anon, authenticated;
