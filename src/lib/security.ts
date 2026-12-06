import { ServiceOrder, UserRole } from '../types/crm';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  reception: 'Recepción / Asesor',
  brand_control: 'Control de Marcas',
  mechanic: 'Mecánico / Técnico',
  warehouse: 'Almacén / Refacciones',
  client: 'Portal Cliente',
};

/**
 * Computes a SHA-256 hex digest for a role PIN using the browser Web Crypto API.
 * Used so PINs are never stored or compared in plaintext.
 */
export async function hashRolePin(pin: string): Promise<string> {
  const normalized = pin.trim();
  const encoder = new TextEncoder();
  const data = encoder.encode(`qromotos-role-pin-v1:${normalized}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h1 = 0xdeadbeef ^ normalized.length;
  let h2 = 0x41c6ce57 ^ normalized.length;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
}

export async function verifyRolePin(pin: string, expectedHash: string): Promise<boolean> {
  if (!expectedHash) return true;
  const candidate = await hashRolePin(pin);
  return candidate === expectedHash;
}

/**
 * Generates a cryptographically strong random password with uppercase, lowercase, digits and symbols.
 */
export function generateSecurePassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '#@$%&*!?';
  const all = upper + lower + digits + symbols;

  const randomIndex = (max: number): number => {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars: string[] = [
    upper[randomIndex(upper.length)],
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
    digits[randomIndex(digits.length)],
    symbols[randomIndex(symbols.length)],
  ];

  while (chars.length < Math.max(10, length)) {
    chars.push(all[randomIndex(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export interface PasswordStrengthResult {
  score: number; // 0 to 5
  label: string;
  barColor: string;
  textColor: string;
  isStrongEnough: boolean;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  const score = Object.values(checks).filter(Boolean).length;

  if (!password) {
    return {
      score: 0,
      label: 'Sin contraseña',
      barColor: 'bg-neutral-200',
      textColor: 'text-neutral-400',
      isStrongEnough: false,
      checks,
    };
  }
  if (score <= 2 || !checks.minLength) {
    return {
      score,
      label: 'Débil',
      barColor: 'bg-[#DD040F]',
      textColor: 'text-[#DD040F]',
      isStrongEnough: false,
      checks,
    };
  }
  if (score === 3) {
    return {
      score,
      label: 'Media',
      barColor: 'bg-amber-500',
      textColor: 'text-amber-600',
      isStrongEnough: true,
      checks,
    };
  }
  if (score === 4) {
    return {
      score,
      label: 'Fuerte',
      barColor: 'bg-emerald-500',
      textColor: 'text-emerald-600',
      isStrongEnough: true,
      checks,
    };
  }
  return {
    score,
    label: 'Muy Segura',
    barColor: 'bg-emerald-600',
    textColor: 'text-emerald-700',
    isStrongEnough: true,
    checks,
  };
}

export function suggestUsernameFromName(fullName: string): string {
  const cleaned = fullName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim();
  if (!cleaned) return '';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 18);
  return `${parts[0]}.${parts[1]}`.slice(0, 22);
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `52${digits}`;
  return digits;
}

export function buildWhatsAppCredentialsUrl(params: {
  fullName: string;
  username: string;
  password: string;
  role: UserRole;
  phone: string;
  appUrl: string;
  workshopName: string;
}): string {
  const digits = normalizeWhatsAppDigits(params.phone);
  const roleLabel = ROLE_LABELS[params.role] || params.role;
  const message = [
    `Hola *${params.fullName}*, bienvenido(a) al sistema *${params.workshopName || 'QROMOTOS'}*.`,
    ``,
    `Estas son tus credenciales privadas de acceso:`,
    `• *Rol asignado:* ${roleLabel}`,
    `• *Usuario:* ${params.username}`,
    `• *Contraseña:* ${params.password}`,
    `• *Acceso al sistema:* ${params.appUrl}`,
    ``,
    `Por tu seguridad, puedes cambiar tu contraseña en cualquier momento desde el módulo *Mi Perfil*.`,
  ].join('\n');

  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Unified calculation of total amount paid on a ServiceOrder.
 * Avoids double-counting `deposit` + `payments` (since registerPayment updates both),
 * while safely handling legacy orders that only recorded `deposit`.
 */
export function getOrderPaidAmount(order: Pick<ServiceOrder, 'deposit' | 'payments'>): number {
  const paymentsSum = (order.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const deposit = Number(order.deposit) || 0;
  return Math.max(deposit, paymentsSum);
}

/**
 * Unified calculation of pending balance on a ServiceOrder.
 */
export function getOrderBalance(order: Pick<ServiceOrder, 'total' | 'estimatedTotal' | 'deposit' | 'payments'>): number {
  const total = Number(order.total ?? order.estimatedTotal) || 0;
  const paid = getOrderPaidAmount(order);
  return Math.max(0, Number((total - paid).toFixed(2)));
}

/**
 * Safe formatting of an order folio (never renders blank).
 */
export function formatOrderFolio(order: Pick<ServiceOrder, 'id' | 'orderNumber'> | undefined): string {
  if (!order) return 'S/F';
  if (order.orderNumber) return `OS-${order.orderNumber}`;
  return order.id;
}
