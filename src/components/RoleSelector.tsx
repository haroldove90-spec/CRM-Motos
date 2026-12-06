import React, { useState } from 'react';
import { UserRole } from '../types/crm';
import {
  ShieldCheck,
  UserCheck,
  Wrench,
  Package,
  User,
  Trash2,
  RefreshCw,
  Tag,
  Lock,
  AlertTriangle,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { RolePinModal } from './RolePinModal';
import { useCRM } from '../context/CRMContext';

interface RoleSelectorProps {
  onSelectRole: (role: UserRole) => void;
}

export const RoleSelector: React.FC<RoleSelectorProps> = ({ onSelectRole }) => {
  const {
    isSampleDataCleared,
    clearAllSampleData,
    restoreSampleData,
    hasRolePin,
    isRoleLocked,
    showToast,
  } = useCRM();

  const [pendingPinRole, setPendingPinRole] = useState<UserRole | null>(null);
  const [confirmClearModal, setConfirmClearModal] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const roles = [
    {
      id: 'admin' as UserRole,
      title: 'Administrador',
      subtitle: 'Dueño del Taller',
      icon: ShieldCheck,
      badge: 'Control Total',
    },
    {
      id: 'reception' as UserRole,
      title: 'Recepción',
      subtitle: 'Asesor de Servicio',
      icon: UserCheck,
      badge: 'Atención & Check-in',
    },
    {
      id: 'brand_control' as UserRole,
      title: 'Control de Marcas',
      subtitle: '6 Marcas B2B',
      icon: Tag,
      badge: 'Vento, Dinamo, MB...',
    },
    {
      id: 'mechanic' as UserRole,
      title: 'Mecánico',
      subtitle: 'Técnico Especialista',
      icon: Wrench,
      badge: 'Diagnóstico & Taller',
    },
    {
      id: 'warehouse' as UserRole,
      title: 'Almacén',
      subtitle: 'Refacciones & Stock',
      icon: Package,
      badge: 'Inventario',
    },
    {
      id: 'client' as UserRole,
      title: 'Portal Cliente',
      subtitle: 'Seguimiento en Vivo',
      icon: User,
      badge: 'Estatus Moto',
    },
  ];

  const handleRoleClick = (targetRole: UserRole) => {
    if (isRoleLocked(targetRole)) {
      setPendingPinRole(targetRole);
      return;
    }
    onSelectRole(targetRole);
  };

  const handleConfirmClearSample = async () => {
    setIsBusy(true);
    try {
      await clearAllSampleData();
      showToast('Datos de muestra eliminados permanentemente.', 'info');
    } finally {
      setIsBusy(false);
      setConfirmClearModal(false);
    }
  };

  const handleRestoreSample = async () => {
    setIsBusy(true);
    try {
      await restoreSampleData();
      showToast('Datos de prueba restaurados correctamente.', 'success');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#010101] text-white flex flex-col justify-between p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Background Subtle Red Accent Glow */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#DD040F]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-[#DD040F]/5 rounded-full blur-3xl pointer-events-none" />

      {/* Brand Header */}
      <div className="flex items-center justify-between z-10 w-full max-w-6xl mx-auto">
        <div className="flex items-center">
          <img
            src="https://appdesignproyectos.com/qromotoslogo.png"
            alt="QROMOTOS"
            className="h-14 sm:h-20 w-auto object-contain transition-transform hover:scale-105 duration-200"
          />
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton variant="header" />
        </div>
      </div>

      {/* Center Role Cards Grid */}
      <div className="w-full max-w-6xl mx-auto my-auto py-8 z-10">
        <div className="text-center mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-[#AAA8A9] block">
            Bienvenido a QROMOTOS
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            Selecciona tu Perfil de Acceso
          </h1>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {roles.map((r) => {
            const Icon = r.icon;
            const pinProtected = hasRolePin(r.id);
            const lockedNow = isRoleLocked(r.id);
            return (
              <button
                key={r.id}
                onClick={() => handleRoleClick(r.id)}
                className="group relative flex flex-col items-center justify-center p-5 sm:p-7 rounded-2xl bg-[#010101] border border-[#AAA8A9]/30 hover:border-[#DD040F] hover:shadow-2xl hover:shadow-[#DD040F]/20 transition-all duration-200 cursor-pointer text-center active:scale-95"
              >
                {pinProtected && (
                  <span
                    className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold border ${
                      lockedNow
                        ? 'bg-[#DD040F]/15 text-[#DD040F] border-[#DD040F]/40'
                        : 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40'
                    }`}
                    title={lockedNow ? 'Requiere PIN para acceder' : 'Sesión desbloqueada'}
                  >
                    <Lock className="w-2.5 h-2.5" />
                    <span>PIN</span>
                  </span>
                )}

                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#141414] border border-[#AAA8A9]/40 group-hover:border-[#DD040F] flex items-center justify-center shadow-lg mb-4 group-hover:scale-105 transition-transform text-[#DD040F]">
                  <Icon className="w-8 h-8 sm:w-10 sm:h-10 group-hover:text-white transition-colors" />
                </div>

                <span className="font-extrabold text-base sm:text-lg text-white group-hover:text-[#DD040F] transition">
                  {r.title}
                </span>
                <span className="text-xs text-[#AAA8A9] mt-0.5 font-medium">
                  {r.subtitle}
                </span>

                <div className="mt-3 px-2.5 py-0.5 rounded-full bg-[#181818] border border-[#AAA8A9]/30 text-[11px] font-semibold text-[#AAA8A9] group-hover:bg-[#DD040F] group-hover:text-white group-hover:border-[#DD040F] transition">
                  {r.badge}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Utility Footer for Data Management */}
      <div className="w-full max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-[#AAA8A9]/20 text-xs text-[#AAA8A9] z-10">
        <div className="flex items-center gap-2">
          <img
            src="https://appdesignproyectos.com/qromotosicono.png"
            alt="QROMOTOS Icon"
            className="w-5 h-5 object-contain"
          />
          <span>QROMOTOS CRM • Sistema de Gestión de Taller</span>
        </div>
        <div className="flex items-center gap-3">
          {isSampleDataCleared ? (
            <button
              disabled={isBusy}
              onClick={handleRestoreSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] hover:bg-[#202020] text-white transition border border-[#AAA8A9]/40 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#AAA8A9] ${isBusy ? 'animate-spin' : ''}`} />
              <span>Restaurar datos de prueba</span>
            </button>
          ) : (
            <button
              onClick={() => setConfirmClearModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#180506] hover:bg-[#DD040F] text-[#DD040F] hover:text-white transition border border-[#DD040F]/40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Borrar datos de muestra</span>
            </button>
          )}
        </div>
      </div>

      {/* Role PIN Modal */}
      {pendingPinRole && (
        <RolePinModal
          targetRole={pendingPinRole}
          onUnlocked={() => {
            const target = pendingPinRole;
            setPendingPinRole(null);
            onSelectRole(target);
          }}
          onCancel={() => setPendingPinRole(null)}
        />
      )}

      {/* Inline Clear Sample Data Confirmation Modal */}
      {confirmClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/80 backdrop-blur-xs p-4 text-[#010101]">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#DD040F]" />
                <h3 className="font-bold text-sm">Borrar Datos de Muestra</h3>
              </div>
              <button
                type="button"
                onClick={() => !isBusy && setConfirmClearModal(false)}
                className="p-1 text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-neutral-700 leading-relaxed">
              <p>
                ¿Deseas vaciar los datos de prueba del navegador y de <strong className="text-[#010101]">Supabase</strong>? Esta acción preparará el sistema para operar con la información real de tu taller y evitará que los datos de ejemplo vuelvan a cargarse.
              </p>
              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmClearModal(false)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleConfirmClearSample}
                  className="px-4 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-xl font-bold cursor-pointer disabled:opacity-60"
                >
                  {isBusy ? 'Borrando...' : 'Sí, Borrar Muestra'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
