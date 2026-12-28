-- ============================================================
-- QR codes rastreáveis — carboze.com.br/q/<codigo>
--   /q/tv        QR do comercial da TV Ponta Negra
--   /qr/admin    painel (senha do admin, a mesma da roleta)
-- Rode no SQL Editor. Idempotente.
--
-- Guarda só o código, a hora e o navegador (sem IP, sem dado pessoal).
-- ============================================================

-- 1) Leituras ----------------------------------------------------
create table if not exists public.qr_leituras (
  id        bigint      generated always as identity primary key,
  codigo    text        not null,
  ua        text,
  criado_em timestamptz not null default now()
);
create index if not exists qr_leituras_codigo_criado on public.qr_leituras (codigo, criado_em);
alter table public.qr_leituras enable row level security;
-- (sem policies -> acesso só pelas funções abaixo)

-- 2) Registrar uma leitura (chamado pelo site) ------------------
create or replace function public.qr_registrar(p_codigo text, p_ua text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_codigo is null or p_codigo !~ '^[a-z0-9-]{1,40}$' then return; end if;
  insert into qr_leituras (codigo, ua) values (p_codigo, left(p_ua, 300));
end; $$;
grant execute on function public.qr_registrar(text, text) to anon;

-- 3) Painel do admin (senha) -------------------------------------
-- Horários em America/Recife (horário de Natal).
create or replace function public.qr_admin(p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  return json_build_object(
    'ok', true,
    'agora', to_char(now() at time zone 'America/Recife', 'DD/MM/YYYY HH24:MI'),
    'codigos', coalesce((
      select json_agg(row_to_json(c) order by c.total desc)
      from (
        select codigo,
               count(*) as total,
               count(*) filter (where (criado_em at time zone 'America/Recife')::date
                                      = (now() at time zone 'America/Recife')::date) as hoje,
               to_char(max(criado_em) at time zone 'America/Recife', 'DD/MM HH24:MI') as ultima
        from qr_leituras group by codigo
      ) c
    ), '[]'::json),
    -- Leituras por hora, últimos 30 dias (o painel monta dia e hora a partir daqui).
    'por_hora', coalesce((
      select json_agg(row_to_json(h) order by h.dia desc, h.hora)
      from (
        select codigo,
               to_char(criado_em at time zone 'America/Recife', 'YYYY-MM-DD') as dia,
               extract(hour from criado_em at time zone 'America/Recife')::int as hora,
               count(*) as leituras
        from qr_leituras
        where criado_em >= now() - interval '30 days'
        group by 1, 2, 3
      ) h
    ), '[]'::json)
  );
end; $$;
grant execute on function public.qr_admin(text) to anon;
