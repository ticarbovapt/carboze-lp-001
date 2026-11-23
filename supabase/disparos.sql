-- ============================================================
-- Disparos de WhatsApp (fila com envio lento e seguro)
-- Rode no SQL Editor. Idempotente.
--
-- Primeira campanha: feedback pós-evento da Parada Certa.
-- Público: cadastros do /recebermeucarboze + quem COMPARECEU na
-- Parada Certa (sem duplicar telefone).
--
-- O envio é feito pelo cron /api/disparos/cron (1 mensagem por vez,
-- intervalo aleatório, pausas por lote, só em horário comercial).
-- Painel: /parada-certa/admin/disparos (senha do admin).
-- ============================================================

-- 1) Presença na Parada Certa ---------------------------------
alter table public.agendamentos_parada_certa add column if not exists compareceu boolean;

update public.agendamentos_parada_certa set compareceu = true
where status = 'confirmado' and compareceu is null;

-- quem agendou e não apareceu no sábado (31/10)
update public.agendamentos_parada_certa set compareceu = false
where telefone in (
  '5584921722297', -- Alisson Alves
  '5584994263290', -- Simone Gondim Ribeiro
  '5584998498775', -- Gregory Nascimento de Moura
  '5584998137648', -- Jailson Marcelino
  '5584981688512', -- Kassio Rogério Fernandes
  '5584998294149', -- Beverly Iane
  '5584996513751', -- Matheus Henrique Andrade da Silva
  '5584996619548'  -- Jan Gleison de Souza Silva Fagundes
);

-- 2) Tabelas ---------------------------------------------------
create table if not exists public.disparo_campanhas (
  campanha        text        primary key,
  ativo           boolean     not null default false,
  proxima_em      timestamptz not null default now(),
  enviadas_lote   integer     not null default 0,
  erros_seguidos  integer     not null default 0,
  created_at      timestamptz not null default now()
);

create table if not exists public.disparos (
  id          uuid        primary key default gen_random_uuid(),
  campanha    text        not null,
  telefone    text        not null,
  nome        text        not null,
  origem      text        not null,                  -- recebermeucarboze | parada_certa | ambos
  incluir     boolean     not null default true,
  alerta      text,                                  -- motivo para conferir (DDD, número fora do padrão)
  whatsapp    text,                                  -- null = não verificado | ok | nao_existe
  numero_wa   text,                                  -- número como o WhatsApp reconhece
  status      text        not null default 'pendente', -- pendente | enviando | enviado | erro
  enviado_em  timestamptz,
  erro        text,
  created_at  timestamptz not null default now(),
  unique (campanha, telefone)
);

alter table public.disparo_campanhas enable row level security;
alter table public.disparos          enable row level security;
-- (sem policies -> acesso só pelas funções abaixo)

