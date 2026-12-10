-- =====================================================================
-- App da Guild - esquema do banco (Supabase / Postgres)
-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- Pode rodar de novo sem problema (é idempotente).
-- =====================================================================

-- ---------- TABELAS ----------

create table if not exists public.perfis (
  id          uuid primary key references auth.users(id) on delete cascade,
  nick        text not null check (char_length(nick) between 2 and 32),
  papel       text not null default 'membro' check (papel in ('membro', 'admin')),
  aprovado    boolean not null default false,
  criado_em   timestamptz not null default now()
);

create table if not exists public.personagens (
  id            uuid primary key default gen_random_uuid(),
  dono          uuid not null references public.perfis(id) on delete cascade,
  nome          text not null check (char_length(nome) between 1 and 40),
  classe        text not null,
  genero        text not null default 'M' check (genero in ('M', 'F')),
  level         int  not null default 1 check (level between 1 and 250),
  job_level     int  not null default 1 check (job_level between 1 and 80),
  observacao    text check (char_length(observacao) <= 200),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
-- Se a tabela já existia com limites antigos, atualiza (seguro rodar de novo).
alter table public.personagens drop constraint if exists personagens_level_check;
alter table public.personagens drop constraint if exists personagens_job_level_check;
alter table public.personagens add constraint personagens_level_check check (level between 1 and 250);
alter table public.personagens add constraint personagens_job_level_check check (job_level between 1 and 80);

create index if not exists personagens_dono_idx on public.personagens(dono);

create table if not exists public.grupos (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (char_length(nome) between 1 and 60),
  instancia   text,
  data_hora   timestamptz,
  tamanho_max int not null default 12 check (tamanho_max between 2 and 12),
  observacao  text check (char_length(observacao) <= 300),
  criado_por  uuid references public.perfis(id) on delete set null,  -- se o membro sair, o grupo fica (só admin edita)
  criado_em   timestamptz not null default now()
);

create table if not exists public.grupo_membros (
  grupo_id      uuid not null references public.grupos(id) on delete cascade,
  personagem_id uuid not null references public.personagens(id) on delete cascade,
  posicao       int  not null default 0,
  primary key (grupo_id, personagem_id)
);
create index if not exists grupo_membros_personagem_idx on public.grupo_membros(personagem_id);

-- ---------- FUNÇÕES AUXILIARES ----------

-- Usuário logado é admin?
create or replace function public.eh_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin');
$$;

-- Usuário logado foi aprovado (ou é admin)?
create or replace function public.eh_aprovado()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and (aprovado or papel = 'admin'));
$$;

-- Cria o perfil automaticamente quando alguém se cadastra.
-- O PRIMEIRO usuário cadastrado vira admin aprovado (é você!).
create or replace function public.criar_perfil_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  primeiro boolean;
  nick_base text;
begin
  select not exists (select 1 from public.perfis) into primeiro;
  nick_base := coalesce(nullif(trim(new.raw_user_meta_data->>'nick'), ''), nullif(split_part(new.email, '@', 1), ''), 'membro');
  insert into public.perfis (id, nick, papel, aprovado)
  values (
    new.id,
    case when char_length(nick_base) < 2 then nick_base || '_' else left(nick_base, 32) end,
    case when primeiro then 'admin' else 'membro' end,
    primeiro
  );
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- Membro comum não pode se promover nem se aprovar sozinho.
create or replace function public.proteger_campos_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    new.papel    := old.papel;
    new.aprovado := old.aprovado;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_perfil on public.perfis;
create trigger proteger_perfil
  before update on public.perfis
  for each row execute function public.proteger_campos_perfil();

-- Atualiza "atualizado_em" e impede trocar o dono de um personagem.
create or replace function public.tocar_personagem()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  if not public.eh_admin() then
    new.dono := old.dono;
  end if;
  return new;
end;
$$;

drop trigger if exists tocar_personagem on public.personagens;
create trigger tocar_personagem
  before update on public.personagens
  for each row execute function public.tocar_personagem();

-- Não deixa o criador de um grupo ser trocado (a não ser por admin).
create or replace function public.proteger_grupo()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.eh_admin() then
    new.criado_por := old.criado_por;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_grupo on public.grupos;
create trigger proteger_grupo
  before update on public.grupos
  for each row execute function public.proteger_grupo();

