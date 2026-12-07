-- ============================================================
-- Promo — roleta online em que o próprio cliente gira
--   /promo          formulário (nome + WhatsApp)
--   /promo-roleta   a roleta
--   /promo/admin    painel (senha do admin)
-- Rode no SQL Editor. Idempotente.
--
-- Reaproveita a roleta da Parada Certa: prêmios e estoque (roleta_premios),
-- histórico (roleta_giros), modo (parada_certa_config.roleta_modo) e o pool
-- de códigos do vale (teste_carboze_codigos).
-- Sorteio e registro do prêmio só são aceitos vindos do servidor do site
-- (cron_secret); o navegador nunca escolhe o prêmio.
-- ============================================================

-- 1) Cadastros --------------------------------------------------
create table if not exists public.promo_cadastros (
  id          uuid        primary key default gen_random_uuid(),
  nome        text        not null,
  telefone    text        not null unique,             -- 55 + DDD + 9 dígitos
  verificado  boolean     not null default false,      -- reservado p/ validação por código
  codigo_vale text,
  created_at  timestamptz not null default now()
);
alter table public.promo_cadastros enable row level security;
-- (sem policies -> acesso só pelas funções abaixo)

-- 2) Prioridade de cada prêmio no sorteio automático (1 = normal) --
alter table public.roleta_premios add column if not exists prioridade numeric not null default 1;
update public.roleta_premios set prioridade = case slug
    when 'bag' then 3 when 'guardasol' then 3 when 'vale' then 2.2
    when 'bone' then 1.8 when 'carboze100' then 1.2 else 1 end
where prioridade = 1 and slug in ('bag', 'guardasol', 'vale', 'bone', 'carboze100');

-- 3) Período e chave liga/desliga (começa DESLIGADA) -----------
insert into public.parada_certa_config (chave, valor) values
  ('promo_ativo',  'false'),
  ('promo_inicio', ''),
  ('promo_fim',    '2026-12-31 12:00:00-03')
on conflict (chave) do nothing;

create or replace function public.promo_estado()
returns table (ativo boolean, inicio timestamptz, fim timestamptz, aberta boolean)
language sql stable security definer set search_path = public as $$
  with c as (
    select
      coalesce((select valor = 'true' from parada_certa_config where chave = 'promo_ativo'), false) as ativo,
      nullif((select valor from parada_certa_config where chave = 'promo_inicio'), '')::timestamptz as inicio,
      nullif((select valor from parada_certa_config where chave = 'promo_fim'), '')::timestamptz as fim
  )
  select ativo, inicio, fim,
         ativo and (inicio is null or now() >= inicio) and (fim is null or now() < fim)
  from c;
$$;

