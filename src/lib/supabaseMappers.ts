import {
  Customer,
  Motorcycle,
  ServiceOrder,
  InventoryItem,
  StaffUser,
  WorkshopSettings,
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
  CustomerVisitRecord,
} from '../types/crm';

// ============================================================================
// MAPPERS: App TypeScript Objects <-> Supabase PostgreSQL Rows
// ============================================================================

export function settingsToRow(s: WorkshopSettings, sampleDataCleared: boolean): Record<string, unknown> {
  return {
    id: 'default',
    workshop_name: s.workshopName,
    legal_name: s.legalName,
    tax_id: s.taxId,
    address: s.address,
    phone: s.phone,
    whatsapp: s.whatsapp,
    email: s.email,
    website: s.website || '',
    logo_url: s.logoUrl,
    currency_symbol: s.currencySymbol,
    tax_percentage: s.taxPercentage,
    standard_labor_hour_rate: s.standardLaborHourRate,
    warranty_policy: s.warrantyPolicy,
    profeco_registration_number: s.profecoRegistrationNumber || '5126-2025',
    profeco_registration_date: s.profecoRegistrationDate || '25 de septiembre de 2025',
    profeco_representative: s.profecoRepresentative || s.legalName,
    profeco_schedule_attention: s.profecoScheduleAttention || '',
    profeco_default_warranty_days: s.profecoDefaultWarrantyDays ?? 90,
    profeco_default_penalty_percent: s.profecoDefaultPenaltyPercent ?? 15,
    profeco_default_test_radius_km: s.profecoDefaultTestRadiusKm ?? 5,
    profeco_default_cancellation_days: s.profecoDefaultCancellationDays ?? 5,
    fixed_assets_value: Number(s.fixedAssetsValue ?? 0),
    role_pin_hashes: s.rolePinHashes || {},
    sample_data_cleared: sampleDataCleared,
    updated_at: new Date().toISOString(),
  };
}

export function rowToSettings(
  r: Record<string, any>,
  current: WorkshopSettings
): { settings: WorkshopSettings; sampleDataCleared: boolean } {
  return {
    sampleDataCleared: Boolean(r.sample_data_cleared),
    settings: {
      ...current,
      workshopName: r.workshop_name ?? current.workshopName,
      legalName: r.legal_name ?? current.legalName,
      taxId: r.tax_id ?? current.taxId,
      address: r.address ?? current.address,
      phone: r.phone ?? current.phone,
      whatsapp: r.whatsapp ?? current.whatsapp,
      email: r.email ?? current.email,
      website: r.website ?? current.website,
      logoUrl: r.logo_url ?? current.logoUrl,
      currencySymbol: r.currency_symbol ?? current.currencySymbol,
      taxPercentage: Number(r.tax_percentage ?? current.taxPercentage),
      standardLaborHourRate: Number(r.standard_labor_hour_rate ?? current.standardLaborHourRate),
      warrantyPolicy: r.warranty_policy ?? current.warrantyPolicy,
      profecoRegistrationNumber: r.profeco_registration_number ?? current.profecoRegistrationNumber,
      profecoRegistrationDate: r.profeco_registration_date ?? current.profecoRegistrationDate,
      profecoRepresentative: r.profeco_representative ?? current.profecoRepresentative,
      profecoScheduleAttention: r.profeco_schedule_attention ?? current.profecoScheduleAttention,
      profecoDefaultWarrantyDays: Number(r.profeco_default_warranty_days ?? current.profecoDefaultWarrantyDays ?? 90),
      profecoDefaultPenaltyPercent: Number(r.profeco_default_penalty_percent ?? current.profecoDefaultPenaltyPercent ?? 15),
      profecoDefaultTestRadiusKm: Number(r.profeco_default_test_radius_km ?? current.profecoDefaultTestRadiusKm ?? 5),
      profecoDefaultCancellationDays: Number(r.profeco_default_cancellation_days ?? current.profecoDefaultCancellationDays ?? 5),
      fixedAssetsValue: r.fixed_assets_value != null ? Number(r.fixed_assets_value) : (current.fixedAssetsValue ?? 0),
      rolePinHashes: r.role_pin_hashes && typeof r.role_pin_hashes === 'object' ? r.role_pin_hashes : (current.rolePinHashes || {}),
    },
  };
}

