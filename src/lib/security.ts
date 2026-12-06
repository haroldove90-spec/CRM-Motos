import { ServiceOrder } from '../types/crm';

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
  // Fallback deterministic non-plaintext hash only if subtle crypto is unavailable in a non-secure context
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
