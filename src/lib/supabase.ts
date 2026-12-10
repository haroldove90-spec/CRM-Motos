/**
 * Cliente REST ligero para Supabase (PostgREST)
 * Compatible con llaves modernas sb_publishable_* y llaves JWT anon legacy.
 */

export interface SupabaseConfig {
  projectName?: string;
  projectId?: string;
  url: string;
  apiKey: string;
}

/**
 * Normaliza la URL base de Supabase eliminando /rest/v1 o barras finales
 * para evitar rutas duplicadas como /rest/v1/rest/v1/.
 */
export function normalizeSupabaseUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  return rawUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '')
    .replace(/\/+$/, '');
}

/**
 * Valida que la URL sea HTTPS válida de Supabase (o HTTP local para desarrollo).
 */
export function isValidSupabaseUrl(rawUrl: string): boolean {
  const normalized = normalizeSupabaseUrl(rawUrl);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

/**
 * Obtiene la configuración activa desde variables de entorno Vite o ajustes guardados.
 */
export function getEnvSupabaseConfig(): SupabaseConfig {
  const env = import.meta.env as Record<string, string | undefined>;
  const envUrl =
    env.VITE_SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    'https://pjhprgzbehjfxlkrujxm.supabase.co';
  const envKey =
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';
  const envProjectId = env.VITE_SUPABASE_PROJECT_ID || 'pjhprgzbehjfxlkrujxm';
  const envProjectName =
    env.VITE_SUPABASE_PROJECT_NAME || "motoflow@appdesignsoftware.com's Project";

  return {
    projectName: envProjectName,
    projectId: envProjectId,
    url: normalizeSupabaseUrl(envUrl),
    apiKey: envKey.trim(),
  };
}

function parseSupabaseError(rawText: string, status: number, fallback: string): string {
  if (!rawText) return fallback || `HTTP ${status}`;
  try {
    const parsed = JSON.parse(rawText);
    const main = parsed.message || parsed.error || parsed.details || rawText;
    return parsed.details && parsed.details !== main ? `${main} (${parsed.details})` : String(main);
  } catch {
    return rawText;
  }
}

/**
 * Construye los encabezados correctos para PostgREST.
 * Las llaves sb_publishable_* se envían en el header `apikey` sin forzar JWT Bearer inválido.
 */
export function buildSupabaseHeaders(
  apiKey: string,
  extraHeaders?: Record<string, string>
): Record<string, string> {
  const cleanKey = apiKey.trim();
  const headers: Record<string, string> = {
    apikey: cleanKey,
    'Content-Type': 'application/json',
    ...extraHeaders,
  };

  // Solo incluir Authorization: Bearer si es una llave JWT (eyJ...)
  if (cleanKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }

  return headers;
}

export function resolveSupabaseConfig(
  settingsUrl?: string,
  settingsKey?: string
): SupabaseConfig | null {
  const envCfg = getEnvSupabaseConfig();
  const url = normalizeSupabaseUrl(settingsUrl || envCfg.url);
  const apiKey = (settingsKey || envCfg.apiKey || '').trim();

  if (!url || !apiKey || !isValidSupabaseUrl(url)) {
    return null;
  }

  return {
    projectName: envCfg.projectName,
    projectId: envCfg.projectId,
    url,
    apiKey,
  };
}

export async function supabaseSelect<T = Record<string, unknown>>(
  config: SupabaseConfig,
  table: string,
  query = 'select=*'
): Promise<{ data: T[] | null; error: string | null; status: number }> {
  const safeTable = encodeURIComponent(table);
  const endpoint = `${config.url}/rest/v1/${safeTable}?${query}`;
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: buildSupabaseHeaders(config.apiKey),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      return {
        data: null,
        error: parseSupabaseError(errText, res.status, res.statusText),
        status: res.status,
      };
    }

    const data = (await res.json()) as T[];
    return { data, error: null, status: res.status };
  } catch (err: unknown) {
    return {
      data: null,
      error: err instanceof Error ? err.message : String(err),
      status: 0,
    };
  }
}

