import React, { useState, useEffect } from 'react';
import { CRMProvider, useCRM } from './context/CRMContext';
import { UserRole } from './types/crm';
import { LoginView } from './components/LoginView';
import { ProfileView } from './components/ProfileView';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { BottomBar } from './components/BottomBar';
import { AdminDashboard } from './views/admin/AdminDashboard';
import { ReceptionView } from './views/reception/ReceptionView';
import { MechanicView } from './views/mechanic/MechanicView';
import { WarehouseView } from './views/warehouse/WarehouseView';
import { ClientPortalView } from './views/client/ClientPortalView';
import { BrandControlView } from './views/brand_control/BrandControlView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { WifiOff, CheckCircle2, AlertCircle, Info, X, ShieldCheck, ArrowLeft } from 'lucide-react';
import { ROLE_LABELS } from './lib/security';

const ROLE_DEFAULT_MODULE: Record<UserRole, string> = {
  admin: 'dashboard',
  reception: 'kanban',
  brand_control: 'vento',
  mechanic: 'my_jobs',
  warehouse: 'catalog',
  client: 'status',
};

const GlobalToast: React.FC = () => {
  const { toast, dismissToast } = useCRM();
  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'bg-emerald-950 text-white border-emerald-500/60'
      : toast.type === 'error'
      ? 'bg-[#DD040F] text-white border-red-300/60'
      : 'bg-[#010101] text-white border-neutral-700';

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
      <div className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-bold ${styles}`}>
        {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
        {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-white shrink-0" />}
        {toast.type === 'info' && <Info className="w-4 h-4 text-[#DD040F] shrink-0" />}
        <span className="leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={dismissToast}
          className="ml-1 p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const MainApp: React.FC = () => {
  const { authUser, isAdminUser, role, setRole, logout } = useCRM();
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const isOnline = useOnlineStatus();

  // Whenever the active role changes, reset to that role's primary module
  useEffect(() => {
    if (role) {
      setActiveModule(ROLE_DEFAULT_MODULE[role] || 'dashboard');
    }
  }, [role]);

  // Sistema 100% privado: si no hay sesión autenticada, mostrar únicamente el formulario de inicio de sesión
  if (!authUser || !role) {
    return (
      <>
        <LoginView />
        <GlobalToast />
      </>
    );
  }

  // Render view corresponding to active role (or unified ProfileView across all roles)
  const renderRoleView = () => {
    if (activeModule === 'profile') {
      return <ProfileView />;
    }

    switch (role) {
      case 'admin':
        return (
          <AdminDashboard
            activeModule={activeModule}
            onSelectModule={(mod) => setActiveModule(mod)}
          />
        );
      case 'reception':
        return (
          <ReceptionView
            activeModule={activeModule}
            onSelectModule={(mod) => setActiveModule(mod)}
          />
        );
      case 'brand_control':
        return (
          <BrandControlView
            activeModule={activeModule}
            onSelectModule={(mod) => setActiveModule(mod)}
          />
        );
      case 'mechanic':
        return (
          <MechanicView
            activeModule={activeModule}
            onSelectModule={(mod) => setActiveModule(mod)}
          />
        );
      case 'warehouse':
        return (
          <WarehouseView
            activeModule={activeModule}
            onSelectModule={(mod) => setActiveModule(mod)}
          />
        );
      case 'client':
        return (
          <ClientPortalView
            activeModule={activeModule}
            onSelectModule={(mod) => setActiveModule(mod)}
          />
        );
      default:
        return <ProfileView />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col text-[#010101] font-sans selection:bg-[#DD040F] selection:text-white">
      {/* Offline Banner if network drops */}
      {!isOnline && (
        <div className="bg-[#010101] text-white text-xs font-bold py-1.5 px-4 text-center flex items-center justify-center gap-2 sticky top-0 z-50 border-b border-[#DD040F]">
          <WifiOff className="w-4 h-4 text-[#DD040F] animate-bounce" />
          <span>Modo Sin Conexión — Los datos se sincronizarán localmente en tu dispositivo.</span>
        </div>
      )}

      {/* Admin Multi-Role Preview Indicator Banner */}
      {isAdminUser && role !== 'admin' && (
        <div className="bg-[#181818] text-white text-xs py-1.5 px-4 border-b border-[#DD040F]/40 flex flex-wrap items-center justify-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#DD040F]" />
            <span>
              Navegando como <strong className="text-white">{ROLE_LABELS[role]}</strong> (sesión de Administrador activa)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRole('admin')}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#DD040F] hover:bg-[#b5030c] text-white text-[11px] font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Volver a Administrador</span>
          </button>
        </div>
      )}

      {/* Unified Institutional Header */}
      <Header
        currentRole={role}
        onOpenProfile={() => setActiveModule('profile')}
      />

      {/* Main Workspace with Desktop Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <Sidebar
          currentRole={role}
          activeModule={activeModule}
          onSelectModule={(mod) => setActiveModule(mod)}
          onLogout={() => void logout()}
          isAdminUser={isAdminUser}
          onReturnToAdmin={() => setRole('admin')}
          userName={authUser.fullName}
          username={authUser.username}
        />

        {/* Dynamic Center Work Area with responsive margins */}
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-8 pb-28 lg:pb-12 max-w-7xl mx-auto w-full transition-all">
          {renderRoleView()}
        </main>
      </div>

      {/* Mobile & Tablet Fixed Bottom Navigation Bar */}
      <BottomBar
        currentRole={role}
        activeModule={activeModule}
        onSelectModule={(mod) => setActiveModule(mod)}
      />

      {/* Global Floating Toast */}
      <GlobalToast />
    </div>
  );
};

export default function App() {
  return (
    <CRMProvider>
      <MainApp />
    </CRMProvider>
  );
}
