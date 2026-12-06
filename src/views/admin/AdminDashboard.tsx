import React, { useState, useEffect, useRef } from 'react';
import { useCRM } from '../../context/CRMContext';
import { StaffUser, ServiceOrder, ProfecoContract } from '../../types/crm';
import {
  Wrench,
  DollarSign,
  Bike,
  TrendingUp,
  Plus,
  Trash2,
  Database,
  CheckCircle2,
  AlertCircle,
  Percent,
  Eye,
  EyeOff,
  Edit2,
  FileText,
  Download,
  X,
  Printer,
  Calendar,
  Search,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Code2,
  AlertTriangle,
  Lock,
  Unlock,
  KeyRound,
  MessageCircle,
  UserPlus,
} from 'lucide-react';
import { KanbanBoard } from '../../components/KanbanBoard';
import { HojaDeServicioPDFModal } from '../../components/HojaDeServicioPDFModal';
import { OrderDetailModal } from '../../components/OrderDetailModal';
import { EditOrderModal } from '../../components/EditOrderModal';
import { ProfecoContractPDFModal } from '../../components/ProfecoContractPDFModal';
import { ProfecoContractFormModal } from '../../components/ProfecoContractFormModal';
import { FinancesExpensesTab } from './FinancesExpensesTab';
import { ReceivablesPayablesTab } from './ReceivablesPayablesTab';
import { FormalPayrollTab } from './FormalPayrollTab';
import { BrandWarrantiesTab } from './BrandWarrantiesTab';
import { AdminInventoryTab } from './AdminInventoryTab';
import { ComplaintsAndCampaignsTab } from '../client/ComplaintsAndCampaignsTab';
import { getEnvSupabaseConfig } from '../../lib/supabase';
import {
  getOrderBalance,
  ROLE_LABELS,
  generateSecurePassword,
  evaluatePasswordStrength,
  suggestUsernameFromName,
  buildWhatsAppCredentialsUrl,
} from '../../lib/security';
import { UserRole } from '../../types/crm';
import fullSupabaseSql from '../../../supabase_schema.sql?raw';

