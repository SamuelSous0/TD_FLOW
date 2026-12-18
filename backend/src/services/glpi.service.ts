import { env } from '../config/env';
import { sanitizeString } from '../lib/sanitize';

export interface GlpiStatusResult {
  configurado: boolean;
  url?: string;
  conectado?: boolean;
  erro?: string;
}

export function getGlpiWebBaseUrl(): string | null {
  const raw = env.GLPI_WEB_URL.trim().replace(/\/+$/, '');
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? raw : null;
  } catch {
    return null;
  }
}

export function buildGlpiTicketUrl(
  ticketId: string,
  baseUrl?: string | null
): string | null {
  const cleanId = ticketId.trim();
  if (!/^\d{1,10}$/.test(cleanId)) return null;
  const base =
    baseUrl !== undefined
      ? baseUrl?.trim().replace(/\/+$/, '') || null
      : getGlpiWebBaseUrl();
  if (!base) return null;
  try {
    const parsed = new URL(base);
    if (parsed.protocol !== 'https:') return null;
    return `${base}/front/ticket.form.php?id=${cleanId}`;
  } catch {
    return null;
  }
}

export function extractGlpiTicketIdFromUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    const idParam = parsed.searchParams.get('id');
    return idParam && /^\d{1,10}$/.test(idParam) ? idParam : null;
  } catch {
    return null;
  }
}

/**
 * Integração com o ambiente de teste/produção do GLPI via REST API (apirest.php).
 * Credenciais (GLPI_APP_TOKEN e GLPI_USER_TOKEN) nunca saem do backend.
 */
export function getGlpiConfigStatus(): GlpiStatusResult {
  const configurado = Boolean(
    env.GLPI_API_URL && env.GLPI_APP_TOKEN && env.GLPI_USER_TOKEN
  );
  return {
    configurado,
    url: env.GLPI_API_URL || undefined,
  };
}

export async function verificarConexaoGlpi(): Promise<GlpiStatusResult> {
  if (!env.GLPI_API_URL || !env.GLPI_APP_TOKEN || !env.GLPI_USER_TOKEN) {
    return {
      configurado: false,
      erro: 'Credenciais do GLPI (GLPI_API_URL, GLPI_APP_TOKEN, GLPI_USER_TOKEN) não configuradas no .env.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.GLPI_SYNC_TIMEOUT_MS);

  try {
    const baseUrl = env.GLPI_API_URL.replace(/\/+$/, '');
    const initRes = await fetch(`${baseUrl}/initSession`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'App-Token': env.GLPI_APP_TOKEN,
        Authorization: `user_token ${env.GLPI_USER_TOKEN}`,
      },
    });

    if (!initRes.ok) {
      throw new Error(`GLPI initSession retornou HTTP ${initRes.status}`);
    }

    const payload = (await initRes.json()) as { session_token?: string };
    if (payload.session_token) {
      // Encerra sessão de teste imediatamente
      await fetch(`${baseUrl}/killSession`, {
        method: 'GET',
        headers: {
          'App-Token': env.GLPI_APP_TOKEN,
          'Session-Token': payload.session_token,
        },
      }).catch(() => {});
    }

    return {
      configurado: true,
      url: env.GLPI_API_URL,
      conectado: true,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Falha ao conectar ao GLPI';
    return {
      configurado: true,
      url: env.GLPI_API_URL,
      conectado: false,
      erro: sanitizeString(msg),
    };
  } finally {
    clearTimeout(timeout);
  }
}
