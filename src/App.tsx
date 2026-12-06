import React, { useState, useEffect } from 'react';
import { CRMProvider, useCRM } from './context/CRMContext';
import { UserRole } from './types/crm';
import { RoleSelector } from './components/RoleSelector';
import { RolePinModal } from './components/RolePinModal';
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
import { WifiOff, CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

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
  const { role, setRole, isRoleLocked } = useCRM();
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const isOnline = useOnlineStatus();

  // Whenever the active role changes, reset to that role's primary module
  useEffect(() => {
    if (role) {
      setActiveModule(ROLE_DEFAULT_MODULE[role] || 'dashboard');
    }
  }, [role]);

  // If no role is selected, show the clean initial role selector
  if (!role) {
    return (
      <>
        <RoleSelector
          onSelectRole={(selected) => {
            setRole(selected);
            setActiveModule(ROLE_DEFAULT_MODULE[selected]);
          }}
        />
        <GlobalToast />
      </>
    );
  }

  // If the persisted role is PIN-locked (e.g., after a browser reload), enforce PIN gate before rendering any data
  if (isRoleLocked(role)) {
    return (
      <div className="min-h-screen bg-[#010101] flex items-center justify-center p-4">
        <RolePinModal
          targetRole={role}
          onUnlocked={() => {
            // Re-render automatically once unlocked in memory
          }}
          onCancel={() => setRole(null)}
        />
        <GlobalToast />
      </div>
    );
  }

  // Render view corresponding to active role
  const renderRoleView = () => {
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
        return (
          <ReceptionView
            activeModule={activeModule}
            onSelectModule={(mod) => setActiveModule(mod)}
          />
        );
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

      {/* Unified Institutional Header */}
      <Header currentRole={role} />

      {/* Main Workspace with Desktop Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <Sidebar
          currentRole={role}
          activeModule={activeModule}
          onSelectModule={(mod) => setActiveModule(mod)}
          onLogout={() => setRole(null)}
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