interface AdminDashboardProps {
  activeModule?: string;
  onSelectModule?: (mod: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  activeModule = 'dashboard',
  onSelectModule,
}) => {
  const {
    authUser,
    kpis,
    orders,
    staff,
    settings,
    inventory,
    counterSales,
    profecoContracts,
    saveUserAccount,
    deleteUserAccount,
    deleteServiceOrder,
    deleteProfecoContract,
    updateSettings,
    syncFromSupabase,
    testSupabaseConnection,
    clearSupabaseRecords,
    clearAllSampleData,
    isSampleDataCleared,
    lastSyncedAt,
    hasRolePin,
    setRolePin,
    clearRolePin,
    showToast,
  } = useCRM();

  const [subTab, setSubTab] = useState<string>(activeModule);

  useEffect(() => {
    if (activeModule) {
      setSubTab(activeModule);
    }
  }, [activeModule]);

  const handleTabChange = (tabId: string) => {
    setSubTab(tabId);
    if (onSelectModule) onSelectModule(tabId);
  };

  // New staff / user credentials form state
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffUsername, setNewStaffUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [showNewStaffPwd, setShowNewStaffPwd] = useState(false);
  const [savingNewStaff, setSavingNewStaff] = useState(false);
  const [newStaffError, setNewStaffError] = useState<string | null>(null);
  const [newStaffRole, setNewStaffRole] = useState<StaffUser['role']>('mechanic');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffCommission, setNewStaffCommission] = useState(15);
  const [newStaffSpecialty, setNewStaffSpecialty] = useState('');
  const [newStaffBaseSalary, setNewStaffBaseSalary] = useState<number>(3500);
  const [newStaffFreq, setNewStaffFreq] = useState<'semanal' | 'quincenal' | 'mensual'>('quincenal');
  const [newStaffNss, setNewStaffNss] = useState('');
  const [newStaffCurp, setNewStaffCurp] = useState('');
  const [newStaffBank, setNewStaffBank] = useState('');

  // Transient modal to share newly created/reset credentials via WhatsApp (never stored in storage)
  const [shareCredsModal, setShareCredsModal] = useState<{
    fullName: string;
    username: string;
    password: string;
    role: UserRole;
    phone: string;
  } | null>(null);
  const [copiedCredsMsg, setCopiedCredsMsg] = useState(false);

  // Settings form state
  const [workshopName, setWorkshopName] = useState(settings.workshopName);
  const [legalName, setLegalName] = useState(settings.legalName);
  const [taxId, setTaxId] = useState(settings.taxId);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [laborRate, setLaborRate] = useState(settings.standardLaborHourRate);
  const [taxPercentage, setTaxPercentage] = useState(settings.taxPercentage ?? 16);
  const [fixedAssetsValue, setFixedAssetsValue] = useState(settings.fixedAssetsValue ?? 0);
  const [warranty, setWarranty] = useState(settings.warrantyPolicy);

  // Role PIN management state
  const [pinDrafts, setPinDrafts] = useState<Partial<Record<UserRole, string>>>({});
  const [pinBusyRole, setPinBusyRole] = useState<UserRole | null>(null);

  // Inline delete confirmation state (replaces window.confirm)
  const [confirmItemDelete, setConfirmItemDelete] = useState<
    | { type: 'staff'; id: string; label: string }
    | { type: 'order'; id: string; label: string }
    | { type: 'profeco'; id: string; label: string }
    | null
  >(null);

  // PROFECO Settings Form State (Personalización de plantilla para Admin)
  const [profecoRegNum, setProfecoRegNum] = useState(settings.profecoRegistrationNumber || '5126-2025');
  const [profecoRegDate, setProfecoRegDate] = useState(settings.profecoRegistrationDate || '25 de septiembre de 2025');
  const [profecoRep, setProfecoRep] = useState(settings.profecoRepresentative || 'Luis Horacio Aguilar Pliego');
  const [profecoSchedule, setProfecoSchedule] = useState(settings.profecoScheduleAttention || 'L - V 10:00 am a 18:00 hrs y sábados de 10:00 am a 14:00 hrs');
  const [profecoWarrantyDays, setProfecoWarrantyDays] = useState(settings.profecoDefaultWarrantyDays || 90);
  const [profecoPenalty, setProfecoPenalty] = useState(settings.profecoDefaultPenaltyPercent || 15);
  const [profecoTestRadius, setProfecoTestRadius] = useState(settings.profecoDefaultTestRadiusKm || 5);
  const [profecoCancelDays, setProfecoCancelDays] = useState(settings.profecoDefaultCancellationDays || 5);
  const [profecoSettingsSaved, setProfecoSettingsSaved] = useState(false);

  // PROFECO Modals & Filters
  const [viewingProfecoContract, setViewingProfecoContract] = useState<ProfecoContract | null>(null);
  const [editingProfecoContract, setEditingProfecoContract] = useState<ProfecoContract | null>(null);
  const [isCreatingProfecoContract, setIsCreatingProfecoContract] = useState(false);
  const [profecoSearch, setProfecoSearch] = useState('');
  const [profecoStatusFilter, setProfecoStatusFilter] = useState('all');

  // Supabase state
  const envSupabase = getEnvSupabaseConfig();
  const [sbUrl, setSbUrl] = useState(settings.supabaseUrl || envSupabase.url || '');
  const [sbKey, setSbKey] = useState(settings.supabaseAnonKey || '');
  const [sbTestResult, setSbTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [sbLoading, setSbLoading] = useState(false);
  const [sbSyncLoading, setSbSyncLoading] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);
  const [showFullSqlModal, setShowFullSqlModal] = useState(false);
  const [copiedFullSql, setCopiedFullSql] = useState(false);
  const [confirmDbAction, setConfirmDbAction] = useState<'sample' | 'wipe_all' | null>(null);
  const [dbActionBusy, setDbActionBusy] = useState(false);

  // Modals and detail states
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [viewingStaff, setViewingStaff] = useState<StaffUser | null>(null);
  const [pdfOrder, setPdfOrder] = useState<ServiceOrder | null>(null);
  const [viewOrder, setViewOrder] = useState<ServiceOrder | null>(null);
  const [editOrder, setEditOrder] = useState<ServiceOrder | null>(null);
  const [orderSearch, setOrderSearch] = useState('');

  // Staff edit form
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffUsername, setEditStaffUsername] = useState('');
  const [editStaffPassword, setEditStaffPassword] = useState('');
  const [showEditStaffPwd, setShowEditStaffPwd] = useState(false);
  const [editStaffActive, setEditStaffActive] = useState(true);
  const [savingEditStaff, setSavingEditStaff] = useState(false);
  const [editStaffError, setEditStaffError] = useState<string | null>(null);
  const [editStaffRole, setEditStaffRole] = useState<StaffUser['role']>('mechanic');
  const [editStaffPhone, setEditStaffPhone] = useState('');
  const [editStaffEmail, setEditStaffEmail] = useState('');
  const [editStaffCommission, setEditStaffCommission] = useState(15);
  const [editStaffSpecialty, setEditStaffSpecialty] = useState('');
  const [editStaffBaseSalary, setEditStaffBaseSalary] = useState<number>(3500);
  const [editStaffFreq, setEditStaffFreq] = useState<'semanal' | 'quincenal' | 'mensual'>('quincenal');
  const [editStaffNss, setEditStaffNss] = useState('');
  const [editStaffCurp, setEditStaffCurp] = useState('');
  const [editStaffBank, setEditStaffBank] = useState('');

  const newPwdStrength = evaluatePasswordStrength(newStaffPassword);
  const editPwdStrength = evaluatePasswordStrength(editStaffPassword);

  const openEditStaff = (m: StaffUser) => {
    setEditingStaff(m);
    setEditStaffName(m.fullName);
    setEditStaffUsername(m.username || suggestUsernameFromName(m.fullName));
    setEditStaffPassword('');
    setShowEditStaffPwd(false);
    setEditStaffActive(m.active ?? true);
    setEditStaffError(null);
    setEditStaffRole(m.role);
    setEditStaffPhone(m.phone);
    setEditStaffEmail(m.email || '');
    setEditStaffCommission(m.commissionPercentage);
    setEditStaffSpecialty(m.specialty || '');
    setEditStaffBaseSalary(m.baseSalary || 0);
    setEditStaffFreq(m.payrollFrequency || 'quincenal');
    setEditStaffNss(m.nssIMSS || '');
    setEditStaffCurp(m.curp || '');
    setEditStaffBank(m.bankAccount || '');
  };

  const handleSaveEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setEditStaffError(null);

    if (editStaffPassword && !editPwdStrength.isStrongEnough) {
      setEditStaffError('La contraseña debe tener al menos 8 caracteres combinando mayúsculas, minúsculas y números o símbolos.');
      return;
    }

    setSavingEditStaff(true);
    try {
      const res = await saveUserAccount({
        id: editingStaff.id,
        fullName: editStaffName,
        username: editStaffUsername,
        password: editStaffPassword || undefined,
        role: editStaffRole,
        phone: editStaffPhone,
        email: editStaffEmail,
        commissionPercentage: Number(editStaffCommission),
        specialty: editStaffSpecialty,
        baseSalary: Number(editStaffBaseSalary),
        payrollFrequency: editStaffFreq,
        nssIMSS: editStaffNss.trim() || undefined,
        curp: editStaffCurp.trim().toUpperCase() || undefined,
        bankAccount: editStaffBank.trim() || undefined,
        active: editStaffActive,
      });

      if (!res.ok) {
        setEditStaffError(res.error || 'No se pudieron actualizar los datos.');
        return;
      }

      showToast('Datos y credenciales actualizados correctamente.', 'success');
      if (editStaffPassword && editStaffUsername.trim()) {
        setShareCredsModal({
          fullName: editStaffName.trim(),
          username: editStaffUsername.trim().toLowerCase(),
          password: editStaffPassword,
          role: editStaffRole,
          phone: editStaffPhone.trim(),
        });
      }
      setEditingStaff(null);
    } finally {
      setSavingEditStaff(false);
    }
  };

  // Commission Calculations for Staff
  const staffCommissions = staff.map((member) => {
    let laborEarned = 0;
    let completedOrders = 0;

    orders.forEach((o) => {
      if (o.assignedMechanicId === member.id && o.status === 'entregado') {
        completedOrders++;
        o.items.forEach((it) => {
          if (it.type === 'mano_de_obra' && it.approvedByClient) {
            laborEarned += it.totalPrice;
          }
        });
      }
    });

    const commissionPay = (laborEarned * member.commissionPercentage) / 100;
    return {
      ...member,
      completedOrders: completedOrders + (member.jobsCompleted || 0),
      laborEarned,
      commissionPay,
    };
  });

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewStaffError(null);
    if (!newStaffName.trim() || !newStaffPhone.trim()) {
      setNewStaffError('Nombre completo y teléfono WhatsApp son obligatorios.');
      return;
    }
    if (!newStaffUsername.trim() || !/^[a-zA-Z0-9._-]{3,32}$/.test(newStaffUsername.trim())) {
      setNewStaffError('El usuario debe tener entre 3 y 32 caracteres (letras, números, punto, guion o guion bajo).');
      return;
    }
    if (!newStaffPassword || !newPwdStrength.isStrongEnough) {
      setNewStaffError('Crea o genera una contraseña segura (mínimo 8 caracteres con mayúsculas, minúsculas y números o símbolos).');
      return;
    }

    setSavingNewStaff(true);
    try {
      const cleanUser = newStaffUsername.trim().toLowerCase();
      const createdPwd = newStaffPassword;
      const createdName = newStaffName.trim();
      const createdPhone = newStaffPhone.trim();
      const createdRole = newStaffRole;

      const res = await saveUserAccount({
        fullName: createdName,
        username: cleanUser,
        password: createdPwd,
        role: createdRole,
        phone: createdPhone,
        email: newStaffEmail,
        active: true,
        commissionPercentage: Number(newStaffCommission),
        specialty: newStaffSpecialty,
        baseSalary: Number(newStaffBaseSalary),
        payrollFrequency: newStaffFreq,
        nssIMSS: newStaffNss.trim() || undefined,
        curp: newStaffCurp.trim().toUpperCase() || undefined,
        bankAccount: newStaffBank.trim() || undefined,
      });

      if (!res.ok) {
        setNewStaffError(res.error || 'No se pudo registrar el usuario.');
        return;
      }

      showToast(`Usuario @${cleanUser} creado con acceso privado.`, 'success');
      setShareCredsModal({
        fullName: createdName,
        username: cleanUser,
        password: createdPwd,
        role: createdRole,
        phone: createdPhone,
      });

      setNewStaffName('');
      setNewStaffUsername('');
      setUsernameTouched(false);
      setNewStaffPassword('');
      setShowNewStaffPwd(false);
      setNewStaffPhone('');
      setNewStaffEmail('');
      setNewStaffSpecialty('');
      setNewStaffBaseSalary(3500);
      setNewStaffNss('');
      setNewStaffCurp('');
      setNewStaffBank('');
      setShowAddStaff(false);
    } finally {
      setSavingNewStaff(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      workshopName,
      legalName,
      taxId,
      address,
      phone,
      whatsapp,
      standardLaborHourRate: Number(laborRate),
      taxPercentage: Number(taxPercentage),
      fixedAssetsValue: Number(fixedAssetsValue),
      warrantyPolicy: warranty,
      supabaseUrl: sbUrl,
      supabaseAnonKey: sbKey,
      profecoRegistrationNumber: profecoRegNum,
      profecoRegistrationDate: profecoRegDate,
      profecoRepresentative: profecoRep,
      profecoScheduleAttention: profecoSchedule,
      profecoDefaultWarrantyDays: Number(profecoWarrantyDays),
      profecoDefaultPenaltyPercent: Number(profecoPenalty),
      profecoDefaultTestRadiusKm: Number(profecoTestRadius),
      profecoDefaultCancellationDays: Number(profecoCancelDays),
    });
    setSettingsSavedMsg(true);
    showToast('Ajustes del taller guardados.', 'success');
    setTimeout(() => setSettingsSavedMsg(false), 3500);
  };

  const handleSaveRolePin = async (roleKey: UserRole) => {
    const rawPin = (pinDrafts[roleKey] || '').trim();
    if (!/^\d{4,6}$/.test(rawPin)) {
      showToast('El PIN debe tener entre 4 y 6 dígitos numéricos.', 'error');
      return;
    }
    setPinBusyRole(roleKey);
    try {
      await setRolePin(roleKey, rawPin);
      setPinDrafts((prev) => ({ ...prev, [roleKey]: '' }));
      showToast('PIN de acceso actualizado y cifrado correctamente.', 'success');
    } finally {
      setPinBusyRole(null);
    }
  };

  const handleRemoveRolePin = (roleKey: UserRole) => {
    clearRolePin(roleKey);
    showToast('PIN eliminado para este rol.', 'info');
  };

  const handleTestSupabase = async () => {
    setSbLoading(true);
    updateSettings({ supabaseUrl: sbUrl, supabaseAnonKey: sbKey });
    const res = await testSupabaseConnection();
    setSbTestResult(res);
    setSbLoading(false);
  };

  const handleSyncFromSupabase = async () => {
    setSbSyncLoading(true);
    updateSettings({ supabaseUrl: sbUrl, supabaseAnonKey: sbKey });
    const res = await syncFromSupabase();
    setSbTestResult(res);
    setSbSyncLoading(false);
  };

  const handleConfirmDbAction = async () => {
    setDbActionBusy(true);
    try {
      if (confirmDbAction === 'sample') {
        await clearAllSampleData();
        setSbTestResult({
          success: true,
          message:
            'Datos de muestra eliminados del navegador y de Supabase. La preferencia quedó guardada para que no vuelvan a cargarse.',
        });
      } else if (confirmDbAction === 'wipe_all') {
        const res = await clearSupabaseRecords();
        setSbTestResult(res);
      }
    } finally {
      setDbActionBusy(false);
      setConfirmDbAction(null);
    }
  };

  const handleCopyFullSql = async () => {
    try {
      await navigator.clipboard.writeText(fullSupabaseSql);
      setCopiedFullSql(true);
      setTimeout(() => setCopiedFullSql(false), 2500);
    } catch {
      setCopiedFullSql(false);
    }
  };

  const handleDownloadFullSql = () => {
    const blob = new Blob([fullSupabaseSql], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'supabase_qromotos_schema_con_muestra.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Top services analysis
  const serviceCounts: Record<string, number> = {};
  orders.forEach((o) => {
    o.items.forEach((it) => {
      const name = it.description.split(':')[0].trim();
      serviceCounts[name] = (serviceCounts[name] || 0) + it.quantity;
    });
  });
  const topServices = Object.entries(serviceCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // Filtered PROFECO contracts for Admin
  const filteredProfecoContracts = profecoContracts.filter((c) => {
    if (profecoStatusFilter !== 'all' && c.status !== profecoStatusFilter) return false;
    if (!profecoSearch.trim()) return true;
    const q = profecoSearch.toLowerCase();
    return (
      c.contractNumber.toLowerCase().includes(q) ||
      c.customerName.toLowerCase().includes(q) ||
      c.customerPhone.includes(q) ||
      c.motorcycleBrand.toLowerCase().includes(q) ||
      c.motorcycleModel.toLowerCase().includes(q) ||
      c.motorcyclePlate.toLowerCase().includes(q) ||
      (c.orderId && c.orderId.toLowerCase().includes(q))
    );
  });

  const handleDeleteProfecoContract = (id: string, folio: string) => {
    setConfirmItemDelete({ type: 'profeco', id, label: `Contrato PROFECO ${folio}` });
  };

  // Real productivity & valuation metrics (no hardcoded fake numbers)
  const nowDate = new Date();
  const todayIso = nowDate.toISOString().split('T')[0];
  const weekAgoMs = nowDate.getTime() - 7 * 24 * 60 * 60 * 1000;
  const currentMonth = nowDate.getMonth();
  const currentYear = nowDate.getFullYear();
  const currentMonthLabel = nowDate.toLocaleDateString('es-MX', { month: 'long' });

  const ordersTodayCount = orders.filter((o) => o.createdAt?.startsWith(todayIso)).length;
  const ordersLast7DaysCount = orders.filter(
    (o) => o.createdAt && new Date(o.createdAt).getTime() >= weekAgoMs
  ).length;
  const ordersThisMonthCount = orders.filter((o) => {
    if (!o.createdAt) return false;
    const d = new Date(o.createdAt);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  }).length;
  const ordersThisYearCount = orders.filter(
    (o) => o.createdAt && new Date(o.createdAt).getFullYear() === currentYear
  ).length;

  const inventoryCostValue = (inventory || []).reduce(
    (sum, i) => sum + (i.costPrice || 0) * i.stock,
    0
  );
  const fixedAssetsVal = settings.fixedAssetsValue || 0;
  const pendingReceivablesTotal = orders.reduce((sum, o) => sum + getOrderBalance(o), 0);
  const workingCapitalValue = kpis.monthRevenue + pendingReceivablesTotal;
  const totalValuation = inventoryCostValue + fixedAssetsVal + workingCapitalValue;

  // Real last-7-days chart (Labor vs Parts from orders + counterSales)
  const weeklyChartData = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(nowDate);
    d.setDate(nowDate.getDate() - (6 - idx));
    const dateIso = d.toISOString().split('T')[0];
    const dayLabel =
      idx === 6
        ? 'Hoy'
        : d.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '');

    let labor = 0;
    let parts = 0;
    orders.forEach((o) => {
      if (o.createdAt?.startsWith(dateIso)) {
        (o.items || []).forEach((it) => {
          if (it.approvedByClient) {
            if (it.type === 'mano_de_obra') labor += it.totalPrice;
            else parts += it.totalPrice;
          }
        });
      }
    });
    counterSales.forEach((s) => {
      if (s.date?.startsWith(dateIso)) {
        parts += s.total;
      }
    });

    return { day: dayLabel, labor, parts };
  });
  const maxWeeklyBarValue = Math.max(
    1,
    ...weeklyChartData.map((d) => Math.max(d.labor, d.parts))
  );

  const handleSaveProfecoSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      profecoRegistrationNumber: profecoRegNum,
      profecoRegistrationDate: profecoRegDate,
      profecoRepresentative: profecoRep,
      profecoScheduleAttention: profecoSchedule,
      profecoDefaultWarrantyDays: profecoWarrantyDays,
      profecoDefaultPenaltyPercent: profecoPenalty,
      profecoDefaultTestRadiusKm: profecoTestRadius,
      profecoDefaultCancellationDays: profecoCancelDays,
    });
    setProfecoSettingsSaved(true);
    setTimeout(() => setProfecoSettingsSaved(false), 3500);
  };

  return (
    <div className="space-y-6">

      {/* SUBTAB: DASHBOARD / KPIS */}
      {subTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Key KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">Reparaciones Activas</span>
                <Wrench className="w-4 h-4 text-[#DD040F]" />
              </div>
              <p className="text-2xl font-black text-[#010101] font-mono">{kpis.activeRepairs}</p>
              <span className="text-[10px] text-[#010101] font-semibold">En proceso en taller</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">Ingresos del Día</span>
                <DollarSign className="w-4 h-4 text-[#010101]" />
              </div>
              <p className="text-2xl font-black text-[#010101] font-mono">${kpis.todayRevenue.toLocaleString()}</p>
              <span className="text-[10px] text-neutral-500 font-medium">Cobrado en caja</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">Ingresos del Mes</span>
                <TrendingUp className="w-4 h-4 text-[#DD040F]" />
              </div>
              <p className="text-2xl font-black text-[#010101] font-mono">${kpis.monthRevenue.toLocaleString()}</p>
              <span className="text-[10px] text-neutral-500 font-semibold">Total acumulado</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">Motos Entregadas</span>
                <Bike className="w-4 h-4 text-[#010101]" />
              </div>
              <p className="text-2xl font-black text-[#010101] font-mono">{kpis.deliveredThisMonth}</p>
              <span className="text-[10px] text-neutral-500 font-medium">Servicios concluidos</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">Ticket Promedio</span>
                <Percent className="w-4 h-4 text-[#DD040F]" />
              </div>
              <p className="text-2xl font-black text-[#010101] font-mono">${kpis.averageTicket.toLocaleString()}</p>
              <span className="text-[10px] text-neutral-500 font-medium">Por servicio moto</span>
            </div>
          </div>

          {/* PDF REQ: Volumen de Motos Atendidas & Monto de Inversión Total */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 1. Motocicletas Atendidas por Periodo */}
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Bike className="w-4 h-4 text-[#DD040F]" />
                  <h3 className="font-extrabold text-sm text-[#010101]">
                    Volumen de Motos Atendidas (Productividad)
                  </h3>
                </div>
                <span className="text-[10px] font-bold text-neutral-400 uppercase">Capacidad Taller</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center pt-1">
                <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-100">
                  <span className="text-[10px] text-neutral-500 font-bold uppercase block">Por Día</span>
                  <p className="text-xl font-black text-[#010101] font-mono mt-0.5">
                    {ordersTodayCount}
                  </p>
                  <span className="text-[9px] text-neutral-400">Hoy</span>
                </div>
                <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-100">
                  <span className="text-[10px] text-neutral-500 font-bold uppercase block">Por Semana</span>
                  <p className="text-xl font-black text-[#010101] font-mono mt-0.5">
                    {ordersLast7DaysCount}
                  </p>
                  <span className="text-[9px] text-neutral-400">Últimos 7 días</span>
                </div>
                <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-100">
                  <span className="text-[10px] text-neutral-500 font-bold uppercase block">Por Mes</span>
                  <p className="text-xl font-black text-[#DD040F] font-mono mt-0.5">
                    {ordersThisMonthCount}
                  </p>
                  <span className="text-[9px] text-neutral-400 capitalize">{currentMonthLabel}</span>
                </div>
                <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-100">
                  <span className="text-[10px] text-neutral-500 font-bold uppercase block">Por Año</span>
                  <p className="text-xl font-black text-[#010101] font-mono mt-0.5">
                    {ordersThisYearCount}
                  </p>
                  <span className="text-[9px] text-neutral-400">Acumulado {currentYear}</span>
                </div>
              </div>
            </div>

            {/* 2. Valuación de Inversión Total (Inventario, Activo Fijo y Circulante) */}
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <h3 className="font-extrabold text-sm text-[#010101]">
                    Valuación Total de Inversión en el Taller
                  </h3>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  Datos Reales en Vivo
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-100">
                  <span className="text-[10px] text-neutral-500 font-bold uppercase block">Inventario Físico</span>
                  <p className="text-sm font-black text-[#010101] font-mono mt-1">
                    ${inventoryCostValue.toLocaleString('es-MX')}
                  </p>
                  <span className="text-[9px] text-neutral-400">Valuado a costo</span>
                </div>
                <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-100">
                  <span className="text-[10px] text-neutral-500 font-bold uppercase block">Activo Fijo</span>
                  <p className="text-sm font-black text-[#010101] font-mono mt-1">
                    ${fixedAssetsVal.toLocaleString('es-MX')}
                  </p>
                  <span className="text-[9px] text-neutral-400">Configurable en Ajustes</span>
                </div>
                <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-100">
                  <span className="text-[10px] text-neutral-500 font-bold uppercase block">Circulante</span>
                  <p className="text-sm font-black text-emerald-700 font-mono mt-1">
                    ${workingCapitalValue.toLocaleString('es-MX')}
                  </p>
                  <span className="text-[9px] text-neutral-400">Ingresos mes + CxC</span>
                </div>
              </div>
              <div className="bg-neutral-900 text-white p-2.5 rounded-xl flex items-center justify-between text-xs">
                <span className="font-bold">VALUACIÓN PATRIMONIAL TOTAL:</span>
                <span className="font-mono font-black text-emerald-400 text-sm">
                  ${totalValuation.toLocaleString('es-MX')} MXN
                </span>
              </div>
            </div>
          </div>

          {/* Graphical Charts & Analysis Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Revenue Trend Chart */}
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b pb-3 border-neutral-100">
                <div>
                  <h3 className="font-extrabold text-sm text-[#010101]">Rendimiento e Ingresos Últimos 7 Días</h3>
                  <p className="text-xs text-neutral-500">Mano de obra vs Refacciones (Órdenes + Mostrador)</p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#DD040F] inline-block" /> Mano de Obra</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#010101] inline-block" /> Refacciones</span>
                </div>
              </div>

              {/* Chart Visual */}
              <div className="h-48 flex items-end justify-between gap-3 pt-6 px-2">
                {weeklyChartData.map((item, idx) => {
                  const partsHeight = item.parts > 0 ? Math.max(8, Math.round((item.parts / maxWeeklyBarValue) * 110)) : 4;
                  const laborHeight = item.labor > 0 ? Math.max(8, Math.round((item.labor / maxWeeklyBarValue) * 110)) : 4;
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full max-w-[44px] flex items-end justify-center gap-1 h-[120px]">
                        <div
                          style={{ height: `${laborHeight}px` }}
                          className={`w-1/2 rounded-t-md transition ${item.labor > 0 ? 'bg-[#DD040F] hover:bg-[#b5030c]' : 'bg-neutral-100'}`}
                          title={`Mano de obra (${item.day}): $${item.labor.toLocaleString('es-MX')}`}
                        />
                        <div
                          style={{ height: `${partsHeight}px` }}
                          className={`w-1/2 rounded-t-md transition ${item.parts > 0 ? 'bg-[#010101] hover:bg-neutral-800' : 'bg-neutral-100'}`}
                          title={`Refacciones (${item.day}): $${item.parts.toLocaleString('es-MX')}`}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-neutral-500 capitalize">{item.day}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top Requested Services */}
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
              <div className="border-b pb-3 border-neutral-100">
                <h3 className="font-extrabold text-sm text-[#010101]">Servicios Más Solicitados</h3>
                <p className="text-xs text-neutral-500">Mayor demanda en taller</p>
              </div>

              <div className="space-y-3">
                {topServices.map(([servName, count], idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#010101] truncate max-w-[180px]">{servName}</span>
                      <span className="font-bold font-mono text-[#DD040F]">{count} veces</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-neutral-100 overflow-hidden">
                      <div
                        className="h-full bg-[#DD040F] rounded-full"
                        style={{ width: `${Math.min(100, (count / 10) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB: KANBAN IN ADMIN */}
      {subTab === 'kanban' && <KanbanBoard />}

      {/* SUBTAB: STAFF, USERS & CREDENTIALS */}
      {subTab === 'staff' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-lg text-[#010101]">Personal, Usuarios & Credenciales</h3>
              <p className="text-xs text-neutral-500">
                Registra empleados o clientes con acceso privado, contraseña segura y envío directo por WhatsApp
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAddStaff(!showAddStaff);
                setNewStaffError(null);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{showAddStaff ? 'Cerrar Formulario' : 'Registrar Usuario / Empleado'}</span>
            </button>
          </div>

          {showAddStaff && (
            <form onSubmit={handleSaveStaff} className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div>
                  <h4 className="font-extrabold text-sm text-[#010101]">Alta de Usuario y Credenciales de Acceso</h4>
                  <p className="text-[11px] text-neutral-500">
                    La contraseña se cifrará de forma segura y podrás enviarla por WhatsApp al guardar.
                  </p>
                </div>
              </div>

              {newStaffError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DD040F] font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{newStaffError}</span>
                </div>
              )}

              {/* Credenciales Privadas Block */}
              <div className="p-4 rounded-xl bg-[#010101] text-white space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#DD040F]">
                  <KeyRound className="w-4 h-4" />
                  <span>Credenciales Privadas de Acceso</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                      Nombre Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={newStaffName}
                      onChange={(e) => {
                        setNewStaffName(e.target.value);
                        if (!usernameTouched) {
                          setNewStaffUsername(suggestUsernameFromName(e.target.value));
                        }
                      }}
                      placeholder="Ej. Martín Becerra"
                      className="w-full p-2.5 bg-[#141414] border border-neutral-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-[#DD040F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                      Usuario de Acceso *
                    </label>
                    <input
                      type="text"
                      required
                      value={newStaffUsername}
                      onChange={(e) => {
                        setUsernameTouched(true);
                        setNewStaffUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''));
                      }}
                      placeholder="ej. martin.becerra"
                      className="w-full p-2.5 bg-[#141414] border border-neutral-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-[#DD040F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                      Rol Asignado *
                    </label>
                    <select
                      value={newStaffRole}
                      onChange={(e) => setNewStaffRole(e.target.value as UserRole)}
                      className="w-full p-2.5 bg-[#141414] border border-neutral-700 rounded-xl text-xs font-bold text-white focus:outline-hidden focus:border-[#DD040F]"
                    >
                      <option value="mechanic">Mecánico / Técnico</option>
                      <option value="reception">Recepción / Asesor</option>
                      <option value="brand_control">Control de Marcas</option>
                      <option value="warehouse">Almacén / Refacciones</option>
                      <option value="admin">Administrador (Acceso Total)</option>
                      <option value="client">Portal Cliente (Consulta Privada)</option>
                    </select>
                  </div>
                </div>

                {/* Secure Password Generator & Strength Meter */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-neutral-300">
                        Contraseña Segura *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setNewStaffPassword(generateSecurePassword(12));
                          setShowNewStaffPwd(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#DD040F] hover:bg-[#b5030c] text-[10px] font-extrabold text-white transition cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Generar Clave Segura</span>
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showNewStaffPwd ? 'text' : 'password'}
                        required
                        value={newStaffPassword}
                        onChange={(e) => setNewStaffPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres seguros..."
                        className="w-full p-2.5 pr-10 bg-[#141414] border border-neutral-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-[#DD040F]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewStaffPwd((p) => !p)}
                        className="absolute right-3 top-2.5 text-neutral-400 hover:text-white cursor-pointer"
                        title={showNewStaffPwd ? 'Ocultar' : 'Mostrar'}
                      >
                        {showNewStaffPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {newStaffPassword && (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-neutral-400">Seguridad:</span>
                          <span className={`font-bold ${newPwdStrength.isStrongEnough ? 'text-emerald-400' : 'text-red-400'}`}>
                            {newPwdStrength.label}
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {[1, 2, 3, 4, 5].map((lvl) => (
                            <div
                              key={lvl}
                              className={`h-1.5 rounded-full ${
                                newPwdStrength.score >= lvl ? newPwdStrength.barColor : 'bg-neutral-700'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-neutral-400">
                          <span className={newPwdStrength.checks.minLength ? 'text-emerald-400' : ''}>• 8+ car.</span>
                          <span className={newPwdStrength.checks.hasUpper ? 'text-emerald-400' : ''}>• Mayús.</span>
                          <span className={newPwdStrength.checks.hasLower ? 'text-emerald-400' : ''}>• Minús.</span>
                          <span className={newPwdStrength.checks.hasNumber ? 'text-emerald-400' : ''}>• Número</span>
                          <span className={newPwdStrength.checks.hasSymbol ? 'text-emerald-400' : ''}>• Símbolo</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                      Teléfono WhatsApp del Usuario * (para enviar credenciales)
                    </label>
                    <input
                      type="tel"
                      required
                      value={newStaffPhone}
                      onChange={(e) => setNewStaffPhone(e.target.value)}
                      placeholder="+52 442..."
                      className="w-full p-2.5 bg-[#141414] border border-neutral-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-[#DD040F]"
                    />
                    <p className="text-[10px] text-neutral-400 mt-1.5">
                      Al guardar el registro se abrirá el botón directo para enviar usuario, contraseña y link al WhatsApp del empleado.
                    </p>
                  </div>
                </div>
              </div>

              {/* Additional Staff / Payroll Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    placeholder="martin@qromotos.com"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Especialidad / Puesto</label>
                  <input
                    type="text"
                    value={newStaffSpecialty}
                    onChange={(e) => setNewStaffSpecialty(e.target.value)}
                    placeholder="Ej. Motores 4T, Frenos ABS"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">% Comisión por Mano de Obra</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newStaffCommission}
                    onChange={(e) => setNewStaffCommission(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Sueldo Base ($ MXN)</label>
                  <input
                    type="number"
                    min={0}
                    value={newStaffBaseSalary}
                    onChange={(e) => setNewStaffBaseSalary(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Frecuencia Nómina</label>
                  <select
                    value={newStaffFreq}
                    onChange={(e) => setNewStaffFreq(e.target.value as any)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  >
                    <option value="semanal">Semanal</option>
                    <option value="quincenal">Quincenal</option>
                    <option value="mensual">Mensual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">NSS (IMSS)</label>
                  <input
                    type="text"
                    value={newStaffNss}
                    onChange={(e) => setNewStaffNss(e.target.value)}
                    placeholder="11 dígitos IMSS"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">CURP</label>
                  <input
                    type="text"
                    value={newStaffCurp}
                    onChange={(e) => setNewStaffCurp(e.target.value.toUpperCase())}
                    placeholder="CURP 18 caracteres"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono uppercase text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Cuenta Bancaria / CLABE</label>
                  <input
                    type="text"
                    value={newStaffBank}
                    onChange={(e) => setNewStaffBank(e.target.value)}
                    placeholder="BBVA / CLABE 18 dígitos"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2 border-t border-neutral-100">
                <button
                  type="submit"
                  disabled={savingNewStaff}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#010101] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#DD040F]" />
                  <span>{savingNewStaff ? 'Creando usuario...' : 'Guardar Usuario y Preparar WhatsApp'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Staff Table with Credentials & Commissions */}
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-[#F8F9FA] border-b border-neutral-200 font-bold text-neutral-500 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3">Nombre & Usuario</th>
                  <th className="p-3 text-center">Rol</th>
                  <th className="p-3 text-center">Acceso</th>
                  <th className="p-3">Especialidad / WhatsApp</th>
                  <th className="p-3 text-center">% Comisión</th>
                  <th className="p-3 text-right">Comisión Generada</th>
                  <th className="p-3 text-center">Trabajos</th>
                  <th className="p-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {staffCommissions.map((m) => (
                  <tr key={m.id} className="hover:bg-neutral-50">
                    <td className="p-3">
                      <p className="font-bold text-[#010101]">{m.fullName}</p>
                      {m.username ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral-500">
                          <KeyRound className="w-2.5 h-2.5 text-[#DD040F]" />@{m.username}
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-600 font-semibold">Sin usuario asignado</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#010101] text-white">
                        {ROLE_LABELS[m.role] || m.role}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      {m.active ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Activo
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-[#DD040F] border border-red-200">
                          Suspendido
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-neutral-600">
                      <p className="truncate max-w-[200px]">{m.specialty || 'General'}</p>
                      <p className="text-[10px] text-neutral-400 font-mono">{m.phone}</p>
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-[#010101]">{m.commissionPercentage}%</td>
                    <td className="p-3 text-right font-mono font-bold text-[#010101]">
                      ${m.commissionPay.toLocaleString()}
                    </td>
                    <td className="p-3 text-center font-mono font-semibold">{m.completedOrders}</td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingStaff(m)}
                          className="p-1.5 bg-[#010101] text-white rounded-lg text-xs hover:bg-neutral-800 transition cursor-pointer"
                          title="Ver perfil"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditStaff(m)}
                          className="p-1.5 bg-neutral-100 hover:bg-neutral-200 text-[#010101] rounded-lg text-xs transition cursor-pointer"
                          title="Editar usuario, rol o cambiar contraseña"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {authUser?.id !== m.id && (
                          <button
                            type="button"
                            onClick={() => setConfirmItemDelete({ type: 'staff', id: m.id, label: m.fullName })}
                            className="p-1.5 bg-neutral-100 hover:bg-[#DD040F]/15 text-neutral-400 hover:text-[#DD040F] rounded-lg text-xs transition cursor-pointer"
                            title="Eliminar usuario"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB: REPORTS & STATS */}
      {subTab === 'reports' && (
        <div className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <h3 className="font-extrabold text-sm text-[#010101]">Histórico de Ventas: Repuestos vs Mano de Obra</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200">
                <span className="text-xs text-neutral-500 block">Total Mano de Obra</span>
                <p className="text-xl font-bold font-mono text-[#010101] mt-1">
                  $
                  {orders
                    .flatMap((o) => o.items)
                    .filter((it) => it.type === 'mano_de_obra' && it.approvedByClient)
                    .reduce((a, b) => a + b.totalPrice, 0)
                    .toLocaleString()}{' '}
                  MXN
                </p>
              </div>
              <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200">
                <span className="text-xs text-neutral-500 block">Total Venta de Refacciones</span>
                <p className="text-xl font-bold font-mono text-[#010101] mt-1">
                  $
                  {orders
                    .flatMap((o) => o.items)
                    .filter((it) => it.type === 'repuesto' && it.approvedByClient)
                    .reduce((a, b) => a + b.totalPrice, 0)
                    .toLocaleString()}{' '}
                  MXN
                </p>
              </div>
              <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200">
                <span className="text-xs text-neutral-500 block">Horas Totales Trabajadas</span>
                <p className="text-xl font-bold font-mono text-[#DD040F] mt-1">
                  {(
                    orders.reduce((acc, o) => acc + (o.totalWorkedSeconds || 0), 0) / 3600
                  ).toFixed(1)}{' '}
                  horas
                </p>
              </div>
            </div>
          </div>

          {/* Historial General de Órdenes con Acciones y Exportación PDF */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-sm text-[#010101]">Registro & Auditoría de Órdenes de Servicio</h3>
                <p className="text-xs text-neutral-500">Consulta, edición, eliminación y exportación en PDF de cada orden</p>
              </div>
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Buscar orden, cliente o placa..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full px-3 py-1.5 pl-8 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs text-[#010101] placeholder:text-neutral-400 focus:outline-hidden focus:border-[#DD040F]"
                />
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-neutral-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#010101] text-white font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="p-3 text-center">Folio</th>
                    <th className="p-3">Fecha</th>
                    <th className="p-3">Cliente</th>
                    <th className="p-3">Motocicleta</th>
                    <th className="p-3 text-right">Total</th>
                    <th className="p-3 text-center">Estado</th>
                    <th className="p-3 text-center w-40">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {orders
                    .filter((o) => {
                      if (!orderSearch.trim()) return true;
                      const q = orderSearch.toLowerCase();
                      return (
                        o.id.toLowerCase().includes(q) ||
                        (o.orderNumber && o.orderNumber.toString().includes(q)) ||
                        o.customerName.toLowerCase().includes(q) ||
                        o.motorcycleInfo.plate.toLowerCase().includes(q) ||
                        o.motorcycleInfo.model.toLowerCase().includes(q)
                      );
                    })
                    .map((ord) => (
                      <tr key={ord.id} className="hover:bg-neutral-50 transition">
                        <td className="p-3 text-center font-mono font-black text-sm text-[#DD040F]">
                          #{ord.orderNumber || ord.id.replace(/[^0-9]/g, '')}
                        </td>
                        <td className="p-3 font-mono text-[11px] text-neutral-500">
                          {new Date(ord.createdAt).toLocaleDateString('es-MX')}
                        </td>
                        <td className="p-3">
                          <strong className="text-[#010101] block">{ord.customerName}</strong>
                          <span className="text-[10px] text-neutral-400 font-mono">{ord.customerPhone}</span>
                        </td>
                        <td className="p-3">
                          <strong className="text-[#010101] block">
                            {ord.motorcycleInfo.brand} {ord.motorcycleInfo.model}
                          </strong>
                          <span className="text-[10px] text-neutral-400 font-mono">
                            Placa: {ord.motorcycleInfo.plate}
                          </span>
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-[#010101]">
                          ${ord.total.toLocaleString()}
                        </td>
                        <td className="p-3 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#010101] text-white uppercase">
                            {ord.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setPdfOrder(ord)}
                              className="flex items-center gap-1 px-2 py-1 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-lg text-[11px] font-bold transition shadow-xs cursor-pointer"
                              title="Exportar Hoja Oficial de Servicio en PDF"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                            <button
                              onClick={() => setViewOrder(ord)}
                              className="p-1.5 bg-[#010101] text-white rounded-lg text-xs hover:bg-neutral-800 transition cursor-pointer"
                              title="Ver detalles de orden"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditOrder(ord)}
                              className="p-1.5 bg-neutral-100 hover:bg-neutral-200 text-[#010101] rounded-lg text-xs transition cursor-pointer"
                              title="Editar orden"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setConfirmItemDelete({ type: 'order', id: ord.id, label: `Orden ${ord.id} (${ord.customerName})` })}
                              className="p-1.5 bg-neutral-100 hover:bg-[#DD040F]/15 text-neutral-400 hover:text-[#DD040F] rounded-lg text-xs transition cursor-pointer"
                              title="Eliminar orden"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB: CONTRATOS PROFECO & PERSONALIZACIÓN (ROL ADMIN) */}
      {subTab === 'profeco' && (
        <div className="space-y-6">
          {/* Header & Quick Actions */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-300 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#DD040F]" />
                <h3 className="font-black text-base text-[#010101]">
                  Gestión y Personalización de Contratos PROFECO
                </h3>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">
                Personaliza la plantilla legal oficial del taller, define parámetros de adhesión y administra los contratos emitidos a clientes en hoja carta oficial (1 hoja).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setEditingProfecoContract(null);
                  setIsCreatingProfecoContract(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Generar Nuevo Contrato</span>
              </button>
            </div>
          </div>

          {/* Section 1: Template Customization Form */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-300 shadow-2xs space-y-4">
            <div className="border-b pb-3 border-neutral-100 flex items-center justify-between flex-wrap gap-2">
              <div>
                <h4 className="font-black text-sm text-[#010101] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#DD040F]" />
                  <span>Personalización de Plantilla de Adhesión (NOM-174-SCFI-2007)</span>
                </h4>
                <p className="text-xs text-neutral-500">
                  Estos valores se aplican automáticamente a la carátula y cláusulas de cada nuevo contrato generado.
                </p>
              </div>

              {profecoSettingsSaved && (
                <span className="text-xs font-bold text-green-700 bg-green-50 border border-green-200 px-3 py-1 rounded-lg flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                  <span>¡Plantilla guardada correctamente!</span>
                </span>
              )}
            </div>

            <form onSubmit={handleSaveProfecoSettings} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-[#010101] mb-1">No. Registro Oficial PROFECO</label>
                  <input
                    type="text"
                    value={profecoRegNum}
                    onChange={(e) => setProfecoRegNum(e.target.value)}
                    placeholder="PFC-REP-4892/2026"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-mono font-bold text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#010101] mb-1">Fecha de Registro PROFECO</label>
                  <input
                    type="text"
                    value={profecoRegDate}
                    onChange={(e) => setProfecoRegDate(e.target.value)}
                    placeholder="15/01/2026"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-mono text-[#010101]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold text-[#010101] mb-1">Representante Legal (Declarante I)</label>
                  <input
                    type="text"
                    value={profecoRep}
                    onChange={(e) => setProfecoRep(e.target.value)}
                    placeholder="Nombre completo del representante legal"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs text-[#010101]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                <div className="md:col-span-2">
                  <label className="block font-bold text-[#010101] mb-1">Horario de Atención para Aclaraciones</label>
                  <input
                    type="text"
                    value={profecoSchedule}
                    onChange={(e) => setProfecoSchedule(e.target.value)}
                    placeholder="Lun-Vie 8:30 a 19:00 hrs, Sáb 9:00 a 14:00 hrs"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#010101] mb-1">Garantía (Cláusula 7)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={profecoWarrantyDays}
                      onChange={(e) => setProfecoWarrantyDays(Number(e.target.value))}
                      className="w-20 p-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-mono font-bold text-[#010101]"
                    />
                    <span className="text-neutral-500 font-bold">días</span>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-[#010101] mb-1">Pena Incumpl. (Cláusula 11)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={profecoPenalty}
                      onChange={(e) => setProfecoPenalty(Number(e.target.value))}
                      className="w-20 p-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-mono font-bold text-[#010101]"
                    />
                    <span className="text-neutral-500 font-bold">%</span>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-[#010101] mb-1">Radio Pruebas (Cláusula 8)</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={profecoTestRadius}
                      onChange={(e) => setProfecoTestRadius(Number(e.target.value))}
                      className="w-20 p-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-mono font-bold text-[#010101]"
                    />
                    <span className="text-neutral-500 font-bold">km</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#010101] hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                  <span>Guardar Parámetros de Plantilla PROFECO</span>
                </button>
              </div>
            </form>
          </div>

          {/* Section 2: Global Contracts History Table */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-300 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 border-neutral-100">
              <div>
                <h4 className="font-black text-sm text-[#010101]">
                  Historial de Contratos PROFECO Emitidos ({profecoContracts.length})
                </h4>
                <p className="text-xs text-neutral-500">
                  Supervisa, consulta carátulas oficiales en formato Carta, edita o exporta en PDF con un clic.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-64">
                  <input
                    type="text"
                    placeholder="Buscar contrato, cliente, placa..."
                    value={profecoSearch}
                    onChange={(e) => setProfecoSearch(e.target.value)}
                    className="w-full px-3 py-1.5 pl-8 bg-neutral-50 border border-neutral-300 rounded-xl text-xs text-[#010101] focus:outline-hidden focus:border-[#DD040F]"
                  />
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
                </div>

                <select
                  value={profecoStatusFilter}
                  onChange={(e) => setProfecoStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-neutral-50 border border-neutral-300 rounded-xl text-xs font-semibold text-[#010101]"
                >
                  <option value="all">Todos los estatus</option>
                  <option value="firmado">Firmados</option>
                  <option value="borrador">Borradores</option>
                  <option value="cancelado">Cancelados</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-neutral-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#010101] text-white font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3">Folio Contrato</th>
                    <th className="p-3">Fecha</th>
                    <th className="p-3">Consumidor</th>
                    <th className="p-3">Motocicleta</th>
                    <th className="p-3">Presupuesto</th>
                    <th className="p-3 text-center">Estatus</th>
                    <th className="p-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 font-medium">
                  {filteredProfecoContracts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-neutral-400">
                        No hay contratos PROFECO que coincidan con la búsqueda.
                      </td>
                    </tr>
                  ) : (
                    filteredProfecoContracts.map((c) => (
                      <tr key={c.id} className="hover:bg-neutral-50 transition">
                        <td className="p-3">
                          <span className="font-mono font-black text-[#DD040F] block">{c.contractNumber}</span>
                          <span className="text-[10px] text-neutral-400 font-mono">Reg: {c.profecoRegistrationNumber}</span>
                        </td>
                        <td className="p-3 font-mono text-neutral-600 text-xs whitespace-nowrap">{c.date}</td>
                        <td className="p-3">
                          <span className="font-bold text-[#010101] block">{c.customerName}</span>
                          <span className="text-[10px] text-neutral-500 font-mono">{c.customerPhone}</span>
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-[#010101] block">
                            {c.motorcycleBrand} {c.motorcycleModel} ({c.motorcycleYear})
                          </span>
                          <span className="text-[10px] text-neutral-500 font-mono">Placa: {c.motorcyclePlate || 'S/P'}</span>
                        </td>
                        <td className="p-3">
                          <span className="font-mono font-bold text-[#010101] block">${c.agreedBudget.toLocaleString('es-MX')}</span>
                          <span className="text-[10px] text-green-700 font-mono">Anticipo: ${c.deposit.toLocaleString('es-MX')}</span>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              c.status === 'firmado'
                                ? 'bg-green-100 text-green-800'
                                : c.status === 'borrador'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Ver / Imprimir Carta */}
                            <button
                              onClick={() => setViewingProfecoContract(c)}
                              className="p-1.5 bg-[#010101] text-white rounded-lg hover:bg-neutral-800 transition cursor-pointer"
                              title="Ver Contrato Carta e Imprimir"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {/* Descargar PDF */}
                            <button
                              onClick={() => setViewingProfecoContract(c)}
                              className="p-1.5 bg-neutral-100 hover:bg-[#DD040F] hover:text-white text-[#DD040F] rounded-lg transition cursor-pointer"
                              title="Descargar PDF en Hoja Tamaño Carta"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {/* Editar */}
                            <button
                              onClick={() => setEditingProfecoContract(c)}
                              className="p-1.5 bg-neutral-100 hover:bg-neutral-200 text-[#010101] rounded-lg transition cursor-pointer"
                              title="Editar contrato"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {/* Borrar */}
                            <button
                              onClick={() => handleDeleteProfecoContract(c.id, c.contractNumber)}
                              className="p-1.5 bg-neutral-100 hover:bg-red-100 hover:text-red-700 text-neutral-400 rounded-lg transition cursor-pointer"
                              title="Eliminar contrato"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB: SETTINGS & SUPABASE */}
      {subTab === 'settings' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveSettings} className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="border-b pb-3 border-neutral-100 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-[#010101]">Configuración Institucional del Taller</h3>
                <p className="text-xs text-neutral-500">Datos fiscales, tarifas de mano de obra y términos</p>
              </div>
              <div className="flex items-center gap-2">
                {settingsSavedMsg && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-xl">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Guardado
                  </span>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  Guardar Ajustes
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">Nombre Comercial del Taller</label>
                <input
                  type="text"
                  value={workshopName}
                  onChange={(e) => setWorkshopName(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">Razón Social / Legal</label>
                <input
                  type="text"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">RFC / Tax ID</label>
                <input
                  type="text"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono text-[#010101]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#010101] mb-1">Dirección del Taller</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">Tarifa Base Mano de Obra ($/hr)</label>
                <input
                  type="number"
                  value={laborRate}
                  onChange={(e) => setLaborRate(Number(e.target.value))}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono font-bold text-[#010101]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">Teléfono</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">WhatsApp Notificaciones</label>
                <input
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">IVA Aplicable (%)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={taxPercentage}
                  onChange={(e) => setTaxPercentage(Number(e.target.value))}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono font-bold text-[#010101]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">Activo Fijo del Taller ($ MXN)</label>
                <input
                  type="number"
                  min={0}
                  value={fixedAssetsValue}
                  onChange={(e) => setFixedAssetsValue(Number(e.target.value))}
                  placeholder="Rampas, herramienta, equipo..."
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono font-bold text-[#010101]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#010101] mb-1">Políticas de Garantía del Taller</label>
              <textarea
                rows={2}
                value={warranty}
                onChange={(e) => setWarranty(e.target.value)}
                className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101]"
              />
            </div>
          </form>

          {/* Seguridad: PINs de Acceso por Rol */}
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="border-b pb-3 border-neutral-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#DD040F]" />
                <div>
                  <h3 className="font-extrabold text-base text-[#010101]">Control de Acceso: PIN por Rol</h3>
                  <p className="text-xs text-neutral-500">
                    Protege cada estación (Administración, Recepción, Mecánico, Almacén y Control de Marcas) con un PIN numérico de 4 a 6 dígitos. Los PINs se guardan cifrados y sincronizados en Supabase.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(
                [
                  { role: 'admin', label: 'Administrador / Dueño' },
                  { role: 'reception', label: 'Recepción & Caja' },
                  { role: 'mechanic', label: 'Taller / Mecánicos' },
                  { role: 'warehouse', label: 'Almacén / Refacciones' },
                  { role: 'brand_control', label: 'Control de Marcas' },
                ] as { role: UserRole; label: string }[]
              ).map(({ role: rKey, label }) => {
                const isProtected = hasRolePin(rKey);
                return (
                  <div key={rKey} className="p-3.5 rounded-xl bg-[#F8F9FA] border border-neutral-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#010101]">{label}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isProtected
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        {isProtected ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                        {isProtected ? 'Con PIN' : 'Libre'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder={isProtected ? 'Nuevo PIN (4-6 dígitos)' : 'Definir PIN (4-6 dígitos)'}
                        value={pinDrafts[rKey] || ''}
                        onChange={(e) =>
                          setPinDrafts((prev) => ({
                            ...prev,
                            [rKey]: e.target.value.replace(/\D/g, '').slice(0, 6),
                          }))
                        }
                        className="flex-1 px-2.5 py-1.5 bg-white border border-neutral-300 rounded-lg text-xs font-mono text-[#010101]"
                      />
                      <button
                        type="button"
                        disabled={pinBusyRole === rKey}
                        onClick={() => handleSaveRolePin(rKey)}
                        className="px-2.5 py-1.5 bg-[#010101] hover:bg-neutral-800 text-white rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isProtected ? 'Cambiar' : 'Activar'}
                      </button>
                      {isProtected && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRolePin(rKey)}
                          className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-bold cursor-pointer"
                          title="Quitar PIN"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Supabase Integration & Database Controls */}
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-5">
            <div className="border-b pb-3 border-neutral-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-[#DD040F]" />
                <div>
                  <h3 className="font-extrabold text-base text-[#010101]">Conexión a Base de Datos Supabase</h3>
                  <p className="text-xs text-neutral-500">
                    Sincronización en la nube, script SQL con datos de muestra y control permanente de limpieza.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFullSqlModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#010101] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Code2 className="w-4 h-4 text-[#DD040F]" />
                <span>Ver / Copiar SQL Completo</span>
              </button>
            </div>

            {/* Active Project Summary Card */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200 text-xs">
              <div>
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Proyecto Configurado</span>
                <span className="font-bold text-[#010101]">{envSupabase.projectName}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Project ID</span>
                <span className="font-mono font-bold text-[#010101]">{envSupabase.projectId}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Sincronización Automática</span>
                <span className="font-bold text-[#010101] block">
                  {lastSyncedAt
                    ? `Última sync: ${new Date(lastSyncedAt).toLocaleTimeString('es-MX')}`
                    : 'Pendiente de conexión'}
                </span>
                <span className="text-[10px] text-neutral-500">
                  {isSampleDataCleared ? 'Muestra eliminada permanentemente' : 'Datos de muestra activos'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">SUPABASE_URL</label>
                <input
                  type="url"
                  placeholder="https://pjhprgzbehjfxlkrujxm.supabase.co"
                  value={sbUrl}
                  onChange={(e) => setSbUrl(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono text-[#010101]"
                />
                <p className="text-[11px] text-neutral-400 mt-1">
                  Acepta la URL base o con <code className="font-mono">/rest/v1/</code> (se normaliza automáticamente).
                </p>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#010101] mb-1">
                  SUPABASE PUBLISHABLE / ANON KEY
                </label>
                <input
                  type="password"
                  placeholder={
                    envSupabase.apiKey
                      ? 'Configurada automáticamente en el entorno (opcional: sobreescribir)'
                      : 'sb_publishable_... o eyJhbGci...'
                  }
                  value={sbKey}
                  onChange={(e) => setSbKey(e.target.value)}
                  className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs font-mono text-[#010101]"
                />
                {envSupabase.apiKey && !sbKey && (
                  <p className="text-[11px] text-green-700 font-semibold mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Llave Publishable activa desde configuración segura del entorno.
                  </p>
                )}
              </div>
            </div>

            {sbTestResult && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  sbTestResult.success
                    ? 'bg-neutral-100 border-neutral-400 text-[#010101]'
                    : 'bg-[#DD040F]/10 border-[#DD040F]/40 text-[#DD040F]'
                }`}
              >
                {sbTestResult.success ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-green-700" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#DD040F]" />
                )}
                <span>{sbTestResult.message}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestSupabase}
                  disabled={sbLoading}
                  className="px-4 py-2 bg-[#010101] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  {sbLoading ? 'Probando...' : 'Probar Conexión Supabase'}
                </button>
                <button
                  type="button"
                  onClick={handleSyncFromSupabase}
                  disabled={sbSyncLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-[#010101] border border-neutral-300 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${sbSyncLoading ? 'animate-spin' : ''}`} />
                  <span>{sbSyncLoading ? 'Sincronizando...' : 'Sincronizar desde Supabase'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDbAction('sample')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Borrar Datos de Muestra</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDbAction('wipe_all')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-[#DD040F] text-[#DD040F] hover:text-white border border-[#DD040F]/40 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vaciar Todo (Supabase + Local)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB: INVENTARIO & CATÁLOGO */}
      {subTab === 'inventory' && <AdminInventoryTab />}

      {/* SUBTAB: FINANZAS & GASTOS SAT */}
      {subTab === 'finances' && <FinancesExpensesTab />}

      {/* SUBTAB: CUENTAS POR COBRAR & PAGAR */}
      {subTab === 'payables' && <ReceivablesPayablesTab />}

      {/* SUBTAB: NÓMINA FORMAL E IMSS */}
      {subTab === 'payroll' && <FormalPayrollTab />}

      {/* SUBTAB: MARCAS & GARANTÍAS B2B */}
      {subTab === 'warranties' && <BrandWarrantiesTab />}

      {/* SUBTAB: QUEJAS & CRM */}
      {subTab === 'complaints' && <ComplaintsAndCampaignsTab mode="complaints" isStaffView={true} />}

      {/* Modal Ver Integrante */}
      {viewingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-300 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <h3 className="font-bold text-sm text-white">Perfil de Personal</h3>
              <button
                onClick={() => setViewingStaff(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-neutral-400 font-semibold">Nombre:</span>
                  <strong className="text-[#010101] text-sm">{viewingStaff.fullName}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-400 font-semibold">Usuario de Acceso:</span>
                  <span className="font-mono font-bold text-[#010101]">
                    {viewingStaff.username ? `@${viewingStaff.username}` : 'Sin asignar'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-400 font-semibold">Rol Asignado:</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#010101] text-white uppercase">
                    {ROLE_LABELS[viewingStaff.role] || viewingStaff.role}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-400 font-semibold">Teléfono WhatsApp:</span>
                  <span className="font-mono text-[#010101]">{viewingStaff.phone}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-400 font-semibold">Correo:</span>
                  <span className="font-mono text-[#010101]">{viewingStaff.email || 'N/A'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-400 font-semibold">Especialidad:</span>
                  <span className="font-semibold text-[#010101]">{viewingStaff.specialty || 'General'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-400 font-semibold">% Comisión M.O.:</span>
                  <span className="font-mono font-black text-sm text-[#DD040F]">{viewingStaff.commissionPercentage}%</span>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    const st = viewingStaff;
                    setViewingStaff(null);
                    openEditStaff(st);
                  }}
                  className="px-4 py-2 bg-[#010101] hover:bg-neutral-800 text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Editar Integrante</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Editar Integrante & Credenciales */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-neutral-300">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white sticky top-0 z-10">
              <h3 className="font-bold text-sm text-white">Editar Usuario y Credenciales</h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditStaff} className="p-5 space-y-4">
              {editStaffError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DD040F] font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editStaffError}</span>
                </div>
              )}

              {/* Credenciales y Estado */}
              <div className="p-3.5 rounded-xl bg-[#010101] text-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#DD040F] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" /> Acceso y Contraseña
                  </span>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editStaffActive}
                      onChange={(e) => setEditStaffActive(e.target.checked)}
                      className="accent-[#DD040F]"
                    />
                    <span>{editStaffActive ? 'Cuenta Activa' : 'Cuenta Suspendida'}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                      Usuario de Acceso
                    </label>
                    <input
                      type="text"
                      value={editStaffUsername}
                      onChange={(e) => setEditStaffUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))}
                      placeholder="usuario"
                      className="w-full p-2 bg-[#141414] border border-neutral-700 rounded-lg text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-neutral-300">
                        Nueva Contraseña (opcional)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setEditStaffPassword(generateSecurePassword(12));
                          setShowEditStaffPwd(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DD040F] hover:bg-[#b5030c] text-[10px] font-bold text-white cursor-pointer"
                      >
                        <Sparkles className="w-2.5 h-2.5" /> Generar
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showEditStaffPwd ? 'text' : 'password'}
                        value={editStaffPassword}
                        onChange={(e) => setEditStaffPassword(e.target.value)}
                        placeholder="Dejar vacío para conservar actual"
                        className="w-full p-2 pr-9 bg-[#141414] border border-neutral-700 rounded-lg text-xs font-mono text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditStaffPwd((p) => !p)}
                        className="absolute right-2.5 top-2 text-neutral-400 hover:text-white cursor-pointer"
                      >
                        {showEditStaffPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    {editStaffPassword && (
                      <div className="mt-1.5 flex items-center justify-between text-[10px]">
                        <span className="text-neutral-400">Nivel:</span>
                        <span className={`font-bold ${editPwdStrength.isStrongEnough ? 'text-emerald-400' : 'text-red-400'}`}>
                          {editPwdStrength.label}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    value={editStaffName}
                    onChange={(e) => setEditStaffName(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Rol</label>
                  <select
                    value={editStaffRole}
                    onChange={(e) => setEditStaffRole(e.target.value as UserRole)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-bold text-[#010101]"
                  >
                    <option value="mechanic">Mecánico / Técnico</option>
                    <option value="reception">Recepción / Asesor</option>
                    <option value="brand_control">Control de Marcas</option>
                    <option value="warehouse">Almacén / Refacciones</option>
                    <option value="admin">Administrador</option>
                    <option value="client">Portal Cliente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">% Comisión</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editStaffCommission}
                    onChange={(e) => setEditStaffCommission(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Teléfono WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={editStaffPhone}
                    onChange={(e) => setEditStaffPhone(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={editStaffEmail}
                    onChange={(e) => setEditStaffEmail(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Especialidad</label>
                  <input
                    type="text"
                    value={editStaffSpecialty}
                    onChange={(e) => setEditStaffSpecialty(e.target.value)}
                    placeholder="Mantenimiento 4T, Frenos ABS..."
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Sueldo Base ($ MXN)</label>
                  <input
                    type="number"
                    min={0}
                    value={editStaffBaseSalary}
                    onChange={(e) => setEditStaffBaseSalary(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Frecuencia Nómina</label>
                  <select
                    value={editStaffFreq}
                    onChange={(e) => setEditStaffFreq(e.target.value as any)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  >
                    <option value="semanal">Semanal</option>
                    <option value="quincenal">Quincenal</option>
                    <option value="mensual">Mensual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">NSS (IMSS)</label>
                  <input
                    type="text"
                    value={editStaffNss}
                    onChange={(e) => setEditStaffNss(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">CURP</label>
                  <input
                    type="text"
                    value={editStaffCurp}
                    onChange={(e) => setEditStaffCurp(e.target.value.toUpperCase())}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono uppercase text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Cuenta Bancaria / CLABE</label>
                  <input
                    type="text"
                    value={editStaffBank}
                    onChange={(e) => setEditStaffBank(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="px-4 py-2 bg-neutral-100 text-neutral-600 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEditStaff}
                  className="px-5 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-xs disabled:opacity-60"
                >
                  {savingEditStaff ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Compartir Credenciales al WhatsApp del Nuevo Empleado */}
      {shareCredsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-sm">Credenciales Listas para Compartir</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShareCredsModal(null);
                  setCopiedCredsMsg(false);
                }}
                className="p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-neutral-600">
                La cuenta de <strong className="text-[#010101]">{shareCredsModal.fullName}</strong> fue creada con contraseña cifrada. Compártele sus datos de acceso ahora (por seguridad, la contraseña no se volverá a mostrar después de cerrar esta ventana):
              </p>

              <div className="p-4 rounded-xl bg-[#F8F9FA] border border-neutral-200 space-y-2 font-mono">
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-sans">Rol:</span>
                  <strong className="text-[#010101] font-sans">{ROLE_LABELS[shareCredsModal.role]}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-sans">Usuario:</span>
                  <strong className="text-[#010101]">{shareCredsModal.username}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-sans">Contraseña:</span>
                  <strong className="text-[#DD040F]">{shareCredsModal.password}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-sans">WhatsApp:</span>
                  <span className="text-[#010101]">{shareCredsModal.phone}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <a
                  href={buildWhatsAppCredentialsUrl({
                    ...shareCredsModal,
                    appUrl: window.location.origin,
                    workshopName: settings.workshopName || 'QROMOTOS',
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-md"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Enviar Credenciales por WhatsApp</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const text = `Acceso ${settings.workshopName || 'QROMOTOS'}\nNombre: ${shareCredsModal.fullName}\nRol: ${ROLE_LABELS[shareCredsModal.role]}\nUsuario: ${shareCredsModal.username}\nContraseña: ${shareCredsModal.password}\nEnlace: ${window.location.origin}`;
                      try {
                        await navigator.clipboard.writeText(text);
                        setCopiedCredsMsg(true);
                        setTimeout(() => setCopiedCredsMsg(false), 2500);
                      } catch {
                        // ignore
                      }
                    }}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-[#010101] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedCredsMsg ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCredsMsg ? '¡Copiado!' : 'Copiar Credenciales'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShareCredsModal(null);
                      setCopiedCredsMsg(false);
                    }}
                    className="py-2.5 px-4 rounded-xl bg-[#010101] hover:bg-neutral-800 text-white font-bold text-xs cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PDF Hoja de Servicio Modal */}
      {pdfOrder && (
        <HojaDeServicioPDFModal order={pdfOrder} onClose={() => setPdfOrder(null)} />
      )}

      {/* Order Detail Modal */}
      {viewOrder && (
        <OrderDetailModal orderId={viewOrder.id} onClose={() => setViewOrder(null)} />
      )}

      {/* Edit Order Modal */}
      {editOrder && (
        <EditOrderModal order={editOrder} onClose={() => setEditOrder(null)} />
      )}

      {/* PROFECO Legal Contract Letter PDF Modal */}
      {viewingProfecoContract && (
        <ProfecoContractPDFModal
          contract={viewingProfecoContract}
          onClose={() => setViewingProfecoContract(null)}
        />
      )}

      {/* PROFECO Contract Form Modal (Create or Edit) */}
      {(isCreatingProfecoContract || editingProfecoContract) && (
        <ProfecoContractFormModal
          existingContract={editingProfecoContract}
          onClose={() => {
            setIsCreatingProfecoContract(false);
            setEditingProfecoContract(null);
          }}
          onSaved={(savedContract) => {
            setIsCreatingProfecoContract(false);
            setEditingProfecoContract(null);
            setViewingProfecoContract(savedContract);
          }}
        />
      )}

      {/* Modal: Ver / Copiar SQL Completo para Supabase */}
      {showFullSqlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-neutral-300 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#DD040F]" />
                <div>
                  <h3 className="font-bold text-sm">Script SQL Completo para Supabase (19 Tablas + Auth Cifrada + Datos de Muestra)</h3>
                  <p className="text-[11px] text-neutral-400">
                    Pega este script en Supabase SQL Editor y ejecútalo una sola vez.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowFullSqlModal(false)}
                className="p-1 text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-neutral-600">
                Proyecto: <strong className="text-[#010101]">{envSupabase.projectId}</strong> • Incluye bandera{' '}
                <code className="font-mono bg-neutral-200 px-1.5 py-0.5 rounded">is_sample</code> y{' '}
                <code className="font-mono bg-neutral-200 px-1.5 py-0.5 rounded">sample_data_cleared</code>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadFullSql}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-neutral-100 text-[#010101] border border-neutral-300 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar .sql</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyFullSql}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  {copiedFullSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedFullSql ? '¡SQL Copiado!' : 'Copiar SQL'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-[#0d1117]">
              <pre className="text-[11px] leading-relaxed font-mono text-neutral-200 whitespace-pre">
                {fullSupabaseSql}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación: Borrado de Muestra / Vaciado Total */}
      {confirmDbAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#DD040F]" />
                <h3 className="font-bold text-sm">
                  {confirmDbAction === 'sample'
                    ? 'Confirmar Borrado de Datos de Muestra'
                    : 'Confirmar Vaciado Total (Supabase + Local)'}
                </h3>
              </div>
              <button
                onClick={() => !dbActionBusy && setConfirmDbAction(null)}
                className="p-1 text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-neutral-700 leading-relaxed">
              {confirmDbAction === 'sample' ? (
                <p>
                  Se borrarán únicamente los datos de muestra (tanto en este navegador como en las tablas de Supabase) y se activará la bandera permanente para que{' '}
                  <strong className="text-[#010101]">nunca vuelvan a cargarse</strong> al recargar o cambiar de navegador. Tus registros reales se conservarán intactos.
                </p>
              ) : (
                <p>
                  <strong className="text-[#DD040F]">Atención:</strong> Se vaciarán{' '}
                  <strong className="text-[#010101]">TODOS los registros</strong> de todas las tablas en Supabase y en el navegador (clientes, motos, órdenes, inventario, finanzas y marcas), manteniendo únicamente el perfil de Administrador Principal. Los datos de muestra no volverán a cargarse.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  disabled={dbActionBusy}
                  onClick={() => setConfirmDbAction(null)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={dbActionBusy}
                  onClick={handleConfirmDbAction}
                  className="px-4 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {dbActionBusy
                    ? 'Ejecutando...'
                    : confirmDbAction === 'sample'
                    ? 'Borrar Datos de Muestra'
                    : 'Vaciar Todo Permanentemente'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación Inline para Eliminaciones */}
      {confirmItemDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden">
            <div className="bg-[#010101] px-5 py-3.5 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Confirmar Eliminación</h3>
              <button
                onClick={() => setConfirmItemDelete(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-neutral-700">
                ¿Confirmas eliminar permanentemente <strong className="text-[#010101]">{confirmItemDelete.label}</strong>?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmItemDelete(null)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (confirmItemDelete.type === 'staff') {
                      const res = await deleteUserAccount(confirmItemDelete.id);
                      if (!res.ok) {
                        showToast(res.error || 'No se pudo eliminar el usuario.', 'error');
                        setConfirmItemDelete(null);
                        return;
                      }
                    } else if (confirmItemDelete.type === 'order') {
                      deleteServiceOrder(confirmItemDelete.id);
                    } else if (confirmItemDelete.type === 'profeco') {
                      deleteProfecoContract(confirmItemDelete.id);
                    }
                    showToast(`${confirmItemDelete.label} eliminado.`, 'info');
                    setConfirmItemDelete(null);
                  }}
                  className="px-4 py-2 bg-[#DD040F] hover:bg-red-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Sí, Eliminar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
