import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api';
import {
  ConectividadeIntegracoesResumo,
  ServicoConectividadeResumo,
  StatusConectividade,
} from '../types';

const AUTO_POLL_MS = 60_000;

function getDotClass(servico?: ServicoConectividadeResumo): string {
  if (!servico) return 'bg-outline/50 animate-pulse';
  if (servico.status === 'OK') {
    return servico.modo === 'web_only' ? 'bg-sky-500' : 'bg-emerald-500';
  }
  if (servico.status === 'INDISPONIVEL' || servico.status === 'TIMEOUT') {
    return 'bg-amber-500';
  }
  if (servico.status === 'NAO_CONFIGURADO') {
    return 'bg-outline/60';
  }
  return 'bg-error';
}

function getStatusBadge(servico: ServicoConectividadeResumo): {
  label: string;
  className: string;
} {
  if (servico.status === 'OK') {
    if (servico.modo === 'web_only') {
      return {
        label: 'Portal OK',
        className:
          'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30',
      };
    }
    return {
      label: 'Online',
      className:
        'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
    };
  }
  if (servico.status === 'INDISPONIVEL') {
    return {
      label: 'Indisponível',
      className:
        'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
    };
  }
  if (servico.status === 'TIMEOUT') {
    return {
      label: 'Timeout',
      className:
        'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
    };
  }
  if (servico.status === 'ERRO_AUTENTICACAO') {
    return {
      label: 'Erro Auth',
      className:
        'bg-error-container text-on-error-container dark:bg-[#6E1C07]/45 dark:text-[#FAD4C8] border border-error/30',
    };
  }
  if (servico.status === 'NAO_CONFIGURADO') {
    return {
      label: 'Não config.',
      className:
        'bg-surface-container-highest dark:bg-[#2F475A] text-on-surface-variant dark:text-[#A9BFCF] border border-outline-variant/40',
    };
  }
  return {
    label: 'Offline',
    className:
      'bg-error-container text-on-error-container dark:bg-[#6E1C07]/45 dark:text-[#FAD4C8] border border-error/30',
  };
}

function getEventStatusClass(status: Exclude<StatusConectividade, 'NAO_CONFIGURADO'>): string {
  if (status === 'OK') return 'text-emerald-600 dark:text-emerald-400';
  if (status === 'INDISPONIVEL' || status === 'TIMEOUT') {
    return 'text-amber-700 dark:text-amber-300';
  }
  return 'text-error dark:text-[#F28D6E]';
}

function formatHora(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d);
}

function formatServicoCurto(servico: string): string {
  if (servico === 'ARTIA_AUTH') return 'Artia Auth';
  if (servico === 'ARTIA_GRAPHQL') return 'Artia GQL';
  if (servico === 'GLPI') return 'GLPI';
  return servico;
}

