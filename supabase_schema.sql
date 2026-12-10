-- ============================================================================
-- QROMOTOS / MOTOFLOW CRM — ESQUEMA COMPLETO PARA SUPABASE (POSTGRESQL)
-- Proyecto: motoflow@appdesignsoftware.com's Project
-- Project ID: pjhprgzbehjfxlkrujxm
-- URL: https://pjhprgzbehjfxlkrujxm.supabase.co
-- Incluye: 20 tablas (18 operativas + credenciales cifradas + sesiones),
--          funciones RPC seguras (pgcrypto bcrypt), índices, triggers, RLS,
--          cuentas permanentes de Administrador (haroldo90 y admin_1) y
--          datos de muestra marcados con is_sample = TRUE.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. CONFIGURACIÓN DEL TALLER Y BANDERA PERSISTENTE DE DATOS DE MUESTRA
-- ============================================================================
CREATE TABLE IF NOT EXISTS workshop_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    workshop_name TEXT NOT NULL DEFAULT 'QROMOTOS',
    legal_name TEXT NOT NULL DEFAULT 'Luis Horacio Aguilar Pliego',
    tax_id TEXT DEFAULT 'AUPL650426864',
    address TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    email TEXT DEFAULT '',
    website TEXT DEFAULT '',
    logo_url TEXT DEFAULT '',
    currency_symbol TEXT DEFAULT '$',
    tax_percentage NUMERIC(5, 2) DEFAULT 16.00,
    standard_labor_hour_rate NUMERIC(12, 2) DEFAULT 450.00,
    warranty_policy TEXT DEFAULT '',
    profeco_registration_number TEXT DEFAULT '5126-2025',
    profeco_registration_date TEXT DEFAULT '25 de septiembre de 2025',
    profeco_representative TEXT DEFAULT 'Luis Horacio Aguilar Pliego',
    profeco_schedule_attention TEXT DEFAULT 'L - V 10:00 am a 18:00 hrs y sábados de 10:00 am a 14:00 hrs',
    profeco_default_warranty_days INT DEFAULT 90,
    profeco_default_penalty_percent NUMERIC(5, 2) DEFAULT 15.00,
    profeco_default_test_radius_km INT DEFAULT 5,
    profeco_default_cancellation_days INT DEFAULT 5,
    fixed_assets_value NUMERIC(14, 2) DEFAULT 0,
    role_pin_hashes JSONB NOT NULL DEFAULT '{}'::jsonb,
    sample_data_cleared BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migración idempotente para bases existentes (no borra datos actuales)
ALTER TABLE workshop_settings ADD COLUMN IF NOT EXISTS fixed_assets_value NUMERIC(14, 2) DEFAULT 0;
ALTER TABLE workshop_settings ADD COLUMN IF NOT EXISTS role_pin_hashes JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE workshop_settings ADD COLUMN IF NOT EXISTS sample_data_cleared BOOLEAN NOT NULL DEFAULT FALSE;

-- ============================================================================
-- 2. PERSONAL, USUARIOS Y COMISIONES
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    username TEXT,
    role TEXT NOT NULL,
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    commission_percentage NUMERIC(5, 2) DEFAULT 0,
    specialty TEXT DEFAULT '',
    jobs_completed INT DEFAULT 0,
    base_salary NUMERIC(12, 2) DEFAULT 0,
    nss_imss TEXT DEFAULT '',
    payroll_frequency TEXT DEFAULT 'quincenal',
    bank_account TEXT DEFAULT '',
    curp TEXT DEFAULT '',
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migración idempotente para bases existentes
ALTER TABLE staff ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_username_lower
    ON staff (LOWER(username))
    WHERE username IS NOT NULL AND username <> '';

