import React, { useState } from 'react';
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
} from 'lucide-react';
import { useCRM } from '../context/CRMContext';

interface HeaderProps {
  currentRole: UserRole;
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ currentRole }) => {
  const {
    setRole,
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

  const roleMeta: Record<UserRole, { label: string; icon: React.ElementType }> = {
    admin: { label: 'Administrador', icon: ShieldCheck },
    reception: { label: 'Recepción', icon: UserCheck },
    brand_control: { label: 'Control de Marcas', icon: Tag },
    mechanic: { label: 'Mecánico', icon: Wrench },
    warehouse: { label: 'Almacén', icon: Package },
    client: { label: 'Portal Cliente', icon: User },
  };

  const activeMeta = roleMeta[currentRole];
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

  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#010101] text-white border-b border-[#AAA8A9]/30 px-3 sm:px-6 py-2.5 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Left: Brand / System Logo without encapsulation */}
          <div className="flex items-center gap-3">
            <CRMLogo size="md" />
            <span className="hidden lg:inline-block h-5 w-px bg-[#AAA8A9]/30" />
            <span className="hidden lg:inline-block text-xs font-semibold text-[#AAA8A9]">
              Sistema Integral de Taller
            </span>
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Manual Cloud Sync Button */}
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

            {/* Active Role Selector / Badge with quick switch */}
            <div className="relative group">
              <button
                onClick={() => setRole(null)}
                title="Cambiar rol de usuario"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#141414] hover:bg-[#202020] transition text-xs font-semibold text-white border border-[#AAA8A9]/40 cursor-pointer"
              >
                <span className="w-5 h-5 rounded-md flex items-center justify-center bg-[#DD040F] text-white">
                  <RoleIcon className="w-3.5 h-3.5" />
                </span>
                <span className="hidden sm:inline">{activeMeta.label}</span>
                <ChevronDown className="w-3 h-3 text-[#AAA8A9]" />
              </button>
            </div>

            {/* Clear Sample Data / Restore */}
            {isSampleDataCleared ? (
              <button
                onClick={() => setConfirmModal('restore')}
                title="Restaurar datos de muestra para pruebas"
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white hover:text-white bg-[#141414] hover:bg-[#202020] rounded-lg border border-[#AAA8A9]/40 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#AAA8A9]" />
                <span>Demo</span>
              </button>
            ) : (
              <button
                onClick={() => setConfirmModal('clear')}
                title="Borrar datos de muestra permanentemente"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#DD040F] hover:text-white bg-[#1a0506] hover:bg-[#DD040F] rounded-lg border border-[#DD040F]/40 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Borrar Muestra</span>
              </button>
            )}

            {/* Quick PWA Install Button */}
            <PWAInstallButton variant="header" />

            {/* Logout / Switch Role Button */}
            <button
              onClick={() => setRole(null)}
              title="Cerrar sesión o cambiar de rol"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#AAA8A9] hover:text-white hover:bg-[#181818] transition border border-transparent hover:border-[#AAA8A9]/30 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#AAA8A9]" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Modal de Confirmación (sin window.confirm) */}
      {confirmModal && (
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
                    <strong className="text-[#010101]">Supabase</strong>, conservando cualquier registro real que ya hayas creado o importado.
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
