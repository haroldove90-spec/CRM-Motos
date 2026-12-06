import React, { useState } from 'react';
import { useCRM } from '../context/CRMContext';
import { CRMLogo } from './CRMLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { Lock, User, Eye, EyeOff, AlertCircle, ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';

export const LoginView: React.FC = () => {
  const { loginWithCredentials, hasSupabaseConfig, settings, showToast } = useCRM();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsSchema, setNeedsSchema] = useState(false);
  const [missingConfig, setMissingConfig] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsSchema(false);
    setMissingConfig(false);

    if (!username.trim() || !password) {
      setErrorMsg('Ingresa tu usuario y contraseña para continuar.');
      return;
    }

    setLoading(true);
    try {
      const result = await loginWithCredentials(username, password);
      if (!result.ok) {
        setErrorMsg(result.error || 'Usuario o contraseña incorrectos.');
        setNeedsSchema(Boolean(result.needsSchema));
        setMissingConfig(Boolean(result.missingConfig));
      } else {
        showToast('Sesión iniciada correctamente.', 'success');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#010101] text-white flex flex-col justify-between p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle Background Accent */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[460px] h-[460px] bg-[#DD040F]/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[420px] h-[420px] bg-white/[0.04] rounded-full blur-3xl" />
      </div>

      {/* Top minimal bar */}
      <div className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between py-2">
        <div className="flex items-center gap-2.5 text-xs text-[#AAA8A9] font-semibold">
          <ShieldCheck className="w-4 h-4 text-[#DD040F]" />
          <span>Sistema Privado • Acceso Restringido</span>
        </div>
        <PWAInstallButton variant="header" />
      </div>

      {/* Center Login Card */}
      <div className="relative z-10 w-full max-w-md mx-auto my-auto py-8">
        <div className="bg-white text-[#010101] rounded-3xl shadow-2xl border border-neutral-800/40 overflow-hidden">
          {/* Dark Brand Header */}
          <div className="bg-[#010101] px-7 py-7 text-center border-b border-neutral-800">
            <div className="flex justify-center mb-3">
              <CRMLogo size="lg" />
            </div>
            <h1 className="text-xl font-black tracking-tight text-white">
              Iniciar Sesión
            </h1>
            <p className="text-xs text-[#AAA8A9] mt-1">
              {settings.workshopName || 'QROMOTOS'} • Ingresa tus credenciales asignadas
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="p-7 space-y-5">
            {(!hasSupabaseConfig || missingConfig) && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p className="font-bold text-amber-900">
                    Falta configurar las variables de Supabase en el servidor
                  </p>
                  <p className="text-[11px] text-amber-900/90 leading-relaxed">
                    En <strong>Vercel → Settings → Environment Variables</strong> (o en tu entorno), agrega estas dos variables y vuelve a desplegar (<strong>Redeploy</strong>):
                  </p>
                  <div className="bg-white/90 border border-amber-200 rounded-lg p-2 font-mono text-[10px] text-neutral-800 space-y-0.5 break-all">
                    <div><strong>VITE_SUPABASE_URL</strong>=https://pjhprgzbehjfxlkrujxm.supabase.co</div>
                    <div><strong>VITE_SUPABASE_PUBLISHABLE_KEY</strong>=&lt;tu_llave_sb_publishable&gt;</div>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && !missingConfig && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#DD040F] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-[#DD040F]">{errorMsg}</p>
                  {needsSchema && (
                    <p className="text-[11px] text-neutral-700 leading-relaxed">
                      Abre el <strong>SQL Editor</strong> de tu proyecto en Supabase y ejecuta el script SQL actualizado para activar el inicio de sesión y las cuentas de administrador.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500"
              >
                Usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ingresa tu usuario"
                  disabled={loading}
                  className="w-full pl-10 pr-4 py-3 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-sm font-semibold text-[#010101] placeholder:text-neutral-400 focus:outline-hidden focus:border-[#DD040F] focus:bg-white transition disabled:opacity-60"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  disabled={loading}
                  className="w-full pl-10 pr-11 py-3 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-sm font-semibold text-[#010101] placeholder:text-neutral-400 focus:outline-hidden focus:border-[#DD040F] focus:bg-white transition disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-3 p-0.5 text-neutral-400 hover:text-[#010101] transition cursor-pointer"
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-5 bg-[#DD040F] hover:bg-[#b5030c] text-white font-extrabold text-sm rounded-xl shadow-lg shadow-[#DD040F]/25 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verificando credenciales...</span>
                </>
              ) : (
                <>
                  <span>Entrar al Sistema</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="pt-2 border-t border-neutral-100 text-center">
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                El acceso es personal e intransferible. Si olvidaste tu clave o necesitas una cuenta, solicítala al Administrador del taller.
              </p>
            </div>
          </form>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 text-center text-[11px] text-[#AAA8A9]/70 py-2">
        © {new Date().getFullYear()} {settings.workshopName || 'QROMOTOS'} • Sistema Integral de Taller
      </footer>
    </div>
  );
};
