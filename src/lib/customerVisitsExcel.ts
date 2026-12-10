import * as XLSX from 'xlsx';
import { CustomerVisitRecord } from '../types/crm';

export interface ParsedVisitRow {
  branch: string;
  customerName: string;
  phone: string;
  brand: string;
  model: string;
  kms: string;
  visitDate: string;
  folio: string;
  notes?: string;
  cleanedFlags: string[];
}

export interface ParseVisitsResult {
  rows: ParsedVisitRow[];
  detectedBranches: string[];
  skippedGarbageRows: number;
  cleanedBrandsCount: number;
  cleanedDatesCount: number;
  cleanedPhonesCount: number;
}

const MISSING_MARKERS = new Set([
  '',
  'NO RECABADO',
  'SIN INFORMACION',
  'SIN INFORMACIÓN',
  'SIN DATOS',
  'INCOMPLETO',
  'ILEGIBLE',
  'I L E G I B L E',
  'I L E GI B L E',
  'N/A',
  'NA',
  '.--',
  '-',
]);

function normalizeTextEncodingArtifacts(raw: string): string {
  let s = raw.replace(/\uFEFF/g, '').replace(/\s+/g, ' ').trim();
  // Corrige carácter „ usado en lugar de Ñ en exportaciones antiguas de Excel/DOS (ej. GUDI„O -> GUDIÑO)
  s = s.replace(/([A-ZÁÉÍÓÚ])„([A-ZÁÉÍÓÚ])/g, '$1Ñ$2');
  s = s.replace(/([a-záéíóú])„([a-záéíóú])/g, '$1ñ$2');
  // Corrige símbolo extraño É pegado al final de cilindrada (ej. NITROX 300É -> NITROX 300)
  s = s.replace(/(\d)É\b/g, '$1');
  // Corrige llave accidental en apellidos (ej. A{VAREZ -> ALVAREZ)
  s = s.replace(/A\{VAREZ/gi, 'ALVAREZ');
  return s.trim();
}

export function normalizeBranchName(raw: string, fallback = 'LA LUZ'): string {
  const clean = normalizeTextEncodingArtifacts(raw).toUpperCase().replace(/_/g, ' ');
  if (!clean) return fallback;
  if (clean.includes('CONSTITUYENTES')) return 'CONSTITUYENTES';
  if (clean.includes('LA LUZ') || clean === 'LUZ') return 'LA LUZ';
  return clean;
}

export function detectBranchFromFileName(fileName: string): string {
  const upper = fileName.toUpperCase();
  if (upper.includes('CONSTITUYENTES')) return 'CONSTITUYENTES';
  if (upper.includes('LA_LUZ') || upper.includes('LA LUZ') || upper.includes('LALUZ')) return 'LA LUZ';
  return 'LA LUZ';
}

export function normalizeBrand(raw: string): { value: string; changed: boolean } {
  const clean = normalizeTextEncodingArtifacts(raw).toUpperCase();
  if (!clean || MISSING_MARKERS.has(clean)) {
    return { value: '', changed: clean !== '' };
  }
  const compact = clean.replace(/\s+/g, '');

  const exactMap: Record<string, string> = {
    VENTO: 'VENTO',
    VRNTO: 'VENTO',
    NENTO: 'VENTO',
    VENTRO: 'VENTO',
    VENYO: 'VENTO',
    VEMTO: 'VENTO',
    VNTO: 'VENTO',
    NNTO: 'VENTO',
    VEENTO: 'VENTO',
    NVENTO: 'VENTO',
    VENRO: 'VENTO',
    VENTOT: 'VENTO',
    VENTOGTS: 'VENTO',
    VELOCI: 'VELOCI',
    VELICI: 'VELOCI',
    VELOCE: 'VELOCI',
    DINAMO: 'DINAMO',
    DIMON: 'DINAMO',
    ITALIKA: 'ITALIKA',
    MB: 'MB',
    BDS: 'BDS',
    CARABELA: 'CARABELA',
    CARABEL: 'CARABELA',
    BENELLI: 'BENELLI',
    BENELL: 'BENELLI',
    HONDA: 'HONDA',
    YAMAHA: 'YAMAHA',
    BAJAJ: 'BAJAJ',
    BEJEJ: 'BAJAJ',
    SUZUKI: 'SUZUKI',
    SCZUTX: 'SUZUKI',
    SCZETX: 'SUZUKI',
    SCZEKI: 'SUZUKI',
    PISTON: 'PISTON',
    RISTEN: 'PISTON',
    KEEWAY: 'KEEWAY',
    HEEMAX: 'KEEWAY',
    PULSAR: 'BAJAJ',
    BETA: 'BETA',
    EVOBIKE: 'EVOBIKE',
    ISLO: 'ISLO',
  };

  if (exactMap[compact]) {
    const mapped = exactMap[compact];
    return { value: mapped, changed: mapped !== clean };
  }

  return { value: clean, changed: clean !== raw.trim() };
}

export function normalizePhone(raw: string): { phone: string; extraPhoneNote?: string; changed: boolean } {
  const original = raw.trim();
  const upper = normalizeTextEncodingArtifacts(original).toUpperCase();
  if (!upper || MISSING_MARKERS.has(upper)) {
    return { phone: '', changed: original !== '' };
  }

  // Si viene notación científica de Excel (ej. 4.42283E+11)
  if (/^\d+(\.\d+)?E\+\d+$/i.test(upper)) {
    const num = Number(upper);
    if (Number.isFinite(num) && num > 0 && num < 1e15) {
      const str = Math.round(num).toString();
      return { phone: str.slice(0, 12), changed: true };
    }
    return { phone: original, changed: false };
  }

  // Limpiar prefijos basura como "0.   4425018350"
  const cleanedRaw = upper.replace(/^0+\.\s*/, '').trim();

  // Detectar si hay dos teléfonos separados por "/" o muchos espacios
  const splitBySlash = cleanedRaw.split('/').map((s) => s.trim()).filter(Boolean);
  if (splitBySlash.length === 2 && splitBySlash[0].replace(/\D/g, '').length >= 9 && splitBySlash[1].replace(/\D/g, '').length >= 9) {
    const p1 = splitBySlash[0].replace(/\D/g, '');
    const p2 = splitBySlash[1].replace(/\D/g, '');
    return { phone: p1, extraPhoneNote: `Tel. alterno: ${p2}`, changed: true };
  }

  // Dos teléfonos separados por 2+ espacios (ej. "4425026067   4463769634")
  const multiSpace = cleanedRaw.match(/^(\d{9,11})\s{2,}(\d{9,11})$/);
  if (multiSpace) {
    return { phone: multiSpace[1], extraPhoneNote: `Tel. alterno: ${multiSpace[2]}`, changed: true };
  }

  // Mantener formato internacional (+1) si viene explícito
  if (cleanedRaw.startsWith('(+1)') || cleanedRaw.startsWith('+1')) {
    const digits = cleanedRaw.replace(/\D/g, '');
    return { phone: `+${digits}`, changed: `+${digits}` !== original };
  }

  // Teléfono normal con espacios o diagonales como "442/864/8665" o "442 660 2944"
  const digits = cleanedRaw.replace(/\D/g, '');
  if (digits.length >= 8 && digits.length <= 13) {
    return { phone: digits, changed: digits !== original };
  }

  return { phone: cleanedRaw, changed: cleanedRaw !== original };
}

export function normalizeVisitDate(raw: string): { value: string; changed: boolean } {
  const original = raw.trim();
  const upper = normalizeTextEncodingArtifacts(original).toUpperCase();
  if (!upper || MISSING_MARKERS.has(upper)) {
    return { value: '', changed: original !== '' };
  }

  // Si Excel devolvió número serial de fecha (ej. 45768)
  if (/^\d{5}$/.test(upper)) {
    const serial = Number(upper);
    if (serial > 35000 && serial < 60000) {
      const utcDays = Math.floor(serial - 25569);
      const dt = new Date(utcDays * 86400 * 1000);
      const dd = String(dt.getUTCDate()).padStart(2, '0');
      const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const yyyy = dt.getUTCFullYear();
      return { value: `${dd}/${mm}/${yyyy}`, changed: true };
    }
  }

  let s = upper
    .replace(/\/+/g, '/') // 09/07//25 -> 09/07/25
    .replace(/[A-Z]+$/g, '') // 25/07/2026A -> 25/07/2026
    .replace(/\/+$/g, '') // 05/11/25/ -> 05/11/25
    .trim();

  // Casos sin barra entre día y mes: 0704/2026 -> 07/04/2026
  const ddmmyyyyNoSlash = s.match(/^(\d{2})(\d{2})\/(\d{4})$/);
  if (ddmmyyyyNoSlash) {
    return { value: `${ddmmyyyyNoSlash[1]}/${ddmmyyyyNoSlash[2]}/${ddmmyyyyNoSlash[3]}`, changed: true };
  }

  // Casos sin barra entre mes y año: 18/072026 -> 18/07/2026
  const ddMmyyyy = s.match(/^(\d{2})\/(\d{2})(\d{4})$/);
  if (ddMmyyyy) {
    return { value: `${ddMmyyyy[1]}/${ddMmyyyy[2]}/${ddMmyyyy[3]}`, changed: true };
  }

  // Formato con barras d/m/y
  const parts = s.split('/');
  if (parts.length === 3) {
    let [dd, mm, yy] = parts.map((p) => p.replace(/\D/g, ''));
    if (dd.length === 3 && dd.endsWith('0')) dd = dd.slice(0, 2); // 140/01/2026 -> 14/01/2026
    if (yy.length === 2) yy = `20${yy}`; // 25 -> 2025
    else if (yy.length === 3 && yy.startsWith('0')) yy = `2${yy}`; // 026 -> 2026
    else if (yy.length === 3 && yy.startsWith('2')) yy = `20${yy.slice(1)}`; // 206 o 226 -> 2026
    else if (yy.length === 5 && yy.startsWith('0')) yy = yy.slice(1); // 02026 -> 2026

    if (dd && mm && yy.length === 4) {
      const formatted = `${dd.padStart(2, '0')}/${mm.padStart(2, '0')}/${yy}`;
      return { value: formatted, changed: formatted !== original };
    }
  }

  return { value: s, changed: s !== original };
}

export function buildVisitFingerprint(v: {
  branch: string;
  customerName: string;
  phone: string;
  visitDate: string;
  folio: string;
  brand: string;
  model: string;
}): string {
  const b = normalizeBranchName(v.branch);
  const f = (v.folio || '').trim().toUpperCase().replace(/\s+/g, '');
  const d = (v.visitDate || '').trim().toUpperCase();
  const p = (v.phone || '').replace(/\D/g, '').slice(-10);
  const n = (v.customerName || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const m = `${(v.brand || '').trim().toUpperCase()}|${(v.model || '').trim().toUpperCase()}`;
  return `${b}::${f}::${d}::${p || n}::${m}`;
}

function isGarbageRow(name: string, phone: string, brand: string, model: string, folio: string): boolean {
  const all = `${name} ${phone} ${brand} ${model} ${folio}`.replace(/\s+/g, '');
  if (!all) return true;
  // Detecta filas separadoras como "1 9 2 6, 1 9 2 6É.., 1 9 2 6"
  if (/^(1926|2025|2026|[.\sÉ,])+$/.test(all)) return true;
  // Si no tiene nombre ni teléfono ni marca ni folio real
  if (!name && !phone && !brand && !folio) return true;
  return false;
}

function normalizeHeaderKey(h: string): string {
  return h
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  for (let i = 0; i < headers.length; i++) {
    const h = normalizeHeaderKey(headers[i] || '');
    if (aliases.includes(h)) return i;
  }
  return -1;
}

/**
 * Parsea un archivo Excel (.xlsx / .xls) o CSV (.csv) respetando tanto la estructura
 * de LA_LUZ (NOMBRE, TELEFONO, MARCA, MODELO, KMS, FECHA, FOLIO) como CONSTITUYENTES
 * (ROBER, TELEFONO, MARCA, MODELO, KMS, FECHA, FOLIO) y archivos exportados con SUCURSAL.
 */
export async function parseCustomerVisitsFile(
  file: File,
  options: {
    defaultBranch?: string;
    autoClean?: boolean;
  } = {}
): Promise<ParseVisitsResult> {
  const autoClean = options.autoClean ?? true;
  const fallbackBranch = normalizeBranchName(
    options.defaultBranch || detectBranchFromFileName(file.name)
  );

  const buffer = await file.arrayBuffer();
  const isCsv = file.name.toLowerCase().endsWith('.csv');

  let workbook: XLSX.WorkBook;
  if (isCsv) {
    // Decodificación inteligente para CSV con acentos en español y saltos de línea \r antiguos
    let text = new TextDecoder('utf-8').decode(buffer);
    if (text.includes('\uFFFD')) {
      text = new TextDecoder('windows-1252').decode(buffer);
    }
    // Normalizar CR-only (\r) a \n para que SheetJS lea todas las filas correctamente
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    workbook = XLSX.read(text, { type: 'string', raw: true });
  } else {
    workbook = XLSX.read(buffer, { type: 'array', raw: false });
  }

  const rows: ParsedVisitRow[] = [];
  const detectedBranchesSet = new Set<string>();
  let skippedGarbageRows = 0;
  let cleanedBrandsCount = 0;
  let cleanedDatesCount = 0;
  let cleanedPhonesCount = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });

    if (!matrix || matrix.length < 2) continue;

    // Detectar fila de encabezados (generalmente fila 0, pero buscamos en las primeras 5)
    let headerRowIdx = 0;
    for (let r = 0; r < Math.min(5, matrix.length); r++) {
      const cells = (matrix[r] || []).map((c) => normalizeHeaderKey(String(c ?? '')));
      if (
        cells.some((c) => ['NOMBRE', 'ROBER', 'CLIENTE', 'TELEFONO', 'MARCA', 'FOLIO'].includes(c))
      ) {
        headerRowIdx = r;
        break;
      }
    }

    const headers = (matrix[headerRowIdx] || []).map((c) => String(c ?? ''));
    const idxBranch = findColumnIndex(headers, ['SUCURSAL', 'SEDE', 'BRANCH']);
    let idxName = findColumnIndex(headers, ['NOMBRE', 'ROBER', 'CLIENTE', 'NOMBRE COMPLETO', 'NOMBRE DEL CLIENTE']);
    let idxPhone = findColumnIndex(headers, ['TELEFONO', 'TEL', 'CELULAR', 'WHATSAPP', 'NUMERO']);
    let idxBrand = findColumnIndex(headers, ['MARCA']);
    let idxModel = findColumnIndex(headers, ['MODELO', 'MOTO']);
    let idxKms = findColumnIndex(headers, ['KMS', 'KM', 'KILOMETRAJE']);
    let idxDate = findColumnIndex(headers, ['FECHA', 'FECHA DE INGRESO', 'FECHA SERVICIO']);
    let idxFolio = findColumnIndex(headers, ['FOLIO', 'NO. FOLIO', 'NO FOLIO', 'ORDEN', 'OS']);
    const idxNotes = findColumnIndex(headers, ['NOTAS', 'OBSERVACIONES', 'COMENTARIOS']);

    // Respaldo posicional si la hoja no tiene encabezados estándar
    if (idxName === -1 && idxPhone === -1 && idxBrand === -1) {
      idxName = 0;
      idxPhone = 1;
      idxBrand = 2;
      idxModel = 3;
      idxKms = 4;
      idxDate = 5;
      idxFolio = 6;
    }

    const sheetBranch =
      !isCsv && workbook.SheetNames.length > 1
        ? normalizeBranchName(sheetName, fallbackBranch)
        : !isCsv && (sheetName.toUpperCase().includes('LUZ') || sheetName.toUpperCase().includes('CONSTITUYENTES'))
        ? normalizeBranchName(sheetName, fallbackBranch)
        : fallbackBranch;

    const usedIndices = new Set(
      [idxBranch, idxName, idxPhone, idxBrand, idxModel, idxKms, idxDate, idxFolio, idxNotes].filter(
        (i) => i >= 0
      )
    );

    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const cols = matrix[r] || [];
      const getVal = (idx: number) => (idx >= 0 ? String(cols[idx] ?? '').trim() : '');

      const rawBranch = getVal(idxBranch);
      const rawName = getVal(idxName);
      const rawPhone = getVal(idxPhone);
      const rawBrand = getVal(idxBrand);
      const rawModel = getVal(idxModel);
      const rawKms = getVal(idxKms);
      const rawDate = getVal(idxDate);
      const rawFolio = getVal(idxFolio);
      const rawNotes = getVal(idxNotes);

      if (isGarbageRow(rawName, rawPhone, rawBrand, rawModel, rawFolio)) {
        // Solo contar como descartada si la fila tenía algún texto (no filas totalmente en blanco)
        const hasAnyText = cols.some((c) => String(c ?? '').trim().length > 0);
        if (hasAnyText) skippedGarbageRows++;
        continue;
      }

      const branch = rawBranch ? normalizeBranchName(rawBranch, sheetBranch) : sheetBranch;
      detectedBranchesSet.add(branch);

      const cleanedFlags: string[] = [];

      const customerName = autoClean
        ? normalizeTextEncodingArtifacts(rawName)
        : rawName;

      const phoneRes = autoClean
        ? normalizePhone(rawPhone)
        : { phone: rawPhone, extraPhoneNote: undefined, changed: false };
      if (phoneRes.changed) {
        cleanedPhonesCount++;
        cleanedFlags.push('tel');
      }

      const brandRes = autoClean
        ? normalizeBrand(rawBrand)
        : { value: rawBrand.toUpperCase(), changed: false };
      if (brandRes.changed) {
        cleanedBrandsCount++;
        cleanedFlags.push('marca');
      }

      const model = autoClean
        ? normalizeTextEncodingArtifacts(rawModel)
        : rawModel;

      const kms = rawKms.replace(/\s+/g, ' ').trim();

      const dateRes = autoClean
        ? normalizeVisitDate(rawDate)
        : { value: rawDate, changed: false };
      if (dateRes.changed) {
        cleanedDatesCount++;
        cleanedFlags.push('fecha');
      }

      let folio = normalizeTextEncodingArtifacts(rawFolio).toUpperCase();
      if (folio === 'DIN FOLIO') folio = 'SIN FOLIO';

      // Capturar notas en columnas extra (como la columna 8 "EN LA MISMA NOTA MENCIONA...")
      const extraParts: string[] = [];
      if (rawNotes) extraParts.push(normalizeTextEncodingArtifacts(rawNotes));
      if (phoneRes.extraPhoneNote) extraParts.push(phoneRes.extraPhoneNote);
      for (let cIdx = 0; cIdx < cols.length; cIdx++) {
        if (usedIndices.has(cIdx)) continue;
        const val = normalizeTextEncodingArtifacts(String(cols[cIdx] ?? ''));
        if (val && val !== folio && val !== brandRes.value && val !== dateRes.value && val.length > 2) {
          extraParts.push(val);
        }
      }

      rows.push({
        branch,
        customerName: customerName || 'SIN NOMBRE',
        phone: phoneRes.phone,
        brand: brandRes.value,
        model,
        kms,
        visitDate: dateRes.value,
        folio,
        notes: extraParts.length > 0 ? extraParts.join(' | ') : undefined,
        cleanedFlags,
      });
    }
  }

  return {
    rows,
    detectedBranches: Array.from(detectedBranchesSet),
    skippedGarbageRows,
    cleanedBrandsCount,
    cleanedDatesCount,
    cleanedPhonesCount,
  };
}

