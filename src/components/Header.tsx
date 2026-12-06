import React, { useState, useRef, useEffect } from 'react';
import { UserRole } from '../types/crm';
import { CRMLogo } from './CRMLogo';
import { PWAInstallButton } from './PWAInstallButton';
import {
  LogOut,
  Trash2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wrench,
  Package,
  User,
  ChevronDown,
  Tag,
  AlertTriangle,
  X,
  Check,
  UserCircle,
} from 'lucide-react';
import { useCRM } from '../context/CRMContext';

interface HeaderProps {
  currentRole: UserRole;
  onOpenProfile?: () => void;
}

const ALL_ROLES: { id: UserRole; label: string; desc: string; icon: React.ElementType }[] = [
  { id: 'admin', label: 'Administrador', desc: 'Control total del sistema', icon: ShieldCheck },
  { id: 'reception', label: 'Recepción', desc: 'Check-in, caja y clientes', icon: UserCheck },
  { id: 'brand_control', label: 'Control de Marcas', desc: 'Vento, Dinamo, MB, BDS, Veloci, Carabela', icon: Tag },
  { id: 'mechanic', label: 'Mecánico', desc: 'Trabajos, horas y calidad', icon: Wrench },
  { id: 'warehouse', label: 'Almacén', desc: 'Refacciones, surtido y kardex', icon: Package },
  { id: 'client', label: 'Portal Cliente', desc: 'Consulta privada por placa/folio', icon: User },
];