-- 3) Montar a lista (idempotente: só acrescenta quem ainda não está) -
create or replace function public.disparo_montar(p_campanha text, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
declare v_novos int;
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  insert into public.disparo_campanhas (campanha) values (p_campanha) on conflict do nothing;

  with base as (
    select regexp_replace(telefone, '\D', '', 'g') as tel, nome, 'recebermeucarboze' as origem, created_at
    from public.teste_carboze
    union all
    select regexp_replace(telefone, '\D', '', 'g'), nome, 'parada_certa', created_at
    from public.agendamentos_parada_certa
    where status = 'confirmado' and compareceu is true
  ), norm as (
    select case when tel !~ '^55' and length(tel) in (10, 11) then '55' || tel else tel end as tel,
           nome, origem, created_at
    from base
    where tel <> ''
  ), agg as (
    select tel,
           (array_agg(btrim(nome) order by created_at))[1] as nome,
           case when count(distinct origem) > 1 then 'ambos' else min(origem) end as origem
    from norm
    group by tel
  ), ins as (
    insert into public.disparos (campanha, telefone, nome, origem, alerta, incluir)
    select p_campanha, g.tel, g.nome, g.origem, a.alerta, a.alerta is null
    from agg g
    cross join lateral (
      select case
        when length(g.tel) not in (12, 13) then 'Número fora do padrão'
        when substring(g.tel from 3 for 2) <> '84'
          then 'DDD ' || substring(g.tel from 3 for 2) || ' — fora do RN, conferir'
        else null
      end as alerta
    ) a
    on conflict (campanha, telefone) do nothing
    returning 1
  )
  select count(*) into v_novos from ins;

  return json_build_object('ok', true, 'novos', v_novos);
end; $$;
grant execute on function public.disparo_montar(text, text) to anon;

-- 4) Painel: controle + lista ---------------------------------
create or replace function public.disparo_listar(p_campanha text, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  return json_build_object(
    'ok', true,
    'controle', (
      select row_to_json(c) from (
        select ativo, proxima_em, enviadas_lote, erros_seguidos, now() as agora
        from public.disparo_campanhas where campanha = p_campanha
      ) c
    ),
    'linhas', coalesce((
      select json_agg(row_to_json(t) order by t.nome)
      from (
        select telefone, nome, origem, incluir, alerta, whatsapp, numero_wa, status, erro,
               to_char(enviado_em at time zone 'America/Recife', 'DD/MM HH24:MI') as enviado_em
        from public.disparos where campanha = p_campanha
      ) t
    ), '[]'::json)
  );
end; $$;
grant execute on function public.disparo_listar(text, text) to anon;

-- 5) Incluir / excluir alguém ----------------------------------
create or replace function public.disparo_set_incluir(p_campanha text, p_telefone text, p_incluir boolean, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  update public.disparos set incluir = p_incluir
  where campanha = p_campanha and telefone = p_telefone and status = 'pendente';
  return json_build_object('ok', true);
end; $$;
grant execute on function public.disparo_set_incluir(text, text, boolean, text) to anon;

-- 6) Resultado da verificação no WhatsApp (em lote) -----------
create or replace function public.disparo_set_whatsapp(p_campanha text, p_itens json, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  update public.disparos d
  set whatsapp = i.whatsapp, numero_wa = i.numero_wa
  from json_to_recordset(p_itens) as i(telefone text, whatsapp text, numero_wa text)
  where d.campanha = p_campanha and d.telefone = i.telefone;
  return json_build_object('ok', true);
end; $$;
grant execute on function public.disparo_set_whatsapp(text, json, text) to anon;

-- 7) Iniciar / pausar -----------------------------------------
create or replace function public.disparo_controle(p_campanha text, p_ativo boolean, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  if p_ativo then
    -- envio que ficou pela metade não é repetido às cegas: vai para conferência
    update public.disparos
    set status = 'erro', erro = 'Envio interrompido — confira se chegou antes de reenviar'
    where campanha = p_campanha and status = 'enviando';
  end if;
  update public.disparo_campanhas
  set ativo = p_ativo,
      proxima_em = case when p_ativo then now() else proxima_em end,
      erros_seguidos = case when p_ativo then 0 else erros_seguidos end
  where campanha = p_campanha;
  return json_build_object('ok', true);
end; $$;
grant execute on function public.disparo_controle(text, boolean, text) to anon;

-- 8) Reenviar quem deu erro -----------------------------------
create or replace function public.disparo_reenviar(p_campanha text, p_telefone text, p_senha text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not roleta_auth(p_senha) then return json_build_object('ok', false); end if;
  update public.disparos set status = 'pendente', erro = null
  where campanha = p_campanha and telefone = p_telefone and status = 'erro';
  return json_build_object('ok', true);
end; $$;
grant execute on function public.disparo_reenviar(text, text, text) to anon;

-- 9) Cron: pega o próximo envio (protegido pelo cron_secret) ---
--    Janela: segunda a sábado, das 9h às 19h (horário de Natal).
create or replace function public.disparo_proximo(p_secret text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_secret text;
  v_local timestamp := now() at time zone 'America/Recife';
  v_c record;
  v_d record;
begin
  select valor into v_secret from public.parada_certa_config where chave = 'cron_secret';
  if p_secret is null or p_secret <> v_secret then
    return json_build_object('ok', false, 'erro', 'secret');
  end if;

  if extract(dow from v_local) = 0
     or extract(hour from v_local) < 9
     or extract(hour from v_local) >= 19 then
    return json_build_object('ok', true, 'motivo', 'fora_do_horario');
  end if;

  select * into v_c from public.disparo_campanhas
  where ativo and proxima_em <= now()
  order by proxima_em
  limit 1
  for update skip locked;
  if not found then
    return json_build_object('ok', true, 'motivo', 'aguardando');
  end if;

  select * into v_d from public.disparos
  where campanha = v_c.campanha and incluir and whatsapp = 'ok' and status = 'pendente'
  order by created_at, telefone
  limit 1
  for update skip locked;
  if not found then
    update public.disparo_campanhas set ativo = false where campanha = v_c.campanha;
    return json_build_object('ok', true, 'motivo', 'concluida', 'campanha', v_c.campanha);
  end if;

  update public.disparos set status = 'enviando' where id = v_d.id;
  -- trava enquanto envia; o resultado define o próximo horário de verdade
  update public.disparo_campanhas set proxima_em = now() + interval '5 minutes'
  where campanha = v_c.campanha;

  return json_build_object(
    'ok', true,
    'campanha', v_c.campanha,
    'telefone', v_d.telefone,
    'numero_wa', v_d.numero_wa,
    'nome', v_d.nome,
    'enviadas_lote', v_c.enviadas_lote
  );
end; $$;
grant execute on function public.disparo_proximo(text) to anon;

-- 10) Cron: grava o resultado e agenda o próximo --------------
--     3 erros seguidos -> pausa a campanha sozinha (proteção do número).
create or replace function public.disparo_resultado(
  p_secret text, p_campanha text, p_telefone text, p_ok boolean, p_erro text, p_gap_seg integer
)
returns json language plpgsql security definer set search_path = public as $$
declare v_secret text;
begin
  select valor into v_secret from public.parada_certa_config where chave = 'cron_secret';
  if p_secret is null or p_secret <> v_secret then
    return json_build_object('ok', false, 'erro', 'secret');
  end if;

  update public.disparos
  set status = case when p_ok then 'enviado' else 'erro' end,
      enviado_em = case when p_ok then now() else enviado_em end,
      erro = case when p_ok then null else left(coalesce(p_erro, 'falha no envio'), 300) end
  where campanha = p_campanha and telefone = p_telefone;

  update public.disparo_campanhas
  set proxima_em = now() + make_interval(secs => greatest(30, coalesce(p_gap_seg, 60))),
      enviadas_lote = case when p_ok then enviadas_lote + 1 else enviadas_lote end,
      erros_seguidos = case when p_ok then 0 else erros_seguidos + 1 end,
      ativo = case when (not p_ok) and erros_seguidos + 1 >= 3 then false else ativo end
  where campanha = p_campanha;

  return json_build_object('ok', true);
end; $$;
grant execute on function public.disparo_resultado(text, text, text, boolean, text, integer) to anon;