-- ---------- PERMISSÕES BÁSICAS DA API ----------
grant usage on schema public to anon, authenticated;
grant select on public.perfis, public.personagens, public.grupos, public.grupo_membros to anon, authenticated;
grant insert, update, delete on public.perfis, public.personagens, public.grupos, public.grupo_membros to authenticated;

-- ---------- SEGURANÇA (RLS) ----------
-- Leitura: pública (qualquer visitante vê personagens e grupos).
-- Escrita: só usuários logados E aprovados; cada um mexe no que é seu; admin mexe em tudo.

alter table public.perfis        enable row level security;
alter table public.personagens   enable row level security;
alter table public.grupos        enable row level security;
alter table public.grupo_membros enable row level security;

-- perfis
drop policy if exists "perfis: leitura publica" on public.perfis;
create policy "perfis: leitura publica" on public.perfis
  for select using (true);

drop policy if exists "perfis: editar o proprio ou admin" on public.perfis;
create policy "perfis: editar o proprio ou admin" on public.perfis
  for update using (id = auth.uid() or public.eh_admin())
  with check (id = auth.uid() or public.eh_admin());

drop policy if exists "perfis: admin apaga" on public.perfis;
create policy "perfis: admin apaga" on public.perfis
  for delete using (public.eh_admin() and id <> auth.uid());

-- personagens
drop policy if exists "personagens: leitura publica" on public.personagens;
create policy "personagens: leitura publica" on public.personagens
  for select using (true);

drop policy if exists "personagens: criar os proprios" on public.personagens;
create policy "personagens: criar os proprios" on public.personagens
  for insert with check (public.eh_aprovado() and (dono = auth.uid() or public.eh_admin()));

drop policy if exists "personagens: editar os proprios" on public.personagens;
create policy "personagens: editar os proprios" on public.personagens
  for update using (public.eh_aprovado() and (dono = auth.uid() or public.eh_admin()))
  with check (public.eh_aprovado() and (dono = auth.uid() or public.eh_admin()));

drop policy if exists "personagens: apagar os proprios" on public.personagens;
create policy "personagens: apagar os proprios" on public.personagens
  for delete using (public.eh_aprovado() and (dono = auth.uid() or public.eh_admin()));

-- grupos
drop policy if exists "grupos: leitura publica" on public.grupos;
create policy "grupos: leitura publica" on public.grupos
  for select using (true);

drop policy if exists "grupos: aprovados criam" on public.grupos;
create policy "grupos: aprovados criam" on public.grupos
  for insert with check (public.eh_aprovado() and criado_por = auth.uid());

drop policy if exists "grupos: criador ou admin edita" on public.grupos;
create policy "grupos: criador ou admin edita" on public.grupos
  for update using (public.eh_aprovado() and (criado_por = auth.uid() or public.eh_admin()))
  with check (public.eh_aprovado() and (criado_por = auth.uid() or public.eh_admin()));

drop policy if exists "grupos: criador ou admin apaga" on public.grupos;
create policy "grupos: criador ou admin apaga" on public.grupos
  for delete using (public.eh_aprovado() and (criado_por = auth.uid() or public.eh_admin()));

-- grupo_membros (quem pode mexer no grupo pode escalar os personagens dele)
drop policy if exists "grupo_membros: leitura publica" on public.grupo_membros;
create policy "grupo_membros: leitura publica" on public.grupo_membros
  for select using (true);

drop policy if exists "grupo_membros: dono do grupo gerencia" on public.grupo_membros;
create policy "grupo_membros: dono do grupo gerencia" on public.grupo_membros
  for all using (
    public.eh_aprovado() and exists (
      select 1 from public.grupos g
      where g.id = grupo_id and (g.criado_por = auth.uid() or public.eh_admin())
    )
  ) with check (
    public.eh_aprovado() and exists (
      select 1 from public.grupos g
      where g.id = grupo_id and (g.criado_por = auth.uid() or public.eh_admin())
    )
  );

-- Limite de vagas por grupo (garantido no servidor).
create or replace function public.checar_vagas_grupo()
returns trigger language plpgsql as $$
declare
  qtd int; maximo int;
begin
  select tamanho_max into maximo from public.grupos where id = new.grupo_id;
  select count(*) into qtd from public.grupo_membros where grupo_id = new.grupo_id;
  if qtd >= maximo then
    raise exception 'Grupo cheio (máximo % personagens)', maximo;
  end if;
  return new;
end;
$$;

drop trigger if exists checar_vagas on public.grupo_membros;
create trigger checar_vagas
  before insert on public.grupo_membros
  for each row execute function public.checar_vagas_grupo();
