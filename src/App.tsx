import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { CRMProvider, useCRM } from './context/CRMContext';
import { AppNotification, UserRole } from './types/crm';
import { LoginView } from './components/LoginView';
import { ProfileView } from './components/ProfileView';
import { NotificationsView } from './components/NotificationsView';
import { FloatingNotifications } from './components/FloatingNotifications';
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
  const {
    authUser,
    isAdminUser,
    role,
    setRole,
    logout,
    orders,
    inventory,
    complaints,
    unreadNotificationsCount,
  } = useCRM();
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const pendingModuleRef = useRef<string | null>(null);
  const isOnline = useOnlineStatus();

  // Whenever the active role changes, switch to pending module (if navigating from a notification) or default module
  useEffect(() => {
    if (role) {
      if (pendingModuleRef.current) {
        setActiveModule(pendingModuleRef.current);
        pendingModuleRef.current = null;
      } else {
        setActiveModule(ROLE_DEFAULT_MODULE[role] || 'dashboard');
      }
    }
  }, [role]);

  const handleNotificationNavigate = useCallback(
    (notif: AppNotification) => {
      const targetMod = notif.targetModule || 'notifications';
      if (isAdminUser && notif.targetRole !== role && notif.targetRole !== 'client') {
        pendingModuleRef.current = targetMod;
        setRole(notif.targetRole);
      } else {
        setActiveModule(targetMod);
      }
    },
    [isAdminUser, role, setRole]
  );

  // Live operational badge counts for Sidebar & BottomBar
  const moduleBadges = useMemo<Record<string, number | undefined>>(() => {
    if (!authUser || role === 'client') return {};

    const pendingPartsRequests = orders.reduce((acc, o) => {
      if (o.status === 'entregado') return acc;
      const undispensed = (o.items || []).filter((i) => i.type === 'repuesto' && !i.isDispensed).length;
      return acc + undispensed;
    }, 0);

    const lowStockCount = inventory.filter((item) => item.stock <= (item.minStock || 0)).length;

    const receptionAlertsCount = orders.filter(
      (o) =>
        o.status === 'listo_entrega' ||
        (o.additionalFindings || []).some((f) => !f.approvedByClient)
    ).length;

    const myActiveJobsCount = orders.filter((o) => {
      if (o.status === 'entregado') return false;
      if (authUser.role === 'mechanic') {
        return o.assignedMechanicId === authUser.id;
      }
      return Boolean(o.assignedMechanicId);
    }).length;

    const openComplaintsCount = complaints.filter((c) => c.status !== 'resuelta').length;

    return {
      notifications: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
      requests: pendingPartsRequests > 0 ? pendingPartsRequests : undefined,
      low_stock: lowStockCount > 0 ? lowStockCount : undefined,
      alerts: receptionAlertsCount > 0 ? receptionAlertsCount : undefined,
      my_jobs: myActiveJobsCount > 0 ? myActiveJobsCount : undefined,
      complaints: openComplaintsCount > 0 ? openComplaintsCount : undefined,
    };
  }, [authUser, role, orders, inventory, complaints, unreadNotificationsCount]);

  // Sistema 100% privado: si no hay sesión autenticada, mostrar únicamente el formulario de inicio de sesión
  if (!authUser || !role) {
    return (
      <>
        <LoginView />
        <GlobalToast />
      </>
    );
  }

  // Render view corresponding to active role (or unified ProfileView / NotificationsView)
  const renderRoleView = () => {
    if (activeModule === 'profile') {
      return <ProfileView />;
    }

    if (activeModule === 'notifications' && role !== 'client') {
      return <NotificationsView onNavigate={handleNotificationNavigate} />;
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
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F8F9FA] flex flex-col text-[#010101] font-sans selection:bg-[#DD040F] selection:text-white">
      {/* Offline Banner if network drops */}
      {!isOnline && (
        <div className="bg-[#010101] text-white text-xs font-bold py-1.5 px-4 text-center flex items-center justify-center gap-2 sticky top-0 z-50 border-b border-[#DD040F]">
          <WifiOff className="w-4 h-4 text-[#DD040F] shrink-0" />
          <span>Modo Sin Conexión — Los datos se sincronizarán localmente en tu dispositivo.</span>
        </div>
      )}

      {/* Admin Multi-Role Preview Indicator Banner */}
      {isAdminUser && role !== 'admin' && (
        <div className="bg-[#181818] text-white text-xs py-1.5 px-3 sm:px-4 border-b border-[#DD040F]/40 flex flex-wrap items-center justify-center sm:justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#DD040F] shrink-0" />
            <span className="truncate">
              Navegando como <strong className="text-white">{ROLE_LABELS[role]}</strong> (sesión de Administrador)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRole('admin')}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#DD040F] hover:bg-[#b5030c] text-white text-[11px] font-bold transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Volver a Admin</span>
          </button>
        </div>
      )}

      {/* Unified Institutional Header */}
      <Header
        currentRole={role}
        onOpenProfile={() => setActiveModule('profile')}
        onOpenNotifications={() => setActiveModule('notifications')}
        onNavigateNotification={handleNotificationNavigate}
      />

      {/* Main Workspace with Desktop Sidebar */}
      <div className="flex-1 flex min-w-0 w-full overflow-x-hidden">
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
          moduleBadges={moduleBadges}
        />

        {/* Dynamic Center Work Area with responsive margins */}
        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-5 md:p-6 lg:p-8 pb-24 lg:pb-12 max-w-7xl mx-auto w-full transition-all">
          {renderRoleView()}
        </main>
      </div>

      {/* Mobile & Tablet Fixed Bottom Navigation Bar */}
      <BottomBar
        currentRole={role}
        activeModule={activeModule}
        onSelectModule={(mod) => setActiveModule(mod)}
        moduleBadges={moduleBadges}
      />

      {/* Floating Real-Time Notification Popups with Sound Beep (Staff only) */}
      {role !== 'client' && <FloatingNotifications onNavigate={handleNotificationNavigate} />}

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
