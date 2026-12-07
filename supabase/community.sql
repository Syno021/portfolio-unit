-- Community page: staff approval, dated studies/work/projects, and profile likes.
-- Run this once in the Supabase SQL editor after the CV profile script.
-- Then mark the project creator (the only person who can approve staff):
--   update public.users set is_creator = true where lower(email) = lower('you@example.com');

alter table public.users
  add column if not exists account_role text not null default 'student',
  add column if not exists staff_status text not null default 'none',
  add column if not exists is_creator boolean not null default false;

alter table public.users drop constraint if exists users_account_role_check;
alter table public.users
  add constraint users_account_role_check
  check (account_role in ('student', 'staff'));

alter table public.users drop constraint if exists users_staff_status_check;
alter table public.users
  add constraint users_staff_status_check
  check (staff_status in ('none', 'pending', 'approved', 'rejected'));

alter table public.user_education
  add column if not exists start_date date,
  add column if not exists end_date date;

alter table public.user_projects
  add column if not exists is_current boolean not null default false;

create table if not exists public.profile_likes (
  profile_id bigint not null references public.users (id) on delete cascade,
  liker_id bigint not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, liker_id),
  check (profile_id <> liker_id)
);

create index if not exists profile_likes_profile_id_idx on public.profile_likes (profile_id);

create or replace function public.protect_role_columns()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is null or current_setting('app.role_write', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_creator = false;
    new.account_role = 'student';
    new.staff_status = 'none';
    return new;
  end if;

  if new.is_creator is distinct from old.is_creator
     or new.staff_status is distinct from old.staff_status
     or new.account_role is distinct from old.account_role then
    raise exception 'Only the project creator can change staff standing';
  end if;

  return new;
end;
$$;

drop trigger if exists users_protect_role_columns on public.users;
create trigger users_protect_role_columns
  before insert or update on public.users
  for each row execute function public.protect_role_columns();

create or replace function public.request_staff()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in before claiming staff';
  end if;

  perform set_config('app.role_write', 'on', true);

  update public.users
  set
    staff_status = case when is_creator then 'approved' else 'pending' end,
    account_role = case when is_creator then 'staff' else 'student' end
  where auth_user_id = auth.uid()
    and staff_status is distinct from 'approved';
end;
$$;

create or replace function public.withdraw_staff()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;

  perform set_config('app.role_write', 'on', true);

  update public.users
  set staff_status = 'none', account_role = 'student'
  where auth_user_id = auth.uid()
    and staff_status is distinct from 'approved';
end;
$$;

create or replace function public.review_staff(target bigint, approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.users
    where auth_user_id = auth.uid() and is_creator
  ) then
    raise exception 'Only the project creator can approve staff';
  end if;

  if not exists (
    select 1 from public.users
    where id = target and is_creator = false
  ) then
    raise exception 'That person cannot be reviewed';
  end if;

  perform set_config('app.role_write', 'on', true);

  update public.users
  set
    staff_status = case when approve then 'approved' else 'rejected' end,
    account_role = case when approve then 'staff' else 'student' end
  where id = target;
end;
$$;

create or replace function public.pending_staff()
returns table (
  id bigint,
  name text,
  display_name text,
  headline text,
  email text
)
language sql
stable
security definer
set search_path = public
as $$
  select id, name, display_name, headline, email
  from public.users
  where staff_status = 'pending'
    and exists (
      select 1 from public.users me
      where me.auth_user_id = auth.uid() and me.is_creator
    )
  order by name nulls last, email;
$$;

revoke all on function public.request_staff() from public;
revoke all on function public.withdraw_staff() from public;
revoke all on function public.review_staff(bigint, boolean) from public;
revoke all on function public.pending_staff() from public;
grant execute on function public.request_staff() to authenticated;
grant execute on function public.withdraw_staff() to authenticated;
grant execute on function public.review_staff(bigint, boolean) to authenticated;
grant execute on function public.pending_staff() to authenticated;

alter table public.profile_likes enable row level security;

drop policy if exists "read likes on visible profiles" on public.profile_likes;
create policy "read likes on visible profiles"
  on public.profile_likes for select to anon, authenticated
  using (public.is_profile_visible(profile_id));

drop policy if exists "like as yourself" on public.profile_likes;
create policy "like as yourself"
  on public.profile_likes for insert to authenticated
  with check (public.owns_profile(liker_id));

drop policy if exists "remove own like" on public.profile_likes;
create policy "remove own like"
  on public.profile_likes for delete to authenticated
  using (public.owns_profile(liker_id));

grant select on public.profile_likes to anon, authenticated;
grant insert, delete on public.profile_likes to authenticated;
grant usage, select on all sequences in schema public to authenticated;
