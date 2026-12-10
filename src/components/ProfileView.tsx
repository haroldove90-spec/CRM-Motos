import React, { useState, useEffect } from 'react';
import { useCRM } from '../context/CRMContext';
import {
  ROLE_LABELS,
  evaluatePasswordStrength,
  generateSecurePassword,
} from '../lib/security';
import {
  UserCircle,
  Phone,
  Mail,
  Briefcase,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  CheckCircle2,
  Sparkles,
  Copy,
  Check,
  Save,
  AlertCircle,
  FileDown,
} from 'lucide-react';

export const ProfileView: React.FC = () => {
  const { authUser, updateOwnProfile, showToast } = useCRM();

  const [fullName, setFullName] = useState(authUser?.fullName || '');
  const [phone, setPhone] = useState(authUser?.phone || '');
  const [email, setEmail] = useState(authUser?.email || '');
  const [specialty, setSpecialty] = useState(authUser?.specialty || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [copiedNewPwd, setCopiedNewPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  useEffect(() => {
    if (authUser) {
      setFullName(authUser.fullName || '');
      setPhone(authUser.phone || '');
      setEmail(authUser.email || '');
      setSpecialty(authUser.specialty || '');
    }
  }, [authUser]);

  if (!authUser) return null;

  const strength = evaluatePasswordStrength(newPassword);
  const initials = (authUser.fullName || authUser.username || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleSavePersonalData = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('El nombre completo es obligatorio.', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await updateOwnProfile({
        fullName,
        phone,
        email,
        specialty,
      });
      if (res.ok) {
        showToast('Tus datos personales fueron actualizados correctamente.', 'success');
      } else {
        showToast(res.error || 'No se pudieron guardar los cambios.', 'error');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleGeneratePassword = () => {
    const generated = generateSecurePassword(12);
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowNewPwd(true);
    setPwdError(null);
  };

  const handleCopyNewPassword = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopiedNewPwd(true);
      setTimeout(() => setCopiedNewPwd(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);

    if (!currentPassword) {
      setPwdError('Ingresa tu contraseña actual para confirmar tu identidad.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (!strength.isStrongEnough) {
      setPwdError('Usa una contraseña más segura (combina mayúsculas, minúsculas, números y símbolos).');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('La confirmación no coincide con la nueva contraseña.');
      return;
    }

    setSavingPwd(true);
    try {
      const res = await updateOwnProfile({
        fullName: authUser.fullName,
        phone: authUser.phone,
        email: authUser.email,
        specialty: authUser.specialty || '',
        currentPassword,
        newPassword,
      });

      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowCurrentPwd(false);
        setShowNewPwd(false);
        showToast('Tu contraseña ha sido actualizada de forma segura.', 'success');
      } else {
        setPwdError(res.error || 'No se pudo cambiar la contraseña.');
      }
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Identity Banner */}
      <div className="bg-[#010101] text-white p-6 rounded-3xl border border-neutral-800 shadow-xl relative overflow-hidden">
        <div className="absolute -top-16 -right-16 w-64 h-64 bg-[#DD040F]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#DD040F] text-white flex items-center justify-center font-black text-xl shadow-lg shadow-[#DD040F]/30 shrink-0">
              {initials || <UserCircle className="w-8 h-8" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black text-white">{authUser.fullName}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/10 text-white border border-white/15">
                  {ROLE_LABELS[authUser.role]}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-[#AAA8A9]">
                {authUser.username && (
                  <span className="font-mono text-white/90">@{authUser.username}</span>
                )}
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Cuenta Activa
                </span>
                {authUser.lastLoginAt && (
                  <>
                    <span>•</span>
                    <span>
                      Último acceso:{' '}
                      {new Date(authUser.lastLoginAt).toLocaleString('es-MX', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/Manual_Usuario_QROMOTOS.pdf"
              download="Manual_Usuario_QROMOTOS.pdf"
              className="inline-flex items-center gap-2 bg-[#DD040F] hover:bg-[#b5030c] text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-md shadow-[#DD040F]/30 transition"
            >
              <FileDown className="w-4 h-4 shrink-0" />
              <span>Manual de Usuario (PDF)</span>
            </a>
            <div className="flex items-center gap-2 bg-[#141414] border border-neutral-800 px-3.5 py-2 rounded-xl text-xs">
              <ShieldCheck className="w-4 h-4 text-[#DD040F]" />
              <span className="text-[#AAA8A9]">
                Mi Perfil Personal
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Personal Info & Security */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Personal Data */}
        <form
          onSubmit={handleSavePersonalData}
          className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4"
        >
          <div className="flex items-center gap-2.5 border-b border-neutral-100 pb-3">
            <div className="w-9 h-9 rounded-xl bg-[#010101] text-white flex items-center justify-center">
              <UserCircle className="w-5 h-5 text-[#DD040F]" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-[#010101]">Datos Personales</h3>
              <p className="text-[11px] text-neutral-500">
                Actualiza tu nombre, teléfono de WhatsApp y correo de contacto
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#F8F9FA] border border-neutral-200 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                  Usuario de Acceso
                </span>
                <span className="font-mono font-bold text-[#010101]">
                  @{authUser.username || 'sin_usuario'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-neutral-400 block">
                  Rol Asignado
                </span>
                <span className="font-bold text-[#DD040F]">
                  {ROLE_LABELS[authUser.role]}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-500 mb-1">
                Nombre Completo *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tu nombre completo"
                className="w-full px-3.5 py-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-semibold text-[#010101] focus:outline-hidden focus:border-[#DD040F] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-500 mb-1">
                Teléfono / WhatsApp
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-3" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+52 442..."
                  className="w-full pl-9 pr-3.5 py-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono text-[#010101] focus:outline-hidden focus:border-[#DD040F] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-500 mb-1">
                Correo Electrónico
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101] focus:outline-hidden focus:border-[#DD040F] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-500 mb-1">
                {authUser.role === 'client' ? 'Referencia / Notas de Contacto' : 'Especialidad / Puesto'}
              </label>
              <div className="relative">
                <Briefcase className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder={
                    authUser.role === 'client'
                      ? 'Ej. Horario preferido para avisos'
                      : 'Ej. Mecánica general, Inyección electrónica...'
                  }
                  className="w-full pl-9 pr-3.5 py-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101] focus:outline-hidden focus:border-[#DD040F] focus:bg-white"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-2 border-t border-neutral-100">
            <span className="text-[11px] text-neutral-400">
              Solo un Administrador puede modificar tu rol.
            </span>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#010101] hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProfile ? 'Guardando...' : 'Guardar Cambios'}</span>
            </button>
          </div>
        </form>

        {/* Card 2: Security & Password */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4"
        >
          <div className="flex items-center gap-2.5 border-b border-neutral-100 pb-3">
            <div className="w-9 h-9 rounded-xl bg-[#DD040F] text-white flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-[#010101]">Cambiar Contraseña</h3>
              <p className="text-[11px] text-neutral-500">
                Tu contraseña se almacena cifrada y nunca se muestra a terceros
              </p>
            </div>
          </div>

          {pwdError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DD040F] font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{pwdError}</span>
            </div>
          )}

          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold text-neutral-500 mb-1">
                Contraseña Actual *
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-3" />
                <input
                  type={showCurrentPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña actual"
                  className="w-full pl-9 pr-10 py-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101] focus:outline-hidden focus:border-[#DD040F] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd((p) => !p)}
                  className="absolute right-3 top-2.5 text-neutral-400 hover:text-[#010101] cursor-pointer"
                >
                  {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-neutral-500">
                  Nueva Contraseña Segura *
                </label>
                <div className="flex items-center gap-1.5">
                  {newPassword && (
                    <button
                      type="button"
                      onClick={handleCopyNewPassword}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 hover:bg-neutral-200 text-[10px] font-bold text-neutral-700 cursor-pointer"
                    >
                      {copiedNewPwd ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedNewPwd ? 'Copiada' : 'Copiar'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#010101] hover:bg-neutral-800 text-[10px] font-bold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-[#DD040F]" />
                    <span>Generar Segura</span>
                  </button>
                </div>
              </div>

              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-3" />
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full pl-9 pr-10 py-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono text-[#010101] focus:outline-hidden focus:border-[#DD040F] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((p) => !p)}
                  className="absolute right-3 top-2.5 text-neutral-400 hover:text-[#010101] cursor-pointer"
                >
                  {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Meter */}
              {newPassword && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-neutral-500 font-semibold">Nivel de seguridad:</span>
                    <span className={`font-extrabold ${strength.textColor}`}>{strength.label}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <div
                        key={lvl}
                        className={`h-1.5 rounded-full transition-all ${
                          strength.score >= lvl ? strength.barColor : 'bg-neutral-200'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-neutral-500 pt-0.5">
                    <span className={strength.checks.minLength ? 'text-emerald-600 font-bold' : ''}>
                      • 8+ caracteres
                    </span>
                    <span className={strength.checks.hasUpper ? 'text-emerald-600 font-bold' : ''}>
                      • Mayúscula
                    </span>
                    <span className={strength.checks.hasLower ? 'text-emerald-600 font-bold' : ''}>
                      • Minúscula
                    </span>
                    <span className={strength.checks.hasNumber ? 'text-emerald-600 font-bold' : ''}>
                      • Número
                    </span>
                    <span className={strength.checks.hasSymbol ? 'text-emerald-600 font-bold' : ''}>
                      • Símbolo
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-500 mb-1">
                Confirmar Nueva Contraseña *
              </label>
              <input
                type={showNewPwd ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la nueva contraseña"
                className="w-full px-3.5 py-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono text-[#010101] focus:outline-hidden focus:border-[#DD040F] focus:bg-white"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end border-t border-neutral-100">
            <button
              type="submit"
              disabled={savingPwd || !currentPassword || !newPassword}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{savingPwd ? 'Actualizando...' : 'Actualizar Contraseña'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
