import React from 'react';
import { AppNotification, NotificationCategory } from '../types/crm';
import { useCRM } from '../context/CRMContext';
import { ROLE_LABELS } from '../lib/security';
import {
  Bell,
  Wrench,
  Package,
  PackageCheck,
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  Tag,
  MessageSquare,
  X,
  ArrowUpRight,
  Check,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface FloatingNotificationsProps {
  onNavigate: (notification: AppNotification) => void;
}

const CATEGORY_ICON: Record<NotificationCategory, React.ElementType> = {
  orden_asignada: Wrench,
  solicitud_refaccion: Package,
  refaccion_surtida: PackageCheck,
  hallazgo_adicional: AlertTriangle,
  listo_entrega: CheckCircle2,
  aprobacion_cliente: CheckCircle2,
  queja_cliente: HeartHandshake,
  garantia_marca: Tag,
  stock_bajo: AlertTriangle,
  mensaje_interno: MessageSquare,
  sistema: Bell,
};

function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Ahora';
  }
}

export const FloatingNotifications: React.FC<FloatingNotificationsProps> = ({ onNavigate }) => {
  const {
    floatingNotifications,
    dismissFloatingNotification,
    markNotificationRead,
    notificationSoundEnabled,
    setNotificationSoundEnabled,
  } = useCRM();

  if (!floatingNotifications.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-16 right-3 sm:right-5 z-50 w-[calc(100vw-1.5rem)] max-w-sm flex flex-col gap-2.5 pointer-events-none"
    >
      {floatingNotifications.map((notif) => {
        const Icon = CATEGORY_ICON[notif.category] || Bell;
        const isUrgent = notif.priority === 'urgente';
        const isHigh = notif.priority === 'alta';

        const accentBar = isUrgent
          ? 'bg-[#DD040F]'
          : isHigh
          ? 'bg-amber-500'
          : 'bg-[#010101]';

        const iconBg = isUrgent
          ? 'bg-[#DD040F] text-white'
          : isHigh
          ? 'bg-amber-500 text-white'
          : 'bg-[#010101] text-white';

        const senderRoleLabel =
          notif.senderRole === 'system'
            ? 'Sistema'
            : ROLE_LABELS[notif.senderRole] || notif.senderRole;

        const isPreview = notif.id.startsWith('preview-');

        return (
          <div
            key={notif.id}
            className={`pointer-events-auto relative bg-white rounded-2xl shadow-2xl border overflow-hidden transition-all animate-in fade-in slide-in-from-right-4 duration-200 ${
              isUrgent ? 'border-[#DD040F]/60 ring-2 ring-[#DD040F]/20' : 'border-neutral-200'
            }`}
          >
            {/* Priority accent bar */}
            <div className={`absolute inset-y-0 left-0 w-1.5 ${accentBar}`} />

            <div className="pl-4 pr-3 py-3">
              {/* Top row: category icon + meta + close */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                          isUrgent
                            ? 'bg-red-100 text-[#DD040F]'
                            : isHigh
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        {isUrgent ? 'Urgente' : isHigh ? 'Prioritaria' : 'Aviso'}
                      </span>
                      <span className="text-[10px] font-semibold text-neutral-500 truncate">
                        {senderRoleLabel} • {formatTimeShort(notif.createdAt)}
                      </span>
                    </div>
                    <h4 className="text-xs font-extrabold text-[#010101] leading-snug mt-1">
                      {notif.title}
                    </h4>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => dismissFloatingNotification(notif.id)}
                  title="Cerrar ventana flotante"
                  className="p-1 rounded-lg text-neutral-400 hover:text-[#010101] hover:bg-neutral-100 transition cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Message */}
              <p className="text-[11px] text-neutral-600 leading-relaxed mt-1.5 pl-[42px] line-clamp-3">
                {notif.message}
              </p>

              {/* Footer actions */}
              <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-neutral-100 pl-[42px]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPreview) markNotificationRead(notif.id, true);
                      dismissFloatingNotification(notif.id);
                      onNavigate(notif);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#010101] hover:bg-[#DD040F] text-white text-[11px] font-bold transition cursor-pointer"
                  >
                    <span>Abrir</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>

                  {!isPreview && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(notif.id, true)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[11px] font-semibold transition cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Leída</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setNotificationSoundEnabled(!notificationSoundEnabled)}
                  title={notificationSoundEnabled ? 'Silenciar sonido beep' : 'Activar sonido beep'}
                  className="p-1 rounded-lg text-neutral-400 hover:text-[#010101] hover:bg-neutral-100 transition cursor-pointer"
                >
                  {notificationSoundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-neutral-400" />
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