export const Header: React.FC<HeaderProps> = ({ currentRole, onOpenProfile }) => {
  const {
    authUser,
    isAdminUser,
    setRole,
    logout,
    isSampleDataCleared,
    clearAllSampleData,
    restoreSampleData,
    syncFromSupabase,
    supabaseStatus,
    lastSyncedAt,
    showToast,
  } = useCRM();

  const [confirmModal, setConfirmModal] = useState<'clear' | 'restore' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const roleMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeMeta = ALL_ROLES.find((r) => r.id === currentRole) || ALL_ROLES[0];
  const RoleIcon = activeMeta.icon;

  const handleConfirmAction = async () => {
    setIsProcessing(true);
    try {
      if (confirmModal === 'clear') {
        await clearAllSampleData();
        showToast('Datos de muestra eliminados permanentemente.', 'info');
      } else if (confirmModal === 'restore') {
        await restoreSampleData();
        showToast('Datos de muestra restaurados.', 'success');
      }
    } finally {
      setIsProcessing(false);
      setConfirmModal(null);
    }
  };

  const handleManualSync = async () => {
    const res = await syncFromSupabase();
    showToast(res.message, res.success ? 'success' : 'error');
  };

  const handleAdminSwitchRole = (target: UserRole) => {
    setRole(target);
    setRoleMenuOpen(false);
    const meta = ALL_ROLES.find((r) => r.id === target);
    showToast(`Vista cambiada a ${meta?.label || target}.`, 'info');
  };

  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#010101] text-white border-b border-[#AAA8A9]/30 px-3 sm:px-6 py-2.5 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Brand / System Logo */}
          <div className="flex items-center gap-3 min-w-0">
            <CRMLogo size="md" />
            <span className="hidden lg:inline-block h-5 w-px bg-[#AAA8A9]/30" />
            <span className="hidden lg:inline-block text-xs font-semibold text-[#AAA8A9] truncate">
              Sistema Integral de Taller
            </span>
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Manual Cloud Sync Button (Staff only) */}
            {currentRole !== 'client' && (
              <button
                type="button"
                onClick={handleManualSync}
                disabled={supabaseStatus === 'syncing'}
                title={
                  formattedSyncTime
                    ? `Sincronizado a las ${formattedSyncTime}. Clic para actualizar ahora.`
                    : 'Sincronizar datos con Supabase'
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#141414] hover:bg-[#202020] transition text-xs font-semibold text-[#AAA8A9] hover:text-white border border-[#AAA8A9]/30 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    supabaseStatus === 'syncing'
                      ? 'animate-spin text-[#DD040F]'
                      : supabaseStatus === 'connected'
                      ? 'text-emerald-400'
                      : 'text-[#AAA8A9]'
                  }`}
                />
                <span className="hidden xl:inline text-[11px] font-mono">
                  {supabaseStatus === 'syncing'
                    ? 'Sincronizando...'
                    : formattedSyncTime
                    ? `Sync ${formattedSyncTime}`
                    : 'Sincronizar'}
                </span>
              </button>
            )}

            {/* Admin Multi-Role Switcher OR Read-Only Role Badge for Non-Admin Users */}
            {isAdminUser ? (
              <div className="relative" ref={roleMenuRef}>
                <button
                  type="button"
                  onClick={() => setRoleMenuOpen((prev) => !prev)}
                  title="Navegar en cualquier rol del sistema"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#141414] hover:bg-[#202020] transition text-xs font-semibold text-white border border-[#DD040F]/50 cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-md flex items-center justify-center bg-[#DD040F] text-white">
                    <RoleIcon className="w-3.5 h-3.5" />
                  </span>
                  <span className="hidden sm:inline">{activeMeta.label}</span>
                  <ChevronDown className={`w-3 h-3 text-[#AAA8A9] transition-transform ${roleMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {roleMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-[#0d0d0d] border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden z-50">
                    <div className="px-3.5 py-2.5 border-b border-neutral-800 bg-[#141414]">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#DD040F] block">
                        Navegación Multi-Rol (Admin)
                      </span>
                      <span className="text-[11px] text-[#AAA8A9]">
                        Selecciona el panel que deseas visualizar
                      </span>
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      {ALL_ROLES.map((r) => {
                        const Icon = r.icon;
                        const active = currentRole === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => handleAdminSwitchRole(r.id)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition cursor-pointer ${
                              active
                                ? 'bg-[#DD040F] text-white'
                                : 'text-neutral-200 hover:bg-[#1a1a1a]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#DD040F]'}`} />
                              <div className="min-w-0">
                                <span className="text-xs font-bold block leading-tight">{r.label}</span>
                                <span className={`text-[10px] block truncate ${active ? 'text-red-100' : 'text-neutral-400'}`}>
                                  {r.desc}
                                </span>
                              </div>
                            </div>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#141414] text-xs font-semibold text-white border border-[#AAA8A9]/30"
                title={`Rol asignado: ${activeMeta.label}`}
              >
                <span className="w-5 h-5 rounded-md flex items-center justify-center bg-[#DD040F] text-white">
                  <RoleIcon className="w-3.5 h-3.5" />
                </span>
                <span className="hidden sm:inline">{activeMeta.label}</span>
              </div>
            )}

            {/* User Profile Quick Shortcut */}
            {authUser && (
              <button
                type="button"
                onClick={() => onOpenProfile && onOpenProfile()}
                title="Abrir Mi Perfil"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#141414] hover:bg-[#202020] text-xs font-semibold text-neutral-200 hover:text-white border border-[#AAA8A9]/25 transition cursor-pointer max-w-[150px]"
              >
                <UserCircle className="w-4 h-4 text-[#DD040F] shrink-0" />
                <span className="hidden md:inline truncate">
                  {authUser.username || authUser.fullName.split(' ')[0]}
                </span>
              </button>
            )}

            {/* Clear Sample Data / Restore (ADMIN ONLY) */}
            {isAdminUser && (
              isSampleDataCleared ? (
                <button
                  type="button"
                  onClick={() => setConfirmModal('restore')}
                  title="Restaurar datos de muestra para pruebas"
                  className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-[#141414] hover:bg-[#202020] rounded-lg border border-[#AAA8A9]/40 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#AAA8A9]" />
                  <span>Demo</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmModal('clear')}
                  title="Borrar datos de muestra permanentemente"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#DD040F] hover:text-white bg-[#1a0506] hover:bg-[#DD040F] rounded-lg border border-[#DD040F]/40 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Borrar Muestra</span>
                </button>
              )
            )}

            {/* Quick PWA Install Button */}
            <PWAInstallButton variant="header" />

            {/* Logout Button */}
            <button
              type="button"
              onClick={() => void logout()}
              title="Cerrar sesión"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#AAA8A9] hover:text-white hover:bg-[#181818] transition border border-transparent hover:border-[#AAA8A9]/30 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#AAA8A9]" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Modal de Confirmación (solo Admin) */}
      {confirmModal && isAdminUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#DD040F]" />
                <h3 className="font-bold text-sm">
                  {confirmModal === 'clear'
                    ? 'Borrar Datos de Muestra Permanentemente'
                    : 'Restaurar Datos de Muestra'}
                </h3>
              </div>
              <button
                onClick={() => !isProcessing && setConfirmModal(null)}
                className="p-1 text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {confirmModal === 'clear' ? (
                <div className="space-y-2 text-xs text-neutral-700 leading-relaxed">
                  <p>
                    Se eliminarán todos los registros de ejemplo del navegador y de{' '}
                    <strong className="text-[#010101]">Supabase</strong>, conservando tus cuentas reales de usuario y cualquier registro que ya hayas creado o importado.
                  </p>
                  <p className="p-2.5 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-600">
                    La preferencia quedará guardada tanto en este navegador como en Supabase para que{' '}
                    <strong className="text-[#010101]">los archivos de muestra no vuelvan a cargarse</strong> al refrescar o abrir el sistema en otro equipo.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-neutral-700 leading-relaxed">
                  ¿Deseas cargar nuevamente los registros de ejemplo en el navegador y en Supabase para realizar pruebas?
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setConfirmModal(null)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleConfirmAction}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition cursor-pointer ${
                    confirmModal === 'clear'
                      ? 'bg-[#DD040F] hover:bg-[#b5030c]'
                      : 'bg-[#010101] hover:bg-neutral-800'
                  }`}
                >
                  {isProcessing
                    ? 'Procesando...'
                    : confirmModal === 'clear'
                    ? 'Sí, Borrar Muestra'
                    : 'Sí, Restaurar Demo'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
