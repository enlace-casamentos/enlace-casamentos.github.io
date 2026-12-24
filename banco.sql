-- Enlace: banco de dados e permissões (Supabase).
-- Rode uma vez no SQL Editor do projeto.
-- As tabelas não podem ser lidas nem alteradas diretamente pelo site: tudo passa
-- pelas funções abaixo, que conferem quem está logado e qual é o perfil da pessoa.

create schema if not exists private;

create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,
  version integer not null default 1,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.members (
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('cerimonial', 'casal')),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (wedding_id, user_id)
);
create index members_user on public.members (user_id);

-- Guarda só o resumo (hash) do convite, nunca o link em si.
create table public.invites (
  token_hash text primary key,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  expires_at timestamptz not null
);
create index invites_wedding on public.invites (wedding_id);

alter table public.weddings enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
revoke all on public.weddings, public.members, public.invites from public, anon, authenticated;

create function private.role_of(p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare r text;
begin
  select m.role into r from public.members m
   where m.wedding_id = p_id and m.user_id = (select auth.uid());
  if r is null then raise exception 'sem_acesso'; end if;
  return r;
end $$;

create function private.check_data(p_data jsonb) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
     or jsonb_typeof(p_data->'guests') is distinct from 'array'
     or jsonb_typeof(p_data->'tasks') is distinct from 'array'
     or jsonb_typeof(p_data->'costs') is distinct from 'array'
     or octet_length(p_data::text) > 3000000 then
    raise exception 'dados_invalidos';
  end if;
end $$;

create function public.create_wedding(p_name text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); w uuid;
begin
  if u is null then raise exception 'sem_acesso'; end if;
  perform private.check_data(p_data);
  if (select count(*) from public.weddings x where x.created_by = u) >= 200 then
    raise exception 'limite';
  end if;
  insert into public.weddings (data, created_by) values (p_data, u) returning id into w;
  insert into public.members (wedding_id, user_id, role, name)
  values (w, u, 'cerimonial', left(coalesce(nullif(trim(p_name), ''), 'Cerimonialista'), 80));
  return w;
end $$;

create function public.my_weddings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', w.id, 'role', m.role, 'couple', w.data->'couple', 'date', w.data->'date')
    order by w.created_at desc), '[]'::jsonb)
  from public.members m join public.weddings w on w.id = m.wedding_id
  where m.user_id = (select auth.uid());
$$;

