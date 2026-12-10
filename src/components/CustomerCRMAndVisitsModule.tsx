import React, { useState, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { useCRM, ImportCustomerVisitsResult } from '../context/CRMContext';
import { Customer, CustomerVisitRecord } from '../types/crm';
import {
  parseCustomerVisitsFile,
  exportCustomerVisitsToExcel,
  downloadCustomerVisitsTemplate,
  detectBranchFromFileName,
  normalizeBranchName,
  ParseVisitsResult,
} from '../lib/customerVisitsExcel';
import {
  Search,
  Plus,
  Upload,
  Download,
  FileSpreadsheet,
  Users,
  Edit2,
  Trash2,
  Mail,
  MessageCircle,
  CheckCircle2,
  AlertTriangle,
  X,
  Building2,
  Bike,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Loader2,
  Database,
  Phone,
} from 'lucide-react';

interface CustomerCRMAndVisitsModuleProps {
  isAdminView?: boolean;
  onStartCheckIn?: (customerId: string, motorcycleId?: string) => void;
}

const PAGE_SIZE = 50;

function formatWhatsAppUrl(phone: string): string | null {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  return `https://wa.me/52${last10}`;
}

export const CustomerCRMAndVisitsModule: React.FC<CustomerCRMAndVisitsModuleProps> = ({
  isAdminView = false,
  onStartCheckIn,
}) => {
  const {
    customers,
    motorcycles,
    orders,
    customerVisitRecords,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    addCustomerVisitRecord,
    updateCustomerVisitRecord,
    deleteCustomerVisitRecord,
    deleteCustomerVisitsByBranch,
    importCustomerVisitsBulk,
    showToast,
  } = useCRM();

  const [activeTab, setActiveTab] = useState<'excel_db' | 'crm_directory'>('excel_db');

  // ==================== TAB 1: BASE EXCEL POR SUCURSAL ====================
  const [visitSearch, setVisitSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [brandFilter, setBrandFilter] = useState<string>('ALL');
  const [visitPage, setVisitPage] = useState(1);

  // Inline confirm delete for a visit row
  const [confirmDeleteVisitId, setConfirmDeleteVisitId] = useState<string | null>(null);
  const [confirmClearBranch, setConfirmClearBranch] = useState<string | null>(null);
  const [clearingBranch, setClearingBranch] = useState(false);

  // Add / Edit single visit record modal
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [editingVisit, setEditingVisit] = useState<CustomerVisitRecord | null>(null);
  const [visitBranch, setVisitBranch] = useState('LA LUZ');
  const [visitName, setVisitName] = useState('');
  const [visitPhone, setVisitPhone] = useState('');
  const [visitBrand, setVisitBrand] = useState('');
  const [visitModel, setVisitModel] = useState('');
  const [visitKms, setVisitKms] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitFolio, setVisitFolio] = useState('');
  const [visitNotes, setVisitNotes] = useState('');

  // Import Excel / CSV Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importBranchOverride, setImportBranchOverride] = useState<string>('AUTO');
  const [importAutoClean, setImportAutoClean] = useState(true);
  const [importSkipDuplicates, setImportSkipDuplicates] = useState(true);
  const [importSyncToCrm, setImportSyncToCrm] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [parsedPreview, setParsedPreview] = useState<ParseVisitsResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importingBulk, setImportingBulk] = useState(false);
  const [importResult, setImportResult] = useState<ImportCustomerVisitsResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // ==================== TAB 2: DIRECTORIO CLIENTES CRM ====================
  const [clientSearch, setClientSearch] = useState('');
  const [clientPage, setClientPage] = useState(1);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [confirmDeleteCustId, setConfirmDeleteCustId] = useState<string | null>(null);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustTaxId, setNewCustTaxId] = useState('');

  // ==================== COMPUTED STATS & FILTERS ====================
  const branchCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set('LA LUZ', 0);
    map.set('CONSTITUYENTES', 0);
    for (const r of customerVisitRecords) {
      const b = normalizeBranchName(r.branch || 'LA LUZ');
      map.set(b, (map.get(b) || 0) + 1);
    }
    return map;
  }, [customerVisitRecords]);

  const availableBranches = useMemo(() => Array.from(branchCounts.keys()), [branchCounts]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    for (const r of customerVisitRecords) {
      if (r.brand && r.brand.trim()) set.add(r.brand.trim().toUpperCase());
    }
    return Array.from(set).sort();
  }, [customerVisitRecords]);

  const validPhonesCount = useMemo(() => {
    return customerVisitRecords.filter((r) => (r.phone || '').replace(/\D/g, '').length >= 10).length;
  }, [customerVisitRecords]);

  const filteredVisits = useMemo(() => {
    const q = visitSearch.trim().toLowerCase();
    return customerVisitRecords.filter((r) => {
      if (branchFilter !== 'ALL' && normalizeBranchName(r.branch) !== branchFilter) return false;
      if (brandFilter !== 'ALL' && (r.brand || '').trim().toUpperCase() !== brandFilter) return false;
      if (!q) return true;
      return (
        (r.customerName || '').toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.brand || '').toLowerCase().includes(q) ||
        (r.model || '').toLowerCase().includes(q) ||
        (r.folio || '').toLowerCase().includes(q) ||
        (r.visitDate || '').toLowerCase().includes(q) ||
        (r.notes || '').toLowerCase().includes(q)
      );
    });
  }, [customerVisitRecords, branchFilter, brandFilter, visitSearch]);

  const totalVisitPages = Math.max(1, Math.ceil(filteredVisits.length / PAGE_SIZE));
  const safeVisitPage = Math.min(visitPage, totalVisitPages);
  const paginatedVisits = useMemo(() => {
    const start = (safeVisitPage - 1) * PAGE_SIZE;
    return filteredVisits.slice(start, start + PAGE_SIZE);
  }, [filteredVisits, safeVisitPage]);

  // Pre-index motorcycles and orders by customerId for fast O(1) lookup with 800+ clients
  const motosByCustomer = useMemo(() => {
    const map = new Map<string, typeof motorcycles>();
    for (const m of motorcycles) {
      const arr = map.get(m.customerId) || [];
      arr.push(m);
      map.set(m.customerId, arr);
    }
    return map;
  }, [motorcycles]);

  const orderCountByCustomer = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      map.set(o.customerId, (map.get(o.customerId) || 0) + 1);
    }
    return map;
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      if (
        (c.fullName || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.taxId || '').toLowerCase().includes(q)
      ) {
        return true;
      }
      const cMotos = motosByCustomer.get(c.id) || [];
      return cMotos.some(
        (m) =>
          (m.brand || '').toLowerCase().includes(q) ||
          (m.model || '').toLowerCase().includes(q) ||
          (m.plate || '').toLowerCase().includes(q)
      );
    });
  }, [customers, clientSearch, motosByCustomer]);

  const totalClientPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  const safeClientPage = Math.min(clientPage, totalClientPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safeClientPage - 1) * PAGE_SIZE;
    return filteredCustomers.slice(start, start + PAGE_SIZE);
  }, [filteredCustomers, safeClientPage]);

  // ==================== HANDLERS: IMPORT EXCEL/CSV ====================
  const reparseSelectedFile = async (file: File, branchMode: string, autoClean: boolean) => {
    setParsingFile(true);
    setParseError(null);
    setImportResult(null);
    try {
      const defaultBranch = branchMode === 'AUTO' ? detectBranchFromFileName(file.name) : branchMode;
      const res = await parseCustomerVisitsFile(file, { defaultBranch, autoClean });
      setParsedPreview(res);
      if (res.rows.length === 0) {
        setParseError(
          'No se detectaron filas válidas en el archivo. Verifica que tenga columnas como NOMBRE/ROBER, TELEFONO, MARCA, MODELO, KMS, FECHA, FOLIO.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error leyendo el archivo.';
      setParseError(msg);
      setParsedPreview(null);
    } finally {
      setParsingFile(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    void reparseSelectedFile(file, importBranchOverride, importAutoClean);
  };

  const handleBranchOverrideChange = (nextBranch: string) => {
    setImportBranchOverride(nextBranch);
    if (selectedFile) {
      void reparseSelectedFile(selectedFile, nextBranch, importAutoClean);
    }
  };

  const handleAutoCleanToggle = (checked: boolean) => {
    setImportAutoClean(checked);
    if (selectedFile) {
      void reparseSelectedFile(selectedFile, importBranchOverride, checked);
    }
  };

  const handleConfirmImport = async () => {
    if (!parsedPreview || parsedPreview.rows.length === 0) return;
    setImportingBulk(true);
    setImportResult(null);
    try {
      const payload = parsedPreview.rows.map((r) => ({
        branch: r.branch,
        customerName: r.customerName,
        phone: r.phone,
        brand: r.brand,
        model: r.model,
        kms: r.kms,
        visitDate: r.visitDate,
        folio: r.folio,
        notes: r.notes,
      }));
      const res = await importCustomerVisitsBulk(payload, {
        syncToCrm: importSyncToCrm,
        skipDuplicates: importSkipDuplicates,
      });
      setImportResult(res);
      if (res.syncedToSupabase) {
        showToast(
          `Importados ${res.importedVisits} registros en Supabase (${res.addedCustomers} clientes CRM y ${res.addedMotorcycles} motos nuevas).`,
          'success'
        );
      } else {
        showToast(
          `Importados ${res.importedVisits} registros localmente, pero faltó guardar en Supabase: ${res.supabaseError || 'revisa el SQL'}.`,
          'error'
        );
      }
    } finally {
      setImportingBulk(false);
    }
  };

  const resetImportModal = () => {
    setShowImportModal(false);
    setSelectedFile(null);
    setParsedPreview(null);
    setParseError(null);
    setImportResult(null);
    setImportBranchOverride('AUTO');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ==================== HANDLERS: SINGLE VISIT CRUD ====================
  const openNewVisitForm = () => {
    setEditingVisit(null);
    setVisitBranch(branchFilter !== 'ALL' ? branchFilter : 'LA LUZ');
    setVisitName('');
    setVisitPhone('');
    setVisitBrand('');
    setVisitModel('');
    setVisitKms('');
    setVisitDate(new Date().toLocaleDateString('es-MX'));
    setVisitFolio('');
    setVisitNotes('');
    setShowVisitForm(true);
  };

  const openEditVisitForm = (rec: CustomerVisitRecord) => {
    setEditingVisit(rec);
    setVisitBranch(rec.branch || 'LA LUZ');
    setVisitName(rec.customerName || '');
    setVisitPhone(rec.phone || '');
    setVisitBrand(rec.brand || '');
    setVisitModel(rec.model || '');
    setVisitKms(rec.kms || '');
    setVisitDate(rec.visitDate || '');
    setVisitFolio(rec.folio || '');
    setVisitNotes(rec.notes || '');
    setShowVisitForm(true);
  };

  const handleSaveVisitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitName.trim()) return;
    if (editingVisit) {
      updateCustomerVisitRecord(editingVisit.id, {
        branch: visitBranch,
        customerName: visitName.trim(),
        phone: visitPhone.trim(),
        brand: visitBrand.trim().toUpperCase(),
        model: visitModel.trim(),
        kms: visitKms.trim(),
        visitDate: visitDate.trim(),
        folio: visitFolio.trim().toUpperCase(),
        notes: visitNotes.trim() || undefined,
      });
      showToast('Registro actualizado en la base de clientes.', 'success');
    } else {
      addCustomerVisitRecord({
        branch: visitBranch,
        customerName: visitName.trim(),
        phone: visitPhone.trim(),
        brand: visitBrand.trim().toUpperCase(),
        model: visitModel.trim(),
        kms: visitKms.trim(),
        visitDate: visitDate.trim(),
        folio: visitFolio.trim().toUpperCase(),
        notes: visitNotes.trim() || undefined,
      });
      showToast('Registro agregado a la base de clientes y guardado en Supabase.', 'success');
    }
    setShowVisitForm(false);
    setEditingVisit(null);
  };

  const handleClearBranchConfirm = async () => {
    if (!confirmClearBranch) return;
    setClearingBranch(true);
    const res = await deleteCustomerVisitsByBranch(confirmClearBranch);
    setClearingBranch(false);
    if (res.ok) {
      showToast(`Registros de sucursal ${confirmClearBranch} eliminados.`, 'info');
    } else {
      showToast(`Error borrando sucursal en Supabase: ${res.error}`, 'error');
    }
    setConfirmClearBranch(null);
  };

  // ==================== HANDLERS: CRM CUSTOMERS CRUD ====================
  const handleSaveCustomerForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim() || !newCustPhone.trim()) return;
    if (editingCustomer) {
      updateCustomer(editingCustomer.id, {
        fullName: newCustName.trim(),
        phone: newCustPhone.trim(),
        whatsapp: newCustPhone.trim(),
        email: newCustEmail.trim(),
        address: newCustAddress.trim(),
        taxId: newCustTaxId.trim().toUpperCase() || undefined,
      });
      showToast(`Cliente ${newCustName.trim()} actualizado.`, 'success');
    } else {
      addCustomer({
        fullName: newCustName.trim(),
        phone: newCustPhone.trim(),
        whatsapp: newCustPhone.trim(),
        email: newCustEmail.trim(),
        address: newCustAddress.trim(),
        taxId: newCustTaxId.trim().toUpperCase() || undefined,
      });
      showToast(`Cliente ${newCustName.trim()} registrado.`, 'success');
    }
    setNewCustName('');
    setNewCustPhone('');
    setNewCustEmail('');
    setNewCustAddress('');
    setNewCustTaxId('');
    setEditingCustomer(null);
    setShowAddCustomer(false);
  };

  const handleExportCustomersDirectoryExcel = () => {
    const wb = XLSX.utils.book_new();
    const rows = filteredCustomers.map((c) => {
      const cMotos = motosByCustomer.get(c.id) || [];
      return {
        NOMBRE: c.fullName || '',
        TELEFONO: c.phone || '',
        WHATSAPP: c.whatsapp || '',
        CORREO: c.email || '',
        DIRECCION_SUCURSAL: c.address || '',
        RFC: c.taxId || '',
        MOTOCICLETAS: cMotos.map((m) => `${m.brand} ${m.model} (${m.plate || 'S/P'})`).join(' | '),
        ORDENES_OS: orderCountByCustomer.get(c.id) || 0,
      };
    });
    const ws = XLSX.utils.json_to_sheet(
      rows.length > 0
        ? rows
        : [{ NOMBRE: '', TELEFONO: '', WHATSAPP: '', CORREO: '', DIRECCION_SUCURSAL: '', RFC: '', MOTOCICLETAS: '', ORDENES_OS: 0 }]
    );
    ws['!cols'] = [
      { wch: 30 },
      { wch: 15 },
      { wch: 15 },
      { wch: 24 },
      { wch: 26 },
      { wch: 38 },
      { wch: 12 },
      { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'CLIENTES_CRM');
    const today = new Date().toISOString().split('T')[0];
    XLSX.writeFile(wb, `QROMOTOS_Directorio_CRM_${today}.xlsx`);
    showToast(`Exportados ${rows.length} clientes del directorio a Excel.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* HEADER BANNER */}
      <div className="bg-white rounded-2xl border border-neutral-300 shadow-2xs p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-[#DD040F]/10 text-[#DD040F] text-[10px] font-extrabold uppercase tracking-wider">
                CRM & Base de Datos Excel
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <Database className="w-3.5 h-3.5" />
                Sincronizado con Supabase
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#010101] tracking-tight">
              Clientes CRM & Historial Excel por Sucursal
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Importa y exporta tus archivos Excel/CSV de <strong className="text-neutral-700">LA LUZ</strong> y{' '}
              <strong className="text-neutral-700">CONSTITUYENTES</strong> con limpieza inteligente y sincronización automática de clientes únicos y motocicletas.
            </p>
          </div>

          {/* MODE SWITCHER */}
          <div className="flex items-center gap-1.5 bg-neutral-100 p-1 rounded-xl border border-neutral-200 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setActiveTab('excel_db')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === 'excel_db'
                  ? 'bg-[#010101] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#010101]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Base Excel</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                  activeTab === 'excel_db' ? 'bg-[#DD040F] text-white' : 'bg-neutral-200 text-neutral-700'
                }`}
              >
                {customerVisitRecords.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('crm_directory')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === 'crm_directory'
                  ? 'bg-[#010101] text-white shadow-xs'
                  : 'text-neutral-600 hover:text-[#010101]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Directorio CRM</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                  activeTab === 'crm_directory' ? 'bg-[#DD040F] text-white' : 'bg-neutral-200 text-neutral-700'
                }`}
              >
                {customers.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: BASE EXCEL POR SUCURSAL (IMPORTAR / EXPORTAR / FILTRAR)      */}
      {/* =================================================================== */}
      {activeTab === 'excel_db' && (
        <div className="space-y-4">
          {/* KPI CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#010101] text-white rounded-2xl p-4 border border-neutral-800">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Total Registros
                </span>
                <FileSpreadsheet className="w-4 h-4 text-[#DD040F]" />
              </div>
              <p className="text-2xl font-black font-mono mt-1">{customerVisitRecords.length.toLocaleString()}</p>
              <p className="text-[11px] text-neutral-400 mt-0.5">Historial multi-sucursal</p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-neutral-300">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Sucursal La Luz
                </span>
                <Building2 className="w-4 h-4 text-[#DD040F]" />
              </div>
              <p className="text-2xl font-black font-mono text-[#010101] mt-1">
                {(branchCounts.get('LA LUZ') || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">Visitas registradas</p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-neutral-300">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Constituyentes
                </span>
                <Building2 className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-black font-mono text-[#010101] mt-1">
                {(branchCounts.get('CONSTITUYENTES') || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">Visitas registradas</p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-neutral-300">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Teléfonos Válidos
                </span>
                <Phone className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black font-mono text-emerald-700 mt-1">
                {validPhonesCount.toLocaleString()}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">Listos para WhatsApp</p>
            </div>
          </div>

          {/* ACTION & FILTER TOOLBAR */}
          <div className="bg-white rounded-2xl border border-neutral-300 p-4 space-y-3">
            {/* Branch Filter Chips + Primary Buttons */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBranchFilter('ALL');
                    setVisitPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    branchFilter === 'ALL'
                      ? 'bg-[#010101] text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  Todas ({customerVisitRecords.length})
                </button>
                {availableBranches.map((br) => (
                  <button
                    key={br}
                    type="button"
                    onClick={() => {
                      setBranchFilter(br);
                      setVisitPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      branchFilter === br
                        ? 'bg-[#DD040F] text-white'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                    }`}
                  >
                    {br} ({branchCounts.get(br) || 0})
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportResult(null);
                    setShowImportModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importar Excel / CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    exportCustomerVisitsToExcel(customerVisitRecords, 'by_branch');
                    showToast(
                      `Excel exportado con pestañas por sucursal (${customerVisitRecords.length} registros).`,
                      'success'
                    );
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#010101] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar Excel (Sucursales)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    exportCustomerVisitsToExcel(
                      filteredVisits,
                      'single_sheet',
                      branchFilter === 'ALL' ? 'QROMOTOS_Filtrado' : `QROMOTOS_${branchFilter.replace(/\s+/g, '_')}`
                    );
                    showToast(`Exportados ${filteredVisits.length} registros filtrados a Excel.`, 'success');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-neutral-50 border border-neutral-300 text-[#010101] text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Exportar Vista ({filteredVisits.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    downloadCustomerVisitsTemplate();
                    showToast('Plantilla Excel de 2 sucursales descargada.', 'info');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Plantilla</span>
                </button>

                <button
                  type="button"
                  onClick={openNewVisitForm}
                  className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo</span>
                </button>
              </div>
            </div>

            {/* Search + Brand Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-neutral-200">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Buscar por nombre, teléfono, marca, modelo, folio o notas..."
                  value={visitSearch}
                  onChange={(e) => {
                    setVisitSearch(e.target.value);
                    setVisitPage(1);
                  }}
                  className="w-full px-3.5 py-2 pl-9 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs sm:text-sm text-[#010101] placeholder:text-neutral-400 focus:outline-hidden focus:border-[#DD040F]"
                />
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
              </div>

              <select
                value={brandFilter}
                onChange={(e) => {
                  setBrandFilter(e.target.value);
                  setVisitPage(1);
                }}
                className="px-3 py-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-bold text-[#010101] focus:outline-hidden focus:border-[#DD040F]"
              >
                <option value="ALL">Todas las Marcas ({availableBrands.length})</option>
                {availableBrands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              {isAdminView && branchFilter !== 'ALL' && (branchCounts.get(branchFilter) || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearBranch(branchFilter)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vaciar {branchFilter}</span>
                </button>
              )}
            </div>
          </div>

          {/* ADD / EDIT SINGLE VISIT RECORD FORM */}
          {showVisitForm && (
            <form
              onSubmit={handleSaveVisitForm}
              className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-300 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-[#010101]">
                  {editingVisit ? `Editar Registro: ${editingVisit.customerName}` : 'Agregar Registro a Base Excel'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowVisitForm(false);
                    setEditingVisit(null);
                  }}
                  className="p-1 text-neutral-400 hover:text-[#010101] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Sucursal *</label>
                  <select
                    value={visitBranch}
                    onChange={(e) => setVisitBranch(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101] font-bold"
                  >
                    <option value="LA LUZ">LA LUZ</option>
                    <option value="CONSTITUYENTES">CONSTITUYENTES</option>
                    {availableBranches
                      .filter((b) => b !== 'LA LUZ' && b !== 'CONSTITUYENTES')
                      .map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Nombre *</label>
                  <input
                    type="text"
                    required
                    value={visitName}
                    onChange={(e) => setVisitName(e.target.value)}
                    placeholder="Ej. VICTOR HUGO SANDOVAL"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Teléfono</label>
                  <input
                    type="tel"
                    value={visitPhone}
                    onChange={(e) => setVisitPhone(e.target.value)}
                    placeholder="10 dígitos"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Marca</label>
                  <input
                    type="text"
                    value={visitBrand}
                    onChange={(e) => setVisitBrand(e.target.value)}
                    placeholder="Ej. VENTO, ITALIKA, MB"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Modelo</label>
                  <input
                    type="text"
                    value={visitModel}
                    onChange={(e) => setVisitModel(e.target.value)}
                    placeholder="Ej. NITROX 250"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">KMS</label>
                  <input
                    type="text"
                    value={visitKms}
                    onChange={(e) => setVisitKms(e.target.value)}
                    placeholder="Ej. 3000"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Fecha</label>
                  <input
                    type="text"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Folio</label>
                  <input
                    type="text"
                    value={visitFolio}
                    onChange={(e) => setVisitFolio(e.target.value)}
                    placeholder="Ej. 1950"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Notas / Observaciones</label>
                  <input
                    type="text"
                    value={visitNotes}
                    onChange={(e) => setVisitNotes(e.target.value)}
                    placeholder="Teléfono alterno u observaciones..."
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowVisitForm(false);
                    setEditingVisit(null);
                  }}
                  className="px-3 py-1.5 bg-neutral-100 text-neutral-600 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#010101] hover:bg-neutral-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  {editingVisit ? 'Guardar Cambios' : 'Guardar Registro'}
                </button>
              </div>
            </form>
          )}

          {/* EMPTY STATE OR DATA TABLE */}
          {customerVisitRecords.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-neutral-300 p-8 sm:p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#DD040F]/10 text-[#DD040F] flex items-center justify-center mx-auto">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-[#010101]">
                Aún no has importado tu Base de Datos Excel
              </h3>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Sube tus archivos <strong className="text-neutral-700">LA LUZ.csv / .xlsx</strong> y{' '}
                <strong className="text-neutral-700">CONSTITUYENTES.csv / .xlsx</strong>. El sistema limpiará marcas, teléfonos y fechas automáticamente, los guardará en Supabase y sincronizará tus clientes únicos en el CRM.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importar Excel / CSV ahora</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadCustomerVisitsTemplate()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Plantilla</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-neutral-300 shadow-2xs overflow-hidden">
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#010101] text-white font-bold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="p-3">Sucursal</th>
                      <th className="p-3">Nombre</th>
                      <th className="p-3">Teléfono</th>
                      <th className="p-3">Marca / Modelo</th>
                      <th className="p-3 text-right">KMS</th>
                      <th className="p-3 text-center">Fecha</th>
                      <th className="p-3 text-center">Folio</th>
                      <th className="p-3 text-center w-36">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {paginatedVisits.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-neutral-400">
                          No hay registros que coincidan con tu búsqueda.
                        </td>
                      </tr>
                    ) : (
                      paginatedVisits.map((rec) => {
                        const waUrl = formatWhatsAppUrl(rec.phone);
                        const isLaLuz = normalizeBranchName(rec.branch) === 'LA LUZ';
                        return (
                          <tr key={rec.id} className="hover:bg-neutral-50 transition">
                            <td className="p-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide ${
                                  isLaLuz
                                    ? 'bg-[#DD040F]/10 text-[#DD040F]'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {rec.branch}
                              </span>
                            </td>
                            <td className="p-3">
                              <strong className="text-[#010101] block text-xs">{rec.customerName}</strong>
                              {rec.notes && (
                                <span className="text-[10px] text-neutral-500 block truncate max-w-[230px]" title={rec.notes}>
                                  {rec.notes}
                                </span>
                              )}
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-xs text-neutral-700">
                                  {rec.phone || <span className="text-neutral-400">—</span>}
                                </span>
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Enviar WhatsApp"
                                    className="p-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>
                            </td>
                            <td className="p-3">
                              <span className="font-bold text-[#010101]">{rec.brand || '—'}</span>
                              {rec.model && <span className="text-neutral-600 ml-1">{rec.model}</span>}
                            </td>
                            <td className="p-3 text-right font-mono text-neutral-700">{rec.kms || '—'}</td>
                            <td className="p-3 text-center font-mono text-neutral-700">{rec.visitDate || '—'}</td>
                            <td className="p-3 text-center">
                              {rec.folio ? (
                                <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 font-mono font-bold text-[#010101] text-[11px]">
                                  {rec.folio}
                                </span>
                              ) : (
                                <span className="text-neutral-400">—</span>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              {confirmDeleteVisitId === rec.id ? (
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteCustomerVisitRecord(rec.id);
                                      setConfirmDeleteVisitId(null);
                                      showToast('Registro eliminado.', 'info');
                                    }}
                                    className="px-2 py-1 bg-[#DD040F] text-white rounded text-[10px] font-bold cursor-pointer"
                                  >
                                    Sí
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteVisitId(null)}
                                    className="px-2 py-1 bg-neutral-200 text-neutral-700 rounded text-[10px] font-bold cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditVisitForm(rec)}
                                    title="Editar registro"
                                    className="p-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteVisitId(rec.id)}
                                    title="Eliminar registro"
                                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards View */}
              <div className="md:hidden divide-y divide-neutral-200">
                {paginatedVisits.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-400">
                    No hay registros que coincidan con tu búsqueda.
                  </div>
                ) : (
                  paginatedVisits.map((rec) => {
                    const waUrl = formatWhatsAppUrl(rec.phone);
                    const isLaLuz = normalizeBranchName(rec.branch) === 'LA LUZ';
                    return (
                      <div key={rec.id} className="p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                  isLaLuz ? 'bg-[#DD040F]/10 text-[#DD040F]' : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {rec.branch}
                              </span>
                              {rec.folio && (
                                <span className="px-1.5 py-0.5 rounded bg-neutral-100 font-mono text-[10px] font-bold text-neutral-700">
                                  Folio {rec.folio}
                                </span>
                              )}
                            </div>
                            <p className="font-extrabold text-xs text-[#010101] truncate">{rec.customerName}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditVisitForm(rec)}
                              className="p-1.5 rounded-lg bg-neutral-100 text-neutral-700 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCustomerVisitRecord(rec.id)}
                              className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px] text-neutral-600">
                          <div>
                            <span className="text-neutral-400">Tel: </span>
                            <span className="font-mono font-semibold">{rec.phone || '—'}</span>
                          </div>
                          <div>
                            <span className="text-neutral-400">Fecha: </span>
                            <span className="font-mono">{rec.visitDate || '—'}</span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-neutral-400">Moto: </span>
                            <span className="font-bold text-[#010101]">
                              {rec.brand || '—'} {rec.model}
                            </span>
                            {rec.kms && <span className="text-neutral-500"> • {rec.kms} km</span>}
                          </div>
                        </div>
                        {rec.notes && <p className="text-[10px] text-neutral-500 italic">{rec.notes}</p>}
                      </div>
                    );
                  })
                )}
              </div>

              {/* PAGINATION FOOTER */}
              <div className="px-4 py-3 bg-neutral-50 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-neutral-500">
                  Mostrando{' '}
                  <strong className="text-[#010101]">
                    {filteredVisits.length === 0 ? 0 : (safeVisitPage - 1) * PAGE_SIZE + 1}
                  </strong>{' '}
                  –{' '}
                  <strong className="text-[#010101]">
                    {Math.min(safeVisitPage * PAGE_SIZE, filteredVisits.length)}
                  </strong>{' '}
                  de <strong className="text-[#010101]">{filteredVisits.length.toLocaleString()}</strong> registros
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeVisitPage <= 1}
                    onClick={() => setVisitPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>
                  <span className="px-2 font-mono font-bold text-[#010101]">
                    {safeVisitPage} / {totalVisitPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeVisitPage >= totalVisitPages}
                    onClick={() => setVisitPage((p) => Math.min(totalVisitPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: DIRECTORIO CLIENTES CRM (CON MOTOS Y CREACIÓN DE OS)         */}
      {/* =================================================================== */}
      {activeTab === 'crm_directory' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                placeholder="Buscar cliente, teléfono, moto o placa..."
                value={clientSearch}
                onChange={(e) => {
                  setClientSearch(e.target.value);
                  setClientPage(1);
                }}
                className="w-full px-3.5 py-2 pl-9 bg-white border border-neutral-300 rounded-xl text-xs sm:text-sm text-[#010101] placeholder:text-neutral-400 focus:outline-hidden focus:border-[#DD040F]"
              />
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCustomersDirectoryExcel}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#010101] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar Directorio Excel</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingCustomer(null);
                  setNewCustName('');
                  setNewCustPhone('');
                  setNewCustEmail('');
                  setNewCustAddress('');
                  setNewCustTaxId('');
                  setShowAddCustomer(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Cliente</span>
              </button>
            </div>
          </div>

          {/* Add or Edit Customer Form */}
          {(showAddCustomer || editingCustomer) && (
            <form
              onSubmit={handleSaveCustomerForm}
              className="p-5 rounded-2xl bg-white border border-neutral-300 shadow-sm space-y-3"
            >
              <h3 className="font-extrabold text-sm text-[#010101]">
                {editingCustomer ? `Editar Cliente: ${editingCustomer.fullName}` : 'Registro Rápido de Cliente CRM'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">WhatsApp / Teléfono *</label>
                  <input
                    type="tel"
                    required
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={newCustEmail}
                    onChange={(e) => setNewCustEmail(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Dirección</label>
                  <input
                    type="text"
                    value={newCustAddress}
                    onChange={(e) => setNewCustAddress(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">RFC (opcional)</label>
                  <input
                    type="text"
                    value={newCustTaxId}
                    onChange={(e) => setNewCustTaxId(e.target.value)}
                    placeholder="Ej. XAXX010101000"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101] uppercase"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddCustomer(false);
                    setEditingCustomer(null);
                  }}
                  className="px-3 py-1.5 bg-neutral-100 text-neutral-600 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#010101] text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-neutral-800"
                >
                  {editingCustomer ? 'Guardar Cambios' : 'Guardar Cliente'}
                </button>
              </div>
            </form>
          )}

          {/* Customers Table */}
          <div className="bg-white rounded-2xl border border-neutral-300 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#010101] text-white font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="p-3">Cliente</th>
                    <th className="p-3">Contacto / Notas</th>
                    <th className="p-3">Motocicletas</th>
                    <th className="p-3 text-center">Órdenes</th>
                    <th className="p-3 text-center w-52">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {paginatedCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-neutral-400">
                        No se encontraron clientes registrados con ese filtro.
                      </td>
                    </tr>
                  ) : (
                    paginatedCustomers.map((c) => {
                      const custMotos = motosByCustomer.get(c.id) || [];
                      const custOrdersCount = orderCountByCustomer.get(c.id) || 0;
                      const waUrl = formatWhatsAppUrl(c.whatsapp || c.phone);
                      return (
                        <tr key={c.id} className="hover:bg-neutral-50 transition">
                          <td className="p-3">
                            <strong className="text-[#010101] block text-xs">{c.fullName}</strong>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-[11px] text-neutral-500">{c.phone || 'Sin tel.'}</span>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Abrir WhatsApp"
                                  className="text-emerald-600 hover:text-emerald-800"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="p-3 text-neutral-600">
                            {c.email && (
                              <div className="flex items-center gap-1.5">
                                <Mail className="w-3 h-3 text-neutral-400 shrink-0" />
                                <span className="truncate max-w-[200px]">{c.email}</span>
                              </div>
                            )}
                            {c.address && (
                              <p className="text-[11px] text-neutral-500 truncate max-w-[220px]">{c.address}</p>
                            )}
                            {c.taxId && (
                              <p className="text-[10px] font-mono text-neutral-400">RFC: {c.taxId}</p>
                            )}
                            {!c.email && !c.address && !c.taxId && <span className="text-neutral-400">—</span>}
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap gap-1">
                              {custMotos.length === 0 ? (
                                <span className="text-[11px] text-neutral-400">Sin unidades</span>
                              ) : (
                                <>
                                  {custMotos.slice(0, 3).map((m) => (
                                    <span
                                      key={m.id}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#010101] text-white rounded text-[10px] font-bold font-mono"
                                    >
                                      <Bike className="w-2.5 h-2.5 text-[#DD040F]" />
                                      {m.brand} {m.model} {m.plate && m.plate !== 'S/P' ? `(${m.plate})` : ''}
                                    </span>
                                  ))}
                                  {custMotos.length > 3 && (
                                    <span className="px-2 py-0.5 bg-neutral-200 text-neutral-700 rounded text-[10px] font-bold">
                                      +{custMotos.length - 3} más
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-[#010101]">{custOrdersCount}</td>
                          <td className="p-3 text-center">
                            {confirmDeleteCustId === c.id ? (
                              <div className="flex items-center justify-center gap-1.5">
                                <span className="text-[10px] font-bold text-red-700">¿Eliminar?</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteCustomer(c.id);
                                    setConfirmDeleteCustId(null);
                                    showToast(`Cliente ${c.fullName} eliminado.`, 'info');
                                  }}
                                  className="px-2 py-1 bg-[#DD040F] text-white rounded text-[10px] font-bold cursor-pointer"
                                >
                                  Sí
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCustId(null)}
                                  className="px-2 py-1 bg-neutral-200 text-neutral-700 rounded text-[10px] font-bold cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                {onStartCheckIn && (
                                  <button
                                    type="button"
                                    onClick={() => onStartCheckIn(c.id, custMotos[0]?.id)}
                                    className="px-2.5 py-1 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-lg text-[11px] font-bold transition cursor-pointer"
                                  >
                                    + Hoja OS
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCustomer(c);
                                    setNewCustName(c.fullName);
                                    setNewCustPhone(c.phone);
                                    setNewCustEmail(c.email || '');
                                    setNewCustAddress(c.address || '');
                                    setNewCustTaxId(c.taxId || '');
                                    setShowAddCustomer(true);
                                  }}
                                  title="Editar cliente"
                                  className="p-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCustId(c.id)}
                                  title="Eliminar cliente"
                                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-3 bg-neutral-50 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-neutral-500">
                Mostrando{' '}
                <strong className="text-[#010101]">
                  {filteredCustomers.length === 0 ? 0 : (safeClientPage - 1) * PAGE_SIZE + 1}
                </strong>{' '}
                –{' '}
                <strong className="text-[#010101]">
                  {Math.min(safeClientPage * PAGE_SIZE, filteredCustomers.length)}
                </strong>{' '}
                de <strong className="text-[#010101]">{filteredCustomers.length.toLocaleString()}</strong> clientes
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeClientPage <= 1}
                  onClick={() => setClientPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 font-bold disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>
                <span className="px-2 font-mono font-bold text-[#010101]">
                  {safeClientPage} / {totalClientPages}
                </span>
                <button
                  type="button"
                  disabled={safeClientPage >= totalClientPages}
                  onClick={() => setClientPage((p) => Math.min(totalClientPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 font-bold disabled:opacity-40 cursor-pointer"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: IMPORTAR EXCEL / CSV (CON LIMPIEZA Y OPCIÓN A CRM SYNC)      */}
      {/* =================================================================== */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-neutral-300 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-[#010101] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#DD040F]">
                  <Upload className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold">
                    Importar Base de Datos Excel / CSV
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    Compatible con archivos de LA LUZ, CONSTITUYENTES y Excel multi-pestaña (.xlsx, .xls, .csv)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetImportModal}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Step 1: File & Branch Config */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 uppercase mb-1">
                    1. Selecciona tu archivo Excel o CSV
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-neutral-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#010101] file:text-white hover:file:bg-neutral-800 bg-[#F8F9FA] border border-neutral-300 rounded-xl p-1.5 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-600 uppercase mb-1">
                    2. Sucursal destino
                  </label>
                  <select
                    value={importBranchOverride}
                    onChange={(e) => handleBranchOverrideChange(e.target.value)}
                    className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-bold text-[#010101]"
                  >
                    <option value="AUTO">Detectar automáticamente (por nombre de archivo / hoja)</option>
                    <option value="LA LUZ">Forzar sucursal: LA LUZ</option>
                    <option value="CONSTITUYENTES">Forzar sucursal: CONSTITUYENTES</option>
                  </select>
                </div>
              </div>

              {/* Options Checkboxes */}
              <div className="bg-[#F8F9FA] rounded-xl border border-neutral-200 p-3.5 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importAutoClean}
                    onChange={(e) => handleAutoCleanToggle(e.target.checked)}
                    className="mt-0.5 accent-[#DD040F] w-4 h-4"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#010101] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#DD040F]" />
                      Limpieza inteligente automática
                    </span>
                    <p className="text-[11px] text-neutral-500">
                      Corrige errores de captura (ej. VRNTO→VENTO, GUDI„O→GUDIÑO), limpia teléfonos dobles y estandariza fechas.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importSkipDuplicates}
                    onChange={(e) => setImportSkipDuplicates(e.target.checked)}
                    className="mt-0.5 accent-[#DD040F] w-4 h-4"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#010101]">Omitir registros duplicados</span>
                    <p className="text-[11px] text-neutral-500">
                      Evita duplicar visitas que ya existen en la base si vuelves a subir el mismo archivo actualizado.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importSyncToCrm}
                    onChange={(e) => setImportSyncToCrm(e.target.checked)}
                    className="mt-0.5 accent-[#DD040F] w-4 h-4"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#010101]">
                      Sincronizar clientes únicos y motocicletas en Clientes CRM (Opción A)
                    </span>
                    <p className="text-[11px] text-neutral-500">
                      Agrega automáticamente clientes nuevos y sus motos al directorio CRM (para Recepción y WhatsApp) sin crear órdenes de servicio falsas en el tablero.
                    </p>
                  </div>
                </label>
              </div>

              {/* Parsing Loader / Error */}
              {parsingFile && (
                <div className="flex items-center gap-2 p-4 rounded-xl bg-neutral-100 text-xs font-bold text-neutral-700">
                  <Loader2 className="w-4 h-4 animate-spin text-[#DD040F]" />
                  <span>Analizando y limpiando registros del archivo...</span>
                </div>
              )}

              {parseError && (
                <div className="flex items-start gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Preview Summary & Sample Table */}
              {parsedPreview && parsedPreview.rows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#010101] text-white text-xs font-extrabold">
                      {parsedPreview.rows.length.toLocaleString()} registros listos
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold">
                      Sucursal: {parsedPreview.detectedBranches.join(', ')}
                    </span>
                    {parsedPreview.cleanedBrandsCount > 0 && (
                      <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                        {parsedPreview.cleanedBrandsCount} marcas corregidas
                      </span>
                    )}
                    {parsedPreview.cleanedPhonesCount > 0 && (
                      <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                        {parsedPreview.cleanedPhonesCount} teléfonos limpiados
                      </span>
                    )}
                    {parsedPreview.cleanedDatesCount > 0 && (
                      <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                        {parsedPreview.cleanedDatesCount} fechas estandarizadas
                      </span>
                    )}
                    {parsedPreview.skippedGarbageRows > 0 && (
                      <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                        {parsedPreview.skippedGarbageRows} fila(s) separadora(s) omitida(s)
                      </span>
                    )}
                  </div>

                  <div className="border border-neutral-200 rounded-xl overflow-hidden">
                    <div className="px-3 py-1.5 bg-neutral-100 text-[10px] font-extrabold uppercase tracking-wider text-neutral-600">
                      Vista previa (primeros 8 registros)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-bold">
                          <tr>
                            <th className="p-2">Sucursal</th>
                            <th className="p-2">Nombre</th>
                            <th className="p-2">Teléfono</th>
                            <th className="p-2">Marca</th>
                            <th className="p-2">Modelo</th>
                            <th className="p-2">Fecha</th>
                            <th className="p-2">Folio</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {parsedPreview.rows.slice(0, 8).map((row, idx) => (
                            <tr key={idx}>
                              <td className="p-2 font-bold text-[#DD040F]">{row.branch}</td>
                              <td className="p-2 font-semibold text-[#010101]">{row.customerName}</td>
                              <td className="p-2 font-mono">{row.phone || '—'}</td>
                              <td className="p-2 font-bold">{row.brand || '—'}</td>
                              <td className="p-2">{row.model || '—'}</td>
                              <td className="p-2 font-mono">{row.visitDate || '—'}</td>
                              <td className="p-2 font-mono font-bold">{row.folio || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Import Result Banner */}
              {importResult && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                    importResult.syncedToSupabase
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-extrabold">
                    {importResult.syncedToSupabase ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    )}
                    <span>
                      {importResult.syncedToSupabase
                        ? 'Importación completada y guardada en Supabase'
                        : 'Importado localmente — Atención con Supabase'}
                    </span>
                  </div>
                  <p>
                    • <strong>{importResult.importedVisits.toLocaleString()}</strong> registros guardados en Base Excel
                    {importResult.skippedDuplicates > 0
                      ? ` (${importResult.skippedDuplicates} duplicados omitidos)`
                      : ''}
                    .
                  </p>
                  {importSyncToCrm && (
                    <p>
                      • Directorio CRM actualizado: <strong>+{importResult.addedCustomers}</strong> clientes nuevos y{' '}
                      <strong>+{importResult.addedMotorcycles}</strong> motocicletas nuevas.
                    </p>
                  )}
                  {importResult.supabaseError && (
                    <p className="text-red-700 font-semibold pt-1">
                      Detalle Supabase: {importResult.supabaseError} (Asegúrate de haber ejecutado el SQL actualizado en tu panel de Supabase).
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={resetImportModal}
                className="px-4 py-2 rounded-xl bg-neutral-200 hover:bg-neutral-300 text-neutral-800 text-xs font-bold cursor-pointer"
              >
                {importResult ? 'Cerrar' : 'Cancelar'}
              </button>
              {!importResult && (
                <button
                  type="button"
                  disabled={!parsedPreview || parsedPreview.rows.length === 0 || importingBulk}
                  onClick={() => void handleConfirmImport()}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer shadow-xs"
                >
                  {importingBulk ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>
                        Confirmar e Importar ({parsedPreview?.rows.length.toLocaleString() || 0})
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CONFIRMAR VACIAR SUCURSAL (SOLO ADMIN)                       */}
      {/* =================================================================== */}
      {confirmClearBranch && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-neutral-300 max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-red-100 text-red-700 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#010101]">
                  ¿Vaciar base Excel de {confirmClearBranch}?
                </h3>
                <p className="text-xs text-neutral-600 mt-1">
                  Se eliminarán los <strong>{branchCounts.get(confirmClearBranch) || 0}</strong> registros históricos de la sucursal{' '}
                  <strong>{confirmClearBranch}</strong> en la app y en Supabase. Los clientes ya sincronizados en el Directorio CRM se conservarán.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={clearingBranch}
                onClick={() => setConfirmClearBranch(null)}
                className="px-3.5 py-2 rounded-xl bg-neutral-100 text-neutral-700 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={clearingBranch}
                onClick={() => void handleClearBranchConfirm()}
                className="px-4 py-2 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold cursor-pointer"
              >
                {clearingBranch ? 'Eliminando...' : 'Sí, vaciar sucursal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
