import React, { useState } from 'react';
import { UserRole } from '../types/crm';
import { useCRM } from '../context/CRMContext';
import { Lock, ShieldCheck, X, AlertCircle } from 'lucide-react';

interface RolePinModalProps {
  targetRole: UserRole;
  onUnlocked: () => void;
  onCancel: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  reception: 'Recepción',
  brand_control: 'Control de Marcas',
  mechanic: 'Mecánico',
  warehouse: 'Almacén',
  client: 'Portal Cliente',
};

export const RolePinModal: React.FC<RolePinModalProps> = ({
  targetRole,
  onUnlocked,
  onCancel,
}) => {
  const { unlockRole, showToast } = useCRM();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Ingresa el PIN de acceso.');
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const ok = await unlockRole(targetRole, pin.trim());
      if (ok) {
        showToast(`Acceso desbloqueado: ${ROLE_LABELS[targetRole]}`, 'success');
        onUnlocked();
      } else {
        setError('PIN incorrecto. Verifica e intenta nuevamente.');
        setPin('');
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden text-[#010101]">
        <div className="bg-[#010101] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#DD040F]" />
            <div>
              <h3 className="font-black text-sm">Acceso Protegido con PIN</h3>
              <p className="text-[10px] text-neutral-400">Perfil: {ROLE_LABELS[targetRole]}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 text-neutral-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 rounded-2xl bg-[#DD040F]/10 text-[#DD040F] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="text-xs text-neutral-600 pt-1">
              Ingresa tu PIN para abrir el módulo de <strong className="text-[#010101]">{ROLE_LABELS[targetRole]}</strong>.
            </p>
          </div>

          <div>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={12}
              placeholder="••••"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              className="w-full px-4 py-3 text-center text-lg font-mono font-black tracking-[0.4em] bg-[#F8F9FA] border border-neutral-300 rounded-xl focus:border-[#DD040F] focus:outline-hidden"
            />
          </div>

          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={verifying}
              className="px-5 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
            >
              {verifying ? 'Verificando...' : 'Desbloquear'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
