import React from 'react';
import { UserRole } from '../types/crm';
import {
  LayoutDashboard,
  KanbanSquare,
  Users,
  BarChart3,
  Settings,
  ClipboardPlus,
  Bike,
  Receipt,
  Wrench,
  Clock,
  PackageCheck,
  CheckCircle2,
  Package,
  AlertTriangle,
  ArrowDownToLine,
  Smartphone,
  BookOpen,
  MessageCircle,
  LogOut,
  ShieldCheck,
  Calendar,
  DollarSign,
  Wallet,
  Building2,
  Tag,
  AlertCircle,
  History,
  ShoppingCart,
  Boxes,
  HeartHandshake,
  UserCircle,
  ArrowLeft,
  Bell,
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: number | string;
}

interface SidebarProps {
  currentRole: UserRole;
  activeModule: string;
  onSelectModule: (moduleId: string) => void;
  onLogout: () => void;
  isAdminUser?: boolean;
  onReturnToAdmin?: () => void;
  userName?: string;
  username?: string;
  moduleBadges?: Record<string, number | string | undefined>;
}

export const getNavItemsForRole = (role: UserRole): NavItem[] => {
  switch (role) {
    case 'admin':
      return [
        { id: 'dashboard', label: 'Dashboard & KPIs', icon: LayoutDashboard },
        { id: 'inventory', label: 'Inventario & Catálogo', icon: Package },
        { id: 'finances', label: 'Finanzas, Gastos & SAT', icon: DollarSign },
        { id: 'payables', label: 'Cuentas x Cobrar/Pagar', icon: Wallet },
        { id: 'payroll', label: 'Nómina Formal e IMSS', icon: Building2 },
        { id: 'warranties', label: 'Marcas & Garantías B2B', icon: Tag },
        { id: 'kanban', label: 'Tablero OS', icon: KanbanSquare },
        { id: 'customers', label: 'Clientes CRM & Excel', icon: Users },
        { id: 'staff', label: 'Personal & Usuarios', icon: Users },
        { id: 'profeco', label: 'Contratos PROFECO', icon: ShieldCheck },
        { id: 'complaints', label: 'Quejas & CRM', icon: HeartHandshake },
        { id: 'reports', label: 'Reportes & Rentabilidad', icon: BarChart3 },
        { id: 'notifications', label: 'Notificaciones', icon: Bell },
        { id: 'settings', label: 'Ajustes & Supabase', icon: Settings },
        { id: 'profile', label: 'Mi Perfil', icon: UserCircle },
      ];
    case 'reception':
      return [
        { id: 'checkin', label: 'Recepción (Check-in)', icon: ClipboardPlus },
        { id: 'historial', label: 'Historial Check-in', icon: Calendar },
        { id: 'pos', label: 'Venta Mostrador & Caja', icon: ShoppingCart },
        { id: 'alerts', label: 'Entregas & Alertas', icon: AlertCircle },
        { id: 'profeco', label: 'Contrato PROFECO', icon: ShieldCheck },
        { id: 'kanban', label: 'Órdenes Activas', icon: KanbanSquare },
        { id: 'customers', label: 'Clientes CRM', icon: Users },
        { id: 'motorcycles', label: 'Motos', icon: Bike },
        { id: 'billing', label: 'Cotización & Cobro', icon: Receipt },
        { id: 'complaints', label: 'Quejas & CRM', icon: HeartHandshake },
        { id: 'campaigns', label: 'Campañas WhatsApp', icon: MessageCircle },
        { id: 'notifications', label: 'Notificaciones', icon: Bell },
        { id: 'profile', label: 'Mi Perfil', icon: UserCircle },
      ];
    case 'mechanic':
      return [
        { id: 'my_jobs', label: 'Trabajos Asignados', icon: Wrench },
        { id: 'stopwatch', label: 'Control de Horas', icon: Clock },
        { id: 'findings', label: 'Trabajos Adicionales', icon: AlertTriangle },
        { id: 'parts_req', label: 'Pedir Refacciones', icon: PackageCheck },
        { id: 'reentries', label: 'Garantías & Reingresos', icon: ShieldCheck },
        { id: 'quality', label: 'Pruebas & Calidad', icon: CheckCircle2 },
        { id: 'notifications', label: 'Notificaciones', icon: Bell },
        { id: 'profile', label: 'Mi Perfil', icon: UserCircle },
      ];
    case 'brand_control':
      return [
        { id: 'vento', label: 'Vento', icon: Tag, badge: 'VENTO' },
        { id: 'dinamo', label: 'Dinamo', icon: Tag, badge: 'DINAMO' },
        { id: 'mb', label: 'MB Motos', icon: Tag, badge: 'MB' },
        { id: 'bds', label: 'BDS', icon: Tag, badge: 'BDS' },
        { id: 'veloci', label: 'Veloci', icon: Tag, badge: 'VELOCI' },
        { id: 'carabela', label: 'Carabela', icon: Tag, badge: 'CARABELA' },
        { id: 'notifications', label: 'Notificaciones', icon: Bell },
        { id: 'profile', label: 'Mi Perfil', icon: UserCircle },
      ];
    case 'warehouse':
      return [
        { id: 'catalog', label: 'Catálogo de Repuestos', icon: Package },
        { id: 'requests', label: 'Surtir a Taller', icon: PackageCheck },
        { id: 'entries', label: 'Compras & Proveedores', icon: ArrowDownToLine },
        { id: 'kardex', label: 'Kardex de Movimientos', icon: History },
        { id: 'division', label: 'Taller vs Mostrador', icon: Boxes },
        { id: 'audit', label: 'Conteo Físico vs Sistema', icon: CheckCircle2 },
        { id: 'low_stock', label: 'Alertas Bajo Stock', icon: AlertTriangle },
        { id: 'notifications', label: 'Notificaciones', icon: Bell },
        { id: 'profile', label: 'Mi Perfil', icon: UserCircle },
      ];
    case 'client':
      return [
        { id: 'status', label: 'Estatus en Vivo', icon: Smartphone },
        { id: 'quote', label: 'Aprobar Cotización', icon: Receipt },
        { id: 'carnet', label: 'Carnet de Servicio', icon: BookOpen },
        { id: 'complaints', label: 'Quejas & Satisfacción', icon: HeartHandshake },
        { id: 'contact', label: 'Soporte & Garantía', icon: ShieldCheck },
        { id: 'profile', label: 'Mi Perfil', icon: UserCircle },
      ];
    default:
      return [];
  }
};

