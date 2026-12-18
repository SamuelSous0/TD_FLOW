import React, { useState } from 'react';
import { X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { api, ApiError } from '../api';
import {
  Ambiente,
  AMBIENTE_LABELS,
  Atividade,
  STATUS_LABELS,
  StatusAtividade,
  TIPO_LABELS,
  TipoAtividade,
  Usuario,
} from '../types';

interface AtividadeFormModalProps {
  atividade?: Atividade | null;
  usuarioAtual: Usuario;
  equipe: Usuario[];
  onClose: () => void;
  onSaved: (atividade: Atividade) => void;
}

export const AtividadeFormModal: React.FC<AtividadeFormModalProps> = ({
  atividade,
  usuarioAtual,
  equipe,
  onClose,
  onSaved,
}) => {
  const isEditing = Boolean(atividade);

  const [tipo, setTipo] = useState<TipoAtividade>(
    atividade?.tipo ?? 'PROJETO'
  );
  const [titulo, setTitulo] = useState(atividade?.titulo ?? '');
  const [descricao, setDescricao] = useState(atividade?.descricao ?? '');
  const [status, setStatus] = useState<StatusAtividade>(
    atividade?.status ?? 'ANDAMENTO'
  );
  const [ambiente, setAmbiente] = useState<Ambiente>(
    atividade?.ambiente ?? 'VALIDACAO'
  );
  const [linkArtia, setLinkArtia] = useState(atividade?.linkArtia ?? '');
  const [linkGlpi, setLinkGlpi] = useState(atividade?.linkGlpi ?? '');
  const [linkCommit, setLinkCommit] = useState(atividade?.linkCommit ?? '');
  const [syncArtiaAtualizado, setSyncArtiaAtualizado] = useState(
    atividade?.syncArtiaAtualizado ?? false
  );
  const [syncGlpiAtualizado, setSyncGlpiAtualizado] = useState(
    atividade?.syncGlpiAtualizado ?? false
  );
  const [responsavelId, setResponsavelId] = useState(
    atividade?.responsavelId ?? usuarioAtual.id
  );

  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const precisaAmbiente = tipo === 'PROJETO' || tipo === 'PAINEL';
  const precisaArtia =
    tipo === 'PROJETO' || tipo === 'PAINEL' || tipo === 'TRANSFORMACAO_DIGITAL';
  const precisaCommit = tipo === 'PROJETO';
  const precisaSyncDupla = tipo === 'PAINEL';

  const bloqueioCommitConcluido =
    tipo === 'PROJETO' && status === 'CONCLUIDO' && !linkCommit.trim();

  function validarHttps(url: string, nomeCampo: string): string | null {
    const trimmed = url.trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') {
        return `${nomeCampo} deve iniciar com https://`;
      }
      return null;
    } catch {
      return `${nomeCampo} deve ser uma URL válida iniciada por https://`;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (bloqueioCommitConcluido) {
      setErro(
        'Não é permitido alterar o status de um Projeto para Concluído sem preencher o Link do Commit.'
      );
      return;
    }

    const urlErrors = [
      precisaArtia ? validarHttps(linkArtia, 'Link do Artia') : null,
      validarHttps(linkGlpi, 'Link do GLPI'),
      precisaCommit ? validarHttps(linkCommit, 'Link do Commit') : null,
    ].filter(Boolean);

    if (urlErrors.length > 0) {
      setErro(urlErrors[0] as string);
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        tipo,
        status,
        ambiente: precisaAmbiente ? ambiente : null,
        linkArtia: precisaArtia ? linkArtia.trim() || null : null,
        linkGlpi: linkGlpi.trim() || null,
        linkCommit: precisaCommit ? linkCommit.trim() || null : null,
        syncArtiaAtualizado: precisaSyncDupla ? syncArtiaAtualizado : false,
        syncGlpiAtualizado: precisaSyncDupla ? syncGlpiAtualizado : false,
      };

      if (usuarioAtual.perfil === 'TECH_LEAD') {
        payload.responsavelId = responsavelId;
      }

      const res = isEditing
        ? await api.atualizarAtividade(atividade!.id, payload)
        : await api.criarAtividade(payload);

      onSaved(res.atividade);
    } catch (err) {
      if (err instanceof ApiError) {
        setErro(err.message);
      } else {
        setErro('Erro ao salvar atividade.');
      }
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-outline-variant/50 dark:border-[#494551] bg-surface-container-low dark:bg-[#211f26] text-sm text-on-surface dark:text-[#e6e0e9] placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/30 dark:focus:ring-inverse-primary/30 focus:border-primary dark:focus:border-inverse-primary';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141218]/65 backdrop-blur-xs p-4">
      <div className="bg-surface-container-lowest dark:bg-[#1d1b20] rounded-2xl shadow-2xl border border-outline-variant/40 dark:border-[#494551] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant/30 dark:border-[#494551]/60 bg-surface-container-low dark:bg-[#211f26]">
          <div>
            <h2 className="text-lg font-bold text-on-surface dark:text-[#e6e0e9]">
              {isEditing ? 'Editar Atividade' : 'Nova Atividade'}
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-[#cbc4d2]">
              Preencha os dados conforme o tipo de demanda selecionado.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-outline hover:text-on-surface dark:hover:text-[#e6e0e9] hover:bg-surface-container dark:hover:bg-[#2b2930] transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {erro && (
            <div className="flex items-start gap-2.5 rounded-xl bg-error-container dark:bg-[#93000a]/35 border border-error/30 p-3 text-xs font-medium text-on-error-container dark:text-[#ffdad6]">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {/* Tipo de Demanda — Controle Segmentado Stitch */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-on-surface-variant dark:text-[#cbc4d2]">
              Tipo de Demanda *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-surface-container dark:bg-[#2b2930]">
              {(Object.keys(TIPO_LABELS) as TipoAtividade[]).map((key) => {
                const active = tipo === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTipo(key)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer text-center leading-tight ${
                      active
                        ? 'bg-primary text-on-primary shadow-xs'
                        : 'text-on-surface-variant dark:text-[#cbc4d2] hover:text-on-surface dark:hover:text-[#e6e0e9]'
                    }`}
                  >
                    {key === 'CONTATO_GLPI' ? 'Contato GLPI' : TIPO_LABELS[key]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Banner contextual da regra do tipo selecionado */}
          <div className="rounded-xl bg-secondary-container/55 dark:bg-primary/20 border border-primary/20 px-3.5 py-2.5 text-xs text-on-secondary-fixed dark:text-inverse-primary flex items-start gap-2">
            <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary dark:text-inverse-primary" />
            <span>
              {tipo === 'PROJETO' &&
                'Projeto: exige Ambiente, Links Artia/GLPI e bloqueia conclusão sem Link do Commit.'}
              {tipo === 'PAINEL' &&
                'Painel: exige Ambiente e acompanha a atualização dupla nos canais Artia e GLPI.'}
              {tipo === 'TRANSFORMACAO_DIGITAL' &&
                'Transformação Digital: fluxo enxuto focado no acompanhamento pelos links do GLPI e Artia.'}
              {tipo === 'CONTATO_GLPI' &&
                'Contato / Demanda Simples: fluxo direto sem burocracia — exige apenas Título, Status e Link do GLPI.'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant dark:text-[#cbc4d2] mb-1.5">
              Título da Atividade *
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Migração Pipeline Cloud V2"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-on-surface-variant dark:text-[#cbc4d2] mb-1.5">
              Descrição / Observações
            </label>
            <textarea
              rows={2}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Detalhes adicionais (opcional)"
              className={inputClass}
            />
          </div>

          {/* Status + Ambiente (Controle Segmentado Stitch) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant dark:text-[#cbc4d2] mb-1.5">
                Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StatusAtividade)}
                className={inputClass}
              >
                {(Object.keys(STATUS_LABELS) as StatusAtividade[]).map((key) => (
                  <option key={key} value={key}>
                    {STATUS_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            {precisaAmbiente && (
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant dark:text-[#cbc4d2] mb-1.5">
                  Ambiente *
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container dark:bg-[#2b2930]">
                  {(Object.keys(AMBIENTE_LABELS) as Ambiente[]).map((key) => {
                    const active = ambiente === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAmbiente(key)}
                        className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          active
                            ? 'bg-surface-container-lowest dark:bg-[#1d1b20] text-primary dark:text-inverse-primary shadow-xs'
                            : 'text-on-surface-variant dark:text-[#cbc4d2] hover:text-on-surface dark:hover:text-[#e6e0e9]'
                        }`}
                      >
                        {active && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary dark:bg-inverse-primary" />
                        )}
                        {AMBIENTE_LABELS[key]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Responsável (TECH_LEAD) */}
          {usuarioAtual.perfil === 'TECH_LEAD' && equipe.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant dark:text-[#cbc4d2] mb-1.5">
                Responsável
              </label>
              <select
                value={responsavelId}
                onChange={(e) => setResponsavelId(e.target.value)}
                className={inputClass}
              >
                {equipe.map((membro) => (
                  <option key={membro.id} value={membro.id}>
                    {membro.nome}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Links dinâmicos */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Link do GLPI (https://)
              </label>
              <input
                type="url"
                value={linkGlpi}
                onChange={(e) => setLinkGlpi(e.target.value)}
                placeholder="https://glpi.empresa.com.br/front/ticket.form.php?id=..."
                className={inputClass}
              />
            </div>

            {precisaArtia && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Link do Artia (https://)
                </label>
                <input
                  type="url"
                  value={linkArtia}
                  onChange={(e) => setLinkArtia(e.target.value)}
                  placeholder="https://app.artia.com/a/.../activities/..."
                  className={inputClass}
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Ao salvar com Link do Artia, o backend dispara a sincronização automática.
                </p>
              </div>
            )}

            {precisaCommit && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Link do Commit (https://){' '}
                  {status === 'CONCLUIDO' ? (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      * Obrigatório para Concluir
                    </span>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 font-normal">
                      (pode vincular depois)
                    </span>
                  )}
                </label>
                <input
                  type="url"
                  value={linkCommit}
                  onChange={(e) => setLinkCommit(e.target.value)}
                  placeholder="https://github.com/org/repo/commit/..."
                  className={`w-full px-3 py-2 rounded-lg border text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                    bloqueioCommitConcluido
                      ? 'border-rose-400 dark:border-rose-500 bg-rose-50/40 dark:bg-rose-950/30 focus:ring-rose-500/30'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-slate-900/10 dark:focus:ring-indigo-500/30'
                  }`}
                />
                {bloqueioCommitConcluido && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium">
                    Preencha o Link do Commit para liberar o status Concluído.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Indicadores de Sincronização Dupla para PAINEL */}
          {precisaSyncDupla && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Sincronização Dupla do Painel
                </span>
                {syncArtiaAtualizado && syncGlpiAtualizado ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Ambos os canais atualizados
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/15 px-2.5 py-0.5 rounded-full">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Atualização dupla pendente
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncArtiaAtualizado}
                    onChange={(e) => setSyncArtiaAtualizado(e.target.checked)}
                    className="h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    Artia atualizado após última mudança
                  </span>
                </label>
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncGlpiAtualizado}
                    onChange={(e) => setSyncGlpiAtualizado(e.target.checked)}
                    className="h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    GLPI atualizado após última mudança
                  </span>
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || bloqueioCommitConcluido}
              className="px-5 py-2 rounded-lg bg-primary hover:opacity-90 dark:bg-primary-container dark:hover:bg-primary disabled:opacity-50 text-on-primary text-xs font-semibold transition shadow-sm cursor-pointer"
            >
              {saving
                ? 'Salvando...'
                : isEditing
                ? 'Salvar Alterações'
                : 'Criar Atividade'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
