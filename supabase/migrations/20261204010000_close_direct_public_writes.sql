-- Run only after the web server has SERVER_TOKEN set and is using the guest_*
-- functions. From here the public key can no longer write enquiries or chat
-- logs, or spend a site's chat allowance, by calling the database directly.
drop policy "visitors send enquiries to published sites" on public.leads;
revoke insert on public.leads from anon, authenticated;
drop policy "assistant logs chats for published sites" on public.chat_logs;
revoke insert on public.chat_logs from anon, authenticated;
revoke execute on function public.chat_take(text) from anon, authenticated;
