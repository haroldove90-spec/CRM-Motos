import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { SupabaseConfig } from './supabase';
import { AppNotification } from '../types/crm';
import { rowToNotification } from './supabaseMappers';

export interface NotificationRealtimeCallbacks {
  onInsert: (notification: AppNotification) => void;
  onUpdate: (notification: AppNotification) => void;
  onDelete: (id: string) => void;
  onStatusChange?: (status: 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED') => void;
}

/**
 * Suscripción real por WebSocket a `public.notifications` usando Supabase Realtime.
 * Maneja reconexión automática y limpieza limpia al desmontar o cerrar sesión.
 */
export function subscribeToNotificationsRealtime(
  config: SupabaseConfig,
  callbacks: NotificationRealtimeCallbacks
): () => void {
  let client: SupabaseClient | null = null;
  let channel: RealtimeChannel | null = null;
  let disposed = false;

  try {
    client = createClient(config.url, config.apiKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });

    channel = client
      .channel(`qromotos-notifications-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          if (disposed || !payload.new) return;
          callbacks.onInsert(rowToNotification(payload.new as Record<string, any>));
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications' },
        (payload) => {
          if (disposed || !payload.new) return;
          callbacks.onUpdate(rowToNotification(payload.new as Record<string, any>));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'notifications' },
        (payload) => {
          if (disposed) return;
          const oldId = (payload.old as Record<string, any> | null)?.id;
          if (oldId) callbacks.onDelete(String(oldId));
        }
      )
      .subscribe((status) => {
        if (disposed) return;
        if (
          status === 'SUBSCRIBED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          callbacks.onStatusChange?.(status);
        }
      });
  } catch (err) {
    console.warn('No se pudo abrir canal Realtime de notificaciones:', err);
    callbacks.onStatusChange?.('CHANNEL_ERROR');
  }

  return () => {
    disposed = true;
    try {
      if (client && channel) {
        void client.removeChannel(channel);
      }
    } catch {
      // ignore teardown errors
    }
  };
}
