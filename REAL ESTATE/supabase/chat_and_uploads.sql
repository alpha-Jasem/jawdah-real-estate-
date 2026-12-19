-- جودة العقارية: دعم محادثة الذكاء الاصطناعي
-- شغّله مرة واحدة في Supabase > SQL Editor (آمن لإعادة التشغيل).
-- ملاحظة: جدول messages الحالي أعمدته lead_id/content/sender، والداشبورد والشات يحتاجون أعمدة المحادثة، فنضيفها هنا.
-- مخزن property-images وسياساته موجودة أصلاً، فما نلمسها.

alter table public.messages add column if not exists conversation_id text;
alter table public.messages add column if not exists sender_name text;
alter table public.messages add column if not exists sender_type text;
alter table public.messages add column if not exists body text;
alter table public.messages alter column content drop not null;
alter table public.messages alter column sender drop not null;
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

create or replace function public.chat_log(p_conv text, p_name text, p_type text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_type not in ('visitor','ai') then raise exception 'bad type'; end if;
  if p_conv !~ '^[A-Za-z0-9-]{8,64}$' then raise exception 'bad conversation'; end if;
  if length(coalesce(p_body,'')) = 0 or length(p_body) > 4000 then raise exception 'bad body'; end if;
  insert into public.messages (conversation_id, sender_name, sender_type, body, content, sender, read)
  values (p_conv,
    left(coalesce(nullif(trim(p_name),''), case when p_type = 'ai' then 'مساعد جودة' else 'زائر الموقع' end), 80),
    p_type, p_body, p_body, p_type, (p_type = 'ai'));
end $$;

create or replace function public.chat_human_active(p_conv text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.messages
    where conversation_id = p_conv and sender_type = 'admin'
      and created_at > now() - interval '30 minutes');
$$;

revoke all on function public.chat_log(text,text,text,text) from public;
revoke all on function public.chat_human_active(text) from public;
grant execute on function public.chat_log(text,text,text,text) to anon, authenticated;
grant execute on function public.chat_human_active(text) to anon, authenticated;
