import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  UserRole,
  Customer,
  Motorcycle,
  ServiceOrder,
  InventoryItem,
  StaffUser,
  WorkshopSettings,
  OrderStatus,
  ServiceItem,
  PaymentRecord,
  QualityCheckItem,
  KPIData,
  ProfecoContract,
  Expense,
  Supplier,
  SupplierInvoice,
  PayrollRecord,
  CashCut,
  CounterSale,
  InventoryMovement,
  BrandWarranty,
  CustomerComplaint,
  BrandControlData,
  BrandControlKey,
  AppNotification,
  NotificationCategory,
  NotificationPriority,
  CustomerVisitRecord,
} from '../types/crm';
import {
  initialCustomers,
  initialMotorcycles,
  initialOrders,
  initialInventory,
  initialStaff,
  initialWorkshopSettings,
  initialProfecoContracts,
  initialExpenses,
  initialSuppliers,
  initialSupplierInvoices,
  initialPayroll,
  initialCashCuts,
  initialCounterSales,
  initialInventoryMovements,
  initialBrandWarranties,
  initialComplaints,
  initialBrandControlData,
} from '../data/sampleData';
import {
  getEnvSupabaseConfig,
  resolveSupabaseConfig,
  normalizeSupabaseUrl,
  supabaseSelect,
  supabaseSelectAll,
  supabaseUpsert,
  supabaseUpsertChunked,
  supabaseDeleteById,
  supabaseDeleteByIds,
  supabaseDeleteWhere,
  supabaseRpc,
  testSupabaseEndpoint,
  SUPABASE_DATA_TABLES,
} from '../lib/supabase';
import {
  settingsToRow,
  rowToSettings,
  staffToRow,
  rowToStaff,
  customerToRow,
  rowToCustomer,
  motorcycleToRow,
  rowToMotorcycle,
  inventoryToRow,
  rowToInventory,
  orderToRow,
  rowToOrder,
  profecoToRow,
  rowToProfeco,
  expenseToRow,
  rowToExpense,
  supplierToRow,
  rowToSupplier,
  supplierInvoiceToRow,
  rowToSupplierInvoice,
  payrollToRow,
  rowToPayroll,
  cashCutToRow,
  rowToCashCut,
  counterSaleToRow,
  rowToCounterSale,
  movementToRow,
  rowToMovement,
  warrantyToRow,
  rowToWarranty,
  complaintToRow,
  rowToComplaint,
  brandControlRecordToRow,
  rowsToBrandControlData,
  notificationToRow,
  rowToNotification,
  customerVisitToRow,
  rowToCustomerVisit,
} from '../lib/supabaseMappers';
import { buildVisitFingerprint, normalizeBranchName } from '../lib/customerVisitsExcel';
import { subscribeToNotificationsRealtime } from '../lib/supabaseRealtime';
import {
  playNotificationBeep,
  registerAudioUnlock,
  getNotificationSoundPreference,
  saveNotificationSoundPreference,
} from '../lib/notificationSound';
import { hashRolePin, verifyRolePin } from '../lib/security';

export type SupabaseSyncStatus = 'idle' | 'syncing' | 'connected' | 'needs_schema' | 'error';

export interface ToastNotification {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface InventoryEntryPayload {
  itemId: string;
  quantity: number;
  newCostPrice?: number;
  supplierId?: string;
  invoiceNumber?: string;
  dueDate?: string;
  createPayable?: boolean;
  user?: string;
  notes?: string;
}

export interface SaveUserAccountPayload {
  id?: string;
  fullName: string;
  username: string;
  password?: string;
  role: UserRole;
  phone: string;
  email: string;
  specialty?: string;
  commissionPercentage: number;
  baseSalary?: number;
  payrollFrequency?: 'semanal' | 'quincenal' | 'mensual';
  nssIMSS?: string;
  curp?: string;
  bankAccount?: string;
  active?: boolean;
}

export interface UpdateOwnProfilePayload {
  fullName: string;
  phone: string;
  email: string;
  specialty?: string;
  currentPassword?: string;
  newPassword?: string;
}

export interface ClientPortalLookupResult {
  ok: boolean;
  found?: boolean;
  order?: ServiceOrder | null;
  history?: ServiceOrder[];
  complaints?: CustomerComplaint[];
  workshop?: Partial<WorkshopSettings>;
  error?: string;
}

export interface ClientPortalActionResult {
  ok: boolean;
  order?: ServiceOrder;
  complaint?: CustomerComplaint;
  error?: string;
}

export interface SendNotificationPayload {
  targetRole: UserRole;
  targetUserId?: string;
  category: NotificationCategory;
  priority?: NotificationPriority;
  title: string;
  message: string;
  targetModule?: string;
  referenceId?: string;
  forceLocalPopup?: boolean;
}

export interface ImportCustomerVisitsResult {
  importedVisits: number;
  skippedDuplicates: number;
  addedCustomers: number;
  addedMotorcycles: number;
  syncedToSupabase: boolean;
  supabaseError?: string;
}

interface CRMContextType {
  role: UserRole | null;
  setRole: (role: UserRole | null) => void;
  authUser: StaffUser | null;
  isAdminUser: boolean;
  hasSupabaseConfig: boolean;
  lastSyncError: string | null;
  loginWithCredentials: (
    username: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; needsSchema?: boolean; missingConfig?: boolean }>;
  logout: () => Promise<void>;
  saveUserAccount: (
    payload: SaveUserAccountPayload
  ) => Promise<{ ok: boolean; staffId?: string; error?: string }>;
  deleteUserAccount: (staffId: string) => Promise<{ ok: boolean; error?: string }>;
  updateOwnProfile: (
    payload: UpdateOwnProfilePayload
  ) => Promise<{ ok: boolean; error?: string }>;
  clientLookupOrder: (query: string) => Promise<ClientPortalLookupResult>;
  clientPerformOrderAction: (
    orderId: string,
    action: 'toggle_item_approval' | 'approve_finding' | 'submit_rating' | 'submit_complaint',
    payload: Record<string, unknown>
  ) => Promise<ClientPortalActionResult>;
  customers: Customer[];
  motorcycles: Motorcycle[];
  orders: ServiceOrder[];
  inventory: InventoryItem[];
  staff: StaffUser[];
  settings: WorkshopSettings;
  isSampleDataCleared: boolean;
  clearAllSampleData: () => Promise<void>;
  restoreSampleData: () => Promise<void>;

  // Customers & Motorcycles
  addCustomer: (
    customer: Omit<Customer, 'id' | 'createdAt' | 'motorcycleIds'>,
    motorcycle?: Omit<Motorcycle, 'id' | 'customerId'>
  ) => { customer: Customer; motorcycle?: Motorcycle };
  updateCustomer: (id: string, updates: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addMotorcycle: (customerId: string, motorcycle: Omit<Motorcycle, 'id' | 'customerId'>) => Motorcycle;
  updateMotorcycle: (id: string, updates: Partial<Motorcycle>) => void;
  deleteMotorcycle: (id: string) => void;

  // Customer Visit Records (Base Excel por Sucursal)
  customerVisitRecords: CustomerVisitRecord[];
  addCustomerVisitRecord: (record: Omit<CustomerVisitRecord, 'id' | 'createdAt'>) => CustomerVisitRecord;
  updateCustomerVisitRecord: (id: string, updates: Partial<CustomerVisitRecord>) => void;
  deleteCustomerVisitRecord: (id: string) => void;
  deleteCustomerVisitsByBranch: (branch: string) => Promise<{ ok: boolean; error?: string }>;
  importCustomerVisitsBulk: (
    records: Omit<CustomerVisitRecord, 'id' | 'createdAt'>[],
    options?: { syncToCrm?: boolean; skipDuplicates?: boolean }
  ) => Promise<ImportCustomerVisitsResult>;

  // Orders
  createServiceOrder: (orderData: Partial<ServiceOrder>) => ServiceOrder;
  updateServiceOrder: (orderId: string, updates: Partial<ServiceOrder>) => void;
  deleteServiceOrder: (orderId: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  addItemToOrder: (orderId: string, item: Omit<ServiceItem, 'id'>) => void;
  removeOrderItem: (orderId: string, itemId: string) => void;
  toggleItemApproval: (orderId: string, itemId: string, approved: boolean) => void;
  dispenseInventoryItem: (orderId: string, itemId: string) => { success: boolean; error?: string };
  toggleOrderTimer: (orderId: string, mechanicId: string, mechanicName: string) => void;
  registerPayment: (orderId: string, payment: Omit<PaymentRecord, 'id'>) => void;
  updateQualityChecklist: (orderId: string, checklist: QualityCheckItem[], washed: boolean) => void;
  completeOrderCheckout: (orderId: string, signature: string, notes: string) => void;
  submitSatisfactionRating: (orderId: string, stars: number, comment?: string) => void;
  addFindingToOrder: (
    orderId: string,
    finding: { description: string; estimatedCost: number; reportedBy: string; photos?: string[] }
  ) => void;
  approveFinding: (orderId: string, findingId: string, approved: boolean) => void;

  // Inventory
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => void;
  updateInventoryItem: (id: string, updates: Partial<InventoryItem>) => void;
  deleteInventoryItem: (id: string) => void;
  deleteInventoryItemsBulk: (ids: string[]) => void;
  adjustInventoryStock: (id: string, delta: number, meta?: { reason?: string; user?: string; recordKardex?: boolean }) => void;
  registerInventoryEntry: (payload: InventoryEntryPayload) => { success: boolean; error?: string };
  importInventoryBulk: (
    items: Omit<InventoryItem, 'id'>[],
    mode?: 'upsert' | 'replace' | 'append'
  ) => Promise<{ added: number; updated: number; total: number }>;
  clearInventory: () => void;

  // Staff
  addStaff: (user: Omit<StaffUser, 'id'>) => void;
  updateStaff: (id: string, updates: Partial<StaffUser>) => void;
  deleteStaff: (id: string) => void;

  // Contratos de Adhesión PROFECO
  profecoContracts: ProfecoContract[];
  addProfecoContract: (contract: Omit<ProfecoContract, 'id' | 'createdAt' | 'updatedAt'>) => ProfecoContract;
  updateProfecoContract: (id: string, updates: Partial<ProfecoContract>) => void;
  deleteProfecoContract: (id: string) => void;

  // Finanzas & Gastos
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, 'id'>) => Expense;
  deleteExpense: (id: string) => void;

  // Proveedores & Cuentas por Pagar
  suppliers: Supplier[];
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Supplier;
  updateSupplier: (id: string, updates: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  supplierInvoices: SupplierInvoice[];
  addSupplierInvoice: (invoice: Omit<SupplierInvoice, 'id'>) => SupplierInvoice;
  registerSupplierPayment: (invoiceId: string, amount: number, paymentMethod?: 'efectivo' | 'tarjeta' | 'transferencia') => void;

  // Nómina Formal para Contadora
  payrollRecords: PayrollRecord[];
  addPayrollRecord: (record: Omit<PayrollRecord, 'id'>) => PayrollRecord;
  updatePayrollRecord: (id: string, updates: Partial<PayrollRecord>) => void;

  // Caja y Arqueo Diario
  cashCuts: CashCut[];
  openCashCut: (initialCash: number, date?: string) => CashCut;
  closeCashCut: (id: string, actualCash: number, closedBy: string, notes?: string) => void;

  // Ventas de Mostrador
  counterSales: CounterSale[];
  createCounterSale: (sale: Omit<CounterSale, 'id' | 'folio'>) => CounterSale;

  // Kardex
  inventoryMovements: InventoryMovement[];
  recordInventoryMovement: (movement: Omit<InventoryMovement, 'id' | 'date'>) => void;

  // Marcas & Garantías (Vento, Dinamo, Italika, etc.)
  brandWarranties: BrandWarranty[];
  addBrandWarranty: (warranty: Omit<BrandWarranty, 'id'>) => BrandWarranty;
  updateBrandWarranty: (id: string, updates: Partial<BrandWarranty>) => void;

  // Quejas & CRM
  complaints: CustomerComplaint[];
  addComplaint: (complaint: Omit<CustomerComplaint, 'id' | 'date'>) => CustomerComplaint;
  resolveComplaint: (id: string, resolutionNotes: string) => void;

  // Control de Marcas (Vento, Dinamo, MB, BDS, Veloci, Carabela)
  brandControlData: BrandControlData;
  addBrandControlRecord: (brand: BrandControlKey, record: any) => void;
  updateBrandControlRecord: (brand: BrandControlKey, id: string, updates: any) => void;
  deleteBrandControlRecord: (brand: BrandControlKey, id: string) => void;

  // Settings, Security PINs, Toasts & Supabase
  updateSettings: (updates: Partial<WorkshopSettings>) => void;
  supabaseStatus: SupabaseSyncStatus;
  lastSyncedAt: string | null;
  syncFromSupabase: (options?: { silent?: boolean }) => Promise<{ success: boolean; message: string }>;
  testSupabaseConnection: () => Promise<{ success: boolean; tablesReady?: boolean; message: string }>;
  clearSupabaseRecords: () => Promise<{ success: boolean; message: string }>;

  // Role PIN Access Control (in-memory unlocked session, SHA-256 hashes in settings)
  isRoleLocked: (targetRole: UserRole) => boolean;
  hasRolePin: (targetRole: UserRole) => boolean;
  unlockRole: (targetRole: UserRole, pin: string) => Promise<boolean>;
  setRolePin: (targetRole: UserRole, newPin: string) => Promise<void>;
  clearRolePin: (targetRole: UserRole) => void;

  // Global In-App Toasts
  toast: ToastNotification | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;

  // Sistema de Notificaciones en Tiempo Real entre Roles
  notifications: AppNotification[];
  allNotifications: AppNotification[];
  unreadNotificationsCount: number;
  floatingNotifications: AppNotification[];
  notificationSoundEnabled: boolean;
  setNotificationSoundEnabled: (enabled: boolean) => void;
  realtimeStatus: 'connected' | 'connecting' | 'disconnected';
  sendNotification: (payload: SendNotificationPayload) => AppNotification | null;
  markNotificationRead: (id: string, isRead?: boolean) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  dismissFloatingNotification: (id: string) => void;
  triggerTestNotification: (priority?: NotificationPriority) => void;

  // KPIs
  kpis: KPIData;
}

const CRMContext = createContext<CRMContextType | undefined>(undefined);

const STORAGE_KEYS = {
  ROLE: 'crm_motos_active_role',
  CUSTOMERS: 'crm_motos_customers_v1',
  MOTORCYCLES: 'crm_motos_motorcycles_v1',
  ORDERS: 'crm_motos_orders_v1',
  INVENTORY: 'crm_motos_inventory_v1',
  STAFF: 'crm_motos_staff_v1',
  SETTINGS: 'crm_motos_settings_v1',
  PROFECO_CONTRACTS: 'crm_motos_profeco_contracts_v1',
  EXPENSES: 'crm_motos_expenses_v1',
  SUPPLIERS: 'crm_motos_suppliers_v1',
  SUPPLIER_INVOICES: 'crm_motos_supplier_invoices_v1',
  PAYROLL: 'crm_motos_payroll_v1',
  CASH_CUTS: 'crm_motos_cash_cuts_v1',
  COUNTER_SALES: 'crm_motos_counter_sales_v1',
  MOVEMENTS: 'crm_motos_movements_v1',
  WARRANTIES: 'crm_motos_warranties_v1',
  COMPLAINTS: 'crm_motos_complaints_v1',
  BRAND_CONTROL: 'crm_motos_brand_control_v1',
  NOTIFICATIONS: 'crm_motos_notifications_v1',
  CUSTOMER_VISITS: 'crm_motos_customer_visits_v1',
  SAMPLE_CLEARED: 'crm_motos_sample_cleared',
};

const EMPTY_BRAND_CONTROL: BrandControlData = {
  vento: [],
  dinamo: [],
  mb: [],
  bds: [],
  veloci: [],
  carabela: [],
};

// Sets de IDs de muestra para limpiar selectivamente sin borrar registros reales del usuario
const SAMPLE_IDS = {
  customers: new Set(initialCustomers.map((i) => i.id)),
  motorcycles: new Set(initialMotorcycles.map((i) => i.id)),
  orders: new Set(initialOrders.map((i) => i.id)),
  inventory: new Set(initialInventory.map((i) => i.id)),
  staff: new Set(initialStaff.map((i) => i.id)),
  profecoContracts: new Set(initialProfecoContracts.map((i) => i.id)),
  expenses: new Set(initialExpenses.map((i) => i.id)),
  suppliers: new Set(initialSuppliers.map((i) => i.id)),
  supplierInvoices: new Set(initialSupplierInvoices.map((i) => i.id)),
  payroll: new Set(initialPayroll.map((i) => i.id)),
  cashCuts: new Set(initialCashCuts.map((i) => i.id)),
  counterSales: new Set(initialCounterSales.map((i) => i.id)),
  movements: new Set(initialInventoryMovements.map((i) => i.id)),
  warranties: new Set(initialBrandWarranties.map((i) => i.id)),
  complaints: new Set(initialComplaints.map((i) => i.id)),
  brandControl: {
    vento: new Set(initialBrandControlData.vento.map((i) => i.id)),
    dinamo: new Set(initialBrandControlData.dinamo.map((i) => i.id)),
    mb: new Set(initialBrandControlData.mb.map((i) => i.id)),
    bds: new Set(initialBrandControlData.bds.map((i) => i.id)),
    veloci: new Set(initialBrandControlData.veloci.map((i) => i.id)),
    carabela: new Set(initialBrandControlData.carabela.map((i) => i.id)),
  },
};

function safeSetLocalStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    console.warn(`LocalStorage quota warning (${key}):`, err);
  }
}

function buildDefaultAdminStaff(workshopSettings: WorkshopSettings): StaffUser {
  return {
    id: 'admin-1',
    fullName: 'Administrador Principal',
    role: 'admin',
    phone: workshopSettings.phone,
    email: workshopSettings.email,
    active: true,
    commissionPercentage: 0,
    specialty: 'Administración Taller',
    jobsCompleted: 0,
    baseSalary: 12000,
    payrollFrequency: 'quincenal',
  };
}

export const CRMProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Autenticación estrictamente en memoria (nunca guardar tokens ni bypass de rol en localStorage)
  const [authUser, setAuthUser] = useState<StaffUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [role, setRoleState] = useState<UserRole | null>(null);

  useEffect(() => {
    // Limpiar clave legacy de rol en localStorage para garantizar acceso privado siempre
    localStorage.removeItem(STORAGE_KEYS.ROLE);
  }, []);