export function staffToRow(u: StaffUser, isSample = false): Record<string, unknown> {
  return {
    id: u.id,
    full_name: u.fullName,
    username: u.username ? u.username.trim().toLowerCase() : null,
    role: u.role,
    phone: u.phone,
    email: u.email,
    active: u.active,
    commission_percentage: u.commissionPercentage,
    specialty: u.specialty || '',
    jobs_completed: u.jobsCompleted || 0,
    base_salary: u.baseSalary || 0,
    nss_imss: u.nssIMSS || '',
    payroll_frequency: u.payrollFrequency || 'quincenal',
    bank_account: u.bankAccount || '',
    curp: u.curp || '',
    is_sample: isSample,
  };
}

export function rowToStaff(r: Record<string, any>): StaffUser {
  return {
    id: r.id,
    fullName: r.full_name || '',
    username: r.username || undefined,
    role: r.role || 'mechanic',
    phone: r.phone || '',
    email: r.email || '',
    active: Boolean(r.active ?? true),
    hasCredentials: Boolean(r.username),
    lastLoginAt: r.last_login_at || undefined,
    commissionPercentage: Number(r.commission_percentage || 0),
    specialty: r.specialty || '',
    jobsCompleted: Number(r.jobs_completed || 0),
    baseSalary: Number(r.base_salary || 0),
    nssIMSS: r.nss_imss || '',
    payrollFrequency: r.payroll_frequency || 'quincenal',
    bankAccount: r.bank_account || '',
    curp: r.curp || '',
  };
}

export function customerToRow(c: Customer, isSample = false): Record<string, unknown> {
  return {
    id: c.id,
    full_name: c.fullName,
    phone: c.phone,
    whatsapp: c.whatsapp,
    email: c.email,
    address: c.address || '',
    tax_id: c.taxId || '',
    motorcycle_ids: c.motorcycleIds || [],
    created_at: c.createdAt || new Date().toISOString(),
    is_sample: isSample,
  };
}

export function rowToCustomer(r: Record<string, any>): Customer {
  return {
    id: r.id,
    fullName: r.full_name || '',
    phone: r.phone || '',
    whatsapp: r.whatsapp || '',
    email: r.email || '',
    address: r.address || '',
    taxId: r.tax_id || '',
    motorcycleIds: Array.isArray(r.motorcycle_ids) ? r.motorcycle_ids : [],
    createdAt: r.created_at || new Date().toISOString(),
  };
}

export function motorcycleToRow(m: Motorcycle, isSample = false): Record<string, unknown> {
  return {
    id: m.id,
    customer_id: m.customerId || '',
    brand: (m.brand || '').trim() || 'Sin marca',
    model: (m.model || '').trim() || 'Sin modelo',
    year: Math.round(Number(m.year || new Date().getFullYear())),
    displacement: m.displacement || '',
    plate: m.plate || '',
    vin: m.vin || '',
    color: m.color || '',
    current_mileage: Math.max(0, Math.round(Number(m.currentMileage || 0))),
    last_service_date: m.lastServiceDate || null,
    is_sample: isSample,
  };
}

export function rowToMotorcycle(r: Record<string, any>): Motorcycle {
  return {
    id: r.id,
    customerId: r.customer_id || '',
    brand: r.brand || '',
    model: r.model || '',
    year: Number(r.year || 2024),
    displacement: r.displacement || '',
    plate: r.plate || '',
    vin: r.vin || '',
    color: r.color || '',
    currentMileage: Number(r.current_mileage || 0),
    lastServiceDate: r.last_service_date || undefined,
  };
}

export function inventoryToRow(i: InventoryItem, isSample = false): Record<string, unknown> {
  return {
    id: i.id,
    clave: (i.partNumber || '').trim() || i.id,
    descripcion: (i.name || '').trim() || 'Refacción sin descripción',
    marca: (i.brand || '').trim() || 'Universal',
    categoria: (i.category || '').trim() || 'General',
    modelos_compatibles: Array.isArray(i.compatibleModels) ? i.compatibleModels : [],
    precio_costo: Number(i.costPrice || 0),
    precio_unitario: Number(i.salePrice || 0),
    existencias: Number(i.stock || 0),
    stock_minimo: Number(i.minStock || 5),
    ubicacion: (i.location || '').trim() || 'Almacén Principal',
    departamento: (i.department || '').trim() || 'Refacciones',
    unidad: (i.unit || '').trim() || 'PZA',
    is_sample: isSample,
    updated_at: new Date().toISOString(),
  };
}