-- ============================================================================
-- 2B. CREDENCIALES CIFRADAS Y SESIONES PRIVADAS (SIN ACCESO DIRECTO ANON)
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff_auth_credentials (
    staff_id TEXT PRIMARY KEY REFERENCES staff(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_sessions (
    token TEXT PRIMARY KEY,
    staff_id TEXT NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_staff_sessions_staff ON staff_sessions(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_sessions_expires ON staff_sessions(expires_at);

-- Bloquear acceso directo a hashes de contraseñas y tokens de sesión desde API pública
ALTER TABLE staff_auth_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_app_access_staff_auth_credentials" ON staff_auth_credentials;
DROP POLICY IF EXISTS "allow_app_access_staff_sessions" ON staff_sessions;

-- ============================================================================
-- 3. CLIENTES CRM
-- ============================================================================
CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    email TEXT DEFAULT '',
    address TEXT DEFAULT '',
    tax_id TEXT DEFAULT '',
    motorcycle_ids JSONB DEFAULT '[]'::jsonb,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 4. MOTOCICLETAS
-- ============================================================================
CREATE TABLE IF NOT EXISTS motorcycles (
    id TEXT PRIMARY KEY,
    customer_id TEXT,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    year INT DEFAULT 2024,
    displacement TEXT DEFAULT '',
    plate TEXT DEFAULT '',
    vin TEXT DEFAULT '',
    color TEXT DEFAULT '',
    current_mileage INT DEFAULT 0,
    last_service_date TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 5. INVENTARIO Y CATÁLOGO DE REFACCIONES (Compatible con Importación Excel/CSV)
-- ============================================================================
CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    clave VARCHAR(120) UNIQUE NOT NULL,
    descripcion TEXT NOT NULL,
    marca VARCHAR(100) DEFAULT 'Universal',
    categoria VARCHAR(100) DEFAULT 'General',
    modelos_compatibles JSONB DEFAULT '[]'::jsonb,
    precio_costo NUMERIC(12, 2) DEFAULT 0.00,
    precio_unitario NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    existencias NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    valor_total NUMERIC(14, 2) GENERATED ALWAYS AS (precio_unitario * existencias) STORED,
    stock_minimo NUMERIC(10, 2) DEFAULT 5.00,
    ubicacion VARCHAR(100) DEFAULT 'Almacén Principal',
    departamento VARCHAR(100) DEFAULT 'Refacciones',
    unidad VARCHAR(50) DEFAULT 'PZA',
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migración idempotente de columnas adicionales de inventario
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS departamento VARCHAR(100) DEFAULT 'Refacciones';
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS unidad VARCHAR(50) DEFAULT 'PZA';
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT FALSE;

-- ============================================================================
-- 6. ÓRDENES DE SERVICIO (KANBAN, CHECK-IN, COTIZACIÓN, CRONÓMETRO)
-- ============================================================================
CREATE TABLE IF NOT EXISTS service_orders (
    id TEXT PRIMARY KEY,
    order_number INT NOT NULL,
    customer_id TEXT,
    customer_name TEXT NOT NULL,
    customer_phone TEXT DEFAULT '',
    customer_email TEXT DEFAULT '',
    motorcycle_id TEXT,
    motorcycle_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    reason_for_visit TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pendiente',
    priority TEXT DEFAULT 'normal',
    assigned_mechanic_id TEXT,
    assigned_mechanic_name TEXT,
    check_in JSONB NOT NULL DEFAULT '{}'::jsonb,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtotal NUMERIC(12, 2) DEFAULT 0,
    tax NUMERIC(12, 2) DEFAULT 0,
    total NUMERIC(12, 2) DEFAULT 0,
    deposit NUMERIC(12, 2) DEFAULT 0,
    payments JSONB NOT NULL DEFAULT '[]'::jsonb,
    time_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_worked_seconds INT DEFAULT 0,
    is_timer_running BOOLEAN DEFAULT FALSE,
    timer_started_at BIGINT,
    diagnostic_notes TEXT,
    diagnostic_photos JSONB DEFAULT '[]'::jsonb,
    quality_checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
    washed_and_cleaned BOOLEAN DEFAULT FALSE,
    ready_notified_at TEXT,
    checkout_signature TEXT,
    checkout_notes TEXT,
    satisfaction_rating JSONB,
    next_service_reminder_date TEXT,
    notes TEXT,
    estimated_total NUMERIC(12, 2),
    service_type TEXT,
    brand_warranty_folio TEXT,
    is_warranty_reentry BOOLEAN DEFAULT FALSE,
    promised_delivery_date TEXT,
    additional_findings JSONB DEFAULT '[]'::jsonb,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migración idempotente de columnas adicionales de órdenes de servicio
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS estimated_total NUMERIC(12, 2);
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS service_type TEXT;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS brand_warranty_folio TEXT;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS is_warranty_reentry BOOLEAN DEFAULT FALSE;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS promised_delivery_date TEXT;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS additional_findings JSONB DEFAULT '[]'::jsonb;
ALTER TABLE service_orders ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT FALSE;

-- ============================================================================
-- 7. CONTRATOS DE ADHESIÓN PROFECO
-- ============================================================================
CREATE TABLE IF NOT EXISTS profeco_contracts (
    id TEXT PRIMARY KEY,
    contract_number TEXT NOT NULL,
    order_id TEXT,
    date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'borrador',
    provider_name TEXT,
    provider_representative TEXT,
    provider_rfc TEXT,
    provider_address TEXT,
    provider_phone TEXT,
    provider_email TEXT,
    profeco_registration_number TEXT,
    profeco_registration_date TEXT,
    schedule_attention TEXT,
    customer_name TEXT NOT NULL,
    customer_phone TEXT,
    customer_email TEXT,
    customer_address TEXT,
    customer_rfc TEXT,
    motorcycle_brand TEXT,
    motorcycle_model TEXT,
    motorcycle_year TEXT,
    motorcycle_plate TEXT,
    motorcycle_vin TEXT,
    motorcycle_color TEXT,
    motorcycle_mileage TEXT,
    service_description TEXT,
    agreed_budget NUMERIC(12, 2) DEFAULT 0,
    deposit NUMERIC(12, 2) DEFAULT 0,
    pending_balance NUMERIC(12, 2) DEFAULT 0,
    delivery_date TEXT,
    warranty_days INT DEFAULT 90,
    test_radius_km INT DEFAULT 5,
    penalty_percent NUMERIC(5, 2) DEFAULT 15,
    storage_wait_hours INT DEFAULT 48,
    cancellation_days INT DEFAULT 5,
    notes TEXT,
    consumer_signature TEXT,
    provider_signature TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 8. GASTOS Y EGRESOS OPERATIVOS (FINANZAS & SAT)
-- ============================================================================
CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    concept TEXT NOT NULL,
    category TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    payment_method TEXT DEFAULT 'efectivo',
    invoice_number TEXT,
    tax_deductible BOOLEAN DEFAULT FALSE,
    notes TEXT,
    registered_by TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 9. PROVEEDORES
-- ============================================================================
CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    rfc TEXT,
    contact_person TEXT,
    phone TEXT DEFAULT '',
    email TEXT,
    address TEXT,
    category TEXT,
    credit_days INT DEFAULT 15,
    credit_limit NUMERIC(12, 2) DEFAULT 0,
    current_balance NUMERIC(12, 2) DEFAULT 0,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 10. FACTURAS DE PROVEEDORES (CUENTAS POR PAGAR)
-- ============================================================================
CREATE TABLE IF NOT EXISTS supplier_invoices (
    id TEXT PRIMARY KEY,
    supplier_id TEXT,
    supplier_name TEXT NOT NULL,
    invoice_number TEXT NOT NULL,
    date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    total_amount NUMERIC(12, 2) DEFAULT 0,
    paid_amount NUMERIC(12, 2) DEFAULT 0,
    pending_amount NUMERIC(12, 2) DEFAULT 0,
    status TEXT DEFAULT 'pendiente',
    items JSONB DEFAULT '[]'::jsonb,
    notes TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 11. NÓMINA FORMAL E IMSS
-- ============================================================================
CREATE TABLE IF NOT EXISTS payroll_records (
    id TEXT PRIMARY KEY,
    staff_id TEXT,
    staff_name TEXT NOT NULL,
    role TEXT,
    period TEXT NOT NULL,
    base_salary NUMERIC(12, 2) DEFAULT 0,
    commissions_earned NUMERIC(12, 2) DEFAULT 0,
    bonus NUMERIC(12, 2) DEFAULT 0,
    deductions NUMERIC(12, 2) DEFAULT 0,
    net_pay NUMERIC(12, 2) DEFAULT 0,
    status TEXT DEFAULT 'borrador',
    paid_at TEXT,
    payment_method TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 12. CORTE DIARIO DE CAJA (ARQUEO)
-- ============================================================================
CREATE TABLE IF NOT EXISTS cash_cuts (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    opened_at TEXT NOT NULL,
    closed_at TEXT,
    initial_cash NUMERIC(12, 2) DEFAULT 0,
    total_cash_sales NUMERIC(12, 2) DEFAULT 0,
    total_card_sales NUMERIC(12, 2) DEFAULT 0,
    total_transfer_sales NUMERIC(12, 2) DEFAULT 0,
    total_cash_expenses NUMERIC(12, 2) DEFAULT 0,
    expected_cash_in_drawer NUMERIC(12, 2) DEFAULT 0,
    actual_cash_in_drawer NUMERIC(12, 2) DEFAULT 0,
    difference NUMERIC(12, 2) DEFAULT 0,
    status TEXT DEFAULT 'abierta',
    notes TEXT,
    closed_by TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 13. VENTAS DE MOSTRADOR (POS REFACCIONES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS counter_sales (
    id TEXT PRIMARY KEY,
    folio TEXT NOT NULL,
    date TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtotal NUMERIC(12, 2) DEFAULT 0,
    tax NUMERIC(12, 2) DEFAULT 0,
    total NUMERIC(12, 2) DEFAULT 0,
    payment_method TEXT DEFAULT 'efectivo',
    attended_by TEXT,
    discount NUMERIC(12, 2) DEFAULT 0,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 14. KARDEX / MOVIMIENTOS DE ALMACÉN
-- ============================================================================
CREATE TABLE IF NOT EXISTS inventory_movements (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    item_id TEXT,
    part_number TEXT,
    item_name TEXT NOT NULL,
    type TEXT NOT NULL,
    quantity NUMERIC(10, 2) NOT NULL,
    previous_stock NUMERIC(10, 2) DEFAULT 0,
    new_stock NUMERIC(10, 2) DEFAULT 0,
    reference TEXT,
    cost NUMERIC(12, 2),
    user_name TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 15. MARCAS & GARANTÍAS B2B
-- ============================================================================
CREATE TABLE IF NOT EXISTS brand_warranties (
    id TEXT PRIMARY KEY,
    brand TEXT NOT NULL,
    external_brand_folio TEXT NOT NULL,
    order_id TEXT,
    client_name TEXT NOT NULL,
    client_phone TEXT,
    motorcycle_model TEXT,
    vin TEXT,
    claim_date TEXT,
    issue_description TEXT,
    evidence_photos JSONB DEFAULT '[]'::jsonb,
    parts_requested JSONB DEFAULT '[]'::jsonb,
    labor_amount_to_recover NUMERIC(12, 2) DEFAULT 0,
    parts_amount_to_recover NUMERIC(12, 2) DEFAULT 0,
    total_to_recover NUMERIC(12, 2) DEFAULT 0,
    payer_responsible TEXT DEFAULT 'marca',
    brand_response_status TEXT DEFAULT 'en_revision',
    payment_status TEXT DEFAULT 'pendiente',
    brand_invoice_number TEXT,
    brand_paid_date TEXT,
    notes TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 16. QUEJAS Y SATISFACCIÓN DEL CLIENTE
-- ============================================================================
CREATE TABLE IF NOT EXISTS customer_complaints (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    customer_id TEXT,
    customer_name TEXT NOT NULL,
    customer_phone TEXT,
    order_id TEXT,
    type TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT DEFAULT 'abierta',
    resolution_notes TEXT,
    resolved_at TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 17. CONTROL DE MARCAS (VENTO, DINAMO, MB, BDS, VELOCI, CARABELA)
-- ============================================================================
CREATE TABLE IF NOT EXISTS brand_control_records (
    id TEXT PRIMARY KEY,
    brand TEXT NOT NULL CHECK (brand IN ('vento', 'dinamo', 'mb', 'bds', 'veloci', 'carabela')),
    vin_or_chassis TEXT,
    modelo TEXT,
    fecha TEXT,
    facturado TEXT,
    cobrado_pagado TEXT,
    record_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 18. NOTIFICACIONES EN TIEMPO REAL ENTRE ROLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    target_role TEXT NOT NULL CHECK (target_role IN ('admin', 'reception', 'mechanic', 'warehouse', 'brand_control', 'client')),
    target_user_id TEXT,
    sender_role TEXT NOT NULL DEFAULT 'system',
    sender_name TEXT NOT NULL DEFAULT 'Sistema QROMOTOS',
    category TEXT NOT NULL DEFAULT 'sistema',
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'alta', 'urgente')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    target_module TEXT,
    reference_id TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE notifications REPLICA IDENTITY FULL;

-- ============================================================================
-- 19. BASE HISTÓRICA DE CLIENTES Y VISITAS POR SUCURSAL (EXCEL LA LUZ / CONSTITUYENTES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS customer_visit_records (
    id TEXT PRIMARY KEY,
    branch TEXT NOT NULL DEFAULT 'LA LUZ',
    customer_name TEXT NOT NULL DEFAULT '',
    phone TEXT DEFAULT '',
    brand TEXT DEFAULT '',
    model TEXT DEFAULT '',
    kms TEXT DEFAULT '',
    visit_date TEXT DEFAULT '',
    folio TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    customer_id TEXT,
    motorcycle_id TEXT,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- ÍNDICES DE RENDIMIENTO
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_inventory_clave ON inventory(clave);
CREATE INDEX IF NOT EXISTS idx_inventory_categoria ON inventory(categoria);
CREATE INDEX IF NOT EXISTS idx_inventory_existencias ON inventory(existencias);
CREATE INDEX IF NOT EXISTS idx_orders_status ON service_orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON service_orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_brand_control_brand ON brand_control_records(brand);
CREATE INDEX IF NOT EXISTS idx_brand_control_vin ON brand_control_records(vin_or_chassis);
CREATE INDEX IF NOT EXISTS idx_notifications_role_created ON notifications(target_role, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(target_user_id);
CREATE INDEX IF NOT EXISTS idx_customer_visits_branch ON customer_visit_records(branch);
CREATE INDEX IF NOT EXISTS idx_customer_visits_phone ON customer_visit_records(phone);
CREATE INDEX IF NOT EXISTS idx_customer_visits_folio ON customer_visit_records(folio);
CREATE INDEX IF NOT EXISTS idx_customer_visits_brand ON customer_visit_records(brand);

-- ============================================================================
-- TRIGGER AUTOMÁTICO DE UPDATED_AT PARA INVENTARIO
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_inventory_updated_at ON inventory;
CREATE TRIGGER trg_inventory_updated_at
BEFORE UPDATE ON inventory
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON service_orders;
CREATE TRIGGER trg_orders_updated_at
BEFORE UPDATE ON service_orders
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- SEGURIDAD ROW LEVEL SECURITY (RLS) PARA ACCESO CON PUBLISHABLE KEY
-- ============================================================================
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'workshop_settings', 'staff', 'customers', 'motorcycles', 'customer_visit_records',
        'inventory', 'service_orders', 'profeco_contracts', 'expenses', 'suppliers',
        'supplier_invoices', 'payroll_records', 'cash_cuts', 'counter_sales',
        'inventory_movements', 'brand_warranties', 'customer_complaints',
        'brand_control_records', 'notifications'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS "allow_app_access_%s" ON %I;', tbl, tbl);
        EXECUTE format('CREATE POLICY "allow_app_access_%s" ON %I FOR ALL USING (true) WITH CHECK (true);', tbl, tbl);
    END LOOP;
END $$;

-- ============================================================================
-- HABILITAR SUPABASE REALTIME EN TABLAS OPERATIVAS (IDEMPOTENTE)
-- ============================================================================
DO $$
DECLARE
    tbl TEXT;
    rt_tables TEXT[] := ARRAY[
        'workshop_settings', 'staff', 'customers', 'motorcycles', 'customer_visit_records',
        'inventory', 'service_orders', 'profeco_contracts', 'expenses', 'suppliers',
        'supplier_invoices', 'payroll_records', 'cash_cuts', 'counter_sales',
        'inventory_movements', 'brand_warranties', 'customer_complaints',
        'brand_control_records', 'notifications'
    ];
BEGIN
    FOREACH tbl IN ARRAY rt_tables LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
        EXCEPTION
            WHEN duplicate_object THEN NULL;
            WHEN undefined_object THEN NULL;
        END;
    END LOOP;
END $$;

-- ============================================================================
-- FUNCIONES RPC SEGURAS DE AUTENTICACIÓN, PERFIL Y GESTIÓN DE USUARIOS
-- (Ejecutan hashing bcrypt en servidor PostgreSQL; nunca exponen password_hash)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.authenticate_user(
    p_username TEXT,
    p_password TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_clean_user TEXT := LOWER(TRIM(COALESCE(p_username, '')));
    v_cred staff_auth_credentials%ROWTYPE;
    v_staff staff%ROWTYPE;
    v_token TEXT;
BEGIN
    IF v_clean_user = '' OR COALESCE(p_password, '') = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Ingresa tu usuario y contraseña.');
    END IF;

    SELECT * INTO v_cred
    FROM staff_auth_credentials
    WHERE LOWER(username) = v_clean_user
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Usuario o contraseña incorrectos.');
    END IF;

    SELECT * INTO v_staff
    FROM staff
    WHERE id = v_cred.staff_id
    LIMIT 1;

    IF NOT FOUND OR COALESCE(v_staff.active, FALSE) = FALSE THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Esta cuenta se encuentra desactivada. Contacta al administrador.');
    END IF;

    IF crypt(p_password, v_cred.password_hash) <> v_cred.password_hash THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Usuario o contraseña incorrectos.');
    END IF;

    DELETE FROM staff_sessions WHERE expires_at < NOW();

    v_token := encode(gen_random_bytes(32), 'hex');
    INSERT INTO staff_sessions (token, staff_id, role, expires_at)
    VALUES (v_token, v_staff.id, v_staff.role, NOW() + INTERVAL '24 hours');

    UPDATE staff SET last_login_at = NOW() WHERE id = v_staff.id;

    RETURN jsonb_build_object(
        'ok', true,
        'token', v_token,
        'user', jsonb_build_object(
            'id', v_staff.id,
            'fullName', v_staff.full_name,
            'username', v_staff.username,
            'role', v_staff.role,
            'phone', COALESCE(v_staff.phone, ''),
            'email', COALESCE(v_staff.email, ''),
            'active', v_staff.active,
            'hasCredentials', true,
            'commissionPercentage', COALESCE(v_staff.commission_percentage, 0),
            'specialty', COALESCE(v_staff.specialty, ''),
            'jobsCompleted', COALESCE(v_staff.jobs_completed, 0),
            'baseSalary', COALESCE(v_staff.base_salary, 0),
            'nssIMSS', COALESCE(v_staff.nss_imss, ''),
            'payrollFrequency', COALESCE(v_staff.payroll_frequency, 'quincenal'),
            'bankAccount', COALESCE(v_staff.bank_account, ''),
            'curp', COALESCE(v_staff.curp, ''),
            'lastLoginAt', NOW()
        )
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_session(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_session staff_sessions%ROWTYPE;
    v_staff staff%ROWTYPE;
BEGIN
    IF COALESCE(TRIM(p_token), '') = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Sesión no válida.');
    END IF;

    SELECT * INTO v_session
    FROM staff_sessions
    WHERE token = p_token AND expires_at > NOW()
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'La sesión expiró. Inicia sesión nuevamente.');
    END IF;

    SELECT * INTO v_staff FROM staff WHERE id = v_session.staff_id AND active = TRUE LIMIT 1;
    IF NOT FOUND THEN
        DELETE FROM staff_sessions WHERE token = p_token;
        RETURN jsonb_build_object('ok', false, 'error', 'Cuenta inactiva.');
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'user', jsonb_build_object(
            'id', v_staff.id,
            'fullName', v_staff.full_name,
            'username', v_staff.username,
            'role', v_staff.role,
            'phone', COALESCE(v_staff.phone, ''),
            'email', COALESCE(v_staff.email, ''),
            'active', v_staff.active,
            'hasCredentials', true,
            'commissionPercentage', COALESCE(v_staff.commission_percentage, 0),
            'specialty', COALESCE(v_staff.specialty, ''),
            'jobsCompleted', COALESCE(v_staff.jobs_completed, 0),
            'baseSalary', COALESCE(v_staff.base_salary, 0),
            'nssIMSS', COALESCE(v_staff.nss_imss, ''),
            'payrollFrequency', COALESCE(v_staff.payroll_frequency, 'quincenal'),
            'bankAccount', COALESCE(v_staff.bank_account, ''),
            'curp', COALESCE(v_staff.curp, ''),
            'lastLoginAt', v_staff.last_login_at
        )
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.logout_session(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    DELETE FROM staff_sessions WHERE token = p_token;
    RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_user_account(
    p_token TEXT,
    p_staff_id TEXT,
    p_full_name TEXT,
    p_username TEXT,
    p_password TEXT DEFAULT NULL,
    p_role TEXT DEFAULT 'mechanic',
    p_phone TEXT DEFAULT '',
    p_email TEXT DEFAULT '',
    p_specialty TEXT DEFAULT '',
    p_commission NUMERIC DEFAULT 0,
    p_base_salary NUMERIC DEFAULT 0,
    p_payroll_frequency TEXT DEFAULT 'quincenal',
    p_nss_imss TEXT DEFAULT '',
    p_curp TEXT DEFAULT '',
    p_bank_account TEXT DEFAULT '',
    p_active BOOLEAN DEFAULT TRUE
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_caller staff%ROWTYPE;
    v_clean_user TEXT := LOWER(TRIM(COALESCE(p_username, '')));
    v_target_id TEXT := COALESCE(NULLIF(TRIM(p_staff_id), ''), 'staff-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT);
    v_existing_owner TEXT;
    v_has_existing_cred BOOLEAN;
BEGIN
    SELECT s.* INTO v_caller
    FROM staff_sessions sess
    JOIN staff s ON s.id = sess.staff_id
    WHERE sess.token = p_token AND sess.expires_at > NOW() AND s.active = TRUE
    LIMIT 1;

    IF NOT FOUND OR v_caller.role <> 'admin' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Solo un administrador autenticado puede crear o modificar credenciales.');
    END IF;

    IF p_role NOT IN ('admin', 'reception', 'brand_control', 'mechanic', 'warehouse', 'client') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Rol asignado no válido.');
    END IF;

    IF TRIM(COALESCE(p_full_name, '')) = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'El nombre completo es obligatorio.');
    END IF;

    IF v_clean_user <> '' THEN
        IF v_clean_user !~ '^[a-z0-9._-]{3,32}$' THEN
            RETURN jsonb_build_object('ok', false, 'error', 'El usuario debe tener entre 3 y 32 caracteres (letras, números, punto, guion o guion bajo).');
        END IF;

        SELECT id INTO v_existing_owner
        FROM staff
        WHERE LOWER(username) = v_clean_user AND id <> v_target_id
        LIMIT 1;

        IF FOUND THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Ese nombre de usuario ya está registrado en otra cuenta.');
        END IF;
    END IF;

    INSERT INTO staff (
        id, full_name, username, role, phone, email, active,
        commission_percentage, specialty, base_salary, payroll_frequency,
        nss_imss, curp, bank_account, is_sample
    ) VALUES (
        v_target_id, TRIM(p_full_name), NULLIF(v_clean_user, ''), p_role,
        COALESCE(p_phone, ''), COALESCE(p_email, ''), COALESCE(p_active, TRUE),
        COALESCE(p_commission, 0), COALESCE(p_specialty, ''), COALESCE(p_base_salary, 0),
        COALESCE(NULLIF(p_payroll_frequency, ''), 'quincenal'),
        COALESCE(p_nss_imss, ''), COALESCE(p_curp, ''), COALESCE(p_bank_account, ''), FALSE
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        username = COALESCE(EXCLUDED.username, staff.username),
        role = EXCLUDED.role,
        phone = EXCLUDED.phone,
        email = EXCLUDED.email,
        active = EXCLUDED.active,
        commission_percentage = EXCLUDED.commission_percentage,
        specialty = EXCLUDED.specialty,
        base_salary = EXCLUDED.base_salary,
        payroll_frequency = EXCLUDED.payroll_frequency,
        nss_imss = EXCLUDED.nss_imss,
        curp = EXCLUDED.curp,
        bank_account = EXCLUDED.bank_account,
        is_sample = FALSE;

    SELECT EXISTS(SELECT 1 FROM staff_auth_credentials WHERE staff_id = v_target_id) INTO v_has_existing_cred;

    IF COALESCE(p_password, '') <> '' THEN
        IF LENGTH(p_password) < 8 THEN
            RETURN jsonb_build_object('ok', false, 'error', 'La contraseña segura debe tener al menos 8 caracteres.');
        END IF;
        IF v_clean_user = '' THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Debes indicar un nombre de usuario para asignar contraseña.');
        END IF;

        INSERT INTO staff_auth_credentials (staff_id, username, password_hash, must_change_password, updated_at)
        VALUES (v_target_id, v_clean_user, crypt(p_password, gen_salt('bf', 10)), FALSE, NOW())
        ON CONFLICT (staff_id) DO UPDATE SET
            username = EXCLUDED.username,
            password_hash = EXCLUDED.password_hash,
            updated_at = NOW();
    ELSIF v_has_existing_cred AND v_clean_user <> '' THEN
        UPDATE staff_auth_credentials
        SET username = v_clean_user, updated_at = NOW()
        WHERE staff_id = v_target_id;
    END IF;

    IF COALESCE(p_active, TRUE) = FALSE THEN
        DELETE FROM staff_sessions WHERE staff_id = v_target_id;
    END IF;

    RETURN jsonb_build_object('ok', true, 'staffId', v_target_id, 'username', NULLIF(v_clean_user, ''));
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_user_account(
    p_token TEXT,
    p_staff_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_caller staff%ROWTYPE;
BEGIN
    SELECT s.* INTO v_caller
    FROM staff_sessions sess
    JOIN staff s ON s.id = sess.staff_id
    WHERE sess.token = p_token AND sess.expires_at > NOW() AND s.active = TRUE
    LIMIT 1;

    IF NOT FOUND OR v_caller.role <> 'admin' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Solo un administrador puede eliminar usuarios.');
    END IF;

    IF v_caller.id = p_staff_id THEN
        RETURN jsonb_build_object('ok', false, 'error', 'No puedes eliminar tu propia cuenta activa.');
    END IF;

    DELETE FROM staff WHERE id = p_staff_id;
    RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_own_profile(
    p_token TEXT,
    p_full_name TEXT,
    p_phone TEXT,
    p_email TEXT,
    p_specialty TEXT,
    p_current_password TEXT DEFAULT NULL,
    p_new_password TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_staff staff%ROWTYPE;
    v_cred staff_auth_credentials%ROWTYPE;
BEGIN
    SELECT s.* INTO v_staff
    FROM staff_sessions sess
    JOIN staff s ON s.id = sess.staff_id
    WHERE sess.token = p_token AND sess.expires_at > NOW() AND s.active = TRUE
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Sesión expirada. Inicia sesión nuevamente.');
    END IF;

    IF TRIM(COALESCE(p_full_name, '')) = '' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'El nombre completo es obligatorio.');
    END IF;

    IF COALESCE(p_new_password, '') <> '' THEN
        IF LENGTH(p_new_password) < 8 THEN
            RETURN jsonb_build_object('ok', false, 'error', 'La nueva contraseña debe tener al menos 8 caracteres.');
        END IF;

        SELECT * INTO v_cred FROM staff_auth_credentials WHERE staff_id = v_staff.id LIMIT 1;
        IF NOT FOUND OR crypt(COALESCE(p_current_password, ''), v_cred.password_hash) <> v_cred.password_hash THEN
            RETURN jsonb_build_object('ok', false, 'error', 'La contraseña actual es incorrecta.');
        END IF;

        UPDATE staff_auth_credentials
        SET password_hash = crypt(p_new_password, gen_salt('bf', 10)),
            must_change_password = FALSE,
            updated_at = NOW()
        WHERE staff_id = v_staff.id;
    END IF;

    UPDATE staff
    SET full_name = TRIM(p_full_name),
        phone = COALESCE(TRIM(p_phone), ''),
        email = COALESCE(TRIM(p_email), ''),
        specialty = COALESCE(TRIM(p_specialty), '')
    WHERE id = v_staff.id
    RETURNING * INTO v_staff;

    RETURN jsonb_build_object(
        'ok', true,
        'user', jsonb_build_object(
            'id', v_staff.id,
            'fullName', v_staff.full_name,
            'username', v_staff.username,
            'role', v_staff.role,
            'phone', COALESCE(v_staff.phone, ''),
            'email', COALESCE(v_staff.email, ''),
            'active', v_staff.active,
            'hasCredentials', true,
            'commissionPercentage', COALESCE(v_staff.commission_percentage, 0),
            'specialty', COALESCE(v_staff.specialty, ''),
            'jobsCompleted', COALESCE(v_staff.jobs_completed, 0),
            'baseSalary', COALESCE(v_staff.base_salary, 0),
            'nssIMSS', COALESCE(v_staff.nss_imss, ''),
            'payrollFrequency', COALESCE(v_staff.payroll_frequency, 'quincenal'),
            'bankAccount', COALESCE(v_staff.bank_account, ''),
            'curp', COALESCE(v_staff.curp, ''),
            'lastLoginAt', v_staff.last_login_at
        )
    );
END;
$$;

-- ============================================================================
-- FUNCIONES RPC AISLADAS PARA PORTAL CLIENTE (CERO EXPOSICIÓN DE OTROS DATOS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.client_lookup_order(
    p_token TEXT,
    p_query TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_caller staff%ROWTYPE;
    v_raw TEXT := TRIM(COALESCE(p_query, ''));
    v_norm TEXT := REGEXP_REPLACE(LOWER(v_raw), '[^a-z0-9]', '', 'g');
    v_digits TEXT := REGEXP_REPLACE(v_raw, '[^0-9]', '', 'g');
    v_order service_orders%ROWTYPE;
    v_history JSONB := '[]'::jsonb;
    v_complaints JSONB := '[]'::jsonb;
    v_workshop JSONB := '{}'::jsonb;
BEGIN
    SELECT s.* INTO v_caller
    FROM staff_sessions sess
    JOIN staff s ON s.id = sess.staff_id
    WHERE sess.token = p_token AND sess.expires_at > NOW() AND s.active = TRUE
    LIMIT 1;

    IF NOT FOUND OR v_caller.role NOT IN ('client', 'admin') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Sesión inválida o sin permiso para el Portal Cliente.');
    END IF;

    SELECT jsonb_build_object(
        'workshopName', ws.workshop_name,
        'address', COALESCE(ws.address, ''),
        'phone', COALESCE(ws.phone, ''),
        'whatsapp', COALESCE(ws.whatsapp, ''),
        'email', COALESCE(ws.email, ''),
        'logoUrl', COALESCE(ws.logo_url, ''),
        'currencySymbol', COALESCE(ws.currency_symbol, '$'),
        'taxPercentage', COALESCE(ws.tax_percentage, 16),
        'warrantyPolicy', COALESCE(ws.warranty_policy, ''),
        'profecoRegistrationNumber', COALESCE(ws.profeco_registration_number, '5126-2025'),
        'profecoScheduleAttention', COALESCE(ws.profeco_schedule_attention, '')
    ) INTO v_workshop
    FROM workshop_settings ws
    WHERE ws.id = 'default'
    LIMIT 1;

    IF LENGTH(v_norm) < 3 THEN
        RETURN jsonb_build_object(
            'ok', false,
            'error', 'Ingresa un folio completo (ej. OS-1001), placa exacta, VIN o teléfono a 10 dígitos.'
        );
    END IF;

    SELECT * INTO v_order
    FROM service_orders so
    WHERE
        LOWER(so.id) = LOWER(v_raw)
        OR LOWER('os-' || so.order_number::TEXT) = LOWER(v_raw)
        OR (v_digits <> '' AND LOWER(v_raw) ~ '^(os-?)?[0-9]+$' AND so.order_number::TEXT = v_digits)
        OR (
            COALESCE(so.motorcycle_info->>'plate', '') <> ''
            AND REGEXP_REPLACE(LOWER(so.motorcycle_info->>'plate'), '[^a-z0-9]', '', 'g') = v_norm
        )
        OR (
            LENGTH(v_norm) >= 6
            AND COALESCE(so.motorcycle_info->>'vin', '') <> ''
            AND REGEXP_REPLACE(LOWER(so.motorcycle_info->>'vin'), '[^a-z0-9]', '', 'g') = v_norm
        )
        OR (
            LENGTH(v_digits) >= 10
            AND LENGTH(REGEXP_REPLACE(COALESCE(so.customer_phone, ''), '[^0-9]', '', 'g')) >= 10
            AND RIGHT(REGEXP_REPLACE(COALESCE(so.customer_phone, ''), '[^0-9]', '', 'g'), 10) = RIGHT(v_digits, 10)
        )
    ORDER BY so.order_number DESC, so.created_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'ok', true,
            'found', false,
            'order', NULL,
            'history', '[]'::jsonb,
            'complaints', '[]'::jsonb,
            'workshop', COALESCE(v_workshop, '{}'::jsonb)
        );
    END IF;

    SELECT COALESCE(jsonb_agg(to_jsonb(h) ORDER BY h.order_number DESC), '[]'::jsonb)
    INTO v_history
    FROM service_orders h
    WHERE
        (COALESCE(v_order.motorcycle_id, '') <> '' AND h.motorcycle_id = v_order.motorcycle_id)
        OR (
            COALESCE(v_order.motorcycle_info->>'plate', '') <> ''
            AND REGEXP_REPLACE(LOWER(COALESCE(h.motorcycle_info->>'plate', '')), '[^a-z0-9]', '', 'g')
              = REGEXP_REPLACE(LOWER(COALESCE(v_order.motorcycle_info->>'plate', '')), '[^a-z0-9]', '', 'g')
        )
        OR h.id = v_order.id;

    SELECT COALESCE(jsonb_agg(to_jsonb(c) ORDER BY c.date DESC), '[]'::jsonb)
    INTO v_complaints
    FROM customer_complaints c
    WHERE c.order_id = v_order.id;

    RETURN jsonb_build_object(
        'ok', true,
        'found', true,
        'order', to_jsonb(v_order),
        'history', v_history,
        'complaints', v_complaints,
        'workshop', COALESCE(v_workshop, '{}'::jsonb)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.client_order_action(
    p_token TEXT,
    p_order_id TEXT,
    p_action TEXT,
    p_payload JSONB DEFAULT '{}'::jsonb
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_caller staff%ROWTYPE;
    v_order service_orders%ROWTYPE;
    v_tax_rate NUMERIC := 16;
    v_items JSONB;
    v_findings JSONB;
    v_subtotal NUMERIC := 0;
    v_tax NUMERIC := 0;
    v_total NUMERIC := 0;
    v_item_id TEXT;
    v_finding_id TEXT;
    v_finding JSONB;
    v_stars INT;
    v_comment TEXT;
    v_cmp_id TEXT;
    v_cmp customer_complaints%ROWTYPE;
BEGIN
    SELECT s.* INTO v_caller
    FROM staff_sessions sess
    JOIN staff s ON s.id = sess.staff_id
    WHERE sess.token = p_token AND sess.expires_at > NOW() AND s.active = TRUE
    LIMIT 1;

    IF NOT FOUND OR v_caller.role NOT IN ('client', 'admin') THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Sesión inválida o sin permiso.');
    END IF;

    SELECT * INTO v_order FROM service_orders WHERE id = p_order_id LIMIT 1;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Orden de servicio no encontrada.');
    END IF;

    SELECT COALESCE(tax_percentage, 16) INTO v_tax_rate FROM workshop_settings WHERE id = 'default' LIMIT 1;

    IF p_action = 'toggle_item_approval' THEN
        v_item_id := COALESCE(p_payload->>'itemId', '');
        SELECT COALESCE(
            jsonb_agg(
                CASE
                    WHEN elem->>'id' = v_item_id THEN
                        jsonb_set(elem, '{approvedByClient}', to_jsonb(NOT COALESCE((elem->>'approvedByClient')::BOOLEAN, FALSE)), true)
                    ELSE elem
                END
            ),
            '[]'::jsonb
        ) INTO v_items
        FROM jsonb_array_elements(COALESCE(v_order.items, '[]'::jsonb)) elem;

        SELECT COALESCE(SUM(CASE WHEN COALESCE((elem->>'approvedByClient')::BOOLEAN, FALSE) THEN COALESCE((elem->>'totalPrice')::NUMERIC, 0) ELSE 0 END), 0)
        INTO v_subtotal
        FROM jsonb_array_elements(v_items) elem;

        v_tax := ROUND((v_subtotal * v_tax_rate) / 100.0, 2);
        v_total := v_subtotal + v_tax;

        UPDATE service_orders
        SET items = v_items, subtotal = v_subtotal, tax = v_tax, total = v_total, updated_at = NOW()
        WHERE id = v_order.id
        RETURNING * INTO v_order;

        INSERT INTO notifications (
            id, target_role, sender_role, sender_name, category, priority,
            title, message, target_module, reference_id, is_read, is_sample
        ) VALUES (
            'ntf-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT || '-rec',
            'reception', 'client', v_order.customer_name, 'aprobacion_cliente', 'alta',
            'Cliente actualizó aprobación de cotización',
            v_order.customer_name || ' actualizó los conceptos aprobados de la orden OS-' || COALESCE(v_order.order_number::TEXT, v_order.id) || ' (Total: $' || v_total::TEXT || ').',
            'kanban', v_order.id, FALSE, FALSE
        );

        IF COALESCE(v_order.assigned_mechanic_id, '') <> '' THEN
            INSERT INTO notifications (
                id, target_role, target_user_id, sender_role, sender_name, category, priority,
                title, message, target_module, reference_id, is_read, is_sample
            ) VALUES (
                'ntf-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT || '-mec',
                'mechanic', v_order.assigned_mechanic_id, 'client', v_order.customer_name, 'aprobacion_cliente', 'alta',
                'Actualización de aprobación del cliente',
                v_order.customer_name || ' actualizó conceptos de la orden OS-' || COALESCE(v_order.order_number::TEXT, v_order.id) || '.',
                'my_jobs', v_order.id, FALSE, FALSE
            );
        END IF;

        RETURN jsonb_build_object('ok', true, 'order', to_jsonb(v_order));

    ELSIF p_action = 'approve_finding' THEN
        v_finding_id := COALESCE(p_payload->>'findingId', '');
        SELECT elem INTO v_finding
        FROM jsonb_array_elements(COALESCE(v_order.additional_findings, '[]'::jsonb)) elem
        WHERE elem->>'id' = v_finding_id
        LIMIT 1;

        IF v_finding IS NULL THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Hallazgo adicional no encontrado.');
        END IF;

        SELECT COALESCE(
            jsonb_agg(
                CASE
                    WHEN elem->>'id' = v_finding_id THEN
                        elem || jsonb_build_object('approvedByClient', true, 'approvedAt', NOW())
                    ELSE elem
                END
            ),
            '[]'::jsonb
        ) INTO v_findings
        FROM jsonb_array_elements(COALESCE(v_order.additional_findings, '[]'::jsonb)) elem;

        v_items := COALESCE(v_order.items, '[]'::jsonb);
        IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_items) e WHERE e->>'id' = 'finding-item-' || v_finding_id) THEN
            v_items := v_items || jsonb_build_array(
                jsonb_build_object(
                    'id', 'finding-item-' || v_finding_id,
                    'description', 'Adicional aprobado: ' || COALESCE(v_finding->>'description', 'Reparación adicional'),
                    'type', 'mano_de_obra',
                    'quantity', 1,
                    'unitPrice', COALESCE((v_finding->>'estimatedCost')::NUMERIC, 0),
                    'totalPrice', COALESCE((v_finding->>'estimatedCost')::NUMERIC, 0),
                    'approvedByClient', true
                )
            );
        END IF;

        SELECT COALESCE(SUM(CASE WHEN COALESCE((elem->>'approvedByClient')::BOOLEAN, FALSE) THEN COALESCE((elem->>'totalPrice')::NUMERIC, 0) ELSE 0 END), 0)
        INTO v_subtotal
        FROM jsonb_array_elements(v_items) elem;

        v_tax := ROUND((v_subtotal * v_tax_rate) / 100.0, 2);
        v_total := v_subtotal + v_tax;

        UPDATE service_orders
        SET additional_findings = v_findings, items = v_items, subtotal = v_subtotal, tax = v_tax, total = v_total, updated_at = NOW()
        WHERE id = v_order.id
        RETURNING * INTO v_order;

        INSERT INTO notifications (
            id, target_role, sender_role, sender_name, category, priority,
            title, message, target_module, reference_id, is_read, is_sample
        ) VALUES (
            'ntf-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT || '-frec',
            'reception', 'client', v_order.customer_name, 'aprobacion_cliente', 'alta',
            'Trabajo adicional aprobado por el cliente',
            v_order.customer_name || ' autorizó "' || COALESCE(v_finding->>'description', 'Adicional') || '" en OS-' || COALESCE(v_order.order_number::TEXT, v_order.id) || '.',
            'kanban', v_order.id, FALSE, FALSE
        );

        IF COALESCE(v_order.assigned_mechanic_id, '') <> '' THEN
            INSERT INTO notifications (
                id, target_role, target_user_id, sender_role, sender_name, category, priority,
                title, message, target_module, reference_id, is_read, is_sample
            ) VALUES (
                'ntf-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT || '-fmec',
                'mechanic', v_order.assigned_mechanic_id, 'client', v_order.customer_name, 'aprobacion_cliente', 'alta',
                'Adicional autorizado: puedes proceder',
                v_order.customer_name || ' aprobó "' || COALESCE(v_finding->>'description', 'Adicional') || '" en OS-' || COALESCE(v_order.order_number::TEXT, v_order.id) || '.',
                'findings', v_order.id, FALSE, FALSE
            );
        END IF;

        RETURN jsonb_build_object('ok', true, 'order', to_jsonb(v_order));

    ELSIF p_action = 'submit_rating' THEN
        v_stars := GREATEST(1, LEAST(5, COALESCE((p_payload->>'stars')::INT, 5)));
        v_comment := COALESCE(TRIM(p_payload->>'comment'), '');

        UPDATE service_orders
        SET satisfaction_rating = jsonb_build_object(
                'stars', v_stars,
                'comment', NULLIF(v_comment, ''),
                'ratedAt', NOW()
            ),
            updated_at = NOW()
        WHERE id = v_order.id
        RETURNING * INTO v_order;

        IF v_stars <= 3 THEN
            INSERT INTO notifications (
                id, target_role, sender_role, sender_name, category, priority,
                title, message, target_module, reference_id, is_read, is_sample
            ) VALUES (
                'ntf-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT || '-rat',
                'admin', 'client', v_order.customer_name, 'queja_cliente', 'urgente',
                'Calificación baja recibida (' || v_stars::TEXT || '/5 ★)',
                v_order.customer_name || ' calificó OS-' || COALESCE(v_order.order_number::TEXT, v_order.id) || ' con ' || v_stars::TEXT || ' estrellas. ' || COALESCE(v_comment, ''),
                'complaints', v_order.id, FALSE, FALSE
            );
        END IF;

        RETURN jsonb_build_object('ok', true, 'order', to_jsonb(v_order));

    ELSIF p_action = 'submit_complaint' THEN
        IF TRIM(COALESCE(p_payload->>'description', '')) = '' THEN
            RETURN jsonb_build_object('ok', false, 'error', 'Describe el motivo de tu comentario o queja.');
        END IF;

        v_cmp_id := 'cmp-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT;
        INSERT INTO customer_complaints (
            id, date, customer_id, customer_name, customer_phone,
            order_id, type, description, status, is_sample
        ) VALUES (
            v_cmp_id,
            TO_CHAR(NOW(), 'YYYY-MM-DD'),
            v_order.customer_id,
            v_order.customer_name,
            v_order.customer_phone,
            v_order.id,
            COALESCE(NULLIF(p_payload->>'type', ''), 'atencion'),
            TRIM(p_payload->>'description'),
            'abierta',
            FALSE
        )
        RETURNING * INTO v_cmp;

        INSERT INTO notifications (
            id, target_role, sender_role, sender_name, category, priority,
            title, message, target_module, reference_id, is_read, is_sample
        ) VALUES (
            'ntf-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT || '-cadm',
            'admin', 'client', v_order.customer_name, 'queja_cliente', 'urgente',
            'Nueva queja / reporte desde Portal Cliente',
            v_order.customer_name || ' reportó en OS-' || COALESCE(v_order.order_number::TEXT, v_order.id) || ': ' || LEFT(TRIM(p_payload->>'description'), 140),
            'complaints', v_cmp_id, FALSE, FALSE
        ),
        (
            'ntf-' || (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT::TEXT || '-crec',
            'reception', 'client', v_order.customer_name, 'queja_cliente', 'urgente',
            'Nueva queja / reporte de cliente',
            v_order.customer_name || ' reportó en OS-' || COALESCE(v_order.order_number::TEXT, v_order.id) || ': ' || LEFT(TRIM(p_payload->>'description'), 140),
            'complaints', v_cmp_id, FALSE, FALSE
        );

        RETURN jsonb_build_object('ok', true, 'complaint', to_jsonb(v_cmp));
    END IF;

    RETURN jsonb_build_object('ok', false, 'error', 'Acción no soportada.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.authenticate_user(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_session(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.logout_session(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_user_account(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user_account(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_own_profile(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.client_lookup_order(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.client_order_action(TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

-- ============================================================================
-- CUENTAS PERMANENTES DE ADMINISTRADOR (is_sample = FALSE — NUNCA SE BORRAN)
-- Contraseñas almacenadas exclusivamente en hash bcrypt ($2a$10$)
-- ============================================================================
INSERT INTO staff (id, full_name, username, role, phone, email, active, commission_percentage, specialty, jobs_completed, base_salary, payroll_frequency, is_sample) VALUES
('admin-haroldo90', 'Haroldo (Administrador)', 'haroldo90', 'admin', '+52 442 224 9069', 'qromotos@gmail.com', TRUE, 0, 'Dirección General & Administración Total', 0, 0, 'quincenal', FALSE),
('admin-1', 'Administrador 1', 'admin_1', 'admin', '+52 442 224 9069', 'qromotos@gmail.com', TRUE, 0, 'Administración de Taller', 0, 0, 'quincenal', FALSE)
ON CONFLICT (id) DO UPDATE SET
    username = EXCLUDED.username,
    role = 'admin',
    active = TRUE,
    is_sample = FALSE;

INSERT INTO staff_auth_credentials (staff_id, username, password_hash, must_change_password) VALUES
('admin-haroldo90', 'haroldo90', '$2a$10$3KP7u5CJn4HF1zpivL.ZBu1w6.xzwA4L1N1PHMoXyr4hcrW.gsQwi', FALSE),
('admin-1', 'admin_1', '$2a$10$uVzNuuwtU6irOd.ezAmhNeQ2p4zQen5RPUsntbSjJfRngPOz4RFL2', FALSE)
ON CONFLICT (staff_id) DO NOTHING;

-- ============================================================================
-- DATOS DE MUESTRA INICIALES (Todos marcados con is_sample = TRUE)
-- Al presionar "Borrar Muestra" en el sistema, estos registros se eliminan
-- definitivamente de Supabase y sample_data_cleared pasa a TRUE.
-- ============================================================================

-- 1. Ajustes iniciales del taller
INSERT INTO workshop_settings (
    id, workshop_name, legal_name, tax_id, address, phone, whatsapp, email, website,
    logo_url, currency_symbol, tax_percentage, standard_labor_hour_rate, warranty_policy,
    profeco_registration_number, profeco_registration_date, profeco_representative,
    profeco_schedule_attention, profeco_default_warranty_days, profeco_default_penalty_percent,
    profeco_default_test_radius_km, profeco_default_cancellation_days, fixed_assets_value,
    role_pin_hashes, sample_data_cleared
) VALUES (
    'default', 'QROMOTOS', 'Luis Horacio Aguilar Pliego', 'AUPL650426864',
    'Matriz: Av. Const. Ote. #17 Col. San Francisquito, C.P. 76058, Qro • Sucursal: Av. de la Luz #344A, Col. Satélite, C.P. 76110, Qro.',
    '(442) 224 9069 / (442) 736 1361', '+52 442 224 9069', 'qromotos@gmail.com', 'https://qromotos.com',
    'https://appdesignproyectos.com/qromotoslogo.png', '$', 16, 450,
    'Garantía de 90 días contados a partir de la entrega de la motocicleta en mano de obra y refacciones (Registro Oficial PROFECO 5126-2025).',
    '5126-2025', '25 de septiembre de 2025', 'Luis Horacio Aguilar Pliego',
    'L - V 10:00 am a 18:00 hrs y sábados de 10:00 am a 14:00 hrs', 90, 15, 5, 5, 0, '{}'::jsonb, FALSE
) ON CONFLICT (id) DO NOTHING;

-- 2. Personal de muestra
INSERT INTO staff (id, full_name, role, phone, email, active, commission_percentage, specialty, jobs_completed, base_salary, nss_imss, payroll_frequency, bank_account, curp, is_sample) VALUES
('staff-1', 'Carlos Mendoza', 'admin', '+52 55 4192 8830', 'carlos.mendoza@crmmotos.com', TRUE, 0, 'Dirección General & Diagnóstico Avanzado', 142, 12500, '3819-84-1290-3', 'quincenal', 'BBVA: 012680015928371901', 'MEPC840512HQRNRL02', TRUE),
('staff-2', 'Valeria Ramos', 'reception', '+52 55 8392 1102', 'valeria.recepcion@crmmotos.com', TRUE, 5, 'Atención al Cliente, Cotizaciones y Garantías', 310, 7200, '5201-95-3819-1', 'quincenal', 'Banamex: 0026807019283741', 'RAMV950819MQRNLL08', TRUE),
('staff-3', 'Miguel "Micky" Torres', 'mechanic', '+52 55 7719 3320', 'miguel.mecanico@crmmotos.com', TRUE, 20, 'Motores 4T de Alta Cilindrada & Inyección Electrónica', 184, 5500, '4190-88-2819-2', 'semanal', 'Santander: 0146806059281726', 'TORM880315HQRNRL05', TRUE),
('staff-4', 'Jorge Salgado', 'mechanic', '+52 55 6281 9940', 'jorge.mecanico@crmmotos.com', TRUE, 18, 'Suspensiones Invertidas, Frenos ABS & Mantenimiento Preventivo', 139, 5200, '6192-92-4910-4', 'semanal', 'Banorte: 0726800109283716', 'SALJ920622HQRNRL09', TRUE),
('staff-5', 'Roberto Gómez', 'warehouse', '+52 55 3301 4410', 'almacen@crmmotos.com', TRUE, 0, 'Gestión de Inventarios y Logística de Refacciones', 420, 6800, '2910-91-3829-5', 'quincenal', 'BBVA: 012680029102938475', 'GOMR910110HQRNRL01', TRUE),
('staff-6', 'Lucía Paredes', 'brand_control', '+52 442 618 4409', 'marcas@crmmotos.com', TRUE, 0, 'Control de Marcas Oficiales (Vento, Dinamo, MB, BDS, Veloci, Carabela)', 95, 7000, '4420-94-5518-2', 'quincenal', 'BBVA: 012680044192837461', 'PARL940711MQRNRL04', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 3. Clientes de muestra
INSERT INTO customers (id, full_name, phone, whatsapp, email, address, tax_id, motorcycle_ids, is_sample, created_at) VALUES
('cust-1', 'Alejandro Morales Rivera', '+52 55 1234 5678', '+52 55 1234 5678', 'alejandro.morales@gmail.com', 'Calle Durango 89, Col. Roma Norte, CDMX', 'MORA880415HDF', '["moto-1"]'::jsonb, TRUE, '2026-08-10T10:00:00Z'),
('cust-2', 'Daniela Soto Garza', '+52 55 8765 4321', '+52 55 8765 4321', 'daniela.soto@hotmail.com', 'Av. Revolución 410, Benito Juárez, CDMX', 'SOGD920722MDF', '["moto-2"]'::jsonb, TRUE, '2026-09-02T11:30:00Z'),
('cust-3', 'Ricardo Herrera Cruz', '+52 55 9944 2211', '+52 55 9944 2211', 'ricardo.herrera@outlook.com', 'Eje Central 1205, Portales Norte, CDMX', '', '["moto-3"]'::jsonb, TRUE, '2026-09-18T14:15:00Z'),
('cust-4', 'Sofía Montiel Vaca', '+52 55 4433 2211', '+52 55 4433 2211', 'sofia.montiel@icloud.com', 'Calz. Tlalpan 2300, Coyoacán, CDMX', '', '["moto-4"]'::jsonb, TRUE, '2026-10-01T09:40:00Z')
ON CONFLICT (id) DO NOTHING;

-- 4. Motocicletas de muestra
INSERT INTO motorcycles (id, customer_id, brand, model, year, displacement, plate, vin, color, current_mileage, last_service_date, is_sample) VALUES
('moto-1', 'cust-1', 'Yamaha', 'MT-07 ABS', 2024, '689cc', '84K-DF-3', 'JYARN53E8PA041928', 'Cyan Storm / Negro Mate', 12450, '2026-06-15T09:00:00Z', TRUE),
('moto-2', 'cust-2', 'KTM', 'Duke 390 NG', 2023, '373cc', '62T-BC-9', 'VBKMDJ402PM819022', 'Naranja Racing / Blanco', 8900, '2026-07-20T10:00:00Z', TRUE),
('moto-3', 'cust-3', 'Honda', 'CB650R Neo Sports', 2024, '649cc', '19M-GH-5', 'JH2RC97A0PK002194', 'Rojo Grand Prix', 15200, '2026-08-05T12:00:00Z', TRUE),
('moto-4', 'cust-4', 'Bajaj', 'Pulsar NS200 FI', 2023, '199cc', '33P-XY-1', 'MD2A24FY3NCD49102', 'Negro Ébano / Gris Grafito', 21300, '2026-05-12T16:00:00Z', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 5. Inventario de muestra
INSERT INTO inventory (id, clave, descripcion, marca, categoria, modelos_compatibles, precio_costo, precio_unitario, existencias, stock_minimo, ubicacion, departamento, unidad, is_sample) VALUES
('inv-1', 'MOT-7100-10W40', 'Aceite Sintético Motul 7100 4T 10W-40 (1L)', 'Motul', 'aceites_fluidos', '["Yamaha MT-07","Honda CB650R","KTM Duke 390","Bajaj Pulsar NS200","Universal 4T"]'::jsonb, 220, 380, 24, 8, 'Estante A-1', 'Refacciones', 'PZA', TRUE),
('inv-2', 'HIF-HF204RC', 'Filtro de Aceite Hiflofiltro Racing HF204RC', 'Hiflofiltro', 'filtros', '["Yamaha MT-07","Honda CB650R","Yamaha R3","Kawasaki Ninja 400"]'::jsonb, 130, 260, 14, 6, 'Estante A-2', 'Refacciones', 'PZA', TRUE),
('inv-3', 'BRE-07YA23SA', 'Juego de Balatas Delanteras Sinterizadas SA', 'Brembo', 'frenos', '["Yamaha MT-07","Yamaha MT-09","Yamaha Tracer 700"]'::jsonb, 580, 950, 5, 4, 'Cajón F-03', 'Refacciones', 'PZA', TRUE),
('inv-4', 'NGK-LMAR9AI-8', 'Bujía Láser Iridium NGK LMAR9AI-8', 'NGK', 'electricidad', '["Yamaha MT-07","KTM Duke 390","Yamaha Ténéré 700"]'::jsonb, 180, 340, 16, 8, 'Cajón E-01', 'Refacciones', 'PZA', TRUE),
('inv-5', 'DID-525VX3-120', 'Cadena Transmisión Sellada D.I.D 525 VX3 X-Ring Gold', 'D.I.D', 'transmision', '["Honda CB650R","Yamaha MT-07","Kawasaki Z650"]'::jsonb, 1400, 2350, 3, 3, 'Estante T-01', 'Refacciones', 'PZA', TRUE),
('inv-6', 'MOT-BRAKE-5.1', 'Líquido de Frenos Sintético Motul DOT 5.1 (500ml)', 'Motul', 'aceites_fluidos', '["Universal ABS y No-ABS"]'::jsonb, 110, 220, 9, 5, 'Estante A-3', 'Refacciones', 'PZA', TRUE),
('inv-7', 'EBC-FA209-2HH', 'Pastillas Freno Doble-H Sinterizadas EBC', 'EBC Brakes', 'frenos', '["KTM Duke 390","Bajaj Dominar 400","Bajaj Pulsar NS200"]'::jsonb, 320, 590, 2, 5, 'Cajón F-01', 'Refacciones', 'PZA', TRUE),
('inv-8', 'MIC-PILOT-180', 'Neumático Trasero Michelin Road 6 (180/55 ZR17)', 'Michelin', 'neumaticos', '["Yamaha MT-07","Honda CB650R","Kawasaki Z900"]'::jsonb, 2850, 4200, 1, 2, 'Rack Neumáticos', 'Refacciones', 'PZA', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 6. Órdenes de Servicio de muestra
INSERT INTO service_orders (
    id, order_number, created_at, updated_at, customer_id, customer_name, customer_phone, customer_email,
    motorcycle_id, motorcycle_info, reason_for_visit, status, priority, assigned_mechanic_id, assigned_mechanic_name,
    check_in, items, subtotal, tax, total, deposit, payments, time_logs, total_worked_seconds, is_timer_running,
    diagnostic_notes, diagnostic_photos, quality_checklist, washed_and_cleaned, ready_notified_at,
    checkout_notes, satisfaction_rating, next_service_reminder_date, service_type, promised_delivery_date, is_sample
) VALUES
(
    'OS-1001', 1001, '2026-10-21T08:30:00Z', '2026-10-21T14:20:00Z', 'cust-1', 'Alejandro Morales Rivera', '+52 55 1234 5678', 'alejandro.morales@gmail.com',
    'moto-1', '{"brand":"Yamaha","model":"MT-07 ABS","year":2024,"displacement":"689cc","plate":"84K-DF-3","vin":"JYARN53E8PA041928","color":"Cyan Storm / Negro Mate"}'::jsonb,
    'Servicio mayor de 12,000 km + Ruido metálico al frenar con la rueda delantera', 'en_reparacion', 'alta', 'staff-3', 'Miguel "Micky" Torres',
    '{"fuelLevel":75,"mileage":12450,"damages":[{"zone":"carenado_der","type":"rayón","severity":"leve","notes":"Pequeño raspón de estacionamiento en el deflector plástico derecho."}],"accessoriesLeft":["Casco Shark Spartan GT","Llave de repuesto","Candado de disco con alarma"],"photos":[],"notes":"Cliente solicita conservar refacciones viejas para verificación."}'::jsonb,
    '[{"id":"item-1","description":"Mano de obra: Servicio Mayor de Mantenimiento (Reglaje, fluidos, bujías)","type":"mano_de_obra","quantity":1,"unitPrice":1200,"totalPrice":1200,"approvedByClient":true},{"id":"item-2","description":"Aceite Sintético Motul 7100 4T 10W-40 (3L)","type":"repuesto","inventoryItemId":"inv-1","partNumber":"MOT-7100-10W40","quantity":3,"unitPrice":380,"totalPrice":1140,"approvedByClient":true,"isDispensed":true},{"id":"item-3","description":"Filtro de Aceite Hiflofiltro Racing HF204RC","type":"repuesto","inventoryItemId":"inv-2","partNumber":"HIF-HF204RC","quantity":1,"unitPrice":260,"totalPrice":260,"approvedByClient":true,"isDispensed":true},{"id":"item-4","description":"Bujía Láser Iridium NGK LMAR9AI-8 (Par)","type":"repuesto","inventoryItemId":"inv-4","partNumber":"NGK-LMAR9AI-8","quantity":2,"unitPrice":340,"totalPrice":680,"approvedByClient":true,"isDispensed":true},{"id":"item-5","description":"Juego de Balatas Delanteras Sinterizadas Brembo","type":"repuesto","inventoryItemId":"inv-3","partNumber":"BRE-07YA23SA","quantity":2,"unitPrice":950,"totalPrice":1900,"approvedByClient":true,"isDispensed":false},{"id":"item-6","description":"Mano de obra: Cambio y purgado de líquido de frenos con Motul DOT 5.1","type":"mano_de_obra","quantity":1,"unitPrice":450,"totalPrice":450,"approvedByClient":true}]'::jsonb,
    5630, 900.8, 6530.8, 2000,
    '[{"id":"pay-1","method":"transferencia","amount":2000,"date":"2026-10-21T08:45:00Z","reference":"BBVA-9018442","invoiceNumber":"ANT-1001"}]'::jsonb,
    '[{"id":"t-1","mechanicId":"staff-3","mechanicName":"Miguel \"Micky\" Torres","startTime":"2026-10-21T09:30:00Z","endTime":"2026-10-21T12:00:00Z","secondsElapsed":9000,"notes":"Drenado de aceite, cambio de filtro y desmonte de bujías."}]'::jsonb,
    9000, FALSE,
    'Balatas delanteras completamente cristalizadas con menos de 1mm de pasta. Se requiere reemplazo urgente por seguridad.', '[]'::jsonb,
    '[{"key":"brakes","label":"Verificación de frenos delantero y trasero","checked":false},{"key":"chain","label":"Tensión y lubricación de cadena","checked":true,"verifiedBy":"Miguel Torres"},{"key":"tires","label":"Presión de llantas (33 PSI del / 36 PSI tras)","checked":true,"verifiedBy":"Miguel Torres"},{"key":"lights","label":"Luces, direccionales y claxon","checked":true,"verifiedBy":"Miguel Torres"},{"key":"fluids","label":"Niveles de refrigerante y aceite","checked":true,"verifiedBy":"Miguel Torres"},{"key":"road_test","label":"Prueba de ruta en carretera","checked":false}]'::jsonb,
    FALSE, NULL, NULL, NULL, NULL, 'particular', '2026-10-25', TRUE
),
(
    'OS-1002', 1002, '2026-10-21T09:15:00Z', '2026-10-21T11:00:00Z', 'cust-2', 'Daniela Soto Garza', '+52 55 8765 4321', 'daniela.soto@hotmail.com',
    'moto-2', '{"brand":"KTM","model":"Duke 390 NG","year":2023,"displacement":"373cc","plate":"62T-BC-9","vin":"VBKMDJ402PM819022","color":"Naranja Racing / Blanco"}'::jsonb,
    'Testigo de Check Engine encendido + Pérdida intermitente de potencia en bajas revoluciones', 'esperando_aprobacion', 'urgente', 'staff-4', 'Jorge Salgado',
    '{"fuelLevel":50,"mileage":8900,"damages":[{"zone":"manubrio","type":"rayón","severity":"leve","notes":"Contrapeso del manubrio izquierdo con desgaste."}],"accessoriesLeft":["Casco HJC RPHA 11","Soporte de celular QuadLock"],"photos":[],"notes":"La moto se apagó de repente en un semáforo ayer."}'::jsonb,
    '[{"id":"item-201","description":"Mano de obra: Diagnóstico con escáner OBD2 y limpieza ultrasónica de inyector","type":"mano_de_obra","quantity":1,"unitPrice":850,"totalPrice":850,"approvedByClient":true},{"id":"item-202","description":"Bujía Láser Iridium NGK","type":"repuesto","inventoryItemId":"inv-4","partNumber":"NGK-LMAR9AI-8","quantity":1,"unitPrice":340,"totalPrice":340,"approvedByClient":true},{"id":"item-203","description":"Pastillas Freno Doble-H Sinterizadas EBC (Recomendado por desgaste)","type":"repuesto","inventoryItemId":"inv-7","partNumber":"EBC-FA209-2HH","quantity":1,"unitPrice":590,"totalPrice":590,"approvedByClient":false},{"id":"item-204","description":"Mano de obra: Calibración de sensor TPS y cuerpo de aceleración","type":"mano_de_obra","quantity":1,"unitPrice":600,"totalPrice":600,"approvedByClient":false}]'::jsonb,
    2380, 380.8, 2760.8, 500,
    '[{"id":"pay-2","method":"efectivo","amount":500,"date":"2026-10-21T09:20:00Z","invoiceNumber":"ANT-1002"}]'::jsonb,
    '[{"id":"t-2","mechanicId":"staff-4","mechanicName":"Jorge Salgado","startTime":"2026-10-21T10:00:00Z","endTime":"2026-10-21T11:00:00Z","secondsElapsed":3600,"notes":"Escaneo realizado: Código P0122 (Bajo voltaje sensor TPS). Inyector con suciedad."}]'::jsonb,
    3600, FALSE,
    'El sensor TPS descalibrado provocaba mezcla pobre. Se requiere calibración y reemplazo preventivo de bujía sulfatada.', '[]'::jsonb,
    '[{"key":"brakes","label":"Verificación de frenos delantero y trasero","checked":false},{"key":"chain","label":"Tensión y lubricación de cadena","checked":false}]'::jsonb,
    FALSE, NULL, NULL, NULL, NULL, 'particular', '2026-10-24', TRUE
),
(
    'OS-1003', 1003, '2026-10-21T11:40:00Z', '2026-10-21T12:00:00Z', 'cust-3', 'Ricardo Herrera Cruz', '+52 55 9944 2211', 'ricardo.herrera@outlook.com',
    'moto-3', '{"brand":"Honda","model":"CB650R Neo Sports","year":2024,"displacement":"649cc","plate":"19M-GH-5","vin":"JH2RC97A0PK002194","color":"Rojo Grand Prix"}'::jsonb,
    'Cambio de kit de arrastre completo + Afinación básica', 'en_diagnostico', 'normal', 'staff-3', 'Miguel "Micky" Torres',
    '{"fuelLevel":25,"mileage":15200,"damages":[],"accessoriesLeft":["Sin accesorios"],"photos":[],"notes":"La cadena actual tiene eslabones trabados y corona con dientes afilados."}'::jsonb,
    '[{"id":"item-301","description":"Cadena Transmisión Sellada D.I.D 525 VX3 X-Ring Gold","type":"repuesto","inventoryItemId":"inv-5","partNumber":"DID-525VX3-120","quantity":1,"unitPrice":2350,"totalPrice":2350,"approvedByClient":true},{"id":"item-302","description":"Mano de obra: Instalación de kit de arrastre y torque con dinamómetro","type":"mano_de_obra","quantity":1,"unitPrice":650,"totalPrice":650,"approvedByClient":true}]'::jsonb,
    3000, 480, 3480, 1500, '[]'::jsonb, '[]'::jsonb, 1200, FALSE,
    'Se está verificando holgura de eje de piñón de ataque antes de instalar cadena nueva.', '[]'::jsonb,
    '[{"key":"brakes","label":"Verificación de frenos","checked":false},{"key":"chain","label":"Alineación láser de cadena","checked":false}]'::jsonb,
    FALSE, NULL, NULL, NULL, NULL, 'particular', '2026-10-26', TRUE
),
(
    'OS-1004', 1004, '2026-10-20T10:00:00Z', '2026-10-21T13:30:00Z', 'cust-4', 'Sofía Montiel Vaca', '+52 55 4433 2211', 'sofia.montiel@icloud.com',
    'moto-4', '{"brand":"Bajaj","model":"Pulsar NS200 FI","year":2023,"displacement":"199cc","plate":"33P-XY-1","vin":"MD2A24FY3NCD49102","color":"Negro Ébano / Gris Grafito"}'::jsonb,
    'Servicio de frenos + Cambio de aceite y filtro + Lavado premium', 'listo_entrega', 'normal', 'staff-4', 'Jorge Salgado',
    '{"fuelLevel":100,"mileage":21300,"damages":[{"zone":"tanque","type":"rayón","severity":"leve","notes":"Micro-rayones por cremallera de chamarra en zona media."}],"accessoriesLeft":["Casco LS2 Rookie","Impermeable en baúl"],"photos":[],"notes":"Requiere entrega puntual para su turno de trabajo."}'::jsonb,
    '[{"id":"item-401","description":"Mano de obra: Afinación periódica 20,000 km","type":"mano_de_obra","quantity":1,"unitPrice":750,"totalPrice":750,"approvedByClient":true},{"id":"item-402","description":"Aceite Sintético Motul 7100 4T 10W-40 (1.4L)","type":"repuesto","inventoryItemId":"inv-1","partNumber":"MOT-7100-10W40","quantity":2,"unitPrice":380,"totalPrice":760,"approvedByClient":true,"isDispensed":true},{"id":"item-403","description":"Pastillas Freno Doble-H Sinterizadas EBC","type":"repuesto","inventoryItemId":"inv-7","partNumber":"EBC-FA209-2HH","quantity":1,"unitPrice":590,"totalPrice":590,"approvedByClient":true,"isDispensed":true}]'::jsonb,
    2100, 336, 2436, 1000,
    '[{"id":"pay-4","method":"tarjeta","amount":1000,"date":"2026-10-20T10:15:00Z","invoiceNumber":"ANT-1004"}]'::jsonb,
    '[{"id":"t-4","mechanicId":"staff-4","mechanicName":"Jorge Salgado","startTime":"2026-10-20T14:00:00Z","endTime":"2026-10-20T16:15:00Z","secondsElapsed":8100,"notes":"Servicio completado. Purga de frenos realizada."}]'::jsonb,
    8100, FALSE, 'Moto en excelente estado mecánico general.', '[]'::jsonb,
    '[{"key":"brakes","label":"Verificación de frenos delantero y trasero","checked":true,"verifiedBy":"Jorge Salgado"},{"key":"chain","label":"Tensión y lubricación de cadena","checked":true,"verifiedBy":"Jorge Salgado"},{"key":"tires","label":"Presión de llantas","checked":true,"verifiedBy":"Jorge Salgado"}]'::jsonb,
    TRUE, '2026-10-21T13:30:00Z', NULL, NULL, NULL, 'particular', '2026-10-22', TRUE
),
(
    'OS-1005', 1005, '2026-10-18T10:00:00Z', '2026-10-19T17:00:00Z', 'cust-1', 'Alejandro Morales Rivera', '+52 55 1234 5678', 'alejandro.morales@gmail.com',
    'moto-1', '{"brand":"Yamaha","model":"MT-07 ABS","year":2024,"displacement":"689cc","plate":"84K-DF-3","vin":"JYARN53E8PA041928","color":"Cyan Storm / Negro Mate"}'::jsonb,
    'Instalación de sliders protectores y cambio de manetas regulables', 'entregado', 'normal', 'staff-3', 'Miguel "Micky" Torres',
    '{"fuelLevel":50,"mileage":11800,"damages":[],"accessoriesLeft":[],"photos":[],"notes":""}'::jsonb,
    '[{"id":"item-501","description":"Mano de obra: Instalación especializada de sliders de motor y basculante","type":"mano_de_obra","quantity":1,"unitPrice":550,"totalPrice":550,"approvedByClient":true}]'::jsonb,
    550, 88, 638, 638,
    '[{"id":"pay-501","method":"tarjeta","amount":638,"date":"2026-10-19T17:00:00Z","reference":"TERM-49021","invoiceNumber":"FAC-1005"}]'::jsonb,
    '[]'::jsonb, 2700, FALSE, NULL, '[]'::jsonb,
    '[{"key":"torque","label":"Torque de pernos según manual de taller Yamaha","checked":true,"verifiedBy":"Miguel Torres"}]'::jsonb,
    TRUE, NULL, 'Cliente satisfecho con la instalación. Se le entrega ticket y garantía.',
    '{"stars":5,"comment":"Excelente atención de Valeria y el mecánico Miguel muy profesional. Mi MT-07 quedó perfecta.","ratedAt":"2026-10-20T11:00:00Z"}'::jsonb,
    '2026-12-15T00:00:00Z', 'particular', '2026-10-19', TRUE
) ON CONFLICT (id) DO NOTHING;

-- 7. Contratos PROFECO de muestra
INSERT INTO profeco_contracts (
    id, contract_number, order_id, date, status, provider_name, provider_representative, provider_rfc,
    provider_address, provider_phone, provider_email, profeco_registration_number, profeco_registration_date,
    schedule_attention, customer_name, customer_phone, customer_email, customer_address, customer_rfc,
    motorcycle_brand, motorcycle_model, motorcycle_year, motorcycle_plate, motorcycle_vin, motorcycle_color,
    motorcycle_mileage, service_description, agreed_budget, deposit, pending_balance, delivery_date,
    warranty_days, test_radius_km, penalty_percent, storage_wait_hours, cancellation_days, notes, is_sample
) VALUES
(
    'PFC-2026-001', 'PFC-2026-001', 'OS-1001', '2026-10-23', 'firmado',
    'Luis Horacio Aguilar Pliego (QROMOTOS)', 'Luis Horacio Aguilar Pliego', 'AUPL650426864',
    'Av. Const. Ote. #17 Col. San Francisquito, C.P. 76058, Qro.', '(442) 224 9069', 'qromotos@gmail.com',
    '5126-2025', '25 de septiembre de 2025', 'L - V 10:00 am a 18:00 hrs y sábados de 10:00 am a 14:00 hrs',
    'Alejandro Morales Rivera', '+52 55 1234 5678', 'alejandro.morales@gmail.com', 'Calle Durango 89, Col. Roma Norte, CDMX', 'MORA880415HDF',
    'Yamaha', 'MT-07 ABS', '2024', '84K-DF-3', 'JYARN53E8PA041928', 'Cyan Storm / Negro Mate', '12450',
    'Servicio Mayor 12,000 km, sincronización, cambio de bujías, aceite sintético Motul 7100 10W-40, purgado de frenos y revisión general.',
    6530.8, 2000, 4530.8, '2026-10-25', 90, 5, 15, 48, 5, 'Cliente deja casco Shark en resguardo. Presupuesto aprobado y firmado de conformidad.', TRUE
),
(
    'PFC-2026-002', 'PFC-2026-002', 'OS-1002', '2026-10-23', 'firmado',
    'Luis Horacio Aguilar Pliego (QROMOTOS)', 'Luis Horacio Aguilar Pliego', 'AUPL650426864',
    'Av. Const. Ote. #17 Col. San Francisquito, C.P. 76058, Qro.', '(442) 224 9069', 'qromotos@gmail.com',
    '5126-2025', '25 de septiembre de 2025', 'L - V 10:00 am a 18:00 hrs y sábados de 10:00 am a 14:00 hrs',
    'Daniela Soto Garza', '+52 55 8765 4321', 'daniela.soto@hotmail.com', 'Av. Revolución 410, Benito Juárez, CDMX', 'SOGD920722MDF',
    'KTM', 'Duke 390 NG', '2023', '62T-BC-9', 'VBKMDJ402PM819022', 'Naranja Racing / Blanco', '8900',
    'Diagnóstico OBD2, limpieza ultrasónica de inyector, calibración de sensor TPS y cambio de bujía.',
    2760.8, 500, 2260.8, '2026-10-24', 90, 5, 15, 48, 5, 'Presupuesto original aceptado. Anticipo recibido en efectivo.', TRUE
) ON CONFLICT (id) DO NOTHING;

-- 8. Gastos de muestra
INSERT INTO expenses (id, date, concept, category, amount, payment_method, invoice_number, tax_deductible, registered_by, notes, is_sample) VALUES
('exp-1', '2026-10-22', 'Renta del local matriz (San Francisquito)', 'renta', 14500, 'transferencia', 'FAC-RENT-1022', TRUE, 'Carlos Mendoza', 'Pago mensual de nave del taller matriz', TRUE),
('exp-2', '2026-10-23', 'Recibo CFE Luz Eléctrica (Taller y Compresores)', 'servicios_luz_agua', 2840, 'transferencia', 'CFE-88392102', TRUE, 'Carlos Mendoza', NULL, TRUE),
('exp-3', '2026-10-24', 'Reposición de juego de llaves Torx y dados especiales', 'herramientas', 1750, 'tarjeta', 'TRUP-9281', TRUE, 'Roberto Gómez', 'Herramientas para área de motores', TRUE),
('exp-4', '2026-10-24', 'Disolvente dieléctrico y desengrasante industrial (Tambor 20L)', 'consumibles_taller', 1100, 'efectivo', NULL, FALSE, 'Valeria Ramos', 'Caja chica', TRUE),
('exp-5', '2026-10-25', 'Retiro de aceites usados y filtros (Empresa ecológica certificada)', 'mantenimiento_instalaciones', 950, 'transferencia', 'ECO-QRO-441', TRUE, 'Carlos Mendoza', NULL, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 9. Proveedores de muestra
INSERT INTO suppliers (id, name, rfc, contact_person, phone, email, category, credit_days, credit_limit, current_balance, is_sample) VALUES
('prov-1', 'Motopartes Mayoristas del Centro S.A. de C.V.', 'MMC120803K92', 'Eduardo Narváez', '442-192-8811', 'ventas@motopartescentro.com.mx', 'Refacciones multimarca y aceites Motul/Yamalube', 30, 60000, 18500, TRUE),
('prov-2', 'Distribuidora Oficial Vento Bajío', 'DOV180519L33', 'Mariana Zepeda', '442-551-9920', 'garantias.bajio@ventooficial.mx', 'Garantías oficiales, refacciones originales Vento y motores', 45, 85000, 24300, TRUE),
('prov-3', 'Llantas y Cámaras de Querétaro', 'LCQ150210P44', 'Héctor Balderas', '442-311-4780', 'pedidos@llantasqro.com', 'Neumáticos Michelin, Pirelli, Timsun y cámaras', 15, 35000, 7200, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 10. Facturas de proveedores de muestra
INSERT INTO supplier_invoices (id, supplier_id, supplier_name, invoice_number, date, due_date, total_amount, paid_amount, pending_amount, status, notes, is_sample) VALUES
('sinv-1', 'prov-1', 'Motopartes Mayoristas del Centro S.A. de C.V.', 'FAC-A-1082', '2026-10-10', '2026-11-09', 18500, 0, 18500, 'pendiente', 'Lote de 30 litros de aceite sintético y filtros varios', TRUE),
('sinv-2', 'prov-2', 'Distribuidora Oficial Vento Bajío', 'VEN-2026-992', '2026-10-05', '2026-11-19', 24300, 10000, 14300, 'parcial', 'Refacciones para garantías y kit de cilindros Vento Nitrox 250', TRUE),
('sinv-3', 'prov-3', 'Llantas y Cámaras de Querétaro', 'LL-4910', '2026-10-18', '2026-11-02', 7200, 7200, 0, 'pagada', 'Pagada vía transferencia BBVA', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 11. Nómina de muestra
INSERT INTO payroll_records (id, staff_id, staff_name, role, period, base_salary, commissions_earned, bonus, deductions, net_pay, status, paid_at, payment_method, is_sample) VALUES
('pay-1', 'staff-1', 'Carlos Mendoza', 'Director / Administrador', 'Quincena 20 (16 al 31 Octubre 2026)', 12500, 0, 1000, 1250, 12250, 'pagado', '2026-10-31', 'transferencia', TRUE),
('pay-2', 'staff-2', 'Valeria Ramos', 'Recepción y Mostrador', 'Quincena 20 (16 al 31 Octubre 2026)', 7200, 950, 300, 780, 7670, 'pagado', '2026-10-31', 'transferencia', TRUE),
('pay-3', 'staff-3', 'Miguel "Micky" Torres', 'Mecánico Maestro', 'Semana 43 (19 al 25 Octubre 2026)', 2750, 1840, 250, 320, 4520, 'pagado', '2026-10-25', 'efectivo', TRUE),
('pay-4', 'staff-4', 'Jorge Salgado', 'Mecánico', 'Semana 43 (19 al 25 Octubre 2026)', 2600, 1280, 0, 300, 3580, 'pagado', '2026-10-25', 'efectivo', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 12. Cortes de caja de muestra
INSERT INTO cash_cuts (id, date, opened_at, closed_at, initial_cash, total_cash_sales, total_card_sales, total_transfer_sales, total_cash_expenses, expected_cash_in_drawer, actual_cash_in_drawer, difference, status, notes, closed_by, is_sample) VALUES
('cut-2026-10-24', '2026-10-24', '2026-10-24T09:00:00Z', '2026-10-24T19:00:00Z', 1500, 5850, 3400, 4200, 1100, 6250, 6250, 0, 'cerrada', 'Corte cuadrado perfecto. Arqueo verificado por Valeria Ramos.', 'Valeria Ramos', TRUE),
('cut-2026-10-25', '2026-10-25', '2026-10-25T09:00:00Z', NULL, 1500, 3100, 1850, 2500, 0, 4600, 4600, 0, 'abierta', 'Caja del día en operación normal', NULL, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 13. Ventas de mostrador de muestra
INSERT INTO counter_sales (id, folio, date, customer_name, customer_phone, items, subtotal, tax, total, payment_method, attended_by, is_sample) VALUES
('pos-101', 'VTA-2026-081', '2026-10-24T11:20:00Z', 'Rodrigo Nava Díaz', '442-998-1200', '[{"partNumber":"MOT-7100-10W40","description":"Aceite Sintético Motul 7100 10W-40 (1L)","quantity":2,"unitPrice":320,"total":640},{"partNumber":"LUB-C2-CHAIN","description":"Lubricante de Cadena Motul Chain Lube Road C2","quantity":1,"unitPrice":280,"total":280}]'::jsonb, 920, 0, 920, 'efectivo', 'Valeria Ramos', TRUE),
('pos-102', 'VTA-2026-082', '2026-10-24T16:45:00Z', 'Karla Esquivel', '442-771-3344', '[{"partNumber":"CAS-LS2-STREAM","description":"Casco Integral LS2 Stream II Mate Negro Talla M","quantity":1,"unitPrice":2450,"total":2450}]'::jsonb, 2450, 0, 2450, 'tarjeta', 'Valeria Ramos', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 14. Kardex / Movimientos de almacén de muestra
INSERT INTO inventory_movements (id, date, item_id, part_number, item_name, type, quantity, previous_stock, new_stock, reference, cost, user_name, is_sample) VALUES
('mov-1', '2026-10-20T10:00:00Z', 'inv-1', 'MOT-7100-10W40', 'Aceite Sintético Motul 7100 4T 10W-40 (1L)', 'entrada_compra', 24, 5, 29, 'FAC-A-1082 Motopartes Mayoristas', 220, 'Roberto Gómez', TRUE),
('mov-2', '2026-10-23T11:00:00Z', 'inv-1', 'MOT-7100-10W40', 'Aceite Sintético Motul 7100 4T 10W-40 (1L)', 'salida_taller', 3, 29, 26, 'OS-1001 (MT-07 ABS)', NULL, 'Roberto Gómez', TRUE),
('mov-3', '2026-10-24T11:20:00Z', 'inv-1', 'MOT-7100-10W40', 'Aceite Sintético Motul 7100 4T 10W-40 (1L)', 'salida_mostrador', 2, 26, 24, 'VTA-2026-081 Mostrador', NULL, 'Valeria Ramos', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 15. Garantías B2B de muestra
INSERT INTO brand_warranties (id, brand, external_brand_folio, order_id, client_name, client_phone, motorcycle_model, vin, claim_date, issue_description, evidence_photos, parts_requested, labor_amount_to_recover, parts_amount_to_recover, total_to_recover, payer_responsible, brand_response_status, payment_status, brand_invoice_number, notes, is_sample) VALUES
('war-vento-01', 'Vento', 'VT-GAR-2026-4491', 'OS-1003', 'Daniel Arteaga Solís', '442-881-2940', 'Vento Nitrox 250 T3', '3VTCK8820M9104821', '2026-10-18', 'Fuga de compresión en junta de cabeza y sonido anormal de punterías en frío. Motocicleta con 1,200 km y póliza vigente.', '[]'::jsonb, '[{"description":"Empaque de cabeza de cilindro","partNumber":"VEN-EM-250","status":"recibida"},{"description":"Válvula de admisión","partNumber":"VEN-VAL-IN","status":"solicitada"}]'::jsonb, 850, 1200, 2050, 'marca', 'autorizada', 'facturada', 'FAC-VT-2026-09', 'Vento México autorizó el reclamo. Se esperan refacciones restantes.', TRUE),
('war-dinamo-02', 'Dinamo', 'DNM-REC-9182', 'OS-1004', 'Mateo Cárdenas', '442-390-1122', 'Dinamo Ray 150', '3DN150AB928172634', '2026-10-21', 'Falla en estator de encendido y regulador de voltaje. Batería no carga.', '[]'::jsonb, '[{"description":"Estator bobinado 8 polos","partNumber":"DN-EST-150","status":"solicitada"},{"description":"Regulador / Rectificador 12V","partNumber":"DN-REG-12V","status":"solicitada"}]'::jsonb, 600, 950, 1550, 'marca', 'en_revision', 'pendiente', NULL, 'Evidencias enviadas por portal Dinamo B2B el 21-Oct.', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 16. Quejas de muestra
INSERT INTO customer_complaints (id, date, customer_id, customer_name, customer_phone, order_id, type, description, status, resolution_notes, resolved_at, is_sample) VALUES
('cmp-1', '2026-10-22', 'cust-2', 'Daniela Soto Garza', '+52 55 8765 4321', 'OS-1002', 'demora', 'Cliente comenta que le urgía la moto para el viernes por la mañana para trasladarse a su trabajo y se entregó por la tarde.', 'resuelta', 'Se le ofreció una cortesía del 15% de descuento en su próxima afinación y lubricación de cadena gratuita. Cliente quedó conforme.', '2026-10-23T12:00:00Z', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 17. Control de Marcas (Vento, Dinamo, MB, BDS, Veloci, Carabela) de muestra
INSERT INTO brand_control_records (id, brand, vin_or_chassis, modelo, fecha, facturado, cobrado_pagado, record_data, is_sample) VALUES
('ven-1', 'vento', '3MUNAFBC7N005694', 'REPTILE 200', '19/10/2026', 'NO', 'NO', '{"id":"ven-1","vin":"3MUNAFBC7N005694","ticket":"2001523545","modelo":"REPTILE 200","fecha":"19/10/2026","armado":false,"activado":true,"cotizacion":"","garantia":"","tienda":"MAVI MOMPANI","ventonet":"SI","facturado":"NO","pagado":"NO","estados":"AUT. PENDIENTE","createdAt":"2026-10-19T10:00:00Z"}'::jsonb, TRUE),
('ven-2', 'vento', '3MUFDGBC8TF005770', 'YUMA 250', '19/10/2026', 'NO', 'NO', '{"id":"ven-2","vin":"3MUFDGBC8TF005770","ticket":"2001524596","modelo":"YUMA 250","fecha":"19/10/2026","armado":false,"activado":true,"cotizacion":"","garantia":"","tienda":"MAVI MOMPANI","ventonet":"SI","facturado":"NO","pagado":"NO","estados":"CERRADO","createdAt":"2026-10-19T11:30:00Z"}'::jsonb, TRUE),
('ven-3', 'vento', '3MUNAFBC7VN008725', 'REPTILE 200', '19/10/2026', 'NO', 'NO', '{"id":"ven-3","vin":"3MUNAFBC7VN008725","ticket":"2001524556","modelo":"REPTILE 200","fecha":"19/10/2026","armado":true,"activado":false,"cotizacion":"","garantia":"","tienda":"MAVI CORREGIDORA","ventonet":"NO","facturado":"NO","pagado":"NO","estados":"PAGO APROBADO","createdAt":"2026-10-19T14:15:00Z"}'::jsonb, TRUE),
('ven-4', 'vento', '3MUCJRCD4V1002355', 'DAKAR 330', '19/10/2026', 'NO', 'NO', '{"id":"ven-4","vin":"3MUCJRCD4V1002355","ticket":"2001524612","modelo":"DAKAR 330","fecha":"19/10/2026","armado":false,"activado":false,"cotizacion":"?","garantia":"?","tienda":"108 QUERETARO","ventonet":"NO","facturado":"NO","pagado":"NO","estados":"CERRADO","createdAt":"2026-10-19T16:00:00Z"}'::jsonb, TRUE),
('dnm-1', 'dinamo', '3CUM2AHX9VX000181', 'HEAVYMAX', '13/10/2026', 'SI', 'NO', '{"id":"dnm-1","chasis":"3CUM2AHX9VX000181","modelo":"HEAVYMAX","fecha":"13/10/2026","agencia":"AGENCIA QUERÉTARO NORTE","armado":false,"activado":false,"garantia":true,"servicioPrepagado":false,"gestor":"Lic. Morales","facturado":"SI","cantidad":900,"numeroFactura":"FAC-DNM-881","cobrado":"NO","createdAt":"2026-10-13T09:00:00Z"}'::jsonb, TRUE),
('dnm-2', 'dinamo', '3CUM2AHX7VX00213', 'HEAVYMAX', '13/10/2026', 'SI', 'NO', '{"id":"dnm-2","chasis":"3CUM2AHX7VX00213","modelo":"HEAVYMAX","fecha":"13/10/2026","agencia":"AGENCIA QUERÉTARO CENTRO","armado":false,"activado":false,"garantia":true,"servicioPrepagado":false,"gestor":"Lic. Morales","facturado":"SI","cantidad":900,"numeroFactura":"FAC-DNM-882","cobrado":"NO","createdAt":"2026-10-13T10:30:00Z"}'::jsonb, TRUE),
('mb-1', 'mb', '3MB2026X991823', 'HORNET 250', '15/10/2026', 'SI', 'NO', '{"id":"mb-1","vin":"3MB2026X991823","fecha":"15/10/2026","modelo":"HORNET 250","tienda":"MB MOTOS QUERÉTARO","armado":true,"activado":true,"garantia":false,"estado":"AUTORIZADO","folioPCobro":"MB-COB-094","facturado":"SI","pagado":"NO","createdAt":"2026-10-15T11:00:00Z"}'::jsonb, TRUE),
('bds-1', 'bds', '3BDS8827361524', 'CASTORO', '16/10/2026', 'SI', 'NO', '{"id":"bds-1","vin":"3BDS8827361524","modelo":"CASTORO","fecha":"16/10/2026","armado":false,"activado":true,"garantia":true,"facturado":"SI","cantidad":1500,"numeroDeFactura":"125","cobrado":"NO","createdAt":"2026-10-16T12:00:00Z"}'::jsonb, TRUE),
('vel-1', 'veloci', '3VEL2026A883912', 'RAZZER 250', '18/10/2026', 'SI', 'NO', '{"id":"vel-1","vin":"3VEL2026A883912","fecha":"18/10/2026","armado":true,"activado":true,"garantia":false,"facturado":"SI","cobrado":"NO","modelo":"RAZZER 250","createdAt":"2026-10-18T13:30:00Z"}'::jsonb, TRUE),
('car-1', 'carabela', '3CAR2026B10294', 'MILESTONE 150', '20/10/2026', 'NO', 'NO', '{"id":"car-1","vin":"3CAR2026B10294","fecha":"20/10/2026","armado":true,"activado":false,"garantia":true,"facturado":"NO","cobrado":"NO","modelo":"MILESTONE 150","createdAt":"2026-10-20T15:00:00Z"}'::jsonb, TRUE)
ON CONFLICT (id) DO NOTHING;