-- p_known: versão que o navegador já tem. Se nada mudou, os dados não são reenviados.
create function public.get_wedding(p_id uuid, p_known integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r text := private.role_of(p_id); w public.weddings; d jsonb; p text;
begin
  select * into w from public.weddings x where x.id = p_id;
  if w.version = p_known then return jsonb_build_object('version', w.version); end if;
  d := w.data;
  -- As anotações internas da cerimonialista não saem do banco para o casal.
  if r = 'casal' then
    d := jsonb_set(d, '{costs}', coalesce(
      (select jsonb_agg(c.v - 'notes' order by c.n)
         from jsonb_array_elements(d->'costs') with ordinality c(v, n)), '[]'::jsonb));
  end if;
  select m.name into p from public.members m
   where m.wedding_id = p_id and m.role = 'cerimonial' order by m.created_at limit 1;
  return jsonb_build_object('version', w.version, 'role', r, 'planner', p, 'data', d);
end $$;

create function public.save_wedding(p_id uuid, p_version integer, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := private.role_of(p_id); w public.weddings; d jsonb; k text;
begin
  perform private.check_data(p_data);
  select * into w from public.weddings x where x.id = p_id for update;
  if w.version <> p_version then
    return jsonb_build_object('ok', false, 'version', w.version);
  end if;
  if r = 'casal' then
    -- O casal só altera convidados, dados da festa e as próprias tarefas.
    d := w.data;
    foreach k in array array['guests','couple','date','time','place','budget','next','log'] loop
      if p_data ? k then d := jsonb_set(d, array[k], p_data->k); end if;
    end loop;
    d := jsonb_set(d, '{tasks}',
      coalesce((select jsonb_agg(t.v order by t.n)
        from jsonb_array_elements(w.data->'tasks') with ordinality t(v, n)
        where t.v->>'o' is distinct from 'casal'), '[]'::jsonb)
      ||
      coalesce((select jsonb_agg(t.v order by t.n)
        from jsonb_array_elements(p_data->'tasks') with ordinality t(v, n)
        where not exists (select 1 from jsonb_array_elements(w.data->'tasks') g(v)
          where g.v->>'o' is distinct from 'casal' and g.v->>'id' = t.v->>'id')), '[]'::jsonb));
  else
    -- A cerimonialista altera tudo, menos a conclusão das tarefas do casal.
    d := jsonb_set(p_data, '{tasks}', coalesce(
      (select jsonb_agg(case when t.v->>'o' = 'casal'
          then t.v || jsonb_build_object('ok', coalesce(
            (select g.v->'ok' from jsonb_array_elements(w.data->'tasks') g(v)
              where g.v->>'id' = t.v->>'id' limit 1), 'false'::jsonb))
          else t.v end order by t.n)
        from jsonb_array_elements(p_data->'tasks') with ordinality t(v, n)), '[]'::jsonb));
  end if;
  update public.weddings set data = d, version = version + 1, updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'version', w.version + 1);
end $$;

-- Convite: vale 7 dias e para uma pessoa só.
create function public.create_invite(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if private.role_of(p_id) <> 'cerimonial' then raise exception 'sem_acesso'; end if;
  delete from public.invites where expires_at < now();
  if (select count(*) from public.invites i where i.wedding_id = p_id) >= 20 then
    raise exception 'limite';
  end if;
  insert into public.invites values (encode(sha256(convert_to(t, 'UTF8')), 'hex'), p_id, now() + interval '7 days');
  return t;
end $$;

create function public.accept_invite(p_token text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); i public.invites;
begin
  if u is null then raise exception 'sem_acesso'; end if;
  select * into i from public.invites x
   where x.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and x.expires_at > now()
   for update;
  if i.token_hash is null then raise exception 'convite_invalido'; end if;
  if exists (select 1 from public.members m where m.wedding_id = i.wedding_id and m.user_id = u) then
    return i.wedding_id;
  end if;
  insert into public.members (wedding_id, user_id, role, name)
  values (i.wedding_id, u, 'casal', left(coalesce(nullif(trim(p_name), ''), 'Casal'), 80));
  delete from public.invites x where x.token_hash = i.token_hash;
  return i.wedding_id;
end $$;

create function public.list_members(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.role_of(p_id) <> 'cerimonial' then raise exception 'sem_acesso'; end if;
  return (select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.name, 'role', m.role) order by m.created_at)
    from public.members m where m.wedding_id = p_id);
end $$;

create function public.remove_member(p_id uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.role_of(p_id) <> 'cerimonial' then raise exception 'sem_acesso'; end if;
  delete from public.members m where m.wedding_id = p_id and m.user_id = p_user and m.role = 'casal';
end $$;

revoke all on schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.create_wedding(text, jsonb), public.my_weddings(),
  public.get_wedding(uuid, integer), public.save_wedding(uuid, integer, jsonb),
  public.create_invite(uuid), public.accept_invite(text, text),
  public.list_members(uuid), public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.create_wedding(text, jsonb), public.my_weddings(),
  public.get_wedding(uuid, integer), public.save_wedding(uuid, integer, jsonb),
  public.create_invite(uuid), public.accept_invite(text, text),
  public.list_members(uuid), public.remove_member(uuid, uuid) to authenticated;

-- Lista de presentes: só quem é do casal lê e altera. Nem a cerimonialista tem acesso,
-- porque a lista guarda o endereço de entrega. Os convidados usam as três últimas funções,
-- com o código secreto do link que o casal cria.
create table public.gifts (
  wedding_id uuid primary key references public.weddings(id) on delete cascade,
  data jsonb not null,
  version integer not null default 1,
  token text unique,
  claims jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.gifts enable row level security;
revoke all on public.gifts from public, anon, authenticated;

create function public.get_gifts(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g public.gifts;
begin
  if private.role_of(p_id) <> 'casal' then raise exception 'sem_acesso'; end if;
  select * into g from public.gifts x where x.wedding_id = p_id;
  return jsonb_build_object('version', coalesce(g.version, 0), 'data', g.data, 'token', g.token);
end $$;

create function public.save_gifts(p_id uuid, p_version integer, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if private.role_of(p_id) <> 'casal' then raise exception 'sem_acesso'; end if;
  if p_data is null or jsonb_typeof(p_data) is distinct from 'object'
     or jsonb_typeof(p_data->'items') is distinct from 'array'
     or jsonb_typeof(p_data->'addr') is distinct from 'object'
     or octet_length(p_data::text) > 500000 then
    raise exception 'dados_invalidos';
  end if;
  if jsonb_array_length(p_data->'items') > 300 then raise exception 'limite'; end if;
  if p_version = 0 then
    insert into public.gifts (wedding_id, data) values (p_id, p_data) on conflict do nothing;
  else
    update public.gifts x set data = p_data, version = x.version + 1, updated_at = now(),
      -- Quem escolheu só pode desistir enquanto o casal não mudar a reserva.
      claims = (select coalesce(jsonb_object_agg(c.key, c.value), '{}'::jsonb) from jsonb_each(x.claims) c
        where exists (select 1 from jsonb_array_elements(p_data->'items') n(v), jsonb_array_elements(x.data->'items') o(v)
          where n.v->>'id' = c.key and o.v->>'id' = c.key and n.v->>'s' = 'reservado'
            and n.v->>'by' is not distinct from o.v->>'by'))
     where x.wedding_id = p_id and x.version = p_version;
  end if;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n = 1, 'version', p_version + 1);
end $$;

create function public.share_gifts(p_id uuid, p_on boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if private.role_of(p_id) <> 'casal' then raise exception 'sem_acesso'; end if;
  update public.gifts x set token = case when p_on
      then coalesce(x.token, replace(gen_random_uuid()::text, '-', '')) end
   where x.wedding_id = p_id returning x.token into t;
  if not found then raise exception 'dados_invalidos'; end if;
  return t;
end $$;

-- Convidado: vê os presentes e se já foram escolhidos, nunca por quem. O endereço só vai para
-- quem escolheu um presente, e só se o casal permitir.
create function public.open_gift_list(p_token text, p_keys jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g public.gifts; k jsonb := '{}'; r jsonb; w jsonb; m boolean;
begin
  select * into g from public.gifts x where x.token = p_token;
  if g.wedding_id is null then raise exception 'lista_invalida'; end if;
  if jsonb_typeof(p_keys) = 'object' and octet_length(p_keys::text) < 50000 then k := p_keys; end if;
  select x.data into w from public.weddings x where x.id = g.wedding_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', t.v->'id', 'n', t.v->'n', 'u', t.v->'u', 'v', t.v->'v',
      'taken', coalesce(t.v->>'s', 'livre') <> 'livre', 'mine', t.mine) order by t.n), '[]'::jsonb),
      coalesce(bool_or(t.mine), false) into r, m
    from (select i.v, i.n, coalesce(g.claims->>(i.v->>'id') =
        encode(sha256(convert_to(k->>(i.v->>'id'), 'UTF8')), 'hex'), false) as mine
      from jsonb_array_elements(g.data->'items') with ordinality i(v, n)) t;
  return jsonb_build_object('couple', w->'couple', 'date', w->'date', 'items', r, 'pix', g.data->'pix',
    'addr', case when m and g.data->'show' = 'true'::jsonb then g.data->'addr' end);
end $$;

create function public.pick_gift(p_token text, p_item text, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.gifts; i integer; it jsonb; nm text := left(trim(p_name), 80);
  k text := replace(gen_random_uuid()::text, '-', '');
begin
  if coalesce(nm, '') = '' then raise exception 'dados_invalidos'; end if;
  select * into g from public.gifts x where x.token = p_token for update;
  if g.wedding_id is null then raise exception 'lista_invalida'; end if;
  select t.n - 1, t.v into i, it from jsonb_array_elements(g.data->'items') with ordinality t(v, n)
   where t.v->>'id' = p_item limit 1;
  if it is null or coalesce(it->>'s', 'livre') <> 'livre' then raise exception 'presente_indisponivel'; end if;
  update public.gifts x set version = x.version + 1, updated_at = now(),
    data = jsonb_set(x.data, array['items', i::text], it || jsonb_build_object('s', 'reservado', 'by', nm)),
    claims = x.claims || jsonb_build_object(p_item, encode(sha256(convert_to(k, 'UTF8')), 'hex'))
   where x.wedding_id = g.wedding_id;
  return k;
end $$;

create function public.unpick_gift(p_token text, p_item text, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.gifts; i integer; it jsonb;
begin
  select * into g from public.gifts x where x.token = p_token for update;
  if g.wedding_id is null then raise exception 'lista_invalida'; end if;
  select t.n - 1, t.v into i, it from jsonb_array_elements(g.data->'items') with ordinality t(v, n)
   where t.v->>'id' = p_item limit 1;
  if it is null or (g.claims->>p_item) is distinct from encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
     or p_key is null then
    raise exception 'presente_indisponivel';
  end if;
  update public.gifts x set version = x.version + 1, updated_at = now(), claims = x.claims - p_item,
    data = jsonb_set(x.data, array['items', i::text], it || jsonb_build_object('s', 'livre', 'by', ''))
   where x.wedding_id = g.wedding_id;
end $$;

revoke execute on function public.get_gifts(uuid), public.save_gifts(uuid, integer, jsonb),
  public.share_gifts(uuid, boolean) from public, anon;
grant execute on function public.get_gifts(uuid), public.save_gifts(uuid, integer, jsonb),
  public.share_gifts(uuid, boolean) to authenticated;
revoke execute on function public.open_gift_list(text, jsonb), public.pick_gift(text, text, text),
  public.unpick_gift(text, text, text) from public, authenticated;
grant execute on function public.open_gift_list(text, jsonb), public.pick_gift(text, text, text),
  public.unpick_gift(text, text, text) to anon;