  const [isSampleDataCleared, setIsSampleDataCleared] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
  });

  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseSyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const lastWriteErrorToastRef = useRef<number>(0);
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  // Unlocked roles live in React memory only (never stored in localStorage)
  const [unlockedRoles, setUnlockedRoles] = useState<Record<string, boolean>>({});
  const lastLocalMutationRef = useRef<number>(0);
  const authTokenRef = useRef<string | null>(null);
  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  // Sistema de Notificaciones en Tiempo Real + Sonido Beep + Ventanas Flotantes
  const [rawNotifications, setRawNotifications] = useState<AppNotification[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      return saved ? (JSON.parse(saved) as AppNotification[]) : [];
    } catch {
      return [];
    }
  });
  const [floatingNotifications, setFloatingNotifications] = useState<AppNotification[]>([]);
  const [notificationSoundEnabled, setNotificationSoundEnabledState] = useState<boolean>(() =>
    getNotificationSoundPreference()
  );
  const [realtimeStatus, setRealtimeStatus] = useState<'connected' | 'connecting' | 'disconnected'>(
    'disconnected'
  );

  const roleRef = useRef<UserRole | null>(role);
  const authUserRef = useRef<StaffUser | null>(authUser);
  const soundEnabledRef = useRef<boolean>(notificationSoundEnabled);
  const localSentNotifIdsRef = useRef<Set<string>>(new Set());
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const hasHydratedNotifsRef = useRef<boolean>(false);
  const floatingTimersRef = useRef<Map<string, number>>(new Map());
  const realtimeSyncDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);
  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);
  useEffect(() => {
    soundEnabledRef.current = notificationSoundEnabled;
  }, [notificationSoundEnabled]);

  useEffect(() => {
    registerAudioUnlock();
    const timersMap = floatingTimersRef.current;
    return () => {
      timersMap.forEach((t) => window.clearTimeout(t));
      timersMap.clear();
      if (realtimeSyncDebounceRef.current) {
        window.clearTimeout(realtimeSyncDebounceRef.current);
      }
    };
  }, []);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(rawNotifications.slice(0, 200)));
  }, [rawNotifications]);

  const setNotificationSoundEnabled = useCallback((enabled: boolean) => {
    setNotificationSoundEnabledState(enabled);
    soundEnabledRef.current = enabled;
    saveNotificationSoundPreference(enabled);
  }, []);

  const isNotificationForViewer = useCallback(
    (notif: AppNotification, activeRole: UserRole | null, user: StaffUser | null): boolean => {
      if (!activeRole || !user || activeRole === 'client' || user.role === 'client') return false;
      if (notif.targetRole !== activeRole) return false;
      if (notif.targetUserId) {
        if (user.role === 'admin') return true;
        return notif.targetUserId === user.id;
      }
      return true;
    },
    []
  );

  const dismissFloatingNotification = useCallback((id: string) => {
    const existingTimer = floatingTimersRef.current.get(id);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      floatingTimersRef.current.delete(id);
    }
    setFloatingNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const enqueueFloatingNotification = useCallback(
    (notif: AppNotification) => {
      setFloatingNotifications((prev) => {
        const filtered = prev.filter((n) => n.id !== notif.id);
        return [notif, ...filtered].slice(0, 4);
      });

      if (soundEnabledRef.current) {
        playNotificationBeep(notif.priority);
      }

      const prevTimer = floatingTimersRef.current.get(notif.id);
      if (prevTimer) window.clearTimeout(prevTimer);

      const durationMs = notif.priority === 'urgente' ? 14000 : notif.priority === 'alta' ? 10000 : 8000;
      const timerId = window.setTimeout(() => {
        setFloatingNotifications((prev) => prev.filter((n) => n.id !== notif.id));
        floatingTimersRef.current.delete(notif.id);
      }, durationMs);
      floatingTimersRef.current.set(notif.id, timerId);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, type });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  const [settings, setSettings] = useState<WorkshopSettings>(() => {
    const envCfg = getEnvSupabaseConfig();
    const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as WorkshopSettings;
        return {
          ...initialWorkshopSettings,
          ...parsed,
          supabaseUrl: normalizeSupabaseUrl(parsed.supabaseUrl || envCfg.url || ''),
        };
      } catch (e) {
        console.error(e);
      }
    }
    return {
      ...initialWorkshopSettings,
      supabaseUrl: envCfg.url || '',
      supabaseAnonKey: '',
    };
  });

  const [customers, setCustomers] = useState<Customer[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialCustomers;
  });

  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.MOTORCYCLES);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialMotorcycles;
  });

  const [orders, setOrders] = useState<ServiceOrder[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.ORDERS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialOrders;
  });

  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.INVENTORY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialInventory;
  });

  const [staff, setStaff] = useState<StaffUser[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.STAFF);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [buildDefaultAdminStaff(initialWorkshopSettings)] : initialStaff;
  });

  const [profecoContracts, setProfecoContracts] = useState<ProfecoContract[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.PROFECO_CONTRACTS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialProfecoContracts;
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialExpenses;
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.SUPPLIERS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialSuppliers;
  });

  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoice[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.SUPPLIER_INVOICES);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialSupplierInvoices;
  });

  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.PAYROLL);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialPayroll;
  });

  const [cashCuts, setCashCuts] = useState<CashCut[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.CASH_CUTS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialCashCuts;
  });

  const [counterSales, setCounterSales] = useState<CounterSale[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.COUNTER_SALES);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialCounterSales;
  });

  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.MOVEMENTS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialInventoryMovements;
  });

  const [brandWarranties, setBrandWarranties] = useState<BrandWarranty[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.WARRANTIES);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialBrandWarranties;
  });

  const [complaints, setComplaints] = useState<CustomerComplaint[]>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? [] : initialComplaints;
  });

  const [brandControlData, setBrandControlData] = useState<BrandControlData>(() => {
    const sampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    const saved = localStorage.getItem(STORAGE_KEYS.BRAND_CONTROL);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return sampleCleared ? { ...EMPTY_BRAND_CONTROL } : initialBrandControlData;
  });

  const [customerVisitRecords, setCustomerVisitRecords] = useState<CustomerVisitRecord[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CUSTOMER_VISITS);
    if (saved) {
      try {
        return JSON.parse(saved) as CustomerVisitRecord[];
      } catch (e) {
        console.error(e);
      }
    }
    return [];
  });

  // Refs para acceder siempre a la configuración más reciente en operaciones asíncronas
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const sampleClearedRef = useRef(isSampleDataCleared);
  useEffect(() => {
    sampleClearedRef.current = isSampleDataCleared;
  }, [isSampleDataCleared]);

  const getActiveConfig = useCallback(() => {
    return resolveSupabaseConfig(settingsRef.current.supabaseUrl, settingsRef.current.supabaseAnonKey);
  }, []);

  const hasSupabaseConfig = Boolean(
    resolveSupabaseConfig(settings.supabaseUrl, settings.supabaseAnonKey)
  );

  const reportSupabaseWriteResult = useCallback(
    (table: string, res: { ok: boolean; error: string | null }) => {
      if (res.ok) {
        setLastSyncError(null);
        return;
      }
      const msg = `Error guardando en Supabase (${table}): ${res.error || 'Error de conexión'}`;
      console.error(msg);
      setLastSyncError(msg);
      const now = Date.now();
      if (now - lastWriteErrorToastRef.current > 4000) {
        lastWriteErrorToastRef.current = now;
        showToast(msg, 'error');
      }
    },
    [showToast]
  );

  const syncUpsertBg = useCallback(
    (table: string, rows: Record<string, unknown> | Record<string, unknown>[], onConflict?: string) => {
      lastLocalMutationRef.current = Date.now();
      const cfg = getActiveConfig();
      if (!cfg) return;
      void supabaseUpsert(cfg, table, rows, onConflict).then((res) =>
        reportSupabaseWriteResult(table, res)
      );
    },
    [getActiveConfig, reportSupabaseWriteResult]
  );

  const syncDeleteByIdBg = useCallback(
    (table: string, id: string) => {
      lastLocalMutationRef.current = Date.now();
      const cfg = getActiveConfig();
      if (!cfg) return;
      void supabaseDeleteById(cfg, table, id).then((res) =>
        reportSupabaseWriteResult(table, res)
      );
    },
    [getActiveConfig, reportSupabaseWriteResult]
  );

  const syncDeleteByIdsBg = useCallback(
    (table: string, ids: string[]) => {
      lastLocalMutationRef.current = Date.now();
      const cfg = getActiveConfig();
      if (!cfg) return;
      void supabaseDeleteByIds(cfg, table, ids).then((res) =>
        reportSupabaseWriteResult(table, res)
      );
    },
    [getActiveConfig, reportSupabaseWriteResult]
  );

  // ============================================================================
  // SINCRONIZACIÓN E HIDRATACIÓN DESDE SUPABASE
  // ============================================================================
  const syncFromSupabase = useCallback(async (options?: { silent?: boolean }): Promise<{ success: boolean; message: string }> => {
    const cfg = getActiveConfig();
    if (!cfg) {
      setSupabaseStatus('idle');
      return { success: false, message: 'No hay URL o llave de Supabase configuradas.' };
    }

    // AISLAMIENTO PORTAL CLIENTE: si la sesión es rol 'client', nunca descargar tablas internas del taller
    if (authUser?.role === 'client') {
      const publicWs = await supabaseSelect<Record<string, any>>(
        cfg,
        'workshop_settings',
        'select=workshop_name,address,phone,whatsapp,email,logo_url,currency_symbol,tax_percentage,warranty_policy,profeco_registration_number,profeco_schedule_attention&id=eq.default'
      );
      if (publicWs.data && publicWs.data.length > 0) {
        const { settings: safeWorkshop } = rowToSettings(publicWs.data[0], settingsRef.current);
        setSettings(safeWorkshop);
      }
      setSupabaseStatus('connected');
      setLastSyncedAt(new Date().toISOString());
      return { success: true, message: 'Portal Cliente conectado en modo seguro aislado.' };
    }

    // Evitar sobrescribir cambios optimistas locales recién realizados durante polling silencioso
    if (options?.silent && Date.now() - lastLocalMutationRef.current < 4500) {
      return { success: true, message: 'Sincronización diferida por escritura local reciente.' };
    }

    if (!options?.silent) {
      setSupabaseStatus('syncing');
    }

    // 1. Consultar workshop_settings primero para verificar esquema y bandera sample_data_cleared
    const wsRes = await supabaseSelect<Record<string, any>>(cfg, 'workshop_settings', 'select=*&id=eq.default');
    if (wsRes.error) {
      if (wsRes.status === 404 || wsRes.error.includes('PGRST205') || wsRes.error.includes('does not exist')) {
        setSupabaseStatus('needs_schema');
        return {
          success: false,
          message: 'Conexión activa, pero falta ejecutar el script SQL en Supabase para crear las tablas.',
        };
      }
      setSupabaseStatus('error');
      setLastSyncError(wsRes.error);
      return { success: false, message: `Error consultando Supabase: ${wsRes.error}` };
    }

    const localSampleCleared = localStorage.getItem(STORAGE_KEYS.SAMPLE_CLEARED) === 'true';
    let effectiveSampleCleared = localSampleCleared;

    if (wsRes.data && wsRes.data.length > 0) {
      const { settings: remoteSettings, sampleDataCleared: remoteSampleCleared } = rowToSettings(
        wsRes.data[0],
        settingsRef.current
      );
      setSettings(remoteSettings);

      if (remoteSampleCleared) {
        // Supabase indica que los datos de muestra fueron borrados: bloquear recarga local permanentemente
        effectiveSampleCleared = true;
        localStorage.setItem(STORAGE_KEYS.SAMPLE_CLEARED, 'true');
        setIsSampleDataCleared(true);
      } else if (localSampleCleared) {
        // El usuario ya borró la muestra en este navegador: sincronizar el borrado hacia Supabase
        effectiveSampleCleared = true;
        await supabaseUpsert(cfg, 'workshop_settings', settingsToRow(remoteSettings, true), 'id');
        await Promise.all(
          SUPABASE_DATA_TABLES.map((t) => supabaseDeleteWhere(cfg, t, 'is_sample=eq.true'))
        );
      } else {
        setIsSampleDataCleared(false);
      }
    } else if (localSampleCleared) {
      // No existía registro en workshop_settings aún: persistir la bandera sample_data_cleared = true
      await supabaseUpsert(cfg, 'workshop_settings', settingsToRow(settingsRef.current, true), 'id');
    }

    // 2. Descargar todas las tablas en paralelo (con paginación Range para tablas grandes >1,000 filas)
    const [
      staffRes,
      custRes,
      motoRes,
      invRes,
      ordRes,
      profRes,
      expRes,
      supRes,
      sinvRes,
      payRes,
      cutRes,
      csaleRes,
      movRes,
      warRes,
      cmpRes,
      bcRes,
      notifRes,
      visitRes,
    ] = await Promise.all([
      supabaseSelect<Record<string, any>>(cfg, 'staff', 'select=*&order=created_at.asc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'customers', 'select=*&order=created_at.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'motorcycles', 'select=*&order=created_at.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'inventory', 'select=*&order=descripcion.asc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'service_orders', 'select=*&order=order_number.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'profeco_contracts', 'select=*&order=created_at.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'expenses', 'select=*&order=date.desc'),
      supabaseSelect<Record<string, any>>(cfg, 'suppliers', 'select=*&order=name.asc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'supplier_invoices', 'select=*&order=date.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'payroll_records', 'select=*&order=created_at.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'cash_cuts', 'select=*&order=date.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'counter_sales', 'select=*&order=date.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'inventory_movements', 'select=*&order=date.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'brand_warranties', 'select=*&order=claim_date.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'customer_complaints', 'select=*&order=date.desc'),
      supabaseSelectAll<Record<string, any>>(cfg, 'brand_control_records', 'select=*&order=created_at.desc'),
      supabaseSelect<Record<string, any>>(cfg, 'notifications', 'select=*&order=created_at.desc&limit=200'),
      supabaseSelectAll<Record<string, any>>(cfg, 'customer_visit_records', 'select=*&order=created_at.desc'),
    ]);

    const filterSample = (rows: Record<string, any>[]) =>
      effectiveSampleCleared ? rows.filter((r) => !r.is_sample) : rows;

    if (staffRes.data) {
      const mapped = filterSample(staffRes.data).map(rowToStaff);
      setStaff(mapped.length > 0 ? mapped : [buildDefaultAdminStaff(settingsRef.current)]);
    }
    if (custRes.data) setCustomers(filterSample(custRes.data).map(rowToCustomer));
    if (motoRes.data) setMotorcycles(filterSample(motoRes.data).map(rowToMotorcycle));
    if (invRes.data) setInventory(filterSample(invRes.data).map(rowToInventory));
    if (ordRes.data) setOrders(filterSample(ordRes.data).map(rowToOrder));
    if (profRes.data) setProfecoContracts(filterSample(profRes.data).map(rowToProfeco));
    if (expRes.data) setExpenses(filterSample(expRes.data).map(rowToExpense));
    if (supRes.data) setSuppliers(filterSample(supRes.data).map(rowToSupplier));
    if (sinvRes.data) setSupplierInvoices(filterSample(sinvRes.data).map(rowToSupplierInvoice));
    if (payRes.data) setPayrollRecords(filterSample(payRes.data).map(rowToPayroll));
    if (cutRes.data) setCashCuts(filterSample(cutRes.data).map(rowToCashCut));
    if (csaleRes.data) setCounterSales(filterSample(csaleRes.data).map(rowToCounterSale));
    if (movRes.data) setInventoryMovements(filterSample(movRes.data).map(rowToMovement));
    if (warRes.data) setBrandWarranties(filterSample(warRes.data).map(rowToWarranty));
    if (cmpRes.data) setComplaints(filterSample(cmpRes.data).map(rowToComplaint));
    if (bcRes.data) setBrandControlData(rowsToBrandControlData(filterSample(bcRes.data)));
    if (visitRes.data) setCustomerVisitRecords(filterSample(visitRes.data).map(rowToCustomerVisit));
    if (notifRes.data) {
      const mappedNotifs = filterSample(notifRes.data).map(rowToNotification);
      if (hasHydratedNotifsRef.current) {
        // Detectar nuevas alertas llegadas desde otro dispositivo (respaldo si el WebSocket se reconectó)
        mappedNotifs.forEach((n) => {
          if (
            !seenNotifIdsRef.current.has(n.id) &&
            !localSentNotifIdsRef.current.has(n.id) &&
            !n.isRead &&
            isNotificationForViewer(n, roleRef.current, authUserRef.current)
          ) {
            enqueueFloatingNotification(n);
          }
          seenNotifIdsRef.current.add(n.id);
        });
      } else {
        mappedNotifs.forEach((n) => seenNotifIdsRef.current.add(n.id));
        hasHydratedNotifsRef.current = true;
      }
      setRawNotifications(mappedNotifs);
    }

    setSupabaseStatus('connected');
    setLastSyncError(null);
    setLastSyncedAt(new Date().toISOString());
    return {
      success: true,
      message: 'Datos sincronizados correctamente desde Supabase.',
    };
  }, [getActiveConfig, authUser?.role, isNotificationForViewer, enqueueFloatingNotification]);

  // Hidratación automática al autenticar sesión y sincronización multi-dispositivo solo si hay sesión activa
  useEffect(() => {
    if (!authUser) return;
    void syncFromSupabase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.id]);

  // Sincronización automática multi-dispositivo (polling cada 20s + al recuperar foco) — omitido en Portal Cliente aislado
  useEffect(() => {
    if (!authUser || authUser.role === 'client' || supabaseStatus !== 'connected') return;
    const intervalMs = Math.max(10, settings.autoSyncIntervalSeconds || 20) * 1000;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromSupabase({ silent: true });
      }
    }, intervalMs);

    const handleFocus = () => {
      void syncFromSupabase({ silent: true });
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [authUser, supabaseStatus, settings.autoSyncIntervalSeconds, syncFromSupabase]);

  // Canal WebSocket en Tiempo Real para Notificaciones entre Roles (excluido Portal Cliente)
  useEffect(() => {
    if (!authUser || authUser.role === 'client') {
      setRealtimeStatus('disconnected');
      return;
    }
    const cfg = getActiveConfig();
    if (!cfg) {
      setRealtimeStatus('disconnected');
      return;
    }

    setRealtimeStatus('connecting');
    const unsubscribe = subscribeToNotificationsRealtime(cfg, {
      onInsert: (incoming) => {
        const isLocal = localSentNotifIdsRef.current.has(incoming.id);
        const alreadySeen = seenNotifIdsRef.current.has(incoming.id);
        seenNotifIdsRef.current.add(incoming.id);

        setRawNotifications((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          return [incoming, ...prev].slice(0, 200);
        });

        if (
          !isLocal &&
          !alreadySeen &&
          !incoming.isRead &&
          isNotificationForViewer(incoming, roleRef.current, authUserRef.current)
        ) {
          enqueueFloatingNotification(incoming);

          // Refrescar tablas operativas en segundo plano para mostrar la orden/pieza nueva de inmediato
          if (realtimeSyncDebounceRef.current) {
            window.clearTimeout(realtimeSyncDebounceRef.current);
          }
          realtimeSyncDebounceRef.current = window.setTimeout(() => {
            void syncFromSupabase({ silent: true });
          }, 900);
        }
      },
      onUpdate: (updated) => {
        setRawNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        if (updated.isRead) {
          dismissFloatingNotification(updated.id);
        }
      },
      onDelete: (deletedId) => {
        setRawNotifications((prev) => prev.filter((n) => n.id !== deletedId));
        dismissFloatingNotification(deletedId);
      },
      onStatusChange: (status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected');
        } else {
          setRealtimeStatus('disconnected');
        }
      },
    });

    return () => {
      unsubscribe();
      setRealtimeStatus('disconnected');
    };
  }, [
    authUser,
    hasSupabaseConfig,
    getActiveConfig,
    isNotificationForViewer,
    enqueueFloatingNotification,
    dismissFloatingNotification,
    syncFromSupabase,
  ]);

  // ============================================================================
  // MÉTODOS DEL SISTEMA DE NOTIFICACIONES ENTRE ROLES
  // ============================================================================
  const sendNotification = useCallback(
    (payload: SendNotificationPayload): AppNotification | null => {
      // Nunca enviar notificaciones internas del taller hacia el Portal Cliente
      if (payload.targetRole === 'client') return null;

      const senderRole: UserRole | 'system' = roleRef.current || authUserRef.current?.role || 'system';
      const senderName = authUserRef.current?.fullName || 'Sistema QROMOTOS';

      const notif: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        targetRole: payload.targetRole,
        targetUserId: payload.targetUserId,
        senderRole,
        senderName,
        category: payload.category,
        priority: payload.priority || 'normal',
        title: payload.title.trim(),
        message: payload.message.trim(),
        targetModule: payload.targetModule,
        referenceId: payload.referenceId,
        isRead: false,
        createdAt: new Date().toISOString(),
      };

      localSentNotifIdsRef.current.add(notif.id);
      seenNotifIdsRef.current.add(notif.id);
      setRawNotifications((prev) => [notif, ...prev].slice(0, 200));

      const cfg = getActiveConfig();
      if (cfg) {
        void supabaseUpsert(cfg, 'notifications', notificationToRow(notif, false), 'id').then((res) => {
          if (!res.ok) {
            console.warn('No se pudo persistir notificación en Supabase (¿falta ejecutar SQL actualizado?):', res.error);
          }
        });
      }

      if (payload.forceLocalPopup && isNotificationForViewer(notif, roleRef.current, authUserRef.current)) {
        enqueueFloatingNotification(notif);
      }

      return notif;
    },
    [getActiveConfig, isNotificationForViewer, enqueueFloatingNotification]
  );

  const markNotificationRead = useCallback(
    (id: string, isRead = true) => {
      const readAt = isRead ? new Date().toISOString() : undefined;
      setRawNotifications((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          const updated: AppNotification = { ...n, isRead, readAt };
          const cfg = getActiveConfig();
          if (cfg) {
            void supabaseUpsert(cfg, 'notifications', notificationToRow(updated, false), 'id');
          }
          return updated;
        })
      );
      if (isRead) {
        dismissFloatingNotification(id);
      }
    },
    [getActiveConfig, dismissFloatingNotification]
  );

  const markAllNotificationsRead = useCallback(() => {
    const activeRole = roleRef.current;
    const user = authUserRef.current;
    const nowIso = new Date().toISOString();
    const toUpdate: AppNotification[] = [];

    setRawNotifications((prev) =>
      prev.map((n) => {
        if (!n.isRead && isNotificationForViewer(n, activeRole, user)) {
          const updated: AppNotification = { ...n, isRead: true, readAt: nowIso };
          toUpdate.push(updated);
          return updated;
        }
        return n;
      })
    );

    setFloatingNotifications([]);
    floatingTimersRef.current.forEach((t) => window.clearTimeout(t));
    floatingTimersRef.current.clear();

    const cfg = getActiveConfig();
    if (cfg && toUpdate.length > 0) {
      void supabaseUpsert(
        cfg,
        'notifications',
        toUpdate.map((u) => notificationToRow(u, false)),
        'id'
      );
    }
  }, [getActiveConfig, isNotificationForViewer]);

  const deleteNotification = useCallback(
    (id: string) => {
      setRawNotifications((prev) => prev.filter((n) => n.id !== id));
      dismissFloatingNotification(id);
      const cfg = getActiveConfig();
      if (cfg) {
        void supabaseDeleteById(cfg, 'notifications', id);
      }
    },
    [getActiveConfig, dismissFloatingNotification]
  );

  const triggerTestNotification = useCallback(
    (priority: NotificationPriority = 'alta') => {
      const current = roleRef.current || 'admin';
      const previewNotif: AppNotification = {
        id: `preview-${Date.now()}`,
        targetRole: current === 'client' ? 'admin' : current,
        senderRole: 'system',
        senderName: 'Prueba de Alerta QROMOTOS',
        category: 'sistema',
        priority,
        title:
          priority === 'urgente'
            ? 'Alerta Urgente de Prueba (Triple Beep)'
            : priority === 'alta'
            ? 'Aviso Prioritario de Prueba (Doble Beep)'
            : 'Notificación de Prueba (Tono Normal)',
        message:
          'Las ventanas flotantes y el sonido de notificaciones entre roles están funcionando correctamente en este dispositivo.',
        targetModule: 'notifications',
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      enqueueFloatingNotification(previewNotif);
    },
    [enqueueFloatingNotification]
  );

  const visibleNotifications = React.useMemo(() => {
    return rawNotifications.filter((n) => isNotificationForViewer(n, role, authUser));
  }, [rawNotifications, role, authUser, isNotificationForViewer]);

  const unreadNotificationsCount = React.useMemo(() => {
    return visibleNotifications.filter((n) => !n.isRead).length;
  }, [visibleNotifications]);

  // ============================================================================
  // AUTENTICACIÓN PRIVADA, SESIÓN Y PERFIL (SUPABASE RPC + PGCRYPTO)
  // ============================================================================
  const loginWithCredentials = useCallback(
    async (
      username: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; needsSchema?: boolean; missingConfig?: boolean }> => {
      const cfg = getActiveConfig();
      if (!cfg) {
        return {
          ok: false,
          missingConfig: true,
          error:
            'No se encontró la configuración de Supabase (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY). Configura las variables de entorno en tu proyecto y vuelve a desplegar.',
        };
      }

      const res = await supabaseRpc<{ ok: boolean; token?: string; user?: StaffUser; error?: string }>(
        cfg,
        'authenticate_user',
        {
          p_username: username.trim().toLowerCase(),
          p_password: password,
        }
      );

      if (res.error) {
        const missingFn =
          res.status === 404 ||
          res.code === 'PGRST202' ||
          res.error.includes('Could not find the function') ||
          res.error.includes('authenticate_user');
        if (missingFn) {
          return {
            ok: false,
            needsSchema: true,
            error:
              'Aún falta ejecutar el script SQL actualizado en tu proyecto de Supabase para activar el inicio de sesión cifrado.',
          };
        }
        return { ok: false, error: `Error de conexión con el servidor: ${res.error}` };
      }

      if (!res.data || !res.data.ok || !res.data.user || !res.data.token) {
        return { ok: false, error: res.data?.error || 'Usuario o contraseña incorrectos.' };
      }

      const authenticatedUser = res.data.user;
      setAuthToken(res.data.token);
      authTokenRef.current = res.data.token;
      setAuthUser(authenticatedUser);
      setRoleState(authenticatedUser.role);
      setUnlockedRoles({
        admin: authenticatedUser.role === 'admin',
        reception: authenticatedUser.role === 'admin' || authenticatedUser.role === 'reception',
        brand_control: authenticatedUser.role === 'admin' || authenticatedUser.role === 'brand_control',
        mechanic: authenticatedUser.role === 'admin' || authenticatedUser.role === 'mechanic',
        warehouse: authenticatedUser.role === 'admin' || authenticatedUser.role === 'warehouse',
        client: true,
      });

      return { ok: true };
    },
    [getActiveConfig]
  );

  // ============================================================================
  // PORTAL CLIENTE AISLADO (CONSULTA Y ACCIONES VÍA RPC EN SERVIDOR)
  // ============================================================================
  const clientLookupOrder = useCallback(
    async (query: string): Promise<ClientPortalLookupResult> => {
      const cfg = getActiveConfig();
      const token = authTokenRef.current;
      if (!cfg || !token) {
        return { ok: false, error: 'Tu sesión no está activa.' };
      }

      const res = await supabaseRpc<{
        ok: boolean;
        found?: boolean;
        order?: Record<string, any> | null;
        history?: Record<string, any>[];
        complaints?: Record<string, any>[];
        workshop?: Partial<WorkshopSettings>;
        error?: string;
      }>(cfg, 'client_lookup_order', {
        p_token: token,
        p_query: query.trim(),
      });

      if (res.error) {
        return { ok: false, error: res.error };
      }
      if (!res.data?.ok) {
        return { ok: false, error: res.data?.error || 'No se pudo realizar la consulta.' };
      }

      return {
        ok: true,
        found: Boolean(res.data.found),
        order: res.data.order ? rowToOrder(res.data.order) : null,
        history: Array.isArray(res.data.history) ? res.data.history.map(rowToOrder) : [],
        complaints: Array.isArray(res.data.complaints) ? res.data.complaints.map(rowToComplaint) : [],
        workshop: res.data.workshop,
      };
    },
    [getActiveConfig]
  );

  const clientPerformOrderAction = useCallback(
    async (
      orderId: string,
      action: 'toggle_item_approval' | 'approve_finding' | 'submit_rating' | 'submit_complaint',
      payload: Record<string, unknown>
    ): Promise<ClientPortalActionResult> => {
      const cfg = getActiveConfig();
      const token = authTokenRef.current;
      if (!cfg || !token) {
        return { ok: false, error: 'Tu sesión no está activa.' };
      }

      const res = await supabaseRpc<{
        ok: boolean;
        order?: Record<string, any>;
        complaint?: Record<string, any>;
        error?: string;
      }>(cfg, 'client_order_action', {
        p_token: token,
        p_order_id: orderId,
        p_action: action,
        p_payload: payload,
      });

      if (res.error) {
        return { ok: false, error: res.error };
      }
      if (!res.data?.ok) {
        return { ok: false, error: res.data?.error || 'No se pudo completar la acción.' };
      }

      const mappedOrder = res.data.order ? rowToOrder(res.data.order) : undefined;
      const mappedComplaint = res.data.complaint ? rowToComplaint(res.data.complaint) : undefined;

      // Mantener sincronía local si un administrador está probando el Portal Cliente
      if (mappedOrder && authUser?.role === 'admin') {
        setOrders((prev) => prev.map((o) => (o.id === mappedOrder.id ? mappedOrder : o)));
      }
      if (mappedComplaint && authUser?.role === 'admin') {
        setComplaints((prev) => [mappedComplaint, ...prev]);
      }

      return { ok: true, order: mappedOrder, complaint: mappedComplaint };
    },
    [getActiveConfig, authUser?.role]
  );

  const logout = useCallback(async (): Promise<void> => {
    const token = authTokenRef.current;
    const cfg = getActiveConfig();
    if (cfg && token) {
      void supabaseRpc(cfg, 'logout_session', { p_token: token });
    }
    setAuthToken(null);
    authTokenRef.current = null;
    setAuthUser(null);
    setRoleState(null);
    setUnlockedRoles({});
    setFloatingNotifications([]);
    hasHydratedNotifsRef.current = false;
    seenNotifIdsRef.current.clear();
    localStorage.removeItem(STORAGE_KEYS.ROLE);
  }, [getActiveConfig]);

  const saveUserAccount = useCallback(
    async (
      payload: SaveUserAccountPayload
    ): Promise<{ ok: boolean; staffId?: string; error?: string }> => {
      const cfg = getActiveConfig();
      const token = authTokenRef.current;
      if (!cfg || !token) {
        return { ok: false, error: 'Tu sesión de administrador no está activa.' };
      }

      const cleanUsername = payload.username.trim().toLowerCase();
      const targetId = payload.id || `staff-${Date.now()}`;

      const res = await supabaseRpc<{ ok: boolean; staffId?: string; username?: string; error?: string }>(
        cfg,
        'admin_upsert_user_account',
        {
          p_token: token,
          p_staff_id: targetId,
          p_full_name: payload.fullName.trim(),
          p_username: cleanUsername,
          p_password: payload.password ? payload.password : null,
          p_role: payload.role,
          p_phone: payload.phone.trim(),
          p_email: payload.email.trim(),
          p_specialty: (payload.specialty || '').trim(),
          p_commission: Number(payload.commissionPercentage || 0),
          p_base_salary: Number(payload.baseSalary || 0),
          p_payroll_frequency: payload.payrollFrequency || 'quincenal',
          p_nss_imss: (payload.nssIMSS || '').trim(),
          p_curp: (payload.curp || '').trim().toUpperCase(),
          p_bank_account: (payload.bankAccount || '').trim(),
          p_active: payload.active ?? true,
        }
      );

      if (res.error) {
        return { ok: false, error: res.error };
      }
      if (!res.data?.ok) {
        return { ok: false, error: res.data?.error || 'No se pudo guardar el usuario.' };
      }

      const finalId = res.data.staffId || targetId;
      lastLocalMutationRef.current = Date.now();

      setStaff((prev) => {
        const exists = prev.some((s) => s.id === finalId);
        const updatedUser: StaffUser = {
          id: finalId,
          fullName: payload.fullName.trim(),
          username: cleanUsername || undefined,
          role: payload.role,
          phone: payload.phone.trim(),
          email: payload.email.trim(),
          active: payload.active ?? true,
          hasCredentials: Boolean(cleanUsername),
          commissionPercentage: Number(payload.commissionPercentage || 0),
          specialty: (payload.specialty || '').trim(),
          jobsCompleted: exists ? prev.find((s) => s.id === finalId)?.jobsCompleted || 0 : 0,
          baseSalary: Number(payload.baseSalary || 0),
          payrollFrequency: payload.payrollFrequency || 'quincenal',
          nssIMSS: (payload.nssIMSS || '').trim() || undefined,
          curp: (payload.curp || '').trim().toUpperCase() || undefined,
          bankAccount: (payload.bankAccount || '').trim() || undefined,
        };
        if (exists) {
          return prev.map((s) => (s.id === finalId ? { ...s, ...updatedUser } : s));
        }
        return [...prev, updatedUser];
      });

      setAuthUser((prev) => {
        if (!prev || prev.id !== finalId) return prev;
        return {
          ...prev,
          fullName: payload.fullName.trim(),
          username: cleanUsername || prev.username,
          phone: payload.phone.trim(),
          email: payload.email.trim(),
          specialty: (payload.specialty || '').trim(),
          commissionPercentage: Number(payload.commissionPercentage || 0),
          baseSalary: Number(payload.baseSalary || 0),
          payrollFrequency: payload.payrollFrequency || prev.payrollFrequency,
          nssIMSS: (payload.nssIMSS || '').trim() || prev.nssIMSS,
          curp: (payload.curp || '').trim().toUpperCase() || prev.curp,
          bankAccount: (payload.bankAccount || '').trim() || prev.bankAccount,
        };
      });

      return { ok: true, staffId: finalId };
    },
    [getActiveConfig]
  );

  const deleteUserAccount = useCallback(
    async (staffId: string): Promise<{ ok: boolean; error?: string }> => {
      const cfg = getActiveConfig();
      const token = authTokenRef.current;
      if (!cfg || !token) {
        return { ok: false, error: 'Tu sesión de administrador no está activa.' };
      }

      const res = await supabaseRpc<{ ok: boolean; error?: string }>(cfg, 'admin_delete_user_account', {
        p_token: token,
        p_staff_id: staffId,
      });

      if (res.error) return { ok: false, error: res.error };
      if (!res.data?.ok) return { ok: false, error: res.data?.error || 'No se pudo eliminar el usuario.' };

      lastLocalMutationRef.current = Date.now();
      setStaff((prev) => prev.filter((s) => s.id !== staffId));
      return { ok: true };
    },
    [getActiveConfig]
  );

  const updateOwnProfile = useCallback(
    async (payload: UpdateOwnProfilePayload): Promise<{ ok: boolean; error?: string }> => {
      const cfg = getActiveConfig();
      const token = authTokenRef.current;
      if (!cfg || !token) {
        return { ok: false, error: 'Sesión no válida. Inicia sesión nuevamente.' };
      }

      const res = await supabaseRpc<{ ok: boolean; user?: StaffUser; error?: string }>(
        cfg,
        'update_own_profile',
        {
          p_token: token,
          p_full_name: payload.fullName.trim(),
          p_phone: payload.phone.trim(),
          p_email: payload.email.trim(),
          p_specialty: (payload.specialty || '').trim(),
          p_current_password: payload.currentPassword || null,
          p_new_password: payload.newPassword || null,
        }
      );

      if (res.error) return { ok: false, error: res.error };
      if (!res.data?.ok || !res.data.user) {
        return { ok: false, error: res.data?.error || 'No se pudo actualizar tu perfil.' };
      }

      const updated = res.data.user;
      lastLocalMutationRef.current = Date.now();
      setAuthUser(updated);
      setStaff((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)));
      return { ok: true };
    },
    [getActiveConfig]
  );

  // Role PIN access control helpers
  const hasRolePin = useCallback(
    (targetRole: UserRole) => Boolean(settings.rolePinHashes?.[targetRole]),
    [settings.rolePinHashes]
  );

  const isRoleLocked = useCallback(
    (targetRole: UserRole) => {
      if (targetRole === 'client') return false;
      const hash = settings.rolePinHashes?.[targetRole];
      if (!hash) return false;
      return !unlockedRoles[targetRole];
    },
    [settings.rolePinHashes, unlockedRoles]
  );

  const unlockRole = useCallback(
    async (targetRole: UserRole, pin: string): Promise<boolean> => {
      const expectedHash = settingsRef.current.rolePinHashes?.[targetRole];
      if (!expectedHash) {
        setUnlockedRoles((prev) => ({ ...prev, [targetRole]: true }));
        return true;
      }
      const ok = await verifyRolePin(pin, expectedHash);
      if (ok) {
        setUnlockedRoles((prev) => ({ ...prev, [targetRole]: true }));
      }
      return ok;
    },
    []
  );

  const setRolePin = useCallback(async (targetRole: UserRole, newPin: string): Promise<void> => {
    const hashed = await hashRolePin(newPin);
    setUnlockedRoles((prev) => ({ ...prev, [targetRole]: true }));
    setSettings((prev) => {
      const nextSettings: WorkshopSettings = {
        ...prev,
        rolePinHashes: {
          ...(prev.rolePinHashes || {}),
          [targetRole]: hashed,
        },
      };
      settingsRef.current = nextSettings;
      const cfg = resolveSupabaseConfig(nextSettings.supabaseUrl, nextSettings.supabaseAnonKey);
      if (cfg) {
        lastLocalMutationRef.current = Date.now();
        void supabaseUpsert(cfg, 'workshop_settings', settingsToRow(nextSettings, sampleClearedRef.current), 'id');
      }
      return nextSettings;
    });
  }, []);

  const clearRolePin = useCallback((targetRole: UserRole) => {
    setSettings((prev) => {
      const nextHashes = { ...(prev.rolePinHashes || {}) };
      delete nextHashes[targetRole];
      const nextSettings: WorkshopSettings = {
        ...prev,
        rolePinHashes: nextHashes,
      };
      settingsRef.current = nextSettings;
      const cfg = resolveSupabaseConfig(nextSettings.supabaseUrl, nextSettings.supabaseAnonKey);
      if (cfg) {
        lastLocalMutationRef.current = Date.now();
        void supabaseUpsert(cfg, 'workshop_settings', settingsToRow(nextSettings, sampleClearedRef.current), 'id');
      }
      return nextSettings;
    });
  }, []);

  // Persistencia local de caché operativa (nunca persistir rol ni sesión; omitir imágenes base64 pesadas para no saturar los 5 MB de localStorage)
  const stripBase64Photos = (arr?: string[]) =>
    Array.isArray(arr) ? arr.filter((p) => typeof p === 'string' && !p.startsWith('data:image/')) : [];

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
  }, [customers]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.MOTORCYCLES, JSON.stringify(motorcycles));
  }, [motorcycles]);

  useEffect(() => {
    const lightOrders = orders.map((o) => ({
      ...o,
      checkIn: {
        ...o.checkIn,
        photos: stripBase64Photos(o.checkIn?.photos),
      },
      diagnosticPhotos: stripBase64Photos(o.diagnosticPhotos),
      additionalFindings: Array.isArray(o.additionalFindings)
        ? o.additionalFindings.map((f) => ({
            ...f,
            photos: stripBase64Photos(f.photos),
          }))
        : [],
    }));
    safeSetLocalStorage(STORAGE_KEYS.ORDERS, JSON.stringify(lightOrders));
  }, [orders]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.INVENTORY, JSON.stringify(inventory));
  }, [inventory]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.STAFF, JSON.stringify(staff));
  }, [staff]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.PROFECO_CONTRACTS, JSON.stringify(profecoContracts));
  }, [profecoContracts]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.SUPPLIERS, JSON.stringify(suppliers));
  }, [suppliers]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.SUPPLIER_INVOICES, JSON.stringify(supplierInvoices));
  }, [supplierInvoices]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.PAYROLL, JSON.stringify(payrollRecords));
  }, [payrollRecords]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.CASH_CUTS, JSON.stringify(cashCuts));
  }, [cashCuts]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.COUNTER_SALES, JSON.stringify(counterSales));
  }, [counterSales]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.MOVEMENTS, JSON.stringify(inventoryMovements));
  }, [inventoryMovements]);

  useEffect(() => {
    const lightWarranties = brandWarranties.map((w) => ({
      ...w,
      evidencePhotos: stripBase64Photos(w.evidencePhotos),
    }));
    safeSetLocalStorage(STORAGE_KEYS.WARRANTIES, JSON.stringify(lightWarranties));
  }, [brandWarranties]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
  }, [complaints]);

  useEffect(() => {
    const stripBrandList = <T extends Record<string, any>>(list: T[]): T[] =>
      (list || []).map((rec) =>
        Array.isArray(rec.evidencePhotos)
          ? { ...rec, evidencePhotos: stripBase64Photos(rec.evidencePhotos) }
          : rec
      );
    const lightBrandControl: BrandControlData = {
      vento: stripBrandList(brandControlData.vento),
      dinamo: stripBrandList(brandControlData.dinamo),
      mb: stripBrandList(brandControlData.mb),
      bds: stripBrandList(brandControlData.bds),
      veloci: stripBrandList(brandControlData.veloci),
      carabela: stripBrandList(brandControlData.carabela),
    };
    safeSetLocalStorage(STORAGE_KEYS.BRAND_CONTROL, JSON.stringify(lightBrandControl));
  }, [brandControlData]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.CUSTOMER_VISITS, JSON.stringify(customerVisitRecords));
  }, [customerVisitRecords]);

  const setRole = (newRole: UserRole | null) => {
    if (newRole === null) {
      void logout();
      return;
    }
    if (!authUser) return;
    // Separación estricta: solo el Administrador puede navegar en todos los roles
    if (authUser.role === 'admin') {
      setRoleState(newRole);
    } else {
      setRoleState(authUser.role);
    }
  };

  // ============================================================================
  // BORRADO PERMANENTE DE DATOS DE MUESTRA (NAVEGADOR + SUPABASE)
  // ============================================================================
  const clearAllSampleData = async (): Promise<void> => {
    // 1. Marcar inmediatamente en localStorage para que nunca vuelvan a cargarse los archivos del navegador
    localStorage.setItem(STORAGE_KEYS.SAMPLE_CLEARED, 'true');
    setIsSampleDataCleared(true);
    sampleClearedRef.current = true;

    // 2. Eliminar únicamente los registros de muestra en estado local (preservando registros reales creados por el usuario)
    const remainingCustomers = customers.filter((c) => !SAMPLE_IDS.customers.has(c.id));
    const remainingMotorcycles = motorcycles.filter((m) => !SAMPLE_IDS.motorcycles.has(m.id));
    const remainingOrders = orders.filter((o) => !SAMPLE_IDS.orders.has(o.id));
    const remainingInventory = inventory.filter((i) => !SAMPLE_IDS.inventory.has(i.id));
    const remainingProfeco = profecoContracts.filter((p) => !SAMPLE_IDS.profecoContracts.has(p.id));
    const remainingExpenses = expenses.filter((e) => !SAMPLE_IDS.expenses.has(e.id));
    const remainingSuppliers = suppliers.filter((s) => !SAMPLE_IDS.suppliers.has(s.id));
    const remainingSupplierInvoices = supplierInvoices.filter((si) => !SAMPLE_IDS.supplierInvoices.has(si.id));
    const remainingPayroll = payrollRecords.filter((p) => !SAMPLE_IDS.payroll.has(p.id));
    const remainingCashCuts = cashCuts.filter((c) => !SAMPLE_IDS.cashCuts.has(c.id));
    const remainingCounterSales = counterSales.filter((s) => !SAMPLE_IDS.counterSales.has(s.id));
    const remainingMovements = inventoryMovements.filter((m) => !SAMPLE_IDS.movements.has(m.id));
    const remainingWarranties = brandWarranties.filter((w) => !SAMPLE_IDS.warranties.has(w.id));
    const remainingComplaints = complaints.filter((c) => !SAMPLE_IDS.complaints.has(c.id));
    const remainingBrandControl: BrandControlData = {
      vento: brandControlData.vento.filter((r) => !SAMPLE_IDS.brandControl.vento.has(r.id)),
      dinamo: brandControlData.dinamo.filter((r) => !SAMPLE_IDS.brandControl.dinamo.has(r.id)),
      mb: brandControlData.mb.filter((r) => !SAMPLE_IDS.brandControl.mb.has(r.id)),
      bds: brandControlData.bds.filter((r) => !SAMPLE_IDS.brandControl.bds.has(r.id)),
      veloci: brandControlData.veloci.filter((r) => !SAMPLE_IDS.brandControl.veloci.has(r.id)),
      carabela: brandControlData.carabela.filter((r) => !SAMPLE_IDS.brandControl.carabela.has(r.id)),
    };

    const nonSampleStaff = staff.filter((u) => !SAMPLE_IDS.staff.has(u.id));
    const nextStaff = nonSampleStaff.length > 0 ? nonSampleStaff : [buildDefaultAdminStaff(settingsRef.current)];

    setCustomers(remainingCustomers);
    setMotorcycles(remainingMotorcycles);
    setOrders(remainingOrders);
    setInventory(remainingInventory);
    setProfecoContracts(remainingProfeco);
    setExpenses(remainingExpenses);
    setSuppliers(remainingSuppliers);
    setSupplierInvoices(remainingSupplierInvoices);
    setPayrollRecords(remainingPayroll);
    setCashCuts(remainingCashCuts);
    setCounterSales(remainingCounterSales);
    setInventoryMovements(remainingMovements);
    setBrandWarranties(remainingWarranties);
    setComplaints(remainingComplaints);
    setBrandControlData(remainingBrandControl);
    setStaff(nextStaff);

    // 3. Persistir el borrado en Supabase (is_sample = true) y activar sample_data_cleared = true en workshop_settings
    const cfg = getActiveConfig();
    if (cfg) {
      await Promise.all([
        supabaseUpsert(cfg, 'workshop_settings', settingsToRow(settingsRef.current, true), 'id'),
        ...SUPABASE_DATA_TABLES.map((table) => supabaseDeleteWhere(cfg, table, 'is_sample=eq.true')),
      ]);

      // Asegurar al menos un administrador real en staff remoto si quedó vacío
      if (nonSampleStaff.length === 0) {
        await supabaseUpsert(cfg, 'staff', staffToRow(nextStaff[0], false), 'id');
      }
    }
  };

  const restoreSampleData = async (): Promise<void> => {
    localStorage.removeItem(STORAGE_KEYS.SAMPLE_CLEARED);
    setIsSampleDataCleared(false);
    sampleClearedRef.current = false;

    setCustomers(initialCustomers);
    setMotorcycles(initialMotorcycles);
    setOrders(initialOrders);
    setInventory(initialInventory);
    // Preservar cuentas reales / permanentes de administrador y empleados al restaurar muestra
    setStaff((prev) => {
      const permanentUsers = prev.filter((u) => !SAMPLE_IDS.staff.has(u.id));
      const permIds = new Set(permanentUsers.map((u) => u.id));
      const sampleOnly = initialStaff.filter((u) => !permIds.has(u.id));
      return [...permanentUsers, ...sampleOnly];
    });
    setProfecoContracts(initialProfecoContracts);
    setExpenses(initialExpenses);
    setSuppliers(initialSuppliers);
    setSupplierInvoices(initialSupplierInvoices);
    setPayrollRecords(initialPayroll);
    setCashCuts(initialCashCuts);
    setCounterSales(initialCounterSales);
    setInventoryMovements(initialInventoryMovements);
    setBrandWarranties(initialBrandWarranties);
    setComplaints(initialComplaints);
    setBrandControlData(initialBrandControlData);

    const cfg = getActiveConfig();
    if (cfg) {
      const bcRows: Record<string, unknown>[] = [];
      (Object.keys(initialBrandControlData) as BrandControlKey[]).forEach((brand) => {
        (initialBrandControlData[brand] as any[]).forEach((rec) => {
          bcRows.push(brandControlRecordToRow(brand, rec, true));
        });
      });

      await Promise.all([
        supabaseUpsert(cfg, 'workshop_settings', settingsToRow(settingsRef.current, false), 'id'),
        supabaseUpsert(cfg, 'staff', initialStaff.map((s) => staffToRow(s, true)), 'id'),
        supabaseUpsert(cfg, 'customers', initialCustomers.map((c) => customerToRow(c, true)), 'id'),
        supabaseUpsert(cfg, 'motorcycles', initialMotorcycles.map((m) => motorcycleToRow(m, true)), 'id'),
        supabaseUpsert(cfg, 'inventory', initialInventory.map((i) => inventoryToRow(i, true)), 'clave'),
        supabaseUpsert(cfg, 'service_orders', initialOrders.map((o) => orderToRow(o, true)), 'id'),
        supabaseUpsert(cfg, 'profeco_contracts', initialProfecoContracts.map((p) => profecoToRow(p, true)), 'id'),
        supabaseUpsert(cfg, 'expenses', initialExpenses.map((e) => expenseToRow(e, true)), 'id'),
        supabaseUpsert(cfg, 'suppliers', initialSuppliers.map((s) => supplierToRow(s, true)), 'id'),
        supabaseUpsert(cfg, 'supplier_invoices', initialSupplierInvoices.map((si) => supplierInvoiceToRow(si, true)), 'id'),
        supabaseUpsert(cfg, 'payroll_records', initialPayroll.map((p) => payrollToRow(p, true)), 'id'),
        supabaseUpsert(cfg, 'cash_cuts', initialCashCuts.map((c) => cashCutToRow(c, true)), 'id'),
        supabaseUpsert(cfg, 'counter_sales', initialCounterSales.map((cs) => counterSaleToRow(cs, true)), 'id'),
        supabaseUpsert(cfg, 'inventory_movements', initialInventoryMovements.map((m) => movementToRow(m, true)), 'id'),
        supabaseUpsert(cfg, 'brand_warranties', initialBrandWarranties.map((w) => warrantyToRow(w, true)), 'id'),
        supabaseUpsert(cfg, 'customer_complaints', initialComplaints.map((c) => complaintToRow(c, true)), 'id'),
        supabaseUpsert(cfg, 'brand_control_records', bcRows, 'id'),
      ]);
    }
  };

  // ============================================================================
  // CUSTOMERS & MOTORCYCLES
  // ============================================================================
  const addCustomer = (
    custData: Omit<Customer, 'id' | 'createdAt' | 'motorcycleIds'>,
    motoData?: Omit<Motorcycle, 'id' | 'customerId'>
  ) => {
    const custId = `cust-${Date.now()}`;
    let createdMoto: Motorcycle | undefined;
    const motoIds: string[] = [];

    if (motoData) {
      const motoId = `moto-${Date.now()}`;
      createdMoto = {
        id: motoId,
        customerId: custId,
        ...motoData,
      };
      motoIds.push(motoId);
      setMotorcycles((prev) => [createdMoto!, ...prev]);
      syncUpsertBg('motorcycles', motorcycleToRow(createdMoto, false), 'id');
    }

    const newCustomer: Customer = {
      id: custId,
      createdAt: new Date().toISOString(),
      motorcycleIds: motoIds,
      ...custData,
    };

    setCustomers((prev) => [newCustomer, ...prev]);
    syncUpsertBg('customers', customerToRow(newCustomer, false), 'id');
    return { customer: newCustomer, motorcycle: createdMoto };
  };

  const updateCustomer = (id: string, updates: Partial<Customer>) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const updated = { ...c, ...updates };
        syncUpsertBg('customers', customerToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const deleteCustomer = (id: string) => {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    const motoIdsToDelete = motorcycles.filter((m) => m.customerId === id).map((m) => m.id);
    setMotorcycles((prev) => prev.filter((m) => m.customerId !== id));
    syncDeleteByIdBg('customers', id);
    if (motoIdsToDelete.length > 0) {
      syncDeleteByIdsBg('motorcycles', motoIdsToDelete);
    }
  };

  const addMotorcycle = (customerId: string, motoData: Omit<Motorcycle, 'id' | 'customerId'>) => {
    const newMoto: Motorcycle = {
      id: `moto-${Date.now()}`,
      customerId,
      ...motoData,
    };
    setMotorcycles((prev) => [newMoto, ...prev]);
    syncUpsertBg('motorcycles', motorcycleToRow(newMoto, false), 'id');

    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== customerId) return c;
        const updated = { ...c, motorcycleIds: [...c.motorcycleIds, newMoto.id] };
        syncUpsertBg('customers', customerToRow(updated, false), 'id');
        return updated;
      })
    );
    return newMoto;
  };

  const updateMotorcycle = (id: string, updates: Partial<Motorcycle>) => {
    setMotorcycles((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const updated = { ...m, ...updates };
        syncUpsertBg('motorcycles', motorcycleToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const deleteMotorcycle = (id: string) => {
    setMotorcycles((prev) => prev.filter((m) => m.id !== id));
    syncDeleteByIdBg('motorcycles', id);
    setCustomers((prev) =>
      prev.map((c) => {
        if (!c.motorcycleIds.includes(id)) return c;
        const updated = {
          ...c,
          motorcycleIds: c.motorcycleIds.filter((mid) => mid !== id),
        };
        syncUpsertBg('customers', customerToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  // ============================================================================
  // CUSTOMER VISIT RECORDS (BASE EXCEL POR SUCURSAL + SINCRONIZACIÓN CRM OPCIÓN A)
  // ============================================================================
  const addCustomerVisitRecord = (record: Omit<CustomerVisitRecord, 'id' | 'createdAt'>): CustomerVisitRecord => {
    const newRec: CustomerVisitRecord = {
      ...record,
      branch: normalizeBranchName(record.branch || 'LA LUZ'),
      id: `visit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setCustomerVisitRecords((prev) => [newRec, ...prev]);
    syncUpsertBg('customer_visit_records', customerVisitToRow(newRec, false), 'id');
    return newRec;
  };

  const updateCustomerVisitRecord = (id: string, updates: Partial<CustomerVisitRecord>) => {
    setCustomerVisitRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== id) return rec;
        const updated: CustomerVisitRecord = {
          ...rec,
          ...updates,
          branch: updates.branch ? normalizeBranchName(updates.branch) : rec.branch,
        };
        syncUpsertBg('customer_visit_records', customerVisitToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const deleteCustomerVisitRecord = (id: string) => {
    setCustomerVisitRecords((prev) => prev.filter((r) => r.id !== id));
    syncDeleteByIdBg('customer_visit_records', id);
  };

  const deleteCustomerVisitsByBranch = async (branch: string): Promise<{ ok: boolean; error?: string }> => {
    const targetBranch = normalizeBranchName(branch);
    lastLocalMutationRef.current = Date.now();
    setCustomerVisitRecords((prev) => prev.filter((r) => normalizeBranchName(r.branch) !== targetBranch));
    const cfg = getActiveConfig();
    if (!cfg) return { ok: true };
    const res = await supabaseDeleteWhere(
      cfg,
      'customer_visit_records',
      `branch=eq.${encodeURIComponent(targetBranch)}`
    );
    if (!res.ok) {
      return { ok: false, error: res.error || 'Error eliminando sucursal en Supabase' };
    }
    return { ok: true };
  };

  const importCustomerVisitsBulk = async (
    records: Omit<CustomerVisitRecord, 'id' | 'createdAt'>[],
    options?: { syncToCrm?: boolean; skipDuplicates?: boolean }
  ): Promise<ImportCustomerVisitsResult> => {
    const syncToCrm = options?.syncToCrm ?? true;
    const skipDuplicates = options?.skipDuplicates ?? true;
    const nowIso = new Date().toISOString();
    const baseTs = Date.now();

    const existingFingerprints = new Set(customerVisitRecords.map((r) => buildVisitFingerprint(r)));
    const newVisits: CustomerVisitRecord[] = [];
    let skippedDuplicates = 0;

    // Estructuras para sincronizar Clientes CRM y Motos únicas (Opción A)
    const custMapByPhone = new Map<string, Customer>();
    const custMapByName = new Map<string, Customer>();
    const workingCustomers = customers.map((c) => ({ ...c, motorcycleIds: [...(c.motorcycleIds || [])] }));
    const touchedCustomersMap = new Map<string, Customer>();

    const normalizePhone10 = (raw: string) => {
      const digits = (raw || '').replace(/\D/g, '');
      return digits.length >= 10 ? digits.slice(-10) : '';
    };
    const normalizeNameKey = (raw: string) =>
      (raw || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/\s+/g, ' ')
        .trim();

    const INVALID_NAME_KEYS = new Set(['', 'SIN NOMBRE', 'NO RECABADO', 'ILEGIBLE', 'INCOMPLETO', 'SIN DATOS']);

    for (const c of workingCustomers) {
      const p10 = normalizePhone10(c.phone || c.whatsapp);
      if (p10) custMapByPhone.set(p10, c);
      const nk = normalizeNameKey(c.fullName);
      if (nk && !INVALID_NAME_KEYS.has(nk)) custMapByName.set(nk, c);
    }

    const motoMapByKey = new Map<string, Motorcycle>();
    const workingMotorcycles = [...motorcycles];
    const newMotorcycles: Motorcycle[] = [];
    const newCustomers: Customer[] = [];

    const makeMotoKey = (custId: string, brand: string, model: string) =>
      `${custId}::${normalizeNameKey(brand)}::${normalizeNameKey(model)}`;

    for (const m of workingMotorcycles) {
      motoMapByKey.set(makeMotoKey(m.customerId, m.brand, m.model), m);
    }

    records.forEach((raw, idx) => {
      const branch = normalizeBranchName(raw.branch || 'LA LUZ');
      const fp = buildVisitFingerprint({
        branch,
        folio: raw.folio || '',
        visitDate: raw.visitDate || '',
        phone: raw.phone || '',
        customerName: raw.customerName || '',
        brand: raw.brand || '',
        model: raw.model || '',
      });

      if (skipDuplicates && existingFingerprints.has(fp)) {
        skippedDuplicates++;
        return;
      }
      existingFingerprints.add(fp);

      let linkedCustomerId = raw.customerId;
      let linkedMotorcycleId = raw.motorcycleId;

      if (syncToCrm) {
        const p10 = normalizePhone10(raw.phone);
        const nk = normalizeNameKey(raw.customerName);
        const hasValidIdentity = Boolean(p10) || (Boolean(nk) && !INVALID_NAME_KEYS.has(nk));

        if (hasValidIdentity) {
          let matchedCust = (p10 ? custMapByPhone.get(p10) : undefined) || (nk ? custMapByName.get(nk) : undefined);

          if (!matchedCust) {
            const newCustId = `cust-imp-${baseTs}-${idx}`;
            matchedCust = {
              id: newCustId,
              fullName: raw.customerName?.trim() || `Cliente ${p10}`,
              phone: p10 || raw.phone || '',
              whatsapp: p10 || raw.phone || '',
              email: '',
              address: `Sucursal ${branch}`,
              createdAt: nowIso,
              motorcycleIds: [],
            };
            workingCustomers.unshift(matchedCust);
            newCustomers.push(matchedCust);
            touchedCustomersMap.set(matchedCust.id, matchedCust);
            if (p10) custMapByPhone.set(p10, matchedCust);
            if (nk && !INVALID_NAME_KEYS.has(nk)) custMapByName.set(nk, matchedCust);
          } else if (p10 && !normalizePhone10(matchedCust.phone)) {
            matchedCust.phone = p10;
            matchedCust.whatsapp = matchedCust.whatsapp || p10;
            custMapByPhone.set(p10, matchedCust);
            touchedCustomersMap.set(matchedCust.id, matchedCust);
          }

          linkedCustomerId = matchedCust.id;

          const cleanBrand = (raw.brand || '').trim().toUpperCase();
          const cleanModel = (raw.model || '').trim();
          if (cleanBrand || cleanModel) {
            const mKey = makeMotoKey(matchedCust.id, cleanBrand || 'SIN MARCA', cleanModel || 'SIN MODELO');
            let matchedMoto = motoMapByKey.get(mKey);
            if (!matchedMoto) {
              const parsedKm = parseInt((raw.kms || '').replace(/\D/g, ''), 10);
              const ccMatch = cleanModel.match(/\b(\d{2,4})\b/);
              const newMotoId = `moto-imp-${baseTs}-${idx}`;
              matchedMoto = {
                id: newMotoId,
                customerId: matchedCust.id,
                brand: cleanBrand || 'SIN MARCA',
                model: cleanModel || 'SIN MODELO',
                year: new Date().getFullYear(),
                displacement: ccMatch ? `${ccMatch[1]}cc` : '',
                color: '',
                plate: 'S/P',
                vin: '',
                currentMileage: Number.isFinite(parsedKm) && parsedKm < 1000000 ? parsedKm : 0,
                lastServiceDate: raw.visitDate || undefined,
              };
              workingMotorcycles.unshift(matchedMoto);
              newMotorcycles.push(matchedMoto);
              motoMapByKey.set(mKey, matchedMoto);
              if (!matchedCust.motorcycleIds.includes(newMotoId)) {
                matchedCust.motorcycleIds = [...matchedCust.motorcycleIds, newMotoId];
                touchedCustomersMap.set(matchedCust.id, matchedCust);
              }
            }
            linkedMotorcycleId = matchedMoto.id;
          }
        }
      }

      const visitRec: CustomerVisitRecord = {
        id: `visit-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        branch,
        customerName: (raw.customerName || 'SIN NOMBRE').trim(),
        phone: (raw.phone || '').trim(),
        brand: (raw.brand || '').trim(),
        model: (raw.model || '').trim(),
        kms: (raw.kms || '').trim(),
        visitDate: (raw.visitDate || '').trim(),
        folio: (raw.folio || '').trim(),
        notes: raw.notes?.trim() || undefined,
        customerId: linkedCustomerId,
        motorcycleId: linkedMotorcycleId,
        createdAt: nowIso,
      };
      newVisits.push(visitRec);
    });

    if (newVisits.length === 0) {
      return {
        importedVisits: 0,
        skippedDuplicates,
        addedCustomers: 0,
        addedMotorcycles: 0,
        syncedToSupabase: true,
      };
    }

    lastLocalMutationRef.current = Date.now();
    setCustomerVisitRecords((prev) => [...newVisits, ...prev]);
    if (touchedCustomersMap.size > 0) {
      setCustomers(workingCustomers);
    }
    if (newMotorcycles.length > 0) {
      setMotorcycles(workingMotorcycles);
    }

    const cfg = getActiveConfig();
    if (!cfg) {
      return {
        importedVisits: newVisits.length,
        skippedDuplicates,
        addedCustomers: newCustomers.length,
        addedMotorcycles: newMotorcycles.length,
        syncedToSupabase: false,
        supabaseError: 'Supabase no está configurado en este dispositivo (guardado solo local).',
      };
    }

    const errors: string[] = [];

    if (touchedCustomersMap.size > 0) {
      const custRows = Array.from(touchedCustomersMap.values()).map((c) => customerToRow(c, false));
      const cRes = await supabaseUpsertChunked(cfg, 'customers', custRows, 'id', 200);
      if (!cRes.ok) errors.push(`customers: ${cRes.error}`);
    }

    if (newMotorcycles.length > 0) {
      const motoRows = newMotorcycles.map((m) => motorcycleToRow(m, false));
      const mRes = await supabaseUpsertChunked(cfg, 'motorcycles', motoRows, 'id', 200);
      if (!mRes.ok) errors.push(`motorcycles: ${mRes.error}`);
    }

    const visitRows = newVisits.map((v) => customerVisitToRow(v, false));
    const vRes = await supabaseUpsertChunked(cfg, 'customer_visit_records', visitRows, 'id', 200);
    if (!vRes.ok) {
      errors.push(`customer_visit_records: ${vRes.error}`);
    }

    lastLocalMutationRef.current = Date.now();

    if (errors.length > 0) {
      const combined = errors.join(' | ');
      setLastSyncError(`Error sincronizando importación Excel: ${combined}`);
      return {
        importedVisits: newVisits.length,
        skippedDuplicates,
        addedCustomers: newCustomers.length,
        addedMotorcycles: newMotorcycles.length,
        syncedToSupabase: false,
        supabaseError: combined,
      };
    }

    setLastSyncError(null);
    return {
      importedVisits: newVisits.length,
      skippedDuplicates,
      addedCustomers: newCustomers.length,
      addedMotorcycles: newMotorcycles.length,
      syncedToSupabase: true,
    };
  };

  // ============================================================================
  // ORDERS
  // ============================================================================
  const createServiceOrder = (orderData: Partial<ServiceOrder>): ServiceOrder => {
    const nextNumber = orders.length > 0 ? Math.max(...orders.map((o) => o.orderNumber || 1000)) + 1 : 1001;
    const orderId = `OS-${nextNumber}`;
    const now = new Date().toISOString();

    const newOrder: ServiceOrder = {
      id: orderId,
      orderNumber: nextNumber,
      createdAt: now,
      updatedAt: now,
      customerId: orderData.customerId || '',
      customerName: orderData.customerName || 'Cliente',
      customerPhone: orderData.customerPhone || '',
      customerEmail: orderData.customerEmail,
      motorcycleId: orderData.motorcycleId || '',
      motorcycleInfo: orderData.motorcycleInfo || {
        brand: '',
        model: '',
        year: new Date().getFullYear(),
        displacement: '',
        plate: '',
        vin: '',
        color: '',
      },
      reasonForVisit: orderData.reasonForVisit || 'Mantenimiento Preventivo',
      status: orderData.status || 'pendiente',
      priority: orderData.priority || 'normal',
      assignedMechanicId: orderData.assignedMechanicId,
      assignedMechanicName: orderData.assignedMechanicName,
      checkIn: orderData.checkIn || {
        fuelLevel: 50,
        mileage: 0,
        damages: [],
        accessoriesLeft: [],
        photos: [],
        notes: '',
      },
      items: orderData.items || [],
      subtotal: orderData.subtotal || 0,
      tax: orderData.tax || 0,
      total: orderData.total || 0,
      deposit: orderData.deposit || 0,
      payments: orderData.payments || [],
      timeLogs: [],
      totalWorkedSeconds: 0,
      isTimerRunning: false,
      qualityChecklist: [
        { key: 'brakes', label: 'Verificación de frenos delantero y trasero', checked: false },
        { key: 'chain', label: 'Tensión y lubricación de cadena', checked: false },
        { key: 'tires', label: 'Presión de neumáticos según manual', checked: false },
        { key: 'lights', label: 'Luces, direccionales y stop', checked: false },
        { key: 'fluids', label: 'Niveles de aceite y refrigerante', checked: false },
        { key: 'road_test', label: 'Prueba de ruta dinámica en calle/pista', checked: false },
      ],
      washedAndCleaned: false,
      notes: orderData.notes,
      estimatedTotal: orderData.estimatedTotal ?? orderData.total ?? 0,
      serviceType: orderData.serviceType || 'particular',
      brandWarrantyFolio: orderData.brandWarrantyFolio,
      isWarrantyReentry: Boolean(orderData.isWarrantyReentry),
      promisedDeliveryDate: orderData.promisedDeliveryDate,
      additionalFindings: orderData.additionalFindings || [],
    };

    setOrders((prev) => [newOrder, ...prev]);
    syncUpsertBg('service_orders', orderToRow(newOrder, false), 'id');

    // Sincronizar kilometraje en la ficha de la motocicleta si aumentó
    if (newOrder.motorcycleId && newOrder.checkIn?.mileage) {
      setMotorcycles((prev) =>
        prev.map((m) => {
          if (m.id !== newOrder.motorcycleId) return m;
          const nextMileage = Math.max(m.currentMileage || 0, newOrder.checkIn.mileage);
          if (nextMileage === m.currentMileage) return m;
          const updatedMoto = { ...m, currentMileage: nextMileage, lastServiceDate: now.split('T')[0] };
          syncUpsertBg('motorcycles', motorcycleToRow(updatedMoto, false), 'id');
          return updatedMoto;
        })
      );
    }

    // Auto-vincular órdenes de Garantía de Marca o Armado/Activación con Marcas & Garantías y Control de Marcas
    const rawBrand = (newOrder.motorcycleInfo?.brand || '').trim().toLowerCase();
    const matchedOfficialBrand: BrandControlKey | null = rawBrand.includes('vento')
      ? 'vento'
      : rawBrand.includes('dinamo')
      ? 'dinamo'
      : rawBrand === 'mb' || rawBrand.includes('mb motos')
      ? 'mb'
      : rawBrand.includes('bds')
      ? 'bds'
      : rawBrand.includes('veloci')
      ? 'veloci'
      : rawBrand.includes('carabela')
      ? 'carabela'
      : null;

    if (newOrder.serviceType === 'garantia_marca') {
      const warrantyBrand: BrandWarranty['brand'] =
        matchedOfficialBrand === 'vento'
          ? 'Vento'
          : matchedOfficialBrand === 'dinamo'
          ? 'Dinamo'
          : matchedOfficialBrand === 'mb'
          ? 'MB'
          : matchedOfficialBrand === 'bds'
          ? 'BDS'
          : matchedOfficialBrand === 'veloci'
          ? 'Veloci'
          : matchedOfficialBrand === 'carabela'
          ? 'Carabela'
          : rawBrand.includes('italika')
          ? 'Italika'
          : rawBrand.includes('bajaj')
          ? 'Bajaj'
          : rawBrand.includes('honda')
          ? 'Honda'
          : rawBrand.includes('yamaha')
          ? 'Yamaha'
          : 'Otra';

      const autoWarranty: BrandWarranty = {
        id: `gar-${Date.now()}`,
        brand: warrantyBrand,
        externalBrandFolio: newOrder.brandWarrantyFolio || `OS-${newOrder.orderNumber}`,
        orderId: newOrder.id,
        clientName: newOrder.customerName,
        clientPhone: newOrder.customerPhone,
        motorcycleModel: `${newOrder.motorcycleInfo.brand} ${newOrder.motorcycleInfo.model}`.trim(),
        vin: newOrder.motorcycleInfo.vin || 'N/A',
        claimDate: now.split('T')[0],
        issueDescription: newOrder.reasonForVisit,
        evidencePhotos: [],
        partsRequested: [],
        laborAmountToRecover: 0,
        partsAmountToRecover: 0,
        totalToRecover: Number(newOrder.estimatedTotal || newOrder.total || 0),
        payerResponsible: 'marca',
        brandResponseStatus: 'en_revision',
        paymentStatus: 'pendiente',
        notes: `Generada automáticamente desde Orden de Servicio ${newOrder.id}`,
      };
      setBrandWarranties((prev) => [autoWarranty, ...prev]);
      syncUpsertBg('brand_warranties', warrantyToRow(autoWarranty, false), 'id');
    }

    if (
      matchedOfficialBrand &&
      (newOrder.serviceType === 'garantia_marca' || newOrder.serviceType === 'armado_activacion')
    ) {
      const isWarranty = newOrder.serviceType === 'garantia_marca';
      const todayFormatted = new Date().toLocaleDateString('es-MX');
      const autoRecId = `${matchedOfficialBrand}-os-${newOrder.orderNumber}-${Date.now()}`;
      const baseAmount = Number(newOrder.estimatedTotal || newOrder.total || 0);

      const brandRecordMap: Record<BrandControlKey, Record<string, any>> = {
        vento: {
          id: autoRecId,
          vin: newOrder.motorcycleInfo.vin || newOrder.motorcycleInfo.plate || newOrder.id,
          ticket: newOrder.brandWarrantyFolio || newOrder.id,
          modelo: newOrder.motorcycleInfo.model || newOrder.motorcycleInfo.brand,
          fecha: todayFormatted,
          armado: isWarranty ? '' : 'X',
          activado: isWarranty ? '' : 'X',
          cotizacion: '',
          garantia: isWarranty ? 'X' : '',
          tienda: 'TALLER DIRECTO',
          ventonet: 'NO',
          facturado: 'NO',
          pagado: 'NO',
          cantidad: baseAmount,
          estados: 'ABIERTO',
        },
        dinamo: {
          id: autoRecId,
          agencia: 'TALLER DIRECTO',
          chasis: newOrder.motorcycleInfo.vin || newOrder.motorcycleInfo.plate || newOrder.id,
          gestor: newOrder.assignedMechanicName || 'Taller',
          fecha: todayFormatted,
          modelo: newOrder.motorcycleInfo.model || newOrder.motorcycleInfo.brand,
          servicio: isWarranty ? 'GARANTIA' : 'ARMADO',
          reporte: newOrder.brandWarrantyFolio || newOrder.id,
          prepago: 'NO',
          folio: newOrder.id,
          cantidad: baseAmount,
          facturado: 'NO',
          cobrado: 'NO',
        },
        mb: {
          id: autoRecId,
          tienda: 'TALLER DIRECTO',
          vin: newOrder.motorcycleInfo.vin || newOrder.motorcycleInfo.plate || newOrder.id,
          fecha: todayFormatted,
          modelo: newOrder.motorcycleInfo.model || newOrder.motorcycleInfo.brand,
          armado: isWarranty ? 'NO' : 'SI',
          garantia: isWarranty ? 'SI' : 'NO',
          folioCobro: newOrder.brandWarrantyFolio || newOrder.id,
          cantidad: baseAmount,
          facturado: 'NO',
          cobrado: 'NO',
        },
        bds: {
          id: autoRecId,
          vin: newOrder.motorcycleInfo.vin || newOrder.motorcycleInfo.plate || newOrder.id,
          modelo: newOrder.motorcycleInfo.model || newOrder.motorcycleInfo.brand,
          fecha: todayFormatted,
          armado: isWarranty ? 'NO' : 'SI',
          garantia: isWarranty ? 'SI' : 'NO',
          folio: newOrder.brandWarrantyFolio || newOrder.id,
          cantidad: baseAmount,
          facturado: 'NO',
          cobrado: 'NO',
        },
        veloci: {
          id: autoRecId,
          vin: newOrder.motorcycleInfo.vin || newOrder.motorcycleInfo.plate || newOrder.id,
          modelo: newOrder.motorcycleInfo.model || newOrder.motorcycleInfo.brand,
          fecha: todayFormatted,
          tienda: 'TALLER DIRECTO',
          armado: isWarranty ? 'NO' : 'SI',
          activado: isWarranty ? 'NO' : 'SI',
          garantia: isWarranty ? 'SI' : 'NO',
          folio: newOrder.brandWarrantyFolio || newOrder.id,
          cantidad: baseAmount,
          facturado: 'NO',
          cobrado: 'NO',
        },
        carabela: {
          id: autoRecId,
          vin: newOrder.motorcycleInfo.vin || newOrder.motorcycleInfo.plate || newOrder.id,
          modelo: newOrder.motorcycleInfo.model || newOrder.motorcycleInfo.brand,
          fecha: todayFormatted,
          tienda: 'TALLER DIRECTO',
          armado: isWarranty ? 'NO' : 'SI',
          garantia: isWarranty ? 'SI' : 'NO',
          folio: newOrder.brandWarrantyFolio || newOrder.id,
          cantidad: baseAmount,
          facturado: 'NO',
          cobrado: 'NO',
        },
      };

      const linkedBrandRecord = brandRecordMap[matchedOfficialBrand];
      setBrandControlData((prev) => ({
        ...prev,
        [matchedOfficialBrand]: [linkedBrandRecord, ...(prev[matchedOfficialBrand] as any[])],
      }));
      syncUpsertBg(
        'brand_control_records',
        brandControlRecordToRow(matchedOfficialBrand, linkedBrandRecord, false),
        'id'
      );
    }

    // Notificaciones automáticas entre roles al crear Orden de Servicio
    const motoLabel = `${newOrder.motorcycleInfo.brand} ${newOrder.motorcycleInfo.model}`.trim() || 'Motocicleta';
    if (newOrder.assignedMechanicId) {
      sendNotification({
        targetRole: 'mechanic',
        targetUserId: newOrder.assignedMechanicId,
        category: 'orden_asignada',
        priority: newOrder.isWarrantyReentry || newOrder.priority === 'urgente' ? 'urgente' : 'alta',
        title: newOrder.isWarrantyReentry
          ? `Reingreso por Garantía asignado: ${newOrder.id}`
          : `Nueva Orden Asignada: ${newOrder.id}`,
        message: `${motoLabel} (${newOrder.motorcycleInfo.plate || 'S/P'}) — Cliente: ${newOrder.customerName}. Motivo: ${newOrder.reasonForVisit}`,
        targetModule: newOrder.isWarrantyReentry ? 'reentries' : 'my_jobs',
        referenceId: newOrder.id,
      });
    }

    if (newOrder.isWarrantyReentry) {
      sendNotification({
        targetRole: 'admin',
        category: 'orden_asignada',
        priority: 'urgente',
        title: `Alerta de Reingreso / Garantía: ${newOrder.id}`,
        message: `La unidad ${motoLabel} de ${newOrder.customerName} ingresó como garantía/reingreso. Revisión prioritaria requerida.`,
        targetModule: 'kanban',
        referenceId: newOrder.id,
      });
    }

    if (newOrder.serviceType === 'garantia_marca' || newOrder.serviceType === 'armado_activacion') {
      const labelTipo = newOrder.serviceType === 'garantia_marca' ? 'Garantía de Marca' : 'Armado / Activación';
      sendNotification({
        targetRole: 'brand_control',
        category: 'garantia_marca',
        priority: 'alta',
        title: `Nuevo registro de ${labelTipo} (${newOrder.id})`,
        message: `${motoLabel} (VIN: ${newOrder.motorcycleInfo.vin || 'N/D'}) vinculada automáticamente desde Recepción.`,
        targetModule: matchedOfficialBrand || 'vento',
        referenceId: newOrder.id,
      });
      if (newOrder.serviceType === 'garantia_marca') {
        sendNotification({
          targetRole: 'admin',
          category: 'garantia_marca',
          priority: 'alta',
          title: `Nueva Garantía de Marca: ${newOrder.id}`,
          message: `Se abrió reclamo automático para ${motoLabel} (${newOrder.customerName}).`,
          targetModule: 'warranties',
          referenceId: newOrder.id,
        });
      }
    }

    return newOrder;
  };

  const updateServiceOrder = (orderId: string, updates: Partial<ServiceOrder>) => {
    const existing = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updated = { ...o, ...updates, updatedAt: new Date().toISOString() };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    // Notificar al mecánico cuando se le asigna o reasigna una orden existente
    if (
      existing &&
      updates.assignedMechanicId &&
      updates.assignedMechanicId !== existing.assignedMechanicId
    ) {
      const motoLabel = `${existing.motorcycleInfo.brand} ${existing.motorcycleInfo.model}`.trim();
      sendNotification({
        targetRole: 'mechanic',
        targetUserId: updates.assignedMechanicId,
        category: 'orden_asignada',
        priority: existing.priority === 'urgente' || existing.isWarrantyReentry ? 'urgente' : 'alta',
        title: `Orden ${existing.id} asignada a tu estación`,
        message: `${motoLabel} de ${existing.customerName}. Motivo: ${existing.reasonForVisit}`,
        targetModule: 'my_jobs',
        referenceId: existing.id,
      });
    }
  };

  const deleteServiceOrder = (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    syncDeleteByIdBg('service_orders', orderId);
  };

  const incrementMechanicJobs = (mechanicId?: string) => {
    if (!mechanicId) return;
    setStaff((prev) =>
      prev.map((u) => {
        if (u.id !== mechanicId) return u;
        const updated = { ...u, jobsCompleted: (u.jobsCompleted || 0) + 1 };
        syncUpsertBg('staff', staffToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    const existing = orders.find((o) => o.id === orderId);
    const transitionedToDelivered = Boolean(existing && existing.status !== 'entregado' && status === 'entregado');

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updates: Partial<ServiceOrder> = { status, updatedAt: new Date().toISOString() };
        if (status === 'listo_entrega' && !o.readyNotifiedAt) {
          updates.readyNotifiedAt = new Date().toISOString();
        }
        const updated = { ...o, ...updates };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    if (transitionedToDelivered && existing?.assignedMechanicId) {
      incrementMechanicJobs(existing.assignedMechanicId);
    }

    // Notificaciones entre roles al cambiar estatus clave de la OS
    if (existing && existing.status !== status) {
      const motoLabel = `${existing.motorcycleInfo.brand} ${existing.motorcycleInfo.model}`.trim();
      if (status === 'listo_entrega') {
        sendNotification({
          targetRole: 'reception',
          category: 'listo_entrega',
          priority: 'alta',
          title: `Moto Lista para Entrega: ${existing.id}`,
          message: `${motoLabel} de ${existing.customerName} terminó servicio y control de calidad. Avisar al cliente para entrega y cobro.`,
          targetModule: 'alerts',
          referenceId: existing.id,
        });
      } else if (status === 'pruebas_calidad') {
        sendNotification({
          targetRole: 'reception',
          category: 'listo_entrega',
          priority: 'normal',
          title: `Unidad en Pruebas de Calidad: ${existing.id}`,
          message: `${motoLabel} (${existing.customerName}) pasó a fase final de pruebas antes de entrega.`,
          targetModule: 'kanban',
          referenceId: existing.id,
        });
      } else if (status === 'esperando_aprobacion') {
        sendNotification({
          targetRole: 'reception',
          category: 'aprobacion_cliente',
          priority: 'alta',
          title: `Cotización pendiente de autorización: ${existing.id}`,
          message: `Contactar a ${existing.customerName} para autorizar presupuesto de ${motoLabel}.`,
          targetModule: 'billing',
          referenceId: existing.id,
        });
      }
    }
  };

  const recalculateOrderTotals = (items: ServiceItem[], _deposit: number, taxRate: number) => {
    const subtotal = items.reduce((acc, item) => acc + (item.approvedByClient ? item.totalPrice : 0), 0);
    const tax = (subtotal * taxRate) / 100;
    const total = subtotal + tax;
    return { subtotal, tax, total };
  };

  const addItemToOrder = (orderId: string, itemData: Omit<ServiceItem, 'id'>) => {
    const existingOrder = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const newItem: ServiceItem = {
          id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          ...itemData,
          totalPrice: itemData.quantity * itemData.unitPrice,
        };
        const updatedItems = [...o.items, newItem];
        const { subtotal, tax, total } = recalculateOrderTotals(updatedItems, o.deposit, settings.taxPercentage);
        const updated: ServiceOrder = {
          ...o,
          items: updatedItems,
          subtotal,
          tax,
          total,
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    // Si se solicita un repuesto sin surtir, alertar en tiempo real a Almacén
    if (existingOrder && itemData.type === 'repuesto' && !itemData.isDispensed) {
      sendNotification({
        targetRole: 'warehouse',
        category: 'solicitud_refaccion',
        priority: existingOrder.priority === 'urgente' ? 'urgente' : 'alta',
        title: `Solicitud de Refacción para ${existingOrder.id}`,
        message: `Se requieren ${itemData.quantity}x "${itemData.description}"${itemData.partNumber ? ` (${itemData.partNumber})` : ''} para ${existingOrder.motorcycleInfo.brand} ${existingOrder.motorcycleInfo.model}.`,
        targetModule: 'requests',
        referenceId: existingOrder.id,
      });
    }
  };

  const removeOrderItem = (orderId: string, itemId: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updatedItems = o.items.filter((i) => i.id !== itemId);
        const { subtotal, tax, total } = recalculateOrderTotals(updatedItems, o.deposit, settings.taxPercentage);
        const updated: ServiceOrder = {
          ...o,
          items: updatedItems,
          subtotal,
          tax,
          total,
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const toggleItemApproval = (orderId: string, itemId: string, approved: boolean) => {
    const existingOrder = orders.find((o) => o.id === orderId);
    const targetItem = existingOrder?.items.find((i) => i.id === itemId);
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updatedItems = o.items.map((i) => (i.id === itemId ? { ...i, approvedByClient: approved } : i));
        const { subtotal, tax, total } = recalculateOrderTotals(updatedItems, o.deposit, settings.taxPercentage);
        const updated: ServiceOrder = {
          ...o,
          items: updatedItems,
          subtotal,
          tax,
          total,
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    if (existingOrder && targetItem) {
      const actionLabel = approved ? 'autorizado' : 'desmarcado';
      sendNotification({
        targetRole: 'reception',
        category: 'aprobacion_cliente',
        priority: approved ? 'alta' : 'normal',
        title: `Concepto ${actionLabel} en ${existingOrder.id}`,
        message: `"${targetItem.description}" ($${targetItem.totalPrice.toLocaleString()}) fue ${actionLabel} para ${existingOrder.customerName}.`,
        targetModule: 'kanban',
        referenceId: existingOrder.id,
      });
      if (existingOrder.assignedMechanicId) {
        sendNotification({
          targetRole: 'mechanic',
          targetUserId: existingOrder.assignedMechanicId,
          category: 'aprobacion_cliente',
          priority: approved ? 'alta' : 'normal',
          title: `Concepto ${actionLabel}: ${existingOrder.id}`,
          message: `"${targetItem.description}" fue ${actionLabel}. Puedes continuar con la orden.`,
          targetModule: 'my_jobs',
          referenceId: existingOrder.id,
        });
      }
    }
  };

  const dispenseInventoryItem = (orderId: string, itemId: string) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return { success: false, error: 'Orden no encontrada' };

    const targetItem = targetOrder.items.find((i) => i.id === itemId);
    if (!targetItem) return { success: false, error: 'Pieza no encontrada en la orden' };

    const invItem = inventory.find(
      (inv) =>
        (targetItem.inventoryItemId && inv.id === targetItem.inventoryItemId) ||
        (targetItem.partNumber && inv.partNumber.trim().toLowerCase() === targetItem.partNumber.trim().toLowerCase()) ||
        inv.name.trim().toLowerCase() === targetItem.description.trim().toLowerCase()
    );

    if (!invItem) {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const updated: ServiceOrder = {
            ...o,
            items: o.items.map((i) => (i.id === itemId ? { ...i, isDispensed: true } : i)),
            updatedAt: new Date().toISOString(),
          };
          syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
          return updated;
        })
      );
      return { success: true };
    }

    if (invItem.stock < targetItem.quantity) {
      return {
        success: false,
        error: `Stock insuficiente en almacén (Disponible: ${invItem.stock}, Requerido: ${targetItem.quantity})`,
      };
    }

    const previousStock = invItem.stock;
    const newStock = previousStock - targetItem.quantity;

    setInventory((prev) =>
      prev.map((inv) => {
        if (inv.id !== invItem.id) return inv;
        const updated = { ...inv, stock: newStock, updatedAt: new Date().toISOString() };
        syncUpsertBg('inventory', inventoryToRow(updated, false), 'id');
        return updated;
      })
    );

    // Registrar salida en Kardex de Almacén automáticamente
    recordInventoryMovement({
      itemId: invItem.id,
      partNumber: invItem.partNumber,
      itemName: invItem.name,
      type: 'salida_taller',
      quantity: targetItem.quantity,
      previousStock,
      newStock,
      reference: targetOrder.orderNumber ? `OS-${targetOrder.orderNumber}` : targetOrder.id,
      cost: invItem.costPrice,
      user: 'Almacén / Taller',
    });

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updated: ServiceOrder = {
          ...o,
          items: o.items.map((i) => (i.id === itemId ? { ...i, isDispensed: true, inventoryItemId: invItem.id } : i)),
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    // Notificar al mecánico que Almacén ya surtió la pieza
    sendNotification({
      targetRole: 'mechanic',
      targetUserId: targetOrder.assignedMechanicId,
      category: 'refaccion_surtida',
      priority: 'normal',
      title: `Refacción Surtida para ${targetOrder.id}`,
      message: `Almacén entregó ${targetItem.quantity}x "${targetItem.description}". Ya puedes recogerla e instalarla.`,
      targetModule: 'my_jobs',
      referenceId: targetOrder.id,
    });

    // Si el stock cayó al mínimo o cero, alertar a Admin y Almacén
    if (newStock <= (invItem.minStock || 0)) {
      const stockPriority: NotificationPriority = newStock === 0 ? 'urgente' : 'alta';
      sendNotification({
        targetRole: 'admin',
        category: 'stock_bajo',
        priority: stockPriority,
        title: newStock === 0 ? `Stock Agotado: ${invItem.name}` : `Stock Bajo: ${invItem.name}`,
        message: `Clave ${invItem.partNumber}: quedan ${newStock} pzas (mínimo: ${invItem.minStock}). Reabastecer con proveedor.`,
        targetModule: 'inventory',
        referenceId: invItem.id,
      });
      sendNotification({
        targetRole: 'warehouse',
        category: 'stock_bajo',
        priority: stockPriority,
        title: newStock === 0 ? `¡Agotado en Almacén!: ${invItem.name}` : `Alerta Bajo Stock: ${invItem.name}`,
        message: `Clave ${invItem.partNumber} bajó a ${newStock} pzas tras surtir ${targetOrder.id}.`,
        targetModule: 'low_stock',
        referenceId: invItem.id,
      });
    }

    return { success: true };
  };

  const toggleOrderTimer = (orderId: string, mechanicId: string, mechanicName: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const now = Date.now();
        let updated: ServiceOrder;
        if (o.isTimerRunning) {
          const elapsed = o.timerStartedAt ? Math.floor((now - o.timerStartedAt) / 1000) : 0;
          const newTotal = (o.totalWorkedSeconds || 0) + elapsed;
          const newLog = {
            id: `time-${Date.now()}`,
            mechanicId,
            mechanicName,
            startTime: new Date(o.timerStartedAt || now).toISOString(),
            endTime: new Date(now).toISOString(),
            secondsElapsed: elapsed,
          };
          updated = {
            ...o,
            isTimerRunning: false,
            timerStartedAt: undefined,
            totalWorkedSeconds: newTotal,
            timeLogs: [...(o.timeLogs || []), newLog],
            updatedAt: new Date().toISOString(),
          };
        } else {
          updated = {
            ...o,
            isTimerRunning: true,
            timerStartedAt: now,
            updatedAt: new Date().toISOString(),
          };
        }
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const registerPayment = (orderId: string, paymentData: Omit<PaymentRecord, 'id'>) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const newPayment: PaymentRecord = {
          id: `pay-${Date.now()}`,
          ...paymentData,
        };
        const currentDeposit = o.deposit || 0;
        const updated: ServiceOrder = {
          ...o,
          deposit: currentDeposit + newPayment.amount,
          payments: [...(o.payments || []), newPayment],
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    // Sincronizar cobro de orden de servicio con el Corte de Caja abierto
    setCashCuts((prev) =>
      prev.map((c) => {
        if (c.status !== 'abierta') return c;
        let updated: CashCut = c;
        if (paymentData.method === 'efectivo') {
          const nextCashSales = c.totalCashSales + paymentData.amount;
          updated = {
            ...c,
            totalCashSales: nextCashSales,
            expectedCashInDrawer: c.initialCash + nextCashSales - c.totalCashExpenses,
          };
        } else if (paymentData.method === 'tarjeta') {
          updated = { ...c, totalCardSales: c.totalCardSales + paymentData.amount };
        } else if (paymentData.method === 'transferencia') {
          updated = { ...c, totalTransferSales: c.totalTransferSales + paymentData.amount };
        }
        syncUpsertBg('cash_cuts', cashCutToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const updateQualityChecklist = (orderId: string, checklist: QualityCheckItem[], washed: boolean) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updated: ServiceOrder = {
          ...o,
          qualityChecklist: checklist,
          washedAndCleaned: washed,
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const completeOrderCheckout = (orderId: string, signature: string, notes: string) => {
    const existing = orders.find((o) => o.id === orderId);
    const shouldIncrementJobs = Boolean(existing && existing.status !== 'entregado' && existing.assignedMechanicId);
    const nextDate = new Date();
    nextDate.setMonth(nextDate.getMonth() + 4);

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updated: ServiceOrder = {
          ...o,
          status: 'entregado',
          checkoutSignature: signature,
          checkoutNotes: notes,
          nextServiceReminderDate: nextDate.toISOString(),
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    if (shouldIncrementJobs && existing?.assignedMechanicId) {
      incrementMechanicJobs(existing.assignedMechanicId);
    }
  };

  const submitSatisfactionRating = (orderId: string, stars: number, comment?: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updated: ServiceOrder = {
          ...o,
          satisfactionRating: {
            stars,
            comment,
            ratedAt: new Date().toISOString(),
          },
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  // ============================================================================
  // INVENTORY CRUD + BULK IMPORT
  // ============================================================================
  const addInventoryItem = (item: Omit<InventoryItem, 'id'>) => {
    const newItem: InventoryItem = {
      id: `inv-${Date.now()}`,
      ...item,
    };
    setInventory((prev) => [newItem, ...prev]);
    syncUpsertBg('inventory', inventoryToRow(newItem, false), 'clave');
  };

  const updateInventoryItem = (id: string, updates: Partial<InventoryItem>) => {
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...updates };
        syncUpsertBg('inventory', inventoryToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const deleteInventoryItem = (id: string) => {
    setInventory((prev) => prev.filter((item) => item.id !== id));
    syncDeleteByIdBg('inventory', id);
  };

  const deleteInventoryItemsBulk = (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    setInventory((prev) => prev.filter((item) => !idSet.has(item.id)));
    syncDeleteByIdsBg('inventory', ids);
  };

  const adjustInventoryStock = (
    id: string,
    delta: number,
    meta?: { reason?: string; user?: string; recordKardex?: boolean }
  ) => {
    const existing = inventory.find((it) => it.id === id);
    if (!existing) return;
    const previousStock = existing.stock;
    const newStock = Math.max(0, previousStock + delta);

    setInventory((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, stock: newStock, updatedAt: new Date().toISOString() };
        syncUpsertBg('inventory', inventoryToRow(updated, false), 'id');
        return updated;
      })
    );

    if (meta?.recordKardex) {
      recordInventoryMovement({
        itemId: existing.id,
        partNumber: existing.partNumber,
        itemName: existing.name,
        type: delta >= 0 ? 'entrada_compra' : 'ajuste_conteo',
        quantity: Math.abs(delta),
        previousStock,
        newStock,
        reference: meta.reason || 'Ajuste Manual Almacén',
        cost: existing.costPrice,
        user: meta.user || 'Almacén',
      });
    }
  };

  const registerInventoryEntry = (payload: InventoryEntryPayload): { success: boolean; error?: string } => {
    const existing = inventory.find((it) => it.id === payload.itemId);
    if (!existing) return { success: false, error: 'Artículo no encontrado en inventario.' };
    if (!payload.quantity || payload.quantity <= 0) {
      return { success: false, error: 'La cantidad debe ser mayor a 0.' };
    }

    const previousStock = existing.stock;
    const newStock = previousStock + payload.quantity;
    const effectiveCost = payload.newCostPrice != null && payload.newCostPrice > 0 ? payload.newCostPrice : existing.costPrice;

    setInventory((prev) =>
      prev.map((item) => {
        if (item.id !== existing.id) return item;
        const updated = {
          ...item,
          stock: newStock,
          costPrice: effectiveCost,
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('inventory', inventoryToRow(updated, false), 'id');
        return updated;
      })
    );

    recordInventoryMovement({
      itemId: existing.id,
      partNumber: existing.partNumber,
      itemName: existing.name,
      type: 'entrada_compra',
      quantity: payload.quantity,
      previousStock,
      newStock,
      reference: payload.invoiceNumber ? `Fac ${payload.invoiceNumber}` : 'Entrada Almacén',
      cost: effectiveCost,
      user: payload.user || 'Almacén',
    });

    if (payload.createPayable && payload.supplierId) {
      const supplier = suppliers.find((s) => s.id === payload.supplierId);
      const totalAmount = Number((effectiveCost * payload.quantity).toFixed(2));
      if (supplier && totalAmount > 0) {
        const today = new Date().toISOString().split('T')[0];
        const dueDate =
          payload.dueDate ||
          new Date(Date.now() + (supplier.creditDays || 15) * 86400000).toISOString().split('T')[0];
        addSupplierInvoice({
          supplierId: supplier.id,
          supplierName: supplier.name,
          invoiceNumber: payload.invoiceNumber || `ENT-${Date.now().toString().slice(-4)}`,
          date: today,
          dueDate,
          totalAmount,
          paidAmount: 0,
          pendingAmount: totalAmount,
          status: 'pendiente',
          items: [
            {
              description: `${existing.partNumber} - ${existing.name}`,
              quantity: payload.quantity,
              unitCost: effectiveCost,
              total: totalAmount,
            },
          ],
          notes: payload.notes || 'Generada automáticamente desde Entrada de Almacén',
        });
      }
    }

    return { success: true };
  };

  const clearInventory = () => {
    setInventory([]);
    safeSetLocalStorage(STORAGE_KEYS.INVENTORY, JSON.stringify([]));
    const cfg = getActiveConfig();
    if (cfg) {
      void supabaseDeleteWhere(cfg, 'inventory', 'id=neq.__none__');
    }
  };

  const importInventoryBulk = async (
    items: Omit<InventoryItem, 'id'>[],
    mode: 'upsert' | 'replace' | 'append' = 'upsert'
  ): Promise<{ added: number; updated: number; total: number }> => {
    const timestamp = Date.now();
    let addedCount = 0;
    let updatedCount = 0;
    let newInventory: InventoryItem[] = [];
    let itemsToSyncToCloud: InventoryItem[] = [];

    if (mode === 'replace') {
      newInventory = items.map((it, idx) => ({
        ...it,
        id: `inv-${timestamp}-${idx}`,
        brand: it.brand || 'Universal',
        costPrice: it.costPrice || 0,
        minStock: it.minStock || 5,
        compatibleModels: it.compatibleModels || [],
        createdAt: it.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
      addedCount = newInventory.length;
      itemsToSyncToCloud = newInventory;
    } else if (mode === 'append') {
      const formatted = items.map((it, idx) => ({
        ...it,
        id: `inv-${timestamp}-${idx}`,
        brand: it.brand || 'Universal',
        costPrice: it.costPrice || 0,
        minStock: it.minStock || 5,
        compatibleModels: it.compatibleModels || [],
        createdAt: it.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
      newInventory = [...formatted, ...inventory];
      addedCount = formatted.length;
      itemsToSyncToCloud = formatted;
    } else {
      const existingMap = new Map<string, InventoryItem>();
      inventory.forEach((item) => {
        if (item.partNumber) {
          existingMap.set(item.partNumber.trim().toUpperCase(), item);
        }
      });

      const updatedExisting = new Set<string>();
      const newItemsToAdd: InventoryItem[] = [];

      items.forEach((it, idx) => {
        const key = it.partNumber ? it.partNumber.trim().toUpperCase() : '';
        if (key && existingMap.has(key)) {
          const oldItem = existingMap.get(key)!;
          const merged: InventoryItem = {
            ...oldItem,
            ...it,
            id: oldItem.id,
            name: it.name || oldItem.name,
            salePrice: it.salePrice,
            stock: it.stock,
            totalValue: it.salePrice * it.stock,
            category: it.category || oldItem.category || 'General',
            department: it.department || oldItem.department || 'Refacciones',
            location: it.location || oldItem.location || 'Almacén',
            brand: it.brand || oldItem.brand || 'Universal',
            costPrice: it.costPrice ?? oldItem.costPrice ?? 0,
            minStock: it.minStock ?? oldItem.minStock ?? 5,
            compatibleModels: it.compatibleModels || oldItem.compatibleModels || [],
            updatedAt: new Date().toISOString(),
          };
          existingMap.set(key, merged);
          updatedExisting.add(key);
          updatedCount++;
        } else {
          const created: InventoryItem = {
            ...it,
            id: `inv-${timestamp}-${idx}`,
            totalValue: it.salePrice * it.stock,
            category: it.category || 'General',
            department: it.department || 'Refacciones',
            location: it.location || 'Almacén',
            brand: it.brand || 'Universal',
            costPrice: it.costPrice || 0,
            minStock: it.minStock || 5,
            compatibleModels: it.compatibleModels || [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          if (key) existingMap.set(key, created);
          newItemsToAdd.push(created);
          addedCount++;
        }
      });

      const remainingOld = inventory.filter(
        (it) => it.partNumber && !updatedExisting.has(it.partNumber.trim().toUpperCase())
      );
      const updatedList = Array.from(updatedExisting).map((k) => existingMap.get(k)!);
      newInventory = [...newItemsToAdd, ...updatedList, ...remainingOld];
      itemsToSyncToCloud = [...newItemsToAdd, ...updatedList];
    }

    setInventory(newInventory);
    safeSetLocalStorage(STORAGE_KEYS.INVENTORY, JSON.stringify(newInventory));

    // Sincronizar lotes completos hacia Supabase (en bloques de 250 filas)
    const cfg = getActiveConfig();
    if (cfg) {
      try {
        if (mode === 'replace') {
          await supabaseDeleteWhere(cfg, 'inventory', 'id=neq.__none__');
        }
        // Deduplicar por clave antes de enviar a Supabase para evitar conflicto en el mismo lote
        const dedupedByClave = new Map<string, InventoryItem>();
        itemsToSyncToCloud.forEach((item) => {
          const claveKey = (item.partNumber || item.id).trim().toUpperCase();
          dedupedByClave.set(claveKey, item);
        });
        const uniqueRows = Array.from(dedupedByClave.values()).map((i) => inventoryToRow(i, false));

        const chunkSize = 250;
        let failedChunks = 0;
        let lastErr = '';
        for (let i = 0; i < uniqueRows.length; i += chunkSize) {
          const chunk = uniqueRows.slice(i, i + chunkSize);
          const upRes = await supabaseUpsert(cfg, 'inventory', chunk, 'clave');
          if (!upRes.ok) {
            failedChunks++;
            lastErr = upRes.error || `HTTP ${upRes.status}`;
          }
        }
        if (failedChunks > 0) {
          reportSupabaseWriteResult('inventory', {
            ok: false,
            error: `${failedChunks} lote(s) fallaron al subir: ${lastErr}`,
          });
        } else {
          setLastSyncError(null);
        }
      } catch (sbErr) {
        console.warn('Error sincronizando inventario importado a Supabase:', sbErr);
        reportSupabaseWriteResult('inventory', {
          ok: false,
          error: sbErr instanceof Error ? sbErr.message : String(sbErr),
        });
      }
    }

    return { added: addedCount, updated: updatedCount, total: newInventory.length };
  };

  // ============================================================================
  // STAFF CRUD
  // ============================================================================
  const addStaff = (user: Omit<StaffUser, 'id'>) => {
    const newUser: StaffUser = {
      id: `staff-${Date.now()}`,
      jobsCompleted: 0,
      ...user,
    };
    setStaff((prev) => [...prev, newUser]);
    syncUpsertBg('staff', staffToRow(newUser, false), 'id');
  };

  const updateStaff = (id: string, updates: Partial<StaffUser>) => {
    setStaff((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const updated = { ...s, ...updates };
        syncUpsertBg('staff', staffToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const deleteStaff = (id: string) => {
    setStaff((prev) => prev.filter((s) => s.id !== id));
    syncDeleteByIdBg('staff', id);
  };

  const updateSettings = (updates: Partial<WorkshopSettings>) => {
    setSettings((prev) => {
      const normalizedUpdates: Partial<WorkshopSettings> = { ...updates };
      if (typeof updates.supabaseUrl === 'string') {
        normalizedUpdates.supabaseUrl = normalizeSupabaseUrl(updates.supabaseUrl);
      }
      const nextSettings = { ...prev, ...normalizedUpdates };
      settingsRef.current = nextSettings;
      const cfg = resolveSupabaseConfig(nextSettings.supabaseUrl, nextSettings.supabaseAnonKey);
      if (cfg) {
        void supabaseUpsert(cfg, 'workshop_settings', settingsToRow(nextSettings, sampleClearedRef.current), 'id');
      }
      return nextSettings;
    });
  };

  // ============================================================================
  // CONTRATOS DE ADHESIÓN PROFECO
  // ============================================================================
  const addProfecoContract = (
    contractData: Omit<ProfecoContract, 'id' | 'createdAt' | 'updatedAt'>
  ): ProfecoContract => {
    const nextNum = profecoContracts.length + 1;
    const year = new Date().getFullYear();
    const contractNumber =
      contractData.contractNumber || `PFC-${year}-${String(nextNum).padStart(3, '0')}`;
    const newContract: ProfecoContract = {
      ...contractData,
      id: `PFC-${Date.now()}`,
      contractNumber,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setProfecoContracts((prev) => [newContract, ...prev]);
    syncUpsertBg('profeco_contracts', profecoToRow(newContract, false), 'id');
    return newContract;
  };

  const updateProfecoContract = (id: string, updates: Partial<ProfecoContract>) => {
    setProfecoContracts((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const updated = { ...c, ...updates, updatedAt: new Date().toISOString() };
        syncUpsertBg('profeco_contracts', profecoToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const deleteProfecoContract = (id: string) => {
    setProfecoContracts((prev) => prev.filter((c) => c.id !== id));
    syncDeleteByIdBg('profeco_contracts', id);
  };

  // ============================================================================
  // IMPREVISTOS Y TRABAJOS ADICIONALES
  // ============================================================================
  const addFindingToOrder = (
    orderId: string,
    finding: { description: string; estimatedCost: number; reportedBy: string; photos?: string[] }
  ) => {
    const existingOrder = orders.find((o) => o.id === orderId);
    const findingPhotos = Array.isArray(finding.photos) ? finding.photos : [];
    const newFinding = {
      id: `fnd-${Date.now()}`,
      description: finding.description,
      estimatedCost: finding.estimatedCost,
      reportedBy: finding.reportedBy,
      reportedAt: new Date().toISOString(),
      approvedByClient: false,
      photos: findingPhotos,
    };
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const mergedDiagPhotos =
          findingPhotos.length > 0
            ? [...(o.diagnosticPhotos || []), ...findingPhotos]
            : o.diagnosticPhotos;
        const updated: ServiceOrder = {
          ...o,
          additionalFindings: [...(o.additionalFindings || []), newFinding],
          diagnosticPhotos: mergedDiagPhotos,
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    // Alertar a Recepción para cotizar y pedir autorización al cliente
    if (existingOrder) {
      sendNotification({
        targetRole: 'reception',
        category: 'hallazgo_adicional',
        priority: 'alta',
        title: `Imprevisto reportado en ${existingOrder.id}`,
        message: `${finding.reportedBy} detectó: "${finding.description}" (Est. $${finding.estimatedCost.toLocaleString()}). Solicitar aprobación a ${existingOrder.customerName}.`,
        targetModule: 'alerts',
        referenceId: existingOrder.id,
      });
    }
  };

  const approveFinding = (orderId: string, findingId: string, approved: boolean) => {
    const existingOrder = orders.find((o) => o.id === orderId);
    const targetFinding = existingOrder?.additionalFindings?.find((f) => f.id === findingId);
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const currentFindings = o.additionalFindings || [];
        const finding = currentFindings.find((f) => f.id === findingId);
        const updatedFindings = currentFindings.map((f) =>
          f.id === findingId ? { ...f, approvedByClient: approved } : f
        );

        const updatedItems = [...o.items];
        if (approved && finding) {
          const alreadyAdded = updatedItems.some((item) => item.description.includes(finding.description));
          if (!alreadyAdded) {
            updatedItems.push({
              id: `item-${Date.now()}`,
              description: `[Adicional Aprobado] ${finding.description}`,
              type: 'mano_de_obra',
              quantity: 1,
              unitPrice: finding.estimatedCost,
              totalPrice: finding.estimatedCost,
              approvedByClient: true,
            });
          }
        }

        const { subtotal, tax, total } = recalculateOrderTotals(
          updatedItems,
          o.deposit,
          settingsRef.current.taxPercentage
        );

        const updated: ServiceOrder = {
          ...o,
          additionalFindings: updatedFindings,
          items: updatedItems,
          subtotal,
          tax,
          total,
          estimatedTotal: total,
          updatedAt: new Date().toISOString(),
        };
        syncUpsertBg('service_orders', orderToRow(updated, false), 'id');
        return updated;
      })
    );

    if (existingOrder && targetFinding) {
      const label = approved ? 'APROBADO' : 'RECHAZADO';
      if (existingOrder.assignedMechanicId) {
        sendNotification({
          targetRole: 'mechanic',
          targetUserId: existingOrder.assignedMechanicId,
          category: 'aprobacion_cliente',
          priority: approved ? 'alta' : 'normal',
          title: `Hallazgo ${label} en ${existingOrder.id}`,
          message: `"${targetFinding.description}" fue ${label.toLowerCase()} para ${existingOrder.customerName}.`,
          targetModule: 'findings',
          referenceId: existingOrder.id,
        });
      }
      sendNotification({
        targetRole: 'reception',
        category: 'aprobacion_cliente',
        priority: 'normal',
        title: `Hallazgo ${label} en ${existingOrder.id}`,
        message: `El trabajo adicional "${targetFinding.description}" quedó ${label.toLowerCase()}.`,
        targetModule: 'kanban',
        referenceId: existingOrder.id,
      });
    }
  };

  // ============================================================================
  // FINANZAS, GASTOS, PROVEEDORES, NÓMINA, CAJA, POS, KARDEX, GARANTÍAS, QUEJAS
  // ============================================================================
  const addExpense = (expense: Omit<Expense, 'id'>): Expense => {
    const newExpense: Expense = {
      ...expense,
      id: `exp-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
    };
    setExpenses((prev) => [newExpense, ...prev]);
    syncUpsertBg('expenses', expenseToRow(newExpense, false), 'id');

    // Si el egreso se paga en efectivo, descontarlo automáticamente del arqueo de caja abierto
    if (newExpense.paymentMethod === 'efectivo') {
      setCashCuts((prev) =>
        prev.map((c) => {
          if (c.status !== 'abierta') return c;
          const nextExpenses = c.totalCashExpenses + newExpense.amount;
          const updated: CashCut = {
            ...c,
            totalCashExpenses: nextExpenses,
            expectedCashInDrawer: c.initialCash + c.totalCashSales - nextExpenses,
          };
          syncUpsertBg('cash_cuts', cashCutToRow(updated, false), 'id');
          return updated;
        })
      );
    }

    return newExpense;
  };

  const deleteExpense = (id: string) => {
    const target = expenses.find((e) => e.id === id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    syncDeleteByIdBg('expenses', id);

    // Si el egreso eliminado era en efectivo, restaurar el monto en el arqueo de caja abierto
    if (target && target.paymentMethod === 'efectivo') {
      setCashCuts((prev) =>
        prev.map((c) => {
          if (c.status !== 'abierta') return c;
          const nextExpenses = Math.max(0, c.totalCashExpenses - target.amount);
          const updated: CashCut = {
            ...c,
            totalCashExpenses: nextExpenses,
            expectedCashInDrawer: c.initialCash + c.totalCashSales - nextExpenses,
          };
          syncUpsertBg('cash_cuts', cashCutToRow(updated, false), 'id');
          return updated;
        })
      );
    }
  };

  const addSupplier = (supplier: Omit<Supplier, 'id'>): Supplier => {
    const newSupplier: Supplier = {
      ...supplier,
      id: `prov-${Date.now()}`,
    };
    setSuppliers((prev) => [...prev, newSupplier]);
    syncUpsertBg('suppliers', supplierToRow(newSupplier, false), 'id');
    return newSupplier;
  };

  const updateSupplier = (id: string, updates: Partial<Supplier>) => {
    setSuppliers((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const updated = { ...s, ...updates };
        syncUpsertBg('suppliers', supplierToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    syncDeleteByIdBg('suppliers', id);
  };

  const addSupplierInvoice = (invoice: Omit<SupplierInvoice, 'id'>): SupplierInvoice => {
    const newInvoice: SupplierInvoice = {
      ...invoice,
      id: `sinv-${Date.now()}`,
    };
    setSupplierInvoices((prev) => [newInvoice, ...prev]);
    syncUpsertBg('supplier_invoices', supplierInvoiceToRow(newInvoice, false), 'id');

    setSuppliers((prev) =>
      prev.map((s) => {
        if (s.id !== invoice.supplierId) return s;
        const updated = { ...s, currentBalance: s.currentBalance + invoice.pendingAmount };
        syncUpsertBg('suppliers', supplierToRow(updated, false), 'id');
        return updated;
      })
    );
    return newInvoice;
  };

  const registerSupplierPayment = (
    invoiceId: string,
    amount: number,
    paymentMethod: 'efectivo' | 'tarjeta' | 'transferencia' = 'transferencia'
  ) => {
    const targetInv = supplierInvoices.find((inv) => inv.id === invoiceId);
    if (!targetInv || amount <= 0) return;

    setSupplierInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const newPaid = inv.paidAmount + amount;
        const newPending = Math.max(0, inv.totalAmount - newPaid);
        const newStatus: SupplierInvoice['status'] = newPending === 0 ? 'pagada' : 'parcial';

        setSuppliers((sPrev) =>
          sPrev.map((s) => {
            if (s.id !== inv.supplierId) return s;
            const updatedSup = { ...s, currentBalance: Math.max(0, s.currentBalance - amount) };
            syncUpsertBg('suppliers', supplierToRow(updatedSup, false), 'id');
            return updatedSup;
          })
        );

        const updatedInv: SupplierInvoice = {
          ...inv,
          paidAmount: newPaid,
          pendingAmount: newPending,
          status: newStatus,
        };
        syncUpsertBg('supplier_invoices', supplierInvoiceToRow(updatedInv, false), 'id');
        return updatedInv;
      })
    );

    // Registrar automáticamente el pago a proveedor en Gastos/Finanzas (y Caja si fue efectivo)
    addExpense({
      date: new Date().toISOString().split('T')[0],
      concept: `Pago a proveedor: ${targetInv.supplierName} (Fac. ${targetInv.invoiceNumber})`,
      category: 'proveedores',
      amount,
      paymentMethod,
      invoiceNumber: targetInv.invoiceNumber,
      taxDeductible: true,
      notes: 'Sincronizado automáticamente desde Cuentas por Pagar',
      registeredBy: 'Administración',
    });
  };

  const addPayrollRecord = (record: Omit<PayrollRecord, 'id'>): PayrollRecord => {
    const newRecord: PayrollRecord = {
      ...record,
      id: `pay-${Date.now()}`,
    };
    setPayrollRecords((prev) => [newRecord, ...prev]);
    syncUpsertBg('payroll_records', payrollToRow(newRecord, false), 'id');

    // Si la nómina se registra como pagada, sincronizar automáticamente como gasto en Finanzas
    if (newRecord.status === 'pagado' && newRecord.netPay > 0) {
      addExpense({
        date: (newRecord.paidAt || new Date().toISOString()).split('T')[0],
        concept: `Nómina ${newRecord.period} - ${newRecord.staffName}`,
        category: 'nomina_imss',
        amount: newRecord.netPay,
        paymentMethod: newRecord.paymentMethod || 'transferencia',
        taxDeductible: true,
        notes: `Sueldo base $${newRecord.baseSalary} + Comisiones $${newRecord.commissionsEarned}`,
        registeredBy: 'Nómina',
      });
    }

    return newRecord;
  };

  const updatePayrollRecord = (id: string, updates: Partial<PayrollRecord>) => {
    const existing = payrollRecords.find((p) => p.id === id);
    setPayrollRecords((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, ...updates };
        syncUpsertBg('payroll_records', payrollToRow(updated, false), 'id');
        return updated;
      })
    );

    if (existing && existing.status !== 'pagado' && updates.status === 'pagado') {
      const netPay = updates.netPay ?? existing.netPay;
      if (netPay > 0) {
        addExpense({
          date: (updates.paidAt || new Date().toISOString()).split('T')[0],
          concept: `Nómina ${updates.period || existing.period} - ${existing.staffName}`,
          category: 'nomina_imss',
          amount: netPay,
          paymentMethod: updates.paymentMethod || existing.paymentMethod || 'transferencia',
          taxDeductible: true,
          notes: 'Sincronizado al marcar nómina como pagada',
          registeredBy: 'Nómina',
        });
      }
    }
  };

  const openCashCut = (initialCash: number, date?: string): CashCut => {
    const today = date || new Date().toISOString().split('T')[0];
    const newCut: CashCut = {
      id: `cut-${Date.now()}`,
      date: today,
      openedAt: new Date().toISOString(),
      initialCash,
      totalCashSales: 0,
      totalCardSales: 0,
      totalTransferSales: 0,
      totalCashExpenses: 0,
      expectedCashInDrawer: initialCash,
      actualCashInDrawer: initialCash,
      difference: 0,
      status: 'abierta',
    };
    setCashCuts((prev) => [newCut, ...prev]);
    syncUpsertBg('cash_cuts', cashCutToRow(newCut, false), 'id');
    return newCut;
  };

  const closeCashCut = (id: string, actualCash: number, closedBy: string, notes?: string) => {
    setCashCuts((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const expected = c.initialCash + c.totalCashSales - c.totalCashExpenses;
        const diff = actualCash - expected;
        const updated: CashCut = {
          ...c,
          closedAt: new Date().toISOString(),
          actualCashInDrawer: actualCash,
          difference: diff,
          status: 'cerrada',
          closedBy,
          notes: notes || c.notes,
        };
        syncUpsertBg('cash_cuts', cashCutToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const recordInventoryMovement = (movement: Omit<InventoryMovement, 'id' | 'date'>) => {
    const newMov: InventoryMovement = {
      ...movement,
      id: `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      date: new Date().toISOString(),
    };
    setInventoryMovements((prev) => [newMov, ...prev]);
    syncUpsertBg('inventory_movements', movementToRow(newMov, false), 'id');
  };

  const createCounterSale = (saleData: Omit<CounterSale, 'id' | 'folio'>): CounterSale => {
    const folioNum = counterSales.length + 101;
    const year = new Date().getFullYear();
    const folio = `VTA-${year}-${String(folioNum).padStart(3, '0')}`;
    const newSale: CounterSale = {
      ...saleData,
      id: `csale-${Date.now()}`,
      folio,
    };

    setCounterSales((prev) => [newSale, ...prev]);
    syncUpsertBg('counter_sales', counterSaleToRow(newSale, false), 'id');

    saleData.items.forEach((item) => {
      if (item.inventoryItemId) {
        adjustInventoryStock(item.inventoryItemId, -item.quantity);
        const invItem = inventory.find((i) => i.id === item.inventoryItemId);
        const nextStock = invItem ? Math.max(0, invItem.stock - item.quantity) : 0;
        recordInventoryMovement({
          itemId: item.inventoryItemId,
          partNumber: item.partNumber,
          itemName: item.description,
          type: 'salida_mostrador',
          quantity: item.quantity,
          previousStock: invItem ? invItem.stock : 0,
          newStock: nextStock,
          reference: folio,
          user: saleData.attendedBy,
        });

        if (invItem && nextStock <= (invItem.minStock || 0)) {
          const stockPriority: NotificationPriority = nextStock === 0 ? 'urgente' : 'alta';
          sendNotification({
            targetRole: 'warehouse',
            category: 'stock_bajo',
            priority: stockPriority,
            title: nextStock === 0 ? `Stock Agotado (Mostrador): ${invItem.name}` : `Stock Bajo (Mostrador): ${invItem.name}`,
            message: `Tras la venta ${folio}, la clave ${invItem.partNumber} quedó en ${nextStock} pzas (mínimo: ${invItem.minStock}).`,
            targetModule: 'low_stock',
            referenceId: invItem.id,
          });
          sendNotification({
            targetRole: 'admin',
            category: 'stock_bajo',
            priority: stockPriority,
            title: nextStock === 0 ? `Artículo Agotado: ${invItem.name}` : `Bajo Stock: ${invItem.name}`,
            message: `Venta mostrador ${folio} dejó ${invItem.partNumber} en ${nextStock} pzas.`,
            targetModule: 'inventory',
            referenceId: invItem.id,
          });
        }
      }
    });

    if (saleData.paymentMethod === 'efectivo') {
      setCashCuts((prev) =>
        prev.map((c) => {
          if (c.status !== 'abierta') return c;
          const updated = {
            ...c,
            totalCashSales: c.totalCashSales + saleData.total,
            expectedCashInDrawer: c.expectedCashInDrawer + saleData.total,
          };
          syncUpsertBg('cash_cuts', cashCutToRow(updated, false), 'id');
          return updated;
        })
      );
    } else if (saleData.paymentMethod === 'tarjeta') {
      setCashCuts((prev) =>
        prev.map((c) => {
          if (c.status !== 'abierta') return c;
          const updated = { ...c, totalCardSales: c.totalCardSales + saleData.total };
          syncUpsertBg('cash_cuts', cashCutToRow(updated, false), 'id');
          return updated;
        })
      );
    } else if (saleData.paymentMethod === 'transferencia') {
      setCashCuts((prev) =>
        prev.map((c) => {
          if (c.status !== 'abierta') return c;
          const updated = { ...c, totalTransferSales: c.totalTransferSales + saleData.total };
          syncUpsertBg('cash_cuts', cashCutToRow(updated, false), 'id');
          return updated;
        })
      );
    }

    return newSale;
  };

  const addBrandWarranty = (warranty: Omit<BrandWarranty, 'id'>): BrandWarranty => {
    const newWarranty: BrandWarranty = {
      ...warranty,
      id: `war-${Date.now()}`,
    };
    setBrandWarranties((prev) => [newWarranty, ...prev]);
    syncUpsertBg('brand_warranties', warrantyToRow(newWarranty, false), 'id');
    return newWarranty;
  };

  const updateBrandWarranty = (id: string, updates: Partial<BrandWarranty>) => {
    setBrandWarranties((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        const updated = { ...w, ...updates };
        syncUpsertBg('brand_warranties', warrantyToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  const addComplaint = (complaint: Omit<CustomerComplaint, 'id' | 'date'>): CustomerComplaint => {
    const newCmp: CustomerComplaint = {
      ...complaint,
      id: `cmp-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
    };
    setComplaints((prev) => [newCmp, ...prev]);
    syncUpsertBg('customer_complaints', complaintToRow(newCmp, false), 'id');

    // Alerta URGENTE a Administración y Recepción por nueva queja
    sendNotification({
      targetRole: 'admin',
      category: 'queja_cliente',
      priority: 'urgente',
      title: `Nueva Queja de Cliente: ${newCmp.customerName}`,
      message: `${newCmp.orderId ? `Orden ${newCmp.orderId} — ` : ''}${newCmp.description}`,
      targetModule: 'complaints',
      referenceId: newCmp.id,
    });
    sendNotification({
      targetRole: 'reception',
      category: 'queja_cliente',
      priority: 'urgente',
      title: `Seguimiento de Queja: ${newCmp.customerName}`,
      message: `Se registró una queja (${newCmp.type}). Dar atención prioritaria al cliente.`,
      targetModule: 'complaints',
      referenceId: newCmp.id,
    });

    return newCmp;
  };

  const resolveComplaint = (id: string, resolutionNotes: string) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const updated: CustomerComplaint = {
          ...c,
          status: 'resuelta',
          resolutionNotes,
          resolvedAt: new Date().toISOString(),
        };
        syncUpsertBg('customer_complaints', complaintToRow(updated, false), 'id');
        return updated;
      })
    );
  };

  // ============================================================================
  // SUPABASE CONNECTION TEST & FULL WIPE
  // ============================================================================
  const testSupabaseConnection = async (): Promise<{
    success: boolean;
    tablesReady?: boolean;
    message: string;
  }> => {
    const cfg = getActiveConfig();
    if (!cfg) {
      return {
        success: false,
        tablesReady: false,
        message: 'Falta configurar la URL o la Publishable/Anon Key de Supabase.',
      };
    }
    const res = await testSupabaseEndpoint(cfg);
    if (res.success && res.tablesReady) {
      setSupabaseStatus('connected');
    } else if (res.success && !res.tablesReady) {
      setSupabaseStatus('needs_schema');
    } else {
      setSupabaseStatus('error');
    }
    return res;
  };

  const clearSupabaseRecords = async (): Promise<{ success: boolean; message: string }> => {
    // 1. Limpiar por completo el navegador y fijar bandera permanente SAMPLE_CLEARED
    localStorage.setItem(STORAGE_KEYS.SAMPLE_CLEARED, 'true');
    setIsSampleDataCleared(true);
    sampleClearedRef.current = true;

    const preservedStaff = staff.filter(
      (u) => u.role === 'admin' && !SAMPLE_IDS.staff.has(u.id)
    );
    const nextStaff =
      preservedStaff.length > 0
        ? preservedStaff
        : authUser
        ? [authUser]
        : [buildDefaultAdminStaff(settingsRef.current)];

    setCustomers([]);
    setMotorcycles([]);
    setOrders([]);
    setInventory([]);
    setProfecoContracts([]);
    setExpenses([]);
    setSuppliers([]);
    setSupplierInvoices([]);
    setPayrollRecords([]);
    setCashCuts([]);
    setCounterSales([]);
    setInventoryMovements([]);
    setBrandWarranties([]);
    setComplaints([]);
    setBrandControlData({ ...EMPTY_BRAND_CONTROL });
    setCustomerVisitRecords([]);
    setRawNotifications([]);
    setFloatingNotifications([]);
    setStaff(nextStaff);

    const cfg = getActiveConfig();
    if (!cfg) {
      return {
        success: true,
        message: 'Registros locales vaciados permanentemente. (Configura Supabase para limpiar también la nube.)',
      };
    }

    try {
      const results = await Promise.all(
        SUPABASE_DATA_TABLES.map((table) => {
          if (table === 'staff') {
            // Nunca borrar las cuentas reales de administrador al vaciar tablas operativas
            return supabaseDeleteWhere(cfg, 'staff', 'role=neq.admin');
          }
          return supabaseDeleteWhere(cfg, table, 'id=neq.__none__');
        })
      );
      await supabaseUpsert(cfg, 'workshop_settings', settingsToRow(settingsRef.current, true), 'id');

      const failed = results.filter((r) => !r.ok);
      if (failed.length > 0) {
        return {
          success: false,
          message: `Datos locales vaciados, pero algunas tablas remotas no respondieron (${failed[0].error}). Verifica que ejecutaste el script SQL en Supabase.`,
        };
      }

      return {
        success: true,
        message:
          'Todas las tablas operativas en Supabase y en el navegador fueron vaciadas permanentemente (se conservaron las cuentas de Administrador).',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, message: `Error al vaciar Supabase: ${msg}` };
    }
  };

  // ============================================================================
  // CONTROL DE MARCAS (Vento, Dinamo, MB, BDS, Veloci, Carabela)
  // ============================================================================
  const addBrandControlRecord = (brand: BrandControlKey, record: any) => {
    const newRecord = {
      ...record,
      id: `${brand}-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setBrandControlData((prev) => ({
      ...prev,
      [brand]: [newRecord, ...(prev[brand] || [])],
    }));
    syncUpsertBg('brand_control_records', brandControlRecordToRow(brand, newRecord, false), 'id');
  };

  const updateBrandControlRecord = (brand: BrandControlKey, id: string, updates: any) => {
    setBrandControlData((prev) => ({
      ...prev,
      [brand]: (prev[brand] || []).map((item: any) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...updates };
        syncUpsertBg('brand_control_records', brandControlRecordToRow(brand, updated, false), 'id');
        return updated;
      }),
    }));
  };

  const deleteBrandControlRecord = (brand: BrandControlKey, id: string) => {
    setBrandControlData((prev) => ({
      ...prev,
      [brand]: (prev[brand] || []).filter((item: any) => item.id !== id),
    }));
    syncDeleteByIdBg('brand_control_records', id);
  };

  // ============================================================================
  // COMPUTED KPIS
  // ============================================================================
  const kpis: KPIData = React.useMemo(() => {
    const activeRepairs = orders.filter((o) =>
      ['en_diagnostico', 'esperando_aprobacion', 'en_reparacion', 'esperando_refaccion', 'pruebas_calidad'].includes(
        o.status
      )
    ).length;
    const pendingServices = orders.filter((o) => o.status === 'pendiente').length;
    const deliveredThisMonth = orders.filter((o) => o.status === 'entregado').length;

    const todayStr = new Date().toISOString().split('T')[0];
    let todayRevenue = 0;
    let monthRevenue = 0;

    orders.forEach((o) => {
      (o.payments || []).forEach((p) => {
        const pDate = p.date.split('T')[0];
        if (pDate === todayStr) {
          todayRevenue += p.amount;
        }
        monthRevenue += p.amount;
      });
    });

    counterSales.forEach((s) => {
      const sDate = s.date.split('T')[0];
      if (sDate === todayStr) {
        todayRevenue += s.total;
      }
      monthRevenue += s.total;
    });

    const averageTicket = deliveredThisMonth > 0 ? Math.round(monthRevenue / deliveredThisMonth) : 0;

    return {
      activeRepairs,
      todayRevenue,
      monthRevenue,
      deliveredThisMonth,
      pendingServices,
      averageTicket,
    };
  }, [orders, counterSales]);

  return (
    <CRMContext.Provider
      value={{
        role,
        setRole,
        authUser,
        isAdminUser: authUser?.role === 'admin',
        hasSupabaseConfig,
        lastSyncError,
        loginWithCredentials,
        logout,
        saveUserAccount,
        deleteUserAccount,
        updateOwnProfile,
        clientLookupOrder,
        clientPerformOrderAction,
        customers,
        motorcycles,
        orders,
        inventory,
        staff,
        settings,
        isSampleDataCleared,
        clearAllSampleData,
        restoreSampleData,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addMotorcycle,
        updateMotorcycle,
        deleteMotorcycle,
        customerVisitRecords,
        addCustomerVisitRecord,
        updateCustomerVisitRecord,
        deleteCustomerVisitRecord,
        deleteCustomerVisitsByBranch,
        importCustomerVisitsBulk,
        createServiceOrder,
        updateServiceOrder,
        deleteServiceOrder,
        updateOrderStatus,
        addItemToOrder,
        removeOrderItem,
        toggleItemApproval,
        dispenseInventoryItem,
        toggleOrderTimer,
        registerPayment,
        updateQualityChecklist,
        completeOrderCheckout,
        submitSatisfactionRating,
        addFindingToOrder,
        approveFinding,
        addInventoryItem,
        updateInventoryItem,
        deleteInventoryItem,
        deleteInventoryItemsBulk,
        adjustInventoryStock,
        registerInventoryEntry,
        importInventoryBulk,
        clearInventory,
        addStaff,
        updateStaff,
        deleteStaff,
        profecoContracts,
        addProfecoContract,
        updateProfecoContract,
        deleteProfecoContract,
        expenses,
        addExpense,
        deleteExpense,
        suppliers,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        supplierInvoices,
        addSupplierInvoice,
        registerSupplierPayment,
        payrollRecords,
        addPayrollRecord,
        updatePayrollRecord,
        cashCuts,
        openCashCut,
        closeCashCut,
        counterSales,
        createCounterSale,
        inventoryMovements,
        recordInventoryMovement,
        brandWarranties,
        addBrandWarranty,
        updateBrandWarranty,
        complaints,
        addComplaint,
        resolveComplaint,
        brandControlData,
        addBrandControlRecord,
        updateBrandControlRecord,
        deleteBrandControlRecord,
        updateSettings,
        supabaseStatus,
        lastSyncedAt,
        syncFromSupabase,
        testSupabaseConnection,
        clearSupabaseRecords,
        isRoleLocked,
        hasRolePin,
        unlockRole,
        setRolePin,
        clearRolePin,
        toast,
        showToast,
        dismissToast,
        notifications: visibleNotifications,
        allNotifications: rawNotifications,
        unreadNotificationsCount,
        floatingNotifications,
        notificationSoundEnabled,
        setNotificationSoundEnabled,
        realtimeStatus,
        sendNotification,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        dismissFloatingNotification,
        triggerTestNotification,
        kpis,
      }}
    >
      {children}
    </CRMContext.Provider>
  );
};

export const useCRM = () => {
  const context = useContext(CRMContext);
  if (!context) {
    throw new Error('useCRM must be used within a CRMProvider');
  }
  return context;
};
