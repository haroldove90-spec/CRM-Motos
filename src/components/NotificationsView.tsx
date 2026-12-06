import React, { useState, useMemo } from 'react';
import {
  AppNotification,
  NotificationCategory,
  NotificationPriority,
  UserRole,
} from '../types/crm';
import { useCRM } from '../context/CRMContext';
import { ROLE_LABELS } from '../lib/security';
import {
  Bell,
  Volume2,
  VolumeX,
  CheckCheck,
  Trash2,
  Send,
  Search,
  Wrench,
  Package,
  PackageCheck,
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  Tag,
  MessageSquare,
  ArrowUpRight,
  Radio,
  MailOpen,
  Mail,
  BellRing,
  Globe,
  Inbox,
} from 'lucide-react';

interface NotificationsViewProps {
  onNavigate: (notification: AppNotification) => void;
}

const STAFF_TARGET_ROLES: { id: UserRole; label: string; defaultModule: string }[] = [
  { id: 'admin', label: 'Administrador', defaultModule: 'dashboard' },
  { id: 'reception', label: 'Recepción', defaultModule: 'kanban' },
  { id: 'mechanic', label: 'Mecánico', defaultModule: 'my_jobs' },
  { id: 'warehouse', label: 'Almacén', defaultModule: 'requests' },
  { id: 'brand_control', label: 'Control de Marcas', defaultModule: 'vento' },
];

const CATEGORY_META: Record<
  NotificationCategory,
  { label: string; icon: React.ElementType; badgeClass: string }
