-- =====================================================================
-- Hejo – baza za test verziju
-- Pokreni ceo fajl jednom u Supabase: SQL Editor -> New query -> Run.
-- =====================================================================


-- ---------------------------------------------------------------------
-- PROFILI
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  display_name text not null default '' check (char_length(display_name) <= 40),
  bio text not null default '' check (char_length(bio) <= 150),
  city text not null default '' check (char_length(city) <= 40),
  avatar_url text,
  cover_url text,
  lang text not null default 'sr' check (lang in ('sr', 'en')),
  dm_policy text not null default 'everyone' check (dm_policy in ('everyone', 'friends_of_friends', 'friends')),
  is_private boolean not null default false,
  show_like_counts boolean not null default true,
  hide_politics boolean not null default false,
  created_at timestamptz not null default now()
);

-- "Dodaj prijatelja": ja (follower) dodajem nekoga (followee) među svoje prijatelje.
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ---------------------------------------------------------------------
-- OBJAVE
-- ---------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  photos text[] not null default '{}' check (array_length(photos, 1) is null or array_length(photos, 1) <= 4),
  audience text not null default 'friends' check (audience in ('friends', 'everyone')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or coalesce(array_length(photos, 1), 0) > 0)
);
create index posts_author_created on public.posts (author_id, created_at desc);
create index posts_created on public.posts (created_at desc);

create table public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_post on public.comments (post_id, created_at);

-- ---------------------------------------------------------------------
-- PORUKE (razgovori 1 na 1 i grupe)
-- ---------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  name text not null default '' check (char_length(name) <= 40),
  created_by uuid references public.profiles (id) on delete set null,
  dm_key text unique, -- za 1 na 1: "manji_id:veci_id", da ne nastanu duplikati
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'invited')),
  invited_by uuid references public.profiles (id) on delete set null,
  background text, -- pozadina čata za ovog korisnika (ključ ili URL slike)
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'image', 'poll')),
  body text not null default '' check (char_length(body) <= 4000),
  image_path text,
  poll jsonb, -- {"question": "...", "options": ["a", "b"]}
  created_at timestamptz not null default now()
);
create index messages_conv_created on public.messages (conversation_id, created_at);