export function rowToInventory(r: Record<string, any>): InventoryItem {
  const salePrice = Number(r.precio_unitario ?? 0);
  const stock = Number(r.existencias ?? 0);
  return {
    id: r.id,
    partNumber: r.clave || '',
    name: r.descripcion || '',
    brand: r.marca || 'Universal',
    category: r.categoria || 'General',
    compatibleModels: Array.isArray(r.modelos_compatibles) ? r.modelos_compatibles : [],
    costPrice: Number(r.precio_costo ?? 0),
    salePrice,
    stock,
    minStock: Number(r.stock_minimo ?? 5),
    location: r.ubicacion || 'Almacén Principal',
    department: r.departamento || 'Refacciones',
    unit: r.unidad || 'PZA',
    totalValue: Number(r.valor_total ?? salePrice * stock),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function orderToRow(o: ServiceOrder, isSample = false): Record<string, unknown> {
  return {
    id: o.id,
    order_number: Math.round(Number(o.orderNumber || 0)),
    created_at: o.createdAt || new Date().toISOString(),
    updated_at: o.updatedAt || new Date().toISOString(),
    customer_id: o.customerId || '',
    customer_name: (o.customerName || '').trim() || 'Cliente',
    customer_phone: o.customerPhone || '',
    customer_email: o.customerEmail || '',
    motorcycle_id: o.motorcycleId || '',
    motorcycle_info: o.motorcycleInfo || {},
    reason_for_visit: o.reasonForVisit || '',
    status: o.status || 'pendiente',
    priority: o.priority || 'normal',
    assigned_mechanic_id: o.assignedMechanicId || null,
    assigned_mechanic_name: o.assignedMechanicName || null,
    check_in: o.checkIn || {},
    items: Array.isArray(o.items) ? o.items : [],
    subtotal: Number(o.subtotal || 0),
    tax: Number(o.tax || 0),
    total: Number(o.total || 0),
    deposit: Number(o.deposit || 0),
    payments: Array.isArray(o.payments) ? o.payments : [],
    time_logs: Array.isArray(o.timeLogs) ? o.timeLogs : [],
    total_worked_seconds: Math.max(0, Math.round(Number(o.totalWorkedSeconds || 0))),
    is_timer_running: Boolean(o.isTimerRunning),
    timer_started_at: o.timerStartedAt != null ? Math.round(Number(o.timerStartedAt)) : null,
    diagnostic_notes: o.diagnosticNotes || null,
    diagnostic_photos: Array.isArray(o.diagnosticPhotos) ? o.diagnosticPhotos : [],
    quality_checklist: Array.isArray(o.qualityChecklist) ? o.qualityChecklist : [],
    washed_and_cleaned: Boolean(o.washedAndCleaned),
    ready_notified_at: o.readyNotifiedAt || null,
    checkout_signature: o.checkoutSignature || null,
    checkout_notes: o.checkoutNotes || null,
    satisfaction_rating: o.satisfactionRating || null,
    next_service_reminder_date: o.nextServiceReminderDate || null,
    notes: o.notes || null,
    estimated_total: o.estimatedTotal != null ? Number(o.estimatedTotal) : null,
    service_type: o.serviceType || null,
    brand_warranty_folio: o.brandWarrantyFolio || null,
    is_warranty_reentry: Boolean(o.isWarrantyReentry),
    promised_delivery_date: o.promisedDeliveryDate || null,
    additional_findings: Array.isArray(o.additionalFindings) ? o.additionalFindings : [],
    is_sample: isSample,
  };
}

export function rowToOrder(r: Record<string, any>): ServiceOrder {
  return {
    id: r.id,
    orderNumber: Number(r.order_number || 0),
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
    customerId: r.customer_id || '',
    customerName: r.customer_name || '',
    customerPhone: r.customer_phone || '',
    customerEmail: r.customer_email || undefined,
    motorcycleId: r.motorcycle_id || '',
    motorcycleInfo: r.motorcycle_info || {
      brand: '',
      model: '',
      year: 2024,
      displacement: '',
      plate: '',
      vin: '',
      color: '',
    },
    reasonForVisit: r.reason_for_visit || '',
    status: r.status || 'pendiente',
    priority: r.priority || 'normal',
    assignedMechanicId: r.assigned_mechanic_id || undefined,
    assignedMechanicName: r.assigned_mechanic_name || undefined,
    checkIn: r.check_in || {
      fuelLevel: 50,
      mileage: 0,
      damages: [],
      accessoriesLeft: [],
      photos: [],
      notes: '',
    },
    items: Array.isArray(r.items) ? r.items : [],
    subtotal: Number(r.subtotal || 0),
    tax: Number(r.tax || 0),
    total: Number(r.total || 0),
    deposit: Number(r.deposit || 0),
    payments: Array.isArray(r.payments) ? r.payments : [],
    timeLogs: Array.isArray(r.time_logs) ? r.time_logs : [],
    totalWorkedSeconds: Number(r.total_worked_seconds || 0),
    isTimerRunning: Boolean(r.is_timer_running),
    timerStartedAt: r.timer_started_at ? Number(r.timer_started_at) : undefined,
    diagnosticNotes: r.diagnostic_notes || undefined,
    diagnosticPhotos: Array.isArray(r.diagnostic_photos) ? r.diagnostic_photos : [],
    qualityChecklist: Array.isArray(r.quality_checklist) ? r.quality_checklist : [],
    washedAndCleaned: Boolean(r.washed_and_cleaned),
    readyNotifiedAt: r.ready_notified_at || undefined,
    checkoutSignature: r.checkout_signature || undefined,
    checkoutNotes: r.checkout_notes || undefined,
    satisfactionRating: r.satisfaction_rating || undefined,
    nextServiceReminderDate: r.next_service_reminder_date || undefined,
    notes: r.notes || undefined,
    estimatedTotal: r.estimated_total != null ? Number(r.estimated_total) : undefined,
    serviceType: r.service_type || undefined,
    brandWarrantyFolio: r.brand_warranty_folio || undefined,
    isWarrantyReentry: Boolean(r.is_warranty_reentry),
    promisedDeliveryDate: r.promised_delivery_date || undefined,
    additionalFindings: Array.isArray(r.additional_findings) ? r.additional_findings : [],
  };
}

export function profecoToRow(p: ProfecoContract, isSample = false): Record<string, unknown> {
  return {
    id: p.id,
    contract_number: p.contractNumber,
    order_id: p.orderId || null,
    date: p.date,
    status: p.status,
    provider_name: p.providerName,
    provider_representative: p.providerRepresentative,
    provider_rfc: p.providerRfc,
    provider_address: p.providerAddress,
    provider_phone: p.providerPhone,
    provider_email: p.providerEmail,
    profeco_registration_number: p.profecoRegistrationNumber,
    profeco_registration_date: p.profecoRegistrationDate,
    schedule_attention: p.scheduleAttention,
    customer_name: p.customerName,
    customer_phone: p.customerPhone,
    customer_email: p.customerEmail || '',
    customer_address: p.customerAddress,
    customer_rfc: p.customerRfc || '',
    motorcycle_brand: p.motorcycleBrand,
    motorcycle_model: p.motorcycleModel,
    motorcycle_year: String(p.motorcycleYear || ''),
    motorcycle_plate: p.motorcyclePlate,
    motorcycle_vin: p.motorcycleVin,
    motorcycle_color: p.motorcycleColor,
    motorcycle_mileage: String(p.motorcycleMileage || ''),
    service_description: p.serviceDescription,
    agreed_budget: p.agreedBudget,
    deposit: p.deposit,
    pending_balance: p.pendingBalance,
    delivery_date: p.deliveryDate,
    warranty_days: Math.round(Number(p.warrantyDays ?? 90)),
    test_radius_km: Math.round(Number(p.testRadiusKm ?? 5)),
    penalty_percent: Number(p.penaltyPercent ?? 15),
    storage_wait_hours: Math.round(Number(p.storageWaitHours ?? 48)),
    cancellation_days: Math.round(Number(p.cancellationDays ?? 5)),
    notes: p.notes || '',
    consumer_signature: p.consumerSignature || null,
    provider_signature: p.providerSignature || null,
    created_at: p.createdAt || new Date().toISOString(),
    updated_at: p.updatedAt || new Date().toISOString(),
    is_sample: isSample,
  };
}

export function rowToProfeco(r: Record<string, any>): ProfecoContract {
  return {
    id: r.id,
    contractNumber: r.contract_number || '',
    orderId: r.order_id || undefined,
    date: r.date || '',
    status: r.status || 'borrador',
    providerName: r.provider_name || '',
    providerRepresentative: r.provider_representative || '',
    providerRfc: r.provider_rfc || '',
    providerAddress: r.provider_address || '',
    providerPhone: r.provider_phone || '',
    providerEmail: r.provider_email || '',
    profecoRegistrationNumber: r.profeco_registration_number || '',
    profecoRegistrationDate: r.profeco_registration_date || '',
    scheduleAttention: r.schedule_attention || '',
    customerName: r.customer_name || '',
    customerPhone: r.customer_phone || '',
    customerEmail: r.customer_email || undefined,
    customerAddress: r.customer_address || '',
    customerRfc: r.customer_rfc || undefined,
    motorcycleBrand: r.motorcycle_brand || '',
    motorcycleModel: r.motorcycle_model || '',
    motorcycleYear: r.motorcycle_year || '',
    motorcyclePlate: r.motorcycle_plate || '',
    motorcycleVin: r.motorcycle_vin || '',
    motorcycleColor: r.motorcycle_color || '',
    motorcycleMileage: r.motorcycle_mileage || '',
    serviceDescription: r.service_description || '',
    agreedBudget: Number(r.agreed_budget || 0),
    deposit: Number(r.deposit || 0),
    pendingBalance: Number(r.pending_balance || 0),
    deliveryDate: r.delivery_date || '',
    warrantyDays: Number(r.warranty_days || 90),
    testRadiusKm: Number(r.test_radius_km || 5),
    penaltyPercent: Number(r.penalty_percent || 15),
    storageWaitHours: Number(r.storage_wait_hours || 48),
    cancellationDays: Number(r.cancellation_days || 5),
    notes: r.notes || undefined,
    consumerSignature: r.consumer_signature || undefined,
    providerSignature: r.provider_signature || undefined,
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
  };
}

export function expenseToRow(e: Expense, isSample = false): Record<string, unknown> {
  return {
    id: e.id,
    date: e.date,
    concept: e.concept,
    category: e.category,
    amount: e.amount,
    payment_method: e.paymentMethod,
    invoice_number: e.invoiceNumber || e.invoiceOrTicket || null,
    tax_deductible: Boolean(e.taxDeductible),
    notes: e.notes || null,
    registered_by: e.registeredBy || null,
    is_sample: isSample,
  };
}

export function rowToExpense(r: Record<string, any>): Expense {
  return {
    id: r.id,
    date: r.date || '',
    concept: r.concept || '',
    category: r.category || 'otro',
    amount: Number(r.amount || 0),
    paymentMethod: r.payment_method || 'efectivo',
    invoiceNumber: r.invoice_number || undefined,
    taxDeductible: Boolean(r.tax_deductible),
    notes: r.notes || undefined,
    registeredBy: r.registered_by || undefined,
  };
}

export function supplierToRow(s: Supplier, isSample = false): Record<string, unknown> {
  return {
    id: s.id,
    name: s.name,
    rfc: s.rfc || null,
    contact_person: s.contactPerson || s.contactName || null,
    phone: s.phone,
    email: s.email || null,
    address: s.address || null,
    category: s.category || null,
    credit_days: Math.round(Number(s.creditDays || 0)),
    credit_limit: Number(s.creditLimit ?? 0),
    current_balance: Number(s.currentBalance || 0),
    is_sample: isSample,
  };
}

export function rowToSupplier(r: Record<string, any>): Supplier {
  return {
    id: r.id,
    name: r.name || '',
    rfc: r.rfc || undefined,
    contactPerson: r.contact_person || undefined,
    phone: r.phone || '',
    email: r.email || undefined,
    address: r.address || undefined,
    category: r.category || undefined,
    creditDays: Number(r.credit_days || 0),
    creditLimit: Number(r.credit_limit || 0),
    currentBalance: Number(r.current_balance || 0),
  };
}

export function supplierInvoiceToRow(inv: SupplierInvoice, isSample = false): Record<string, unknown> {
  return {
    id: inv.id,
    supplier_id: inv.supplierId,
    supplier_name: inv.supplierName,
    invoice_number: inv.invoiceNumber,
    date: inv.date,
    due_date: inv.dueDate,
    total_amount: inv.totalAmount,
    paid_amount: inv.paidAmount,
    pending_amount: inv.pendingAmount,
    status: inv.status,
    items: inv.items || [],
    notes: inv.notes || null,
    is_sample: isSample,
  };
}

export function rowToSupplierInvoice(r: Record<string, any>): SupplierInvoice {
  return {
    id: r.id,
    supplierId: r.supplier_id || '',
    supplierName: r.supplier_name || '',
    invoiceNumber: r.invoice_number || '',
    date: r.date || '',
    dueDate: r.due_date || '',
    totalAmount: Number(r.total_amount || 0),
    paidAmount: Number(r.paid_amount || 0),
    pendingAmount: Number(r.pending_amount || 0),
    status: r.status || 'pendiente',
    items: Array.isArray(r.items) ? r.items : undefined,
    notes: r.notes || undefined,
  };
}

export function payrollToRow(p: PayrollRecord, isSample = false): Record<string, unknown> {
  return {
    id: p.id,
    staff_id: p.staffId,
    staff_name: p.staffName,
    role: p.role,
    period: p.period,
    base_salary: p.baseSalary,
    commissions_earned: p.commissionsEarned,
    bonus: p.bonus,
    deductions: p.deductions,
    net_pay: p.netPay,
    status: p.status,
    paid_at: p.paidAt || null,
    payment_method: p.paymentMethod || null,
    is_sample: isSample,
  };
}

export function rowToPayroll(r: Record<string, any>): PayrollRecord {
  return {
    id: r.id,
    staffId: r.staff_id || '',
    staffName: r.staff_name || '',
    role: r.role || '',
    period: r.period || '',
    baseSalary: Number(r.base_salary || 0),
    commissionsEarned: Number(r.commissions_earned || 0),
    bonus: Number(r.bonus || 0),
    deductions: Number(r.deductions || 0),
    netPay: Number(r.net_pay || 0),
    status: r.status || 'borrador',
    paidAt: r.paid_at || undefined,
    paymentMethod: r.payment_method || undefined,
  };
}

export function cashCutToRow(c: CashCut, isSample = false): Record<string, unknown> {
  return {
    id: c.id,
    date: c.date,
    opened_at: c.openedAt,
    closed_at: c.closedAt || null,
    initial_cash: c.initialCash,
    total_cash_sales: c.totalCashSales,
    total_card_sales: c.totalCardSales,
    total_transfer_sales: c.totalTransferSales,
    total_cash_expenses: c.totalCashExpenses,
    expected_cash_in_drawer: c.expectedCashInDrawer,
    actual_cash_in_drawer: c.actualCashInDrawer,
    difference: c.difference,
    status: c.status,
    notes: c.notes || null,
    closed_by: c.closedBy || null,
    is_sample: isSample,
  };
}

export function rowToCashCut(r: Record<string, any>): CashCut {
  return {
    id: r.id,
    date: r.date || '',
    openedAt: r.opened_at || '',
    closedAt: r.closed_at || undefined,
    initialCash: Number(r.initial_cash || 0),
    totalCashSales: Number(r.total_cash_sales || 0),
    totalCardSales: Number(r.total_card_sales || 0),
    totalTransferSales: Number(r.total_transfer_sales || 0),
    totalCashExpenses: Number(r.total_cash_expenses || 0),
    expectedCashInDrawer: Number(r.expected_cash_in_drawer || 0),
    actualCashInDrawer: Number(r.actual_cash_in_drawer || 0),
    difference: Number(r.difference || 0),
    status: r.status || 'abierta',
    notes: r.notes || undefined,
    closedBy: r.closed_by || undefined,
  };
}

export function counterSaleToRow(s: CounterSale, isSample = false): Record<string, unknown> {
  return {
    id: s.id,
    folio: s.folio,
    date: s.date,
    customer_name: s.customerName,
    customer_phone: s.customerPhone || null,
    items: s.items || [],
    subtotal: s.subtotal,
    tax: s.tax,
    total: s.total,
    payment_method: s.paymentMethod,
    attended_by: s.attendedBy,
    discount: s.discount ?? 0,
    is_sample: isSample,
  };
}

export function rowToCounterSale(r: Record<string, any>): CounterSale {
  return {
    id: r.id,
    folio: r.folio || '',
    date: r.date || '',
    customerName: r.customer_name || '',
    customerPhone: r.customer_phone || undefined,
    items: Array.isArray(r.items) ? r.items : [],
    subtotal: Number(r.subtotal || 0),
    tax: Number(r.tax || 0),
    total: Number(r.total || 0),
    paymentMethod: r.payment_method || 'efectivo',
    attendedBy: r.attended_by || '',
    discount: Number(r.discount || 0),
  };
}

export function movementToRow(m: InventoryMovement, isSample = false): Record<string, unknown> {
  return {
    id: m.id,
    date: m.date,
    item_id: m.itemId,
    part_number: m.partNumber,
    item_name: m.itemName,
    type: m.type,
    quantity: m.quantity,
    previous_stock: m.previousStock,
    new_stock: m.newStock,
    reference: m.reference || null,
    cost: m.cost ?? null,
    user_name: m.user,
    is_sample: isSample,
  };
}

export function rowToMovement(r: Record<string, any>): InventoryMovement {
  return {
    id: r.id,
    date: r.date || '',
    itemId: r.item_id || '',
    partNumber: r.part_number || '',
    itemName: r.item_name || '',
    type: r.type || 'ajuste_conteo',
    quantity: Number(r.quantity || 0),
    previousStock: Number(r.previous_stock || 0),
    newStock: Number(r.new_stock || 0),
    reference: r.reference || undefined,
    cost: r.cost != null ? Number(r.cost) : undefined,
    user: r.user_name || '',
  };
}

export function warrantyToRow(w: BrandWarranty, isSample = false): Record<string, unknown> {
  return {
    id: w.id,
    brand: w.brand,
    external_brand_folio: w.externalBrandFolio,
    order_id: w.orderId || null,
    client_name: w.clientName,
    client_phone: w.clientPhone,
    motorcycle_model: w.motorcycleModel,
    vin: w.vin,
    claim_date: w.claimDate,
    issue_description: w.issueDescription,
    evidence_photos: w.evidencePhotos || [],
    parts_requested: w.partsRequested || [],
    labor_amount_to_recover: w.laborAmountToRecover,
    parts_amount_to_recover: w.partsAmountToRecover,
    total_to_recover: w.totalToRecover,
    payer_responsible: w.payerResponsible,
    brand_response_status: w.brandResponseStatus,
    payment_status: w.paymentStatus,
    brand_invoice_number: w.brandInvoiceNumber || null,
    brand_paid_date: w.brandPaidDate || null,
    notes: w.notes || null,
    is_sample: isSample,
  };
}

export function rowToWarranty(r: Record<string, any>): BrandWarranty {
  return {
    id: r.id,
    brand: r.brand || 'Otra',
    externalBrandFolio: r.external_brand_folio || '',
    orderId: r.order_id || undefined,
    clientName: r.client_name || '',
    clientPhone: r.client_phone || '',
    motorcycleModel: r.motorcycle_model || '',
    vin: r.vin || '',
    claimDate: r.claim_date || '',
    issueDescription: r.issue_description || '',
    evidencePhotos: Array.isArray(r.evidence_photos) ? r.evidence_photos : [],
    partsRequested: Array.isArray(r.parts_requested) ? r.parts_requested : [],
    laborAmountToRecover: Number(r.labor_amount_to_recover || 0),
    partsAmountToRecover: Number(r.parts_amount_to_recover || 0),
    totalToRecover: Number(r.total_to_recover || 0),
    payerResponsible: r.payer_responsible || 'marca',
    brandResponseStatus: r.brand_response_status || 'en_revision',
    paymentStatus: r.payment_status || 'pendiente',
    brandInvoiceNumber: r.brand_invoice_number || undefined,
    brandPaidDate: r.brand_paid_date || undefined,
    notes: r.notes || undefined,
  };
}

export function complaintToRow(c: CustomerComplaint, isSample = false): Record<string, unknown> {
  return {
    id: c.id,
    date: c.date,
    customer_id: c.customerId,
    customer_name: c.customerName,
    customer_phone: c.customerPhone,
    order_id: c.orderId || null,
    type: c.type,
    description: c.description,
    status: c.status,
    resolution_notes: c.resolutionNotes || null,
    resolved_at: c.resolvedAt || null,
    is_sample: isSample,
  };
}

export function rowToComplaint(r: Record<string, any>): CustomerComplaint {
  return {
    id: r.id,
    date: r.date || '',
    customerId: r.customer_id || '',
    customerName: r.customer_name || '',
    customerPhone: r.customer_phone || '',
    orderId: r.order_id || undefined,
    type: r.type || 'atencion',
    description: r.description || '',
    status: r.status || 'abierta',
    resolutionNotes: r.resolution_notes || undefined,
    resolvedAt: r.resolved_at || undefined,
  };
}

export function brandControlRecordToRow(
  brand: BrandControlKey,
  record: Record<string, any>,
  isSample = false
): Record<string, unknown> {
  return {
    id: record.id,
    brand,
    vin_or_chassis: record.vin || record.chasis || '',
    modelo: record.modelo || '',
    fecha: record.fecha || '',
    facturado: record.facturado || 'NO',
    cobrado_pagado: record.cobrado || record.pagado || 'NO',
    record_data: record,
    is_sample: isSample,
  };
}

export function rowsToBrandControlData(rows: Record<string, any>[]): BrandControlData {
  const result: BrandControlData = {
    vento: [],
    dinamo: [],
    mb: [],
    bds: [],
    veloci: [],
    carabela: [],
  };

  for (const r of rows) {
    const brand = r.brand as BrandControlKey;
    if (brand && Array.isArray(result[brand])) {
      const payload = r.record_data && typeof r.record_data === 'object' ? { ...r.record_data, id: r.id } : { id: r.id };
      (result[brand] as any[]).push(payload);
    }
  }

  return result;
}

export function notificationToRow(n: AppNotification, isSample = false): Record<string, unknown> {
  return {
    id: n.id,
    target_role: n.targetRole,
    target_user_id: n.targetUserId || null,
    sender_role: n.senderRole || 'system',
    sender_name: n.senderName || 'Sistema QROMOTOS',
    category: n.category || 'sistema',
    priority: n.priority || 'normal',
    title: n.title,
    message: n.message,
    target_module: n.targetModule || null,
    reference_id: n.referenceId || null,
    is_read: !!n.isRead,
    read_at: n.readAt || null,
    is_sample: isSample,
    created_at: n.createdAt || new Date().toISOString(),
  };
}

export function rowToNotification(r: Record<string, any>): AppNotification {
  return {
    id: String(r.id),
    targetRole: (r.target_role || 'admin') as AppNotification['targetRole'],
    targetUserId: r.target_user_id || undefined,
    senderRole: (r.sender_role || 'system') as AppNotification['senderRole'],
    senderName: r.sender_name || 'Sistema QROMOTOS',
    category: (r.category || 'sistema') as AppNotification['category'],
    priority: (r.priority || 'normal') as AppNotification['priority'],
    title: r.title || 'Notificación',
    message: r.message || '',
    targetModule: r.target_module || undefined,
    referenceId: r.reference_id || undefined,
    isRead: !!r.is_read,
    readAt: r.read_at || undefined,
    createdAt: r.created_at || new Date().toISOString(),
  };
}

export function customerVisitToRow(
  v: CustomerVisitRecord,
  isSample = false
): Record<string, unknown> {
  return {
    id: v.id,
    branch: (v.branch || 'LA LUZ').trim().toUpperCase(),
    customer_name: (v.customerName || '').trim(),
    phone: (v.phone || '').trim(),
    brand: (v.brand || '').trim(),
    model: (v.model || '').trim(),
    kms: (v.kms || '').trim(),
    visit_date: (v.visitDate || '').trim(),
    folio: (v.folio || '').trim(),
    notes: (v.notes || '').trim(),
    customer_id: v.customerId || null,
    motorcycle_id: v.motorcycleId || null,
    is_sample: isSample,
    created_at: v.createdAt || new Date().toISOString(),
  };
}

export function rowToCustomerVisit(r: Record<string, any>): CustomerVisitRecord {
  return {
    id: String(r.id),
    branch: (r.branch || 'LA LUZ').toString().trim().toUpperCase(),
    customerName: (r.customer_name || '').toString(),
    phone: (r.phone || '').toString(),
    brand: (r.brand || '').toString(),
    model: (r.model || '').toString(),
    kms: (r.kms || '').toString(),
    visitDate: (r.visit_date || '').toString(),
    folio: (r.folio || '').toString(),
    notes: r.notes ? String(r.notes) : undefined,
    customerId: r.customer_id || undefined,
    motorcycleId: r.motorcycle_id || undefined,
    createdAt: r.created_at || new Date().toISOString(),
  };
}