/**
 * Exporta la base de datos histórica a Excel (.xlsx).
 * - mode = 'by_branch': Crea una hoja por sucursal (LA LUZ, CONSTITUYENTES, etc.) con las 7 columnas exactas + NOTAS.
 * - mode = 'single_sheet': Exporta los registros filtrados en una sola hoja incluyendo SUCURSAL.
 */
export function exportCustomerVisitsToExcel(
  records: CustomerVisitRecord[],
  mode: 'by_branch' | 'single_sheet' = 'by_branch',
  filePrefix = 'QROMOTOS_Base_Clientes'
) {
  const wb = XLSX.utils.book_new();
  const today = new Date().toISOString().split('T')[0];

  if (mode === 'by_branch') {
    const grouped = new Map<string, CustomerVisitRecord[]>();
    for (const rec of records) {
      const key = (rec.branch || 'GENERAL').trim().toUpperCase();
      const arr = grouped.get(key) || [];
      arr.push(rec);
      grouped.set(key, arr);
    }

    if (grouped.size === 0) {
      grouped.set('LA LUZ', []);
      grouped.set('CONSTITUYENTES', []);
    }

    for (const [branchName, list] of grouped.entries()) {
      const sheetData = list.map((r) => ({
        NOMBRE: r.customerName || '',
        TELEFONO: r.phone || '',
        MARCA: r.brand || '',
        MODELO: r.model || '',
        KMS: r.kms || '',
        FECHA: r.visitDate || '',
        FOLIO: r.folio || '',
        NOTAS: r.notes || '',
      }));

      const ws = XLSX.utils.json_to_sheet(
        sheetData.length > 0
          ? sheetData
          : [{ NOMBRE: '', TELEFONO: '', MARCA: '', MODELO: '', KMS: '', FECHA: '', FOLIO: '', NOTAS: '' }]
      );
      ws['!cols'] = [
        { wch: 32 },
        { wch: 16 },
        { wch: 14 },
        { wch: 22 },
        { wch: 10 },
        { wch: 14 },
        { wch: 14 },
        { wch: 34 },
      ];
      const safeSheetName = branchName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'SUCURSAL';
      XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
    }

    XLSX.writeFile(wb, `${filePrefix}_Sucursales_${today}.xlsx`);
    return;
  }

  const sheetData = records.map((r) => ({
    SUCURSAL: r.branch || '',
    NOMBRE: r.customerName || '',
    TELEFONO: r.phone || '',
    MARCA: r.brand || '',
    MODELO: r.model || '',
    KMS: r.kms || '',
    FECHA: r.visitDate || '',
    FOLIO: r.folio || '',
    NOTAS: r.notes || '',
  }));

  const ws = XLSX.utils.json_to_sheet(
    sheetData.length > 0
      ? sheetData
      : [{ SUCURSAL: '', NOMBRE: '', TELEFONO: '', MARCA: '', MODELO: '', KMS: '', FECHA: '', FOLIO: '', NOTAS: '' }]
  );
  ws['!cols'] = [
    { wch: 18 },
    { wch: 32 },
    { wch: 16 },
    { wch: 14 },
    { wch: 22 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'BASE_CLIENTES');
  XLSX.writeFile(wb, `${filePrefix}_${today}.xlsx`);
}

export function downloadCustomerVisitsTemplate() {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      NOMBRE: 'VICTOR HUGO SANDOVAL',
      TELEFONO: '5639812013',
      MARCA: 'VENTO',
      MODELO: 'COUGAR 250',
      KMS: '260',
      FECHA: '21/04/2025',
      FOLIO: '1950',
      NOTAS: '',
    },
  ];
  const ws1 = XLSX.utils.json_to_sheet(sampleRows);
  const ws2 = XLSX.utils.json_to_sheet(sampleRows);
  ws1['!cols'] = [{ wch: 30 }, { wch: 15 }, { wch: 14 }, { wch: 20 }, { wch: 10 }, { wch: 14 }, { wch: 14 }, { wch: 28 }];
  ws2['!cols'] = ws1['!cols'];
  XLSX.utils.book_append_sheet(wb, ws1, 'LA LUZ');
  XLSX.utils.book_append_sheet(wb, ws2, 'CONSTITUYENTES');
  XLSX.writeFile(wb, 'Plantilla_Base_Clientes_QROMOTOS.xlsx');
}
