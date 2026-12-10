-- =====================================================================
-- Hejo – obaveštenje kad te neko doda za prijatelja
-- Pokreni jednom u Supabase: SQL Editor -> New query -> Run.
-- =====================================================================

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (type in ('like', 'comment', 'invite', 'follow'));

-- Kad te neko doda: jedno obaveštenje (ako dodaje i uklanja više puta, ne gomila se).
create or replace function public.notify_follow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from notifications where user_id = new.followee_id and actor_id = new.follower_id and type = 'follow';
  insert into notifications (user_id, actor_id, type) values (new.followee_id, new.follower_id, 'follow');
  return new;
end;
$$;

drop trigger if exists on_follow on public.follows;
create trigger on_follow after insert on public.follows
  for each row execute function public.notify_follow();

-- Kad te ukloni pre nego što si video obaveštenje: obaveštenje nestaje.
create or replace function public.unnotify_follow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from notifications
    where user_id = old.followee_id and actor_id = old.follower_id and type = 'follow' and read = false;
  return old;
end;
$$;

drop trigger if exists on_unfollow on public.follows;
create trigger on_unfollow after delete on public.follows
  for each row execute function public.unnotify_follow();