/**
 * Descarga todos los registros de una tabla superando el límite de 1,000 filas por petición de PostgREST
 * mediante paginación con cabeceras HTTP Range.
 */
export async function supabaseSelectAll<T = Record<string, unknown>>(
  config: SupabaseConfig,
  table: string,
  query = 'select=*',
  pageSize = 1000,
  maxPages = 20
): Promise<{ data: T[] | null; error: string | null; status: number }> {
  const safeTable = encodeURIComponent(table);
  const endpoint = `${config.url}/rest/v1/${safeTable}?${query}`;
  const allRows: T[] = [];

  try {
    for (let page = 0; page < maxPages; page++) {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: buildSupabaseHeaders(config.apiKey, {
          'Range-Unit': 'items',
          Range: `${from}-${to}`,
        }),
      });

      if (res.status === 416) {
        // Range Not Satisfiable significa que ya no hay más páginas
        break;
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        return {
          data: allRows.length > 0 ? allRows : null,
          error: parseSupabaseError(errText, res.status, res.statusText),
          status: res.status,
        };
      }

      const chunk = (await res.json()) as T[];
      if (!Array.isArray(chunk) || chunk.length === 0) break;
      allRows.push(...chunk);
      if (chunk.length < pageSize) break;
    }

    return { data: allRows, error: null, status: 200 };
  } catch (err: unknown) {
    return {
      data: allRows.length > 0 ? allRows : null,
      error: err instanceof Error ? err.message : String(err),
      status: 0,
    };
  }
}

export async function supabaseUpsert(
  config: SupabaseConfig,
  table: string,
  rows: Record<string, unknown> | Record<string, unknown>[],
  onConflict?: string
): Promise<{ ok: boolean; error: string | null; status: number }> {
  const payload = Array.isArray(rows) ? rows : [rows];
  if (payload.length === 0) return { ok: true, error: null, status: 200 };

  const safeTable = encodeURIComponent(table);
  const conflictParam = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
  const endpoint = `${config.url}/rest/v1/${safeTable}${conflictParam}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: buildSupabaseHeaders(config.apiKey, {
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      return {
        ok: false,
        error: parseSupabaseError(errText, res.status, res.statusText),
        status: res.status,
      };
    }

    return { ok: true, error: null, status: res.status };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      status: 0,
    };
  }
}

export async function supabaseDeleteWhere(
  config: SupabaseConfig,
  table: string,
  filterQuery: string
): Promise<{ ok: boolean; error: string | null; status: number }> {
  const safeTable = encodeURIComponent(table);
  const endpoint = `${config.url}/rest/v1/${safeTable}?${filterQuery}`;

  try {
    const res = await fetch(endpoint, {
      method: 'DELETE',
      headers: buildSupabaseHeaders(config.apiKey, {
        Prefer: 'return=minimal',
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      return {
        ok: false,
        error: parseSupabaseError(errText, res.status, res.statusText),
        status: res.status,
      };
    }

    return { ok: true, error: null, status: res.status };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      status: 0,
    };
  }
}

export async function supabaseDeleteById(
  config: SupabaseConfig,
  table: string,
  id: string
): Promise<{ ok: boolean; error: string | null; status: number }> {
  return supabaseDeleteWhere(config, table, `id=eq.${encodeURIComponent(id)}`);
}

export async function supabaseDeleteByIds(
  config: SupabaseConfig,
  table: string,
  ids: string[]
): Promise<{ ok: boolean; error: string | null; status: number }> {
  if (ids.length === 0) return { ok: true, error: null, status: 200 };
  // Procesar en lotes de 100 para no exceder la longitud de URL
  const chunkSize = 100;
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const encodedList = chunk.map((id) => `"${id.replace(/"/g, '\\"')}"`).join(',');
    const res = await supabaseDeleteWhere(config, table, `id=in.(${encodeURIComponent(encodedList)})`);
    if (!res.ok) return res;
  }
  return { ok: true, error: null, status: 200 };
}