-- 4) Cadastro (público) -----------------------------------------
--    Mesmo telefone = mesmo cadastro (devolve o mesmo token).
create or replace function public.promo_cadastrar(p_nome text, p_telefone text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_e    record;
  v_tel  text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_nome text := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  v_id   uuid;
begin
  select * into v_e from promo_estado();
  if not v_e.aberta then
    return json_build_object('ok', false, 'erro',
      case when v_e.fim is not null and now() >= v_e.fim then 'encerrada' else 'fechada' end);
  end if;
  if length(v_nome) < 2 or length(v_nome) > 80 or v_nome ~ '\d' then
    return json_build_object('ok', false, 'erro', 'nome');
  end if;
  if v_tel !~ '^55[1-9][1-9]9[0-9]{8}$' then
    return json_build_object('ok', false, 'erro', 'telefone');
  end if;

  insert into promo_cadastros (nome, telefone) values (v_nome, v_tel)
  on conflict (telefone) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from promo_cadastros where telefone = v_tel;
  end if;
  return json_build_object('ok', true, 'token', v_id);
end; $$;
grant execute on function public.promo_cadastrar(text, text) to anon;

-- 5) Situação de um cadastro (público, pelo token) --------------
create or replace function public.promo_status(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare v_c record; v_e record; v_giros int; v_ult record;
begin
  select * into v_c from promo_cadastros where id = p_token;
  if not found then return json_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  select * into v_e from promo_estado();
  select count(*) into v_giros from roleta_giros where cadastro_id = p_token;
  select premio_slug, premio_nome, premio_tipo, codigo into v_ult
  from roleta_giros where cadastro_id = p_token order by created_at desc limit 1;
  return json_build_object(
    'ok', true,
    'nome', v_c.nome,
    'telefone', v_c.telefone,
    'aberta', v_e.aberta,
    'estado', case
      when v_giros = 0 then 'pode_girar'
      when v_giros = 1 and v_ult.premio_slug = 'tente' then 'extra'
      else 'concluido' end,
    'resultado', case when v_giros > 0 then json_build_object(
      'slug', v_ult.premio_slug, 'premio', v_ult.premio_nome, 'tipo', v_ult.premio_tipo, 'codigo', v_ult.codigo) end
  );
end; $$;
grant execute on function public.promo_status(uuid) to anon;

-- 6) Preparar o giro (só servidor) ------------------------------
--    Devolve prêmios + ritmo médio desde o início + horas até o fim.
create or replace function public.promo_preparar(p_token uuid, p_secret text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_secret text; v_e record; v_giros int; v_ultimo text; v_extra boolean := false;
  v_inicio timestamptz; v_total int; v_horas numeric;
begin
  select valor into v_secret from parada_certa_config where chave = 'cron_secret';
  if p_secret is null or p_secret <> v_secret then return json_build_object('ok', false, 'erro', 'secret'); end if;

  select * into v_e from promo_estado();
  if not v_e.aberta then
    return json_build_object('ok', false, 'erro',
      case when v_e.fim is not null and now() >= v_e.fim then 'encerrada' else 'fechada' end);
  end if;
  if not exists (select 1 from promo_cadastros where id = p_token) then
    return json_build_object('ok', false, 'erro', 'nao_encontrado');
  end if;

  select count(*) into v_giros from roleta_giros where cadastro_id = p_token;
  if v_giros = 1 then
    select premio_slug into v_ultimo from roleta_giros where cadastro_id = p_token;
    if v_ultimo = 'tente' then v_extra := true;
    else return json_build_object('ok', false, 'erro', 'ja_girou'); end if;
  elsif v_giros >= 2 then
    return json_build_object('ok', false, 'erro', 'ja_girou');
  end if;

  v_inicio := coalesce(v_e.inicio, (select min(created_at) from promo_cadastros), now());
  select count(*) into v_total
  from roleta_giros g join promo_cadastros c on c.id = g.cadastro_id
  where g.created_at >= v_inicio;
  v_horas := greatest(1, extract(epoch from now() - v_inicio) / 3600.0);

  return json_build_object(
    'ok', true,
    'extra', v_extra,
    'modo', coalesce((select valor from parada_certa_config where chave = 'roleta_modo'), 'auto'),
    'ritmo', round(v_total / v_horas, 3),
    'horas_restantes', case when v_e.fim is null then 0
                            else greatest(0, extract(epoch from v_e.fim - now()) / 3600.0) end,
    'progresso', case when v_e.fim is null or v_e.fim <= v_inicio then 0
                      else least(1, greatest(0, extract(epoch from now() - v_inicio)
                                                / extract(epoch from v_e.fim - v_inicio))) end,
    'premios', coalesce((
      select json_agg(row_to_json(p) order by p.ordem)
      from (select slug, nome, tipo, estoque, estoque_inicial, chance_base, prioridade, ordem
            from roleta_premios where ativo) p
    ), '[]'::json)
  );
end; $$;
grant execute on function public.promo_preparar(uuid, text) to anon;

-- 7) Registrar o giro (só servidor, atômico) --------------------
create or replace function public.promo_registrar(p_token uuid, p_slug text, p_extra boolean, p_secret text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_secret text; v_c record; v_giros int; v_ultimo text; v_prem record; v_cod text := null;
begin
  select valor into v_secret from parada_certa_config where chave = 'cron_secret';
  if p_secret is null or p_secret <> v_secret then return json_build_object('ok', false, 'erro', 'secret'); end if;

  select * into v_c from promo_cadastros where id = p_token for update;
  if not found then return json_build_object('ok', false, 'erro', 'nao_encontrado'); end if;

  select count(*) into v_giros from roleta_giros where cadastro_id = p_token;
  select premio_slug into v_ultimo from roleta_giros where cadastro_id = p_token order by created_at desc limit 1;
  if v_giros >= 2 or (v_giros = 1 and v_ultimo <> 'tente') then
    return json_build_object('ok', false, 'erro', 'ja_girou');
  end if;

  select * into v_prem from roleta_premios where slug = p_slug and ativo for update;
  if not found then return json_build_object('ok', false, 'erro', 'premio_invalido'); end if;

  if v_prem.tipo in ('premio', 'vale') then
    if coalesce(v_prem.estoque, 0) <= 0 then
      return json_build_object('ok', false, 'erro', 'sem_estoque');
    end if;
    if v_prem.tipo = 'vale' then
      select codigo into v_cod from teste_carboze_codigos
      where usado = false order by codigo limit 1 for update skip locked;
      if v_cod is null then return json_build_object('ok', false, 'erro', 'sem_codigos'); end if;
      update teste_carboze_codigos set usado = true, cadastro_id = p_token where codigo = v_cod;
      update promo_cadastros set codigo_vale = v_cod where id = p_token;
    end if;
    update roleta_premios set estoque = estoque - 1 where slug = p_slug;
  end if;

  insert into roleta_giros (cadastro_id, nome, telefone, premio_slug, premio_nome, premio_tipo, giro_extra, codigo)
  values (p_token, v_c.nome, v_c.telefone, v_prem.slug, v_prem.nome, v_prem.tipo, coalesce(p_extra, false), v_cod);

  return json_build_object('ok', true, 'tipo', v_prem.tipo, 'premio', v_prem.nome,
                           'codigo', v_cod, 'nome', v_c.nome, 'telefone', v_c.telefone);
end; $$;
grant execute on function public.promo_registrar(uuid, text, boolean, text) to anon;

-- 8) Painel do admin (senha) ------------------------------------
create or replace function public.promo_admin(p_senha text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_e record; v_inicio timestamptz; v_total int; v_horas numeric;
  v_hini timestamptz := date_trunc('hour', now());
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  select * into v_e from promo_estado();
  v_inicio := coalesce(v_e.inicio, (select min(created_at) from promo_cadastros), now());
  select count(*) into v_total
  from roleta_giros g join promo_cadastros c on c.id = g.cadastro_id
  where g.created_at >= v_inicio;
  v_horas := greatest(1, extract(epoch from now() - v_inicio) / 3600.0);

  return json_build_object(
    'ok', true,
    'config', json_build_object('ativo', v_e.ativo, 'aberta', v_e.aberta, 'inicio', v_e.inicio,
                                'fim', v_e.fim, 'agora', now()),
    'modo', coalesce((select valor from parada_certa_config where chave = 'roleta_modo'), 'auto'),
    'ritmo', round(v_total / v_horas, 2),
    'horas_restantes', case when v_e.fim is null then 0
                            else greatest(0, extract(epoch from v_e.fim - now()) / 3600.0) end,
    'progresso', case when v_e.fim is null or v_e.fim <= v_inicio then 0
                      else least(1, greatest(0, extract(epoch from now() - v_inicio)
                                                / extract(epoch from v_e.fim - v_inicio))) end,
    'total_giros', v_total,
    'premios', coalesce((
      select json_agg(row_to_json(p) order by p.ordem)
      from (
        select pr.slug, pr.nome, pr.tipo, pr.estoque, pr.estoque_inicial, pr.chance_base, pr.prioridade, pr.ordem,
          (select count(*) from roleta_giros g join promo_cadastros c on c.id = g.cadastro_id
            where g.premio_slug = pr.slug) as saidos_total,
          (select count(*) from roleta_giros g join promo_cadastros c on c.id = g.cadastro_id
            where g.premio_slug = pr.slug and g.created_at >= v_hini) as saidos_hora
        from roleta_premios pr where pr.ativo
      ) p
    ), '[]'::json),
    'cadastros', coalesce((
      select json_agg(row_to_json(t) order by t.criado desc)
      from (
        select c.nome, c.telefone, c.created_at as criado,
               to_char(c.created_at at time zone 'America/Recife', 'DD/MM/YYYY HH24:MI') as criado_em,
               g.premio_nome as resultado, g.premio_tipo as tipo, c.codigo_vale as codigo
        from promo_cadastros c
        left join lateral (
          select premio_nome, premio_tipo from roleta_giros
          where cadastro_id = c.id
          order by (premio_slug <> 'tente') desc, created_at desc
          limit 1
        ) g on true
      ) t
    ), '[]'::json)
  );
end; $$;
grant execute on function public.promo_admin(text) to anon;

-- 9) Ligar / desligar (senha) -----------------------------------
--    Ao ligar pela 1ª vez, marca o início (base do ritmo do automático).
create or replace function public.promo_set_ativo(p_ativo boolean, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  update parada_certa_config set valor = case when p_ativo then 'true' else 'false' end where chave = 'promo_ativo';
  if p_ativo then
    update parada_certa_config set valor = now()::text where chave = 'promo_inicio' and valor = '';
  end if;
  return json_build_object('ok', true);
end; $$;
grant execute on function public.promo_set_ativo(boolean, text) to anon;

-- 10) Limpar testes (senha) -------------------------------------
--     Apaga os giros DA PROMO (o histórico da Parada Certa fica), devolve o
--     estoque, libera os códigos de vale e recomeça a contagem do ritmo.
--     Com p_apagar_cadastros, apaga também os cadastros.
create or replace function public.promo_reset(p_apagar_cadastros boolean, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  update teste_carboze_codigos set usado = false, cadastro_id = null
  where cadastro_id in (select id from promo_cadastros);
  delete from roleta_giros where cadastro_id in (select id from promo_cadastros);
  update roleta_premios set estoque = estoque_inicial where estoque_inicial is not null;
  update promo_cadastros set codigo_vale = null;
  if p_apagar_cadastros then delete from promo_cadastros; end if;
  update parada_certa_config
  set valor = case when (select valor from parada_certa_config where chave = 'promo_ativo') = 'true'
                   then now()::text else '' end
  where chave = 'promo_inicio';
  return json_build_object('ok', true);
end; $$;
grant execute on function public.promo_reset(boolean, text) to anon;