create table public.poll_votes (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  option_index int not null check (option_index between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- ---------------------------------------------------------------------
-- OBAVEŠTENJA I PRIJAVE
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  type text not null check (type in ('like', 'comment', 'invite')),
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'profile', 'message')),
  target_id uuid not null,
  reason text not null default '' check (char_length(reason) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

-- =====================================================================
-- POMOĆNE FUNKCIJE (security definer da ne bi bilo rekurzije u RLS-u)
-- =====================================================================
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

create or replace function public.is_member(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_members where conversation_id = conv and user_id = auth.uid());
$$;

create or replace function public.is_active_member(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_members where conversation_id = conv and user_id = auth.uid() and status = 'active');
$$;

-- Da li prijavljeni korisnik sme da vidi objavu.
create or replace function public.can_see_post(p_author uuid, p_audience text, p_expires timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select
    (p_expires is null or p_expires > now())
    and (
      p_author = auth.uid()
      or (
        not is_blocked_between(p_author, auth.uid())
        and (
          -- autor me je dodao za prijatelja: vidim sve njegove objave
          exists (select 1 from follows where follower_id = p_author and followee_id = auth.uid())
          -- objava za "Sve", a nalog nije privatan
          or (p_audience = 'everyone' and not (select is_private from profiles where id = p_author))
        )
      )
    );
$$;

create or replace function public.can_see_post_id(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from posts where id = p and can_see_post(author_id, audience, expires_at));
$$;

-- Da li ja smem da pišem korisniku "target" (po njegovom podešavanju).
create or replace function public.can_message(target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select target <> auth.uid()
    and not is_blocked_between(target, auth.uid())
    and case (select dm_policy from profiles where id = target)
      when 'everyone' then true
      when 'friends' then exists (select 1 from follows where follower_id = target and followee_id = auth.uid())
      when 'friends_of_friends' then
        exists (select 1 from follows where follower_id = target and followee_id = auth.uid())
        or exists (
          select 1 from follows f1 join follows f2 on f2.follower_id = f1.followee_id
          where f1.follower_id = target and f2.followee_id = auth.uid()
        )
      else false
    end;
$$;

create or replace function public.username_available(u text)
returns boolean language sql stable security definer set search_path = public as $$
  select u ~ '^[a-z0-9._]{3,20}$' and not exists (select 1 from profiles where username = u and id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'));
$$;

-- =====================================================================
-- TRIGERI
-- =====================================================================
-- Novi korisnik -> profil. Korisničko ime dolazi iz signUp(options.data.username).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  wanted text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  final_name text;
begin
  if wanted ~ '^[a-z0-9._]{3,20}$' and not exists (select 1 from profiles where username = wanted) then
    final_name := wanted;
  else
    final_name := 'korisnik' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  insert into profiles (id, username, display_name, lang)
  values (
    new.id,
    final_name,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 40),
    case when new.raw_user_meta_data ->> 'lang' = 'en' then 'en' else 'sr' end
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.notify_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select author_id into a from posts where id = new.post_id;
  if a is not null and a <> new.user_id then
    insert into notifications (user_id, actor_id, type, post_id) values (a, new.user_id, 'like', new.post_id);
  end if;
  return new;
end;
$$;
create trigger on_like after insert on public.likes for each row execute function public.notify_like();

create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select author_id into a from posts where id = new.post_id;
  if a is not null and a <> new.author_id then
    insert into notifications (user_id, actor_id, type, post_id, comment_id) values (a, new.author_id, 'comment', new.post_id, new.id);
  end if;
  return new;
end;
$$;
create trigger on_comment after insert on public.comments for each row execute function public.notify_comment();

create or replace function public.notify_invite()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'invited' then
    insert into notifications (user_id, actor_id, type, conversation_id) values (new.user_id, new.invited_by, 'invite', new.conversation_id);
  end if;
  return new;
end;
$$;
create trigger on_invite after insert on public.conversation_members for each row execute function public.notify_invite();

create or replace function public.bump_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update conversations set last_message_at = new.created_at where id = new.conversation_id;
  update conversation_members set last_read_at = new.created_at
    where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end;
$$;
create trigger on_message after insert on public.messages for each row execute function public.bump_conversation();

-- =====================================================================
-- RPC FUNKCIJE (poziva ih aplikacija)
-- =====================================================================
create or replace function public.get_or_create_dm(other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  k text;
  conv uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  k := least(me::text, other::text) || ':' || greatest(me::text, other::text);
  select id into conv from conversations where dm_key = k;
  if conv is not null then return conv; end if;
  if not can_message(other) then raise exception 'cannot_message'; end if;
  insert into conversations (is_group, created_by, dm_key) values (false, me, k) returning id into conv;
  insert into conversation_members (conversation_id, user_id, status) values (conv, me, 'active'), (conv, other, 'active');
  return conv;
end;
$$;

create or replace function public.create_group(group_name text, member_ids uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  conv uuid;
  m uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if char_length(trim(group_name)) = 0 then raise exception 'name_required'; end if;
  insert into conversations (is_group, name, created_by) values (true, left(trim(group_name), 40), me) returning id into conv;
  insert into conversation_members (conversation_id, user_id, status) values (conv, me, 'active');
  foreach m in array coalesce(member_ids, '{}') loop
    if m <> me and not is_blocked_between(m, me) then
      insert into conversation_members (conversation_id, user_id, status, invited_by)
      values (conv, m, 'invited', me) on conflict do nothing;
    end if;
  end loop;
  return conv;
end;
$$;

create or replace function public.respond_invite(conv uuid, accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if accept then
    update conversation_members set status = 'active', joined_at = now(), last_read_at = now()
      where conversation_id = conv and user_id = auth.uid() and status = 'invited';
  else
    delete from conversation_members where conversation_id = conv and user_id = auth.uid() and status = 'invited';
  end if;
end;
$$;

create or replace function public.leave_conversation(conv uuid)
returns void language sql security definer set search_path = public as $$
  delete from conversation_members where conversation_id = conv and user_id = auth.uid();
$$;

create or replace function public.mark_read(conv uuid)
returns void language sql security definer set search_path = public as $$
  update conversation_members set last_read_at = now() where conversation_id = conv and user_id = auth.uid();
$$;

create or replace function public.set_chat_background(conv uuid, bg text)
returns void language sql security definer set search_path = public as $$
  update conversation_members set background = left(bg, 500) where conversation_id = conv and user_id = auth.uid();
$$;

create or replace function public.vote_poll(msg uuid, opt int)
returns void language plpgsql security definer set search_path = public as $$
declare conv uuid; n int;
begin
  select conversation_id, jsonb_array_length(poll -> 'options') into conv, n from messages where id = msg and kind = 'poll';
  if conv is null or not is_active_member(conv) then raise exception 'not_allowed'; end if;
  if opt < 0 or opt >= n then raise exception 'bad_option'; end if;
  if exists (select 1 from poll_votes where message_id = msg and user_id = auth.uid() and option_index = opt) then
    delete from poll_votes where message_id = msg and user_id = auth.uid(); -- drugi dodir povlači glas
  else
    insert into poll_votes (message_id, user_id, option_index) values (msg, auth.uid(), opt)
    on conflict (message_id, user_id) do update set option_index = excluded.option_index, created_at = now();
  end if;
end;
$$;

-- Lista razgovora sa brojem nepročitanih, poslednjom porukom i drugim članom (za 1 na 1).
create or replace function public.my_conversations()
returns table (
  id uuid, is_group boolean, name text, status text, background text,
  last_message_at timestamptz, unread int, member_count int,
  other_id uuid, last_kind text, last_body text, last_sender uuid
) language sql stable security definer set search_path = public as $$
  select c.id, c.is_group, c.name, cm.status, cm.background, c.last_message_at,
    (select count(*)::int from messages m where m.conversation_id = c.id and m.created_at > cm.last_read_at and m.sender_id is distinct from auth.uid()),
    (select count(*)::int from conversation_members x where x.conversation_id = c.id),
    (select x.user_id from conversation_members x where x.conversation_id = c.id and x.user_id <> auth.uid() and not c.is_group limit 1),
    lm.kind, lm.body, lm.sender_id
  from conversation_members cm
  join conversations c on c.id = cm.conversation_id
  left join lateral (select kind, body, sender_id from messages m where m.conversation_id = c.id order by created_at desc limit 1) lm on true
  where cm.user_id = auth.uid() and cm.status = 'active'
  order by c.last_message_at desc;
$$;

-- Brisanje naloga iz aplikacije (obavezno za Google Play i App Store).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- =====================================================================
-- RLS – PRAVILA PRISTUPA
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.poll_votes enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;

create policy "profili su vidljivi prijavljenima" on public.profiles for select to authenticated using (true);
create policy "menjam svoj profil" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "pracenja vidljiva" on public.follows for select to authenticated using (true);
create policy "dodajem prijatelja" on public.follows for insert to authenticated with check (follower_id = auth.uid() and not public.is_blocked_between(followee_id, auth.uid()));
create policy "uklanjam prijatelja" on public.follows for delete to authenticated using (follower_id = auth.uid());

create policy "vidim svoje blokade" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "blokiram" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "odblokiram" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

create policy "vidim dozvoljene objave" on public.posts for select to authenticated using (public.can_see_post(author_id, audience, expires_at));
create policy "objavljujem kao ja" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "brisem svoje objave" on public.posts for delete to authenticated using (author_id = auth.uid());

create policy "vidim lajkove" on public.likes for select to authenticated using (public.can_see_post_id(post_id));
create policy "lajkujem" on public.likes for insert to authenticated with check (user_id = auth.uid() and public.can_see_post_id(post_id));
create policy "povlacim lajk" on public.likes for delete to authenticated using (user_id = auth.uid());

create policy "vidim komentare" on public.comments for select to authenticated using (public.can_see_post_id(post_id));
create policy "komentarisem" on public.comments for insert to authenticated with check (author_id = auth.uid() and public.can_see_post_id(post_id));
create policy "brisem komentar" on public.comments for delete to authenticated using (
  author_id = auth.uid() or exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
);

create policy "vidim svoje razgovore" on public.conversations for select to authenticated using (public.is_member(id));

create policy "vidim clanove svojih razgovora" on public.conversation_members for select to authenticated using (public.is_member(conversation_id));

create policy "citam poruke" on public.messages for select to authenticated using (public.is_active_member(conversation_id));
create policy "saljem poruke" on public.messages for insert to authenticated with check (sender_id = auth.uid() and public.is_active_member(conversation_id));
create policy "brisem svoju poruku" on public.messages for delete to authenticated using (sender_id = auth.uid());

create policy "vidim glasove" on public.poll_votes for select to authenticated using (
  exists (select 1 from public.messages m where m.id = message_id and public.is_active_member(m.conversation_id))
);

create policy "moja obavestenja" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "oznacavam procitano" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "brisem obavestenje" on public.notifications for delete to authenticated using (user_id = auth.uid());

create policy "prijavljujem sadrzaj" on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- =====================================================================
-- SKLADIŠTE SLIKA
-- Putanje: avatars/<moj_id>/..., covers/<moj_id>/..., posts/<moj_id>/..., chat/<conversation_id>/...
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('covers', 'covers', true, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('posts', 'posts', true, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('chat', 'chat', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "otpremam u svoj folder" on storage.objects for insert to authenticated with check (
  bucket_id in ('avatars', 'covers', 'posts') and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "brisem iz svog foldera" on storage.objects for delete to authenticated using (
  bucket_id in ('avatars', 'covers', 'posts') and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "slike u cetu salju clanovi" on storage.objects for insert to authenticated with check (
  bucket_id = 'chat' and public.is_active_member(((storage.foldername(name))[1])::uuid)
);
create policy "slike u cetu vide clanovi" on storage.objects for select to authenticated using (
  bucket_id = 'chat' and public.is_active_member(((storage.foldername(name))[1])::uuid)
);

-- =====================================================================
-- REALTIME (poruke, glasovi, obaveštenja, pozivi stižu odmah)
-- =====================================================================
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.poll_votes;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.conversation_members;

-- =====================================================================
-- (opciono) Automatsko brisanje objava od 24h jednom na sat.
-- U Supabase: Database -> Extensions -> uključi pg_cron, pa pokreni:
-- select cron.schedule('brisi-istekle-objave', '0 * * * *', $$delete from public.posts where expires_at < now()$$);
-- Do tada se istekle objave samo ne prikazuju (to već radi can_see_post).
-- =====================================================================