> = {
  orden_asignada: { label: 'Orden Asignada', icon: Wrench, badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  solicitud_refaccion: { label: 'Solicitud Refacción', icon: Package, badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  refaccion_surtida: { label: 'Refacción Surtida', icon: PackageCheck, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  hallazgo_adicional: { label: 'Hallazgo Adicional', icon: AlertTriangle, badgeClass: 'bg-orange-50 text-orange-800 border-orange-200' },
  listo_entrega: { label: 'Listo / Calidad', icon: CheckCircle2, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  aprobacion_cliente: { label: 'Aprobación Cliente', icon: CheckCircle2, badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  queja_cliente: { label: 'Queja Cliente', icon: HeartHandshake, badgeClass: 'bg-red-50 text-[#DD040F] border-red-200' },
  garantia_marca: { label: 'Garantía / Marca', icon: Tag, badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  stock_bajo: { label: 'Stock Bajo', icon: AlertTriangle, badgeClass: 'bg-red-50 text-[#DD040F] border-red-200' },
  mensaje_interno: { label: 'Aviso Interno', icon: MessageSquare, badgeClass: 'bg-neutral-100 text-neutral-800 border-neutral-200' },
  sistema: { label: 'Sistema', icon: Bell, badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
};

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diffMin < 1) return 'Hace unos segundos';
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Hace ${diffHours} h`;
    return d.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ onNavigate }) => {
  const {
    role,
    isAdminUser,
    staff,
    notifications,
    allNotifications,
    unreadNotificationsCount,
    notificationSoundEnabled,
    setNotificationSoundEnabled,
    realtimeStatus,
    sendNotification,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    triggerTestNotification,
    showToast,
  } = useCRM();

  const [scope, setScope] = useState<'role' | 'global'>('role');
  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'urgent'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Composer state ("Enviar Aviso a otro Rol")
  const [targetRole, setTargetRole] = useState<UserRole>(role === 'reception' ? 'mechanic' : 'reception');
  const [targetUserId, setTargetUserId] = useState<string>('');
  const [priority, setPriority] = useState<NotificationPriority>('alta');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const sourceList = useMemo(() => {
    if (isAdminUser && scope === 'global') {
      return allNotifications.filter((n) => n.targetRole !== 'client');
    }
    return notifications;
  }, [isAdminUser, scope, allNotifications, notifications]);

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sourceList.filter((n) => {
      if (filterTab === 'unread' && n.isRead) return false;
      if (filterTab === 'urgent' && n.priority !== 'urgente') return false;
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      if (q) {
        const hay = `${n.title} ${n.message} ${n.senderName} ${n.referenceId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sourceList, filterTab, categoryFilter, searchQuery]);

  const urgentUnreadCount = useMemo(
    () => sourceList.filter((n) => !n.isRead && n.priority === 'urgente').length,
    [sourceList]
  );

  const staffForTargetRole = useMemo(
    () => staff.filter((s) => s.role === targetRole && s.active),
    [staff, targetRole]
  );

  const handleSendManualAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showToast('Escribe un título y un mensaje para enviar el aviso.', 'error');
      return;
    }

    const roleMeta = STAFF_TARGET_ROLES.find((r) => r.id === targetRole);
    const created = sendNotification({
      targetRole,
      targetUserId: targetUserId || undefined,
      category: 'mensaje_interno',
      priority,
      title: title.trim(),
      message: message.trim(),
      targetModule: 'notifications',
      forceLocalPopup: targetRole === role,
    });

    if (created) {
      showToast(`Aviso enviado en tiempo real a ${roleMeta?.label || targetRole}.`, 'success');
      setTitle('');
      setMessage('');
      setTargetUserId('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#010101] text-white rounded-2xl p-5 border border-neutral-800 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#DD040F] flex items-center justify-center shrink-0 shadow-lg shadow-[#DD040F]/30">
            <Bell className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black tracking-tight">
                Centro de Notificaciones entre Roles
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  realtimeStatus === 'connected'
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                    : realtimeStatus === 'connecting'
                    ? 'bg-amber-950/80 text-amber-300 border-amber-500/40'
                    : 'bg-neutral-900 text-neutral-300 border-neutral-700'
                }`}
              >
                <Radio
                  className={`w-3 h-3 ${
                    realtimeStatus === 'connected' ? 'text-emerald-400 animate-pulse' : 'text-neutral-400'
                  }`}
                />
                {realtimeStatus === 'connected'
                  ? 'Tiempo Real Activo'
                  : realtimeStatus === 'connecting'
                  ? 'Conectando...'
                  : 'Sync Activo'}
              </span>
            </div>
            <p className="text-xs text-[#AAA8A9] mt-1">
              Alertas instantáneas con ventanas flotantes y sonido beep para{' '}
              <strong className="text-white">{role ? ROLE_LABELS[role] : 'Taller'}</strong>.
            </p>
          </div>
        </div>

        {/* Sound & Test Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !notificationSoundEnabled;
              setNotificationSoundEnabled(next);
              showToast(
                next ? 'Sonido beep de notificaciones activado.' : 'Sonido de notificaciones silenciado.',
                'info'
              );
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              notificationSoundEnabled
                ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-600/30'
                : 'bg-neutral-900 text-neutral-400 border-neutral-700 hover:text-white'
            }`}
          >
            {notificationSoundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{notificationSoundEnabled ? 'Sonido Activo' : 'Silenciado'}</span>
          </button>

          <button
            type="button"
            onClick={() => triggerTestNotification('alta')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#1a1a1a] hover:bg-[#2a2a2a] text-white border border-neutral-700 transition cursor-pointer"
          >
            <BellRing className="w-4 h-4 text-[#DD040F]" />
            <span>Probar Beep y Ventana</span>
          </button>

          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#DD040F] hover:bg-[#b5030c] text-white transition cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Marcar todas leídas ({unreadNotificationsCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-neutral-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            No Leídas
          </span>
          <p className="text-2xl font-black text-[#DD040F] mt-1">{unreadNotificationsCount}</p>
          <span className="text-[11px] text-neutral-500">Pendientes en tu bandeja</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-neutral-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Urgentes Activas
          </span>
          <p className="text-2xl font-black text-[#010101] mt-1">{urgentUnreadCount}</p>
          <span className="text-[11px] text-neutral-500">Triple beep prioritario</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-neutral-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Historial Reciente
          </span>
          <p className="text-2xl font-black text-[#010101] mt-1">{sourceList.length}</p>
          <span className="text-[11px] text-neutral-500">Sincronizadas con Supabase</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-neutral-200 shadow-xs flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Prueba Rápida de Tonos
          </span>
          <div className="flex items-center gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => triggerTestNotification('normal')}
              className="flex-1 py-1.5 px-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[11px] font-bold transition cursor-pointer"
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => triggerTestNotification('alta')}
              className="flex-1 py-1.5 px-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold transition cursor-pointer"
            >
              Alta
            </button>
            <button
              type="button"
              onClick={() => triggerTestNotification('urgente')}
              className="flex-1 py-1.5 px-2 rounded-lg bg-red-100 hover:bg-red-200 text-[#DD040F] text-[11px] font-bold transition cursor-pointer"
            >
              Urgente
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Inbox (left 2 cols) + Composer (right 1 col) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Notification List */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden flex flex-col">
          {/* Filters Toolbar */}
          <div className="p-4 border-b border-neutral-200 space-y-3 bg-neutral-50/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['all', 'unread', 'urgent'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterTab(tab)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      filterTab === tab
                        ? 'bg-[#010101] text-white'
                        : 'bg-white text-neutral-600 border border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    {tab === 'all' && `Todas (${sourceList.length})`}
                    {tab === 'unread' && `No leídas (${sourceList.filter((n) => !n.isRead).length})`}
                    {tab === 'urgent' && `Urgentes (${sourceList.filter((n) => n.priority === 'urgente').length})`}
                  </button>
                ))}
              </div>

              {isAdminUser && (
                <div className="flex items-center bg-neutral-200/70 p-0.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setScope('role')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      scope === 'role' ? 'bg-white text-[#010101] shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    <Inbox className="w-3.5 h-3.5" />
                    <span>Este Rol</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('global')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      scope === 'global' ? 'bg-white text-[#010101] shadow-xs' : 'text-neutral-600'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Todo el Taller</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por folio OS, cliente, pieza o mensaje..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#010101] focus:outline-none focus:border-[#DD040F]"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 focus:outline-none focus:border-[#DD040F]"
              >
                <option value="all">Todas las categorías</option>
                {(Object.keys(CATEGORY_META) as NotificationCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* List Items */}
          <div className="divide-y divide-neutral-100 max-h-[620px] overflow-y-auto">
            {filteredNotifications.length === 0 ? (
              <div className="p-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                  <Bell className="w-6 h-6 text-neutral-400" />
                </div>
                <h3 className="text-sm font-bold text-[#010101]">Sin notificaciones aquí</h3>
                <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto">
                  Cuando otro rol asigne una orden, solicite refacciones, reporte un hallazgo o envíe un aviso, aparecerá aquí y en una ventana flotante con sonido.
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const catMeta = CATEGORY_META[notif.category] || CATEGORY_META.sistema;
                const CatIcon = catMeta.icon;
                const isUrgent = notif.priority === 'urgente';
                const isHigh = notif.priority === 'alta';
                const senderRoleLabel =
                  notif.senderRole === 'system'
                    ? 'Sistema'
                    : ROLE_LABELS[notif.senderRole] || notif.senderRole;

                return (
                  <div
                    key={notif.id}
                    className={`p-4 transition flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                      !notif.isRead ? 'bg-red-50/35 hover:bg-red-50/60' : 'bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          isUrgent
                            ? 'bg-[#DD040F] text-white'
                            : isHigh
                            ? 'bg-amber-500 text-white'
                            : 'bg-[#010101] text-white'
                        }`}
                      >
                        <CatIcon className="w-4 h-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {!notif.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#DD040F] shrink-0" title="No leída" />
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${catMeta.badgeClass}`}
                          >
                            {catMeta.label}
                          </span>
                          {isUrgent && (
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#DD040F] text-white">
                              Urgente
                            </span>
                          )}
                          {isHigh && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Alta
                            </span>
                          )}
                          {scope === 'global' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-900 text-white">
                              Para: {ROLE_LABELS[notif.targetRole] || notif.targetRole}
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-extrabold text-[#010101] mt-1 leading-snug">
                          {notif.title}
                        </h4>
                        <p className="text-xs text-neutral-600 mt-0.5 leading-relaxed">
                          {notif.message}
                        </p>

                        <div className="flex items-center gap-2 flex-wrap mt-2 text-[11px] text-neutral-500">
                          <span>
                            De: <strong className="text-neutral-700">{notif.senderName}</strong> ({senderRoleLabel})
                          </span>
                          <span>•</span>
                          <span>{formatDateTime(notif.createdAt)}</span>
                          {notif.referenceId && (
                            <>
                              <span>•</span>
                              <span className="font-mono font-bold text-neutral-700">
                                Ref: {notif.referenceId}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0 pl-12 sm:pl-0">
                      {notif.targetModule && notif.targetModule !== 'notifications' && (
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(notif.id, true);
                            onNavigate(notif);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#010101] hover:bg-[#DD040F] text-white text-[11px] font-bold transition cursor-pointer"
                        >
                          <span>Ir al módulo</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => markNotificationRead(notif.id, !notif.isRead)}
                          title={notif.isRead ? 'Marcar como no leída' : 'Marcar como leída'}
                          className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-600 hover:text-[#010101] transition cursor-pointer"
                        >
                          {notif.isRead ? <Mail className="w-3.5 h-3.5" /> : <MailOpen className="w-3.5 h-3.5 text-emerald-600" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteNotification(notif.id)}
                          title="Eliminar notificación"
                          className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-red-50 text-neutral-400 hover:text-[#DD040F] transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Manual Inter-Role Message Composer */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden h-fit">
          <div className="px-5 py-4 bg-[#010101] text-white border-b border-neutral-800">
            <div className="flex items-center gap-2">
              <Send className="w-4 h-4 text-[#DD040F]" />
              <h2 className="text-sm font-black">Enviar Aviso a otro Rol</h2>
            </div>
            <p className="text-[11px] text-[#AAA8A9] mt-0.5">
              El destinatario recibirá una ventana flotante con beep al instante.
            </p>
          </div>

          <form onSubmit={handleSendManualAlert} className="p-4 space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600 mb-1">
                Rol Destinatario
              </label>
              <select
                value={targetRole}
                onChange={(e) => {
                  setTargetRole(e.target.value as UserRole);
                  setTargetUserId('');
                }}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-bold text-[#010101] focus:outline-none focus:border-[#DD040F]"
              >
                {STAFF_TARGET_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {staffForTargetRole.length > 0 && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600 mb-1">
                  Destinatario Específico (Opcional)
                </label>
                <select
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-medium text-[#010101] focus:outline-none focus:border-[#DD040F]"
                >
                  <option value="">Todos los usuarios de este rol</option>
                  {staffForTargetRole.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} {member.username ? `(@${member.username})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600 mb-1">
                Prioridad y Tipo de Beep
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['normal', 'alta', 'urgente'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      priority === p
                        ? p === 'urgente'
                          ? 'bg-[#DD040F] text-white border-[#DD040F]'
                          : p === 'alta'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-[#010101] text-white border-[#010101]'
                        : 'bg-neutral-50 text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    {p === 'normal' ? 'Normal' : p === 'alta' ? 'Alta' : 'Urgente'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600 mb-1">
                Asunto / Título
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Cliente llegó por moto OS-1042"
                maxLength={120}
                required
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold text-[#010101] focus:outline-none focus:border-[#DD040F]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600 mb-1">
                Mensaje
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe el aviso, folio o instrucción para el compañero..."
                rows={4}
                maxLength={500}
                required
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs text-[#010101] focus:outline-none focus:border-[#DD040F] resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-[#DD040F]/25 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Enviar Aviso con Alerta</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