export const ConectividadeMenuWidget: React.FC = () => {
  const [aberto, setAberto] = useState(false);
  const [dados, setDados] = useState<ConectividadeIntegracoesResumo | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const carregar = useCallback(async (forceRefresh = false) => {
    setCarregando(true);
    setErro(null);
    try {
      const res = await api.obterConectividadeIntegracoes(forceRefresh);
      setDados(res);
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível verificar a conectividade das APIs.'
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        carregar(false);
      }
    }, AUTO_POLL_MS);
    return () => window.clearInterval(timer);
  }, [carregar]);

  useEffect(() => {
    if (!aberto) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [aberto]);

  const temAlerta = Boolean(
    dados &&
      ((!dados.artia.conectado && dados.artia.status !== 'NAO_CONFIGURADO') ||
        (!dados.glpi.conectado && dados.glpi.status !== 'NAO_CONFIGURADO'))
  );

  const renderCard = (servico: ServicoConectividadeResumo) => {
    const badge = getStatusBadge(servico);
    return (
      <div
        key={servico.servico}
        className="rounded-xl border border-outline-variant/40 dark:border-[#334D61]/70 bg-surface-container-low dark:bg-[#1C2D3B] p-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${getDotClass(servico)}`} />
            <span className="text-xs font-bold text-on-surface dark:text-[#F1F5F8]">
              {servico.nome}
            </span>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${badge.className}`}>
            {badge.label}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant dark:text-[#A9BFCF]">
          <span className="font-mono font-semibold">
            {servico.httpStatus !== null ? `HTTP ${servico.httpStatus}` : 'HTTP —'}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-outline">
            <Clock className="h-3 w-3" />
            {servico.latenciaMs !== null ? `${servico.latenciaMs}ms` : '—'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          const next = !aberto;
          setAberto(next);
          if (next) carregar(false);
        }}
        title="Status de conectividade das APIs Artia e GLPI"
        aria-expanded={aberto}
        className={`inline-flex items-center gap-2 whitespace-nowrap px-2.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
          temAlerta
            ? 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/35 text-amber-900 dark:text-amber-200 hover:bg-amber-500/15'
            : 'bg-surface-container dark:bg-[#253948] border-outline-variant/40 dark:border-[#334D61]/70 text-on-surface dark:text-[#F1F5F8] hover:bg-surface-container-high dark:hover:bg-[#2F475A]'
        }`}
      >
        {temAlerta ? (
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        ) : (
          <Activity className="h-3.5 w-3.5 text-primary dark:text-inverse-primary shrink-0" />
        )}

        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${getDotClass(dados?.artia)}`} />
            <span className="hidden sm:inline text-[11px] font-semibold">Artia</span>
          </span>
          <span className="text-outline/50">•</span>
          <span className="inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${getDotClass(dados?.glpi)}`} />
            <span className="hidden sm:inline text-[11px] font-semibold">GLPI</span>
          </span>
        </span>
      </button>

      {aberto && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-surface-container-lowest dark:bg-[#162430] border border-outline-variant/50 dark:border-[#334D61] shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant/30 dark:border-[#334D61]/60 bg-surface-container-low dark:bg-[#1C2D3B]">
            <div className="flex items-center gap-2">
              {temAlerta ? (
                <WifiOff className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="text-xs font-bold text-on-surface dark:text-[#F1F5F8]">
                Conectividade das APIs
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={carregando}
                onClick={() => carregar(true)}
                title="Testar conexão agora"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-surface-container dark:bg-[#253948] hover:bg-surface-container-high dark:hover:bg-[#2F475A] text-on-surface dark:text-[#F1F5F8] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${carregando ? 'animate-spin' : ''}`} />
                Testar
              </button>
              <button
                type="button"
                onClick={() => setAberto(false)}
                aria-label="Fechar visualizador de conectividade"
                className="p-1 rounded-lg text-outline hover:text-on-surface dark:hover:text-[#F1F5F8] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3.5 space-y-3 max-h-[75vh] overflow-y-auto">
            {erro && (
              <div className="rounded-lg bg-error-container dark:bg-[#6E1C07]/35 border border-error/30 px-3 py-2 text-[11px] font-medium text-on-error-container dark:text-[#FAD4C8]">
                {erro}
              </div>
            )}

            {!dados && carregando ? (
              <div className="py-6 text-center text-xs text-outline">
                Verificando Artia e GLPI...
              </div>
            ) : dados ? (
              <>
                <div className="space-y-2.5">
                  {renderCard(dados.artia)}
                  {renderCard(dados.glpi)}
                </div>

                {dados.ultimosEventos.length > 0 && (
                  <div className="pt-2 border-t border-outline-variant/30 dark:border-[#334D61]/60 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-outline">
                      Últimos logs no Neon
                    </div>
                    <div className="space-y-1">
                      {dados.ultimosEventos.slice(0, 5).map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg bg-surface-container-low/70 dark:bg-[#1C2D3B]/70"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-semibold text-on-surface dark:text-[#F1F5F8] shrink-0">
                              {formatServicoCurto(ev.servico)}
                            </span>
                            <span className={`font-bold shrink-0 ${getEventStatusClass(ev.status)}`}>
                              {ev.status}
                            </span>
                            {ev.httpStatus !== null && (
                              <span className="font-mono text-[10px] text-outline">
                                {ev.httpStatus}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono text-[10px] text-outline">
                            {ev.latenciaMs !== null && <span>{ev.latenciaMs}ms</span>}
                            <span>{formatHora(ev.criadoEm)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] text-outline pt-1">
                  <span>Verificado às {formatHora(dados.atualizadoEm)}</span>
                  <span>{dados.emCache ? 'Cache curto (30s)' : 'Teste ao vivo'}</span>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