export async function supabaseRpc<T = Record<string, unknown>>(
  config: SupabaseConfig,
  fnName: string,
  params: Record<string, unknown> = {}
): Promise<{ data: T | null; error: string | null; code?: string; status: number }> {
  const safeFn = encodeURIComponent(fnName);
  const endpoint = `${config.url}/rest/v1/rpc/${safeFn}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: buildSupabaseHeaders(config.apiKey),
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const rawText = await res.text().catch(() => res.statusText);
      let message = rawText || `HTTP ${res.status}`;
      let code: string | undefined;
      try {
        const parsed = JSON.parse(rawText);
        message = parsed.message || parsed.error || message;
        code = parsed.code;
      } catch {
        // keep raw text
      }
      return { data: null, error: message, code, status: res.status };
    }

    const text = await res.text();
    if (!text) return { data: null, error: null, status: res.status };
    const data = JSON.parse(text) as T;
    return { data, error: null, status: res.status };
  } catch (err: unknown) {
    return {
      data: null,
      error: err instanceof Error ? err.message : String(err),
      status: 0,
    };
  }
}

export async function testSupabaseEndpoint(
  config: SupabaseConfig
): Promise<{ success: boolean; tablesReady: boolean; message: string }> {
  try {
    // 1. Verificar conectividad contra la raíz PostgREST
    const rootRes = await fetch(`${config.url}/rest/v1/`, {
      method: 'GET',
      headers: buildSupabaseHeaders(config.apiKey),
    });

    if (rootRes.status === 401 || rootRes.status === 403) {
      return {
        success: false,
        tablesReady: false,
        message: 'La llave de API (Publishable / Anon Key) fue rechazada por Supabase. Verifica que sea correcta.',
      };
    }

    if (!rootRes.ok && rootRes.status !== 404) {
      return {
        success: false,
        tablesReady: false,
        message: `Supabase respondió con error ${rootRes.status}: ${rootRes.statusText}`,
      };
    }

    // 2. Verificar si el esquema SQL ya fue ejecutado consultando workshop_settings
    const checkTable = await supabaseSelect(config, 'workshop_settings', 'select=id,sample_data_cleared&limit=1');
    if (checkTable.error) {
      return {
        success: true,
        tablesReady: false,
        message:
          'Conexión con Supabase exitosa, pero aún falta ejecutar el script SQL en el SQL Editor de Supabase para crear las tablas.',
      };
    }

    return {
      success: true,
      tablesReady: true,
      message: `¡Conexión verificada con "${config.projectName || config.projectId}"! Tablas listas y sincronización activa.`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      tablesReady: false,
      message: `Error de red conectando a Supabase: ${msg}`,
    };
  }
}

export async function supabaseUpsertChunked(
  config: SupabaseConfig,
  table: string,
  rows: Record<string, unknown>[],
  onConflict?: string,
  chunkSize = 200
): Promise<{ ok: boolean; error: string | null; uploaded: number }> {
  if (rows.length === 0) return { ok: true, error: null, uploaded: 0 };
  let uploaded = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const res = await supabaseUpsert(config, table, chunk, onConflict);
    if (!res.ok) {
      return { ok: false, error: res.error, uploaded };
    }
    uploaded += chunk.length;
  }
  return { ok: true, error: null, uploaded };
}

export const SUPABASE_DATA_TABLES = [
  'service_orders',
  'motorcycles',
  'customers',
  'customer_visit_records',
  'inventory_movements',
  'inventory',
  'profeco_contracts',
  'expenses',
  'supplier_invoices',
  'suppliers',
  'payroll_records',
  'cash_cuts',
  'counter_sales',
  'brand_warranties',
  'customer_complaints',
  'brand_control_records',
  'notifications',
  'staff',
] as const;