export const Sidebar: React.FC<SidebarProps> = ({
  currentRole,
  activeModule,
  onSelectModule,
  onLogout,
  isAdminUser = false,
  onReturnToAdmin,
  userName,
  username,
  moduleBadges = {},
}) => {
  const items = getNavItemsForRole(currentRole);

  return (
    <aside className="hidden lg:flex flex-col w-64 bg-[#010101] border-r border-[#AAA8A9]/20 text-[#AAA8A9] shrink-0 min-h-[calc(100vh-53px)] select-none">
      {/* Role Title Bar */}
      <div className="px-5 py-4 border-b border-[#AAA8A9]/20">
        <span className="text-[10px] font-bold tracking-widest uppercase text-[#AAA8A9]">
          Módulos de Trabajo
        </span>
        <h2 className="text-sm font-extrabold text-white mt-0.5">
          {currentRole === 'admin' && 'Administración & KPIs'}
          {currentRole === 'reception' && 'Recepción & Asesoría'}
          {currentRole === 'brand_control' && 'Control de Marcas'}
          {currentRole === 'mechanic' && 'Taller & Mecánicos'}
          {currentRole === 'warehouse' && 'Almacén & Refacciones'}
          {currentRole === 'client' && 'Portal de Clientes'}
        </h2>
        {userName && (
          <p className="text-[11px] text-neutral-400 mt-1 truncate">
            {userName} {username ? <span className="font-mono text-neutral-500">(@{username})</span> : null}
          </p>
        )}
      </div>

      {/* Nav List */}
      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          const dynamicBadge = moduleBadges[item.id];
          const resolvedBadge = dynamicBadge !== undefined ? dynamicBadge : item.badge;
          const isNumericAlert = typeof resolvedBadge === 'number' && resolvedBadge > 0;

          return (
            <button
              key={item.id}
              onClick={() => onSelectModule(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                isActive
                  ? 'bg-[#DD040F] text-white shadow-md shadow-[#DD040F]/30'
                  : 'text-[#AAA8A9] hover:bg-[#141414] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#AAA8A9]'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {resolvedBadge !== undefined && resolvedBadge !== 0 && (
                <span
                  className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full shrink-0 ${
                    isNumericAlert
                      ? isActive
                        ? 'bg-white text-[#DD040F]'
                        : 'bg-[#DD040F] text-white'
                      : 'bg-[#181818] text-[#AAA8A9]'
                  }`}
                >
                  {typeof resolvedBadge === 'number' && resolvedBadge > 99 ? '99+' : resolvedBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Session Footer */}
      <div className="p-3 border-t border-[#AAA8A9]/20 space-y-1.5">
        {isAdminUser && currentRole !== 'admin' && onReturnToAdmin && (
          <button
            type="button"
            onClick={onReturnToAdmin}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#DD040F]/20 hover:bg-[#DD040F] border border-[#DD040F]/40 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a Administrador</span>
          </button>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#AAA8A9] hover:text-[#DD040F] hover:bg-[#141414] transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
};
