import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

// Institutional QROMOTOS Color Palette
const BLACK: [number, number, number] = [1, 1, 1];
const DARK_GRAY: [number, number, number] = [38, 38, 38];
const TEXT_GRAY: [number, number, number] = [68, 68, 68];
const MUTED_GRAY: [number, number, number] = [120, 120, 120];
const LIGHT_BG: [number, number, number] = [248, 249, 250];
const BORDER_GRAY: [number, number, number] = [225, 227, 230];
const RED: [number, number, number] = [221, 4, 15];
const SOFT_RED_BG: [number, number, number] = [254, 242, 242];
const WHITE: [number, number, number] = [255, 255, 255];

const PAGE_W = 215.9; // Letter width (mm)
const PAGE_H = 279.4; // Letter height (mm)
const MARGIN_X = 16;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const doc = new jsPDF({
  orientation: 'portrait',
  unit: 'mm',
  format: 'letter',
});

let y = 20;

function loadImageAsDataUrl(filePath: string): string | null {
  try {
    const abs = path.resolve(filePath);
    if (!fs.existsSync(abs)) return null;
    const buf = fs.readFileSync(abs);
    return `data:image/png;base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

const logoDataUrl = loadImageAsDataUrl('public/qromotoslogo.png');

function ensureSpace(neededMm: number) {
  if (y + neededMm > PAGE_H - 18) {
    doc.addPage();
    y = 22;
  }
}

function drawSectionHeader(num: string, title: string, subtitle?: string) {
  ensureSpace(24);
  doc.setFillColor(...RED);
  doc.rect(MARGIN_X, y, 3.2, subtitle ? 12.5 : 8.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...RED);
  doc.text(`SECCIÓN ${num}`, MARGIN_X + 6, y + 3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(...BLACK);
  doc.text(title, MARGIN_X + 6, y + 8.8);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED_GRAY);
    doc.text(subtitle, MARGIN_X + 6, y + 13.5);
    y += 17.5;
  } else {
    y += 12;
  }

  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 5;
}

function drawRoleBanner(roleNum: string, roleName: string, audience: string, summary: string) {
  ensureSpace(32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  const summaryLines = doc.splitTextToSize(summary, CONTENT_W - 12);
  const boxH = 18 + summaryLines.length * 4.2;

  doc.setFillColor(...BLACK);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 3, 3, 'F');

  doc.setFillColor(...RED);
  doc.roundedRect(MARGIN_X + 6, y + 4.2, 20, 5.2, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...WHITE);
  doc.text(`ROL ${roleNum}`, MARGIN_X + 16, y + 7.8, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...WHITE);
  doc.text(roleName, MARGIN_X + 29, y + 8.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.3);
  doc.setTextColor(255, 195, 198);
  doc.text(`Ideal para: ${audience}`, MARGIN_X + 6, y + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(235, 235, 235);
  doc.text(summaryLines, MARGIN_X + 6, y + 19);

  y += boxH + 5;
}

function drawParagraph(text: string, fontSize = 9.2, spaceAfter = 4) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(...TEXT_GRAY);
  const lines = doc.splitTextToSize(text, CONTENT_W);
  ensureSpace(lines.length * (fontSize * 0.46) + spaceAfter);
  doc.text(lines, MARGIN_X, y);
  y += lines.length * (fontSize * 0.46) + spaceAfter;
}

function drawSubheading(title: string) {
  ensureSpace(10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...BLACK);
  doc.text(title, MARGIN_X, y);
  y += 4.8;
}

function drawCalloutBox(title: string, body: string, tone: 'red' | 'gray' = 'red') {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  const bodyLines = doc.splitTextToSize(body, CONTENT_W - 14);
  const boxH = 10 + bodyLines.length * 4.1;
  ensureSpace(boxH + 4);

  const softRedBorder: [number, number, number] = [245, 180, 184];
  doc.setFillColor(...(tone === 'red' ? SOFT_RED_BG : LIGHT_BG));
  doc.setDrawColor(...(tone === 'red' ? softRedBorder : BORDER_GRAY));
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 2.5, 2.5, 'FD');

  doc.setFillColor(...(tone === 'red' ? RED : BLACK));
  doc.rect(MARGIN_X, y, 2.5, boxH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.1);
  doc.setTextColor(...(tone === 'red' ? RED : BLACK));
  doc.text(title, MARGIN_X + 6, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(...DARK_GRAY);
  doc.text(bodyLines, MARGIN_X + 6, y + 10);

  y += boxH + 4.5;
}

interface ModuleRow {
  name: string;
  purpose: string;
  howTo: string;
}

function drawModulesTable(modules: ModuleRow[], compact = false) {
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X, top: 20, bottom: 18 },
    rowPageBreak: 'avoid',
    head: [['Módulo', '¿Para qué sirve?', '¿Cómo se usa de forma sencilla?']],
    body: modules.map((m) => [m.name, m.purpose, m.howTo]),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: compact ? 8.2 : 8.5,
      cellPadding: compact ? 2.4 : 2.9,
      textColor: DARK_GRAY,
      lineColor: BORDER_GRAY,
      lineWidth: 0.25,
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: BLACK,
      textColor: WHITE,
      fontStyle: 'bold',
      fontSize: 8.6,
      cellPadding: 3,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 251],
    },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: 'bold', textColor: BLACK },
      1: { cellWidth: 55 },
      2: { cellWidth: CONTENT_W - 93 },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
  y = (finalY ?? y) + 5.5;
}

// ============================================================================
// PAGE 1: COVER PAGE (PORTADA)
// ============================================================================
doc.setFillColor(...BLACK);
doc.rect(0, 0, PAGE_W, 122, 'F');

doc.setFillColor(...RED);
doc.rect(0, 122, PAGE_W, 4, 'F');

// Exact 1:1 square logo centered cleanly
if (logoDataUrl) {
  try {
    doc.addImage(logoDataUrl, 'PNG', PAGE_W / 2 - 22, 12, 44, 44);
  } catch {
    // ignore
  }
}

doc.setFont('helvetica', 'bold');
doc.setFontSize(9.5);
doc.setTextColor(...RED);
doc.text('SISTEMA INTEGRAL DE GESTIÓN PARA TALLER DE MOTOCICLETAS', PAGE_W / 2, 67, { align: 'center' });

doc.setFont('helvetica', 'bold');
doc.setFontSize(26);
doc.setTextColor(...WHITE);
doc.text('MANUAL DE USUARIO', PAGE_W / 2, 81, { align: 'center' });

doc.setFont('helvetica', 'bold');
doc.setFontSize(15.5);
doc.setTextColor(220, 220, 220);
doc.text('Y GUÍA DE CARACTERÍSTICAS DEL SISTEMA', PAGE_W / 2, 91, { align: 'center' });

doc.setFont('helvetica', 'normal');
doc.setFontSize(10.5);
doc.setTextColor(185, 185, 185);
doc.text('Guía práctica explicada rol por rol y módulo por módulo para tu equipo de trabajo', PAGE_W / 2, 105, {
  align: 'center',
});

y = 138;
doc.setFont('helvetica', 'bold');
doc.setFontSize(12);
doc.setTextColor(...BLACK);
doc.text('¿Qué encontrarás en este manual?', MARGIN_X, y);
y += 6.5;

const coverItems = [
  ['1. Características del Programa', 'Resumen claro de todas las herramientas que incluye QROMOTOS y cómo ayudan a controlar tu taller.'],
  ['2. Flujo Diario y Primeros Pasos', 'Recorrido de una moto en 6 pasos, acceso al sistema, uso en celular, cámara y alertas con sonido.'],
  ['3. Manual Detallado por Rol (6 Perfiles)', 'Guía sencilla de cada pantalla para Administrador, Recepción, Mecánico, Control de Marcas, Almacén y Cliente.'],
  ['4. Buenas Prácticas y Dudas Frecuentes', 'Las 5 reglas de oro para operar sin errores y respuestas rápidas para todo el personal.'],
];

autoTable(doc, {
  startY: y,
  margin: { left: MARGIN_X, right: MARGIN_X },
  rowPageBreak: 'avoid',
  body: coverItems,
  theme: 'plain',
  styles: {
    font: 'helvetica',
    fontSize: 9.4,
    cellPadding: 3.6,
    textColor: DARK_GRAY,
  },
  columnStyles: {
    0: { cellWidth: 66, fontStyle: 'bold', textColor: RED },
    1: { cellWidth: CONTENT_W - 66, textColor: TEXT_GRAY },
  },
});

const coverTableEnd = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 205;
y = coverTableEnd + 10;

doc.setFillColor(...LIGHT_BG);
doc.setDrawColor(...BORDER_GRAY);
doc.roundedRect(MARGIN_X, y, CONTENT_W, 28, 3, 3, 'FD');

doc.setFont('helvetica', 'bold');
doc.setFontSize(9.5);
doc.setTextColor(...BLACK);
doc.text('6 ROLES INTEGRADOS Y SINCRONIZADOS EN TIEMPO REAL', PAGE_W / 2, y + 8, { align: 'center' });

doc.setFont('helvetica', 'bold');
doc.setFontSize(9);
doc.setTextColor(...RED);
doc.text('Administrador  •  Recepción & Asesoría  •  Mecánico / Taller', PAGE_W / 2, y + 16, { align: 'center' });
doc.text('Control de Marcas (6 Marcas)  •  Almacén & Refacciones  •  Portal de Clientes', PAGE_W / 2, y + 22.5, {
  align: 'center',
});

doc.setDrawColor(...BORDER_GRAY);
doc.line(MARGIN_X, PAGE_H - 22, PAGE_W - MARGIN_X, PAGE_H - 22);
doc.setFont('helvetica', 'bold');
doc.setFontSize(9);
doc.setTextColor(...BLACK);
doc.text('QROMOTOS — Sistema Privado de Gestión de Taller', MARGIN_X, PAGE_H - 14);
doc.setFont('helvetica', 'normal');
doc.setTextColor(...MUTED_GRAY);
doc.text('Edición Oficial  |  Versión 2026', PAGE_W - MARGIN_X, PAGE_H - 14, { align: 'right' });

// ============================================================================
// PAGE 2: CARACTERÍSTICAS PRINCIPALES
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '1',
  'Características Principales del Programa',
  'Todo lo que QROMOTOS hace por tu taller en un solo lugar, de forma clara y ordenada.'
);

drawParagraph(
  'QROMOTOS es una plataforma web e instalable (App) diseñada especialmente para administrar talleres de motocicletas. Permite controlar desde la entrada de cada unidad hasta el cobro final, el inventario de refacciones, las garantías con marcas oficiales, los gastos deducibles para tu contadora y la atención directa al cliente.'
);

const featuresData = [
  ['Acceso Privado por Roles', 'Cada trabajador entra con su propio usuario y contraseña. Solo ve los módulos de su puesto, evitando errores o acceso a información financiera confidencial.'],
  ['Supervisión Multi-Rol (Admin)', 'El Administrador puede cambiar de vista temporalmente para supervisar Recepción, Taller, Almacén, Marcas o Portal Cliente sin cerrar su sesión.'],
  ['Órdenes de Servicio (Tablero OS)', 'Seguimiento visual en tarjetas horizontales de cada moto en el taller: recepción, diagnóstico, espera de refacciones, reparación, calidad y lista para entrega.'],
  ['Evidencia Fotográfica con Cámara', 'Permite tomar fotos en vivo desde el celular o tablet (con compresión automática) en recepción, diagnóstico, fallas extra, control de calidad y garantías.'],
  ['Notificaciones en Vivo con Sonido', 'Alertas flotantes con aviso sonoro ("beep") entre áreas: cuando llega una moto, piden refacciones, encuentran una falla adicional o una unidad queda lista.'],
  ['Contratos PROFECO y Tickets PDF', 'Genera contratos oficiales de servicio listos para firmar e imprimir, además de tickets de cobro detallados y mensajes automáticos para WhatsApp.'],
  ['Inventario, Kardex y Caja POS', 'Control de existencias con alertas de stock bajo, compras a proveedores, historial de movimientos (Kardex) y punto de venta para mostrador con corte de caja.'],
  ['Control de 6 Marcas B2B', 'Módulo exclusivo para Vento, Dinamo, MB Motos, BDS, Veloci y Carabela: control de VIN, armado, activación, garantías, cobranza y exportación a Excel.'],
  ['Finanzas, SAT y Nómina IMSS', 'Separa ingresos de Taller, Mostrador y Marcas; registra gastos deducibles, genera reporte PDF para Contadora/SAT, cuentas por cobrar/pagar y nómina.'],
  ['Portal Privado para Clientes', 'Tus clientes pueden revisar el avance real de su moto, ver fotos del servicio, aprobar cotizaciones desde su celular y consultar su carnet de mantenimiento.'],
  ['App Instalable (PWA) y Nube', 'Funciona en celular, tablet o computadora. Se puede instalar como aplicación en la pantalla de inicio y guarda respaldo en la nube (Supabase).'],
];

autoTable(doc, {
  startY: y,
  margin: { left: MARGIN_X, right: MARGIN_X, top: 20, bottom: 18 },
  rowPageBreak: 'avoid',
  head: [['Característica', 'Beneficio práctico para el taller']],
  body: featuresData,
  theme: 'grid',
  styles: {
    font: 'helvetica',
    fontSize: 8.6,
    cellPadding: 3,
    textColor: DARK_GRAY,
    lineColor: BORDER_GRAY,
    lineWidth: 0.25,
    valign: 'top',
  },
  headStyles: {
    fillColor: BLACK,
    textColor: WHITE,
    fontStyle: 'bold',
    fontSize: 8.8,
  },
  alternateRowStyles: {
    fillColor: [250, 250, 251],
  },
  columnStyles: {
    0: { cellWidth: 52, fontStyle: 'bold', textColor: RED },
    1: { cellWidth: CONTENT_W - 52 },
  },
});

// ============================================================================
// PAGE 3: FLUJO DIARIO + PRIMEROS PASOS Y USO BÁSICO
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '2',
  'Flujo Diario y Primeros Pasos',
  'Cómo recorre una moto el taller y cómo moverte por el sistema en menos de 2 minutos.'
);

drawSubheading('1. Recorrido de una motocicleta en QROMOTOS (6 pasos simples)');

const workflowSteps = [
  ['Paso 1', 'Recepción (Check-in)', 'Se registra al cliente y la moto, se toman fotos de cómo llega, se imprime el Contrato PROFECO y se asigna a un mecánico.'],
  ['Paso 2', 'Diagnóstico en Taller', 'El mecánico recibe una alerta sonora, inicia su cronómetro, revisa la moto y sube diagnóstico con fotos.'],
  ['Paso 3', 'Refacciones y Extras', 'Si ocupa piezas, las pide a Almacén desde la app. Si detecta otra falla, toma foto y avisa a Recepción para pedir autorización al cliente.'],
  ['Paso 4', 'Surtido de Almacén', 'Almacén recibe la alerta, entrega las piezas y marca "Surtir". El inventario se descuenta automáticamente y queda en el Kardex.'],
  ['Paso 5', 'Prueba de Calidad', 'El mecánico termina la reparación, completa el checklist de calidad con fotos finales y marca la moto como "Lista para entrega".'],
  ['Paso 6', 'Cobro y Entrega', 'Recepción recibe el aviso, cobra (efectivo, tarjeta o transferencia), entrega el ticket y envía el resumen por WhatsApp al cliente.'],
];

autoTable(doc, {
  startY: y,
  margin: { left: MARGIN_X, right: MARGIN_X, top: 20, bottom: 18 },
  rowPageBreak: 'avoid',
  head: [['Etapa', 'Área responsable', 'Acción dentro del sistema']],
  body: workflowSteps,
  theme: 'grid',
  styles: {
    font: 'helvetica',
    fontSize: 8.2,
    cellPadding: 2.3,
    textColor: DARK_GRAY,
    lineColor: BORDER_GRAY,
    lineWidth: 0.25,
  },
  headStyles: { fillColor: RED, textColor: WHITE, fontStyle: 'bold', fontSize: 8.4 },
  columnStyles: {
    0: { cellWidth: 16, fontStyle: 'bold', textColor: RED, halign: 'center' },
    1: { cellWidth: 38, fontStyle: 'bold', textColor: BLACK },
    2: { cellWidth: CONTENT_W - 54 },
  },
});

y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 6;

drawSubheading('2. Acceso y Barra Superior (Controles Rápidos)');
drawParagraph(
  'Ingresa desde Chrome, Safari o Edge con tu Usuario y Contraseña asignados. En computadora el menú aparece a la izquierda; en celular o tablet aparece en la barra inferior deslizable.',
  8.8,
  3
);

const headerControls = [
  ['Sincronizar (flechas verdes)', 'Actualiza al instante los datos más recientes desde la nube (Supabase).'],
  ['Campana de Notificaciones', 'Muestra el número de avisos sin leer; al tocarla vas directo al pendiente.'],
  ['Selector Multi-Rol (Admin)', 'Permite al Administrador ver temporalmente cualquier otro rol para supervisar.'],
  ['Mi Perfil / Instalar App', 'Cambia tu contraseña, descarga este manual o instala QROMOTOS en tu celular.'],
  ['Cerrar Sesión', 'Cierra tu cuenta de forma segura al terminar tu turno.'],
];

autoTable(doc, {
  startY: y,
  margin: { left: MARGIN_X, right: MARGIN_X, top: 20, bottom: 18 },
  rowPageBreak: 'avoid',
  head: [['Control superior', '¿Qué hace?']],
  body: headerControls,
  theme: 'grid',
  styles: { font: 'helvetica', fontSize: 8.2, cellPadding: 2.3, textColor: DARK_GRAY, lineColor: BORDER_GRAY, lineWidth: 0.25 },
  headStyles: { fillColor: BLACK, textColor: WHITE, fontStyle: 'bold', fontSize: 8.4 },
  columnStyles: { 0: { cellWidth: 54, fontStyle: 'bold', textColor: BLACK }, 1: { cellWidth: CONTENT_W - 54 } },
});

y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 5;

drawCalloutBox(
  'Permiso de Cámara y Sonido de Notificaciones',
  'La primera vez que presiones "Tomar Foto" en tu celular, el navegador te pedirá permiso para usar la cámara: elige "Permitir". Para escuchar el sonido ("beep") de las notificaciones flotantes, mantén el volumen activo y toca cualquier parte de la pantalla al entrar.',
  'red'
);

// ============================================================================
// PAGES 4-5: ROL 1 - ADMINISTRADOR
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '3',
  'Manual por Rol: Administrador',
  'Control total del negocio, finanzas, personal, inventario, garantías y supervisión general.'
);

drawRoleBanner(
  '1',
  'ADMINISTRADOR (ADMIN)',
  'Dueño del taller, Gerente General o Encargado Administrativo',
  'Tiene acceso completo a toda la operación, indicadores financieros, nómina, usuarios y configuración. Además cuenta con el botón Multi-Rol en la parte superior para entrar a ver cualquier módulo de Recepción, Mecánico, Almacén, Marcas o Cliente y regresar con un clic en "Volver a Admin".'
);

drawModulesTable([
  {
    name: '1. Dashboard & KPIs',
    purpose: 'Ver la salud del taller en un solo vistazo: ventas del día/mes, órdenes activas, utilidad estimada y alertas urgentes.',
    howTo: 'Es tu pantalla de inicio. Revisa las tarjetas principales cada mañana y haz clic en cualquier alerta para atenderla de inmediato.',
  },
  {
    name: '2. Inventario & Catálogo',
    purpose: 'Administrar todas las refacciones, aceites y accesorios del taller con precios, costos y existencias.',
    howTo: 'Usa "+ Agregar Producto" para dar de alta piezas, busca por nombre o código SKU, edita precios o importa/exporta tu catálogo en Excel.',
  },
  {
    name: '3. Finanzas, Gastos & SAT',
    purpose: 'Controlar ingresos reales (Taller, Mostrador y Marcas), gastos deducibles/no deducibles y generar el reporte fiscal.',
    howTo: 'Presiona "+ Registrar Gasto" para capturar renta, luz, compras o viáticos. Al cierre del mes, haz clic en "Exportar PDF SAT" para enviar el resumen listo a tu contadora.',
  },
  {
    name: '4. Cuentas x Cobrar / Pagar',
    purpose: 'Llevar control exacto de quién te debe dinero (clientes o marcas) y a qué proveedores les debes pagar.',
    howTo: 'Revisa los saldos pendientes, registra abonos o marca cuentas como liquidadas para mantener tu flujo de efectivo actualizado.',
  },
  {
    name: '5. Nómina Formal e IMSS',
    purpose: 'Calcular y registrar el pago de sueldos, comisiones y aportaciones IMSS de todo tu equipo.',
    howTo: 'Agrega o selecciona a cada trabajador, revisa su periodo de pago, registra bonos o deducciones y guarda el comprobante de nómina.',
  },
  {
    name: '6. Marcas & Garantías B2B',
    purpose: 'Supervisar en un solo lugar las garantías y reclamos a marcas oficiales con sus evidencias fotográficas.',
    howTo: 'Filtra por marca o estatus, agrega evidencias con cámara si se requiere y controla qué garantías ya fueron pagadas por la marca.',
  },
  {
    name: '7. Tablero OS',
    purpose: 'Ver todas las Órdenes de Servicio del taller acomodadas en tarjetas horizontales por etapa.',
    howTo: 'Usa los filtros o buscador por placa/cliente/folio. Haz clic en cualquier tarjeta para abrir el detalle, ver fotos, cobros o cambiar el estatus.',
  },
  {
    name: '8. Personal & Usuarios',
    purpose: 'Dar de alta empleados, asignarles su rol, generar contraseñas seguras o desactivar accesos.',
    howTo: 'Haz clic en "Nuevo Usuario", ingresa nombre, usuario, contraseña y elige su Rol. Puedes activar o desactivar cuentas en cualquier momento.',
  },
  {
    name: '9. Contratos PROFECO',
    purpose: 'Consultar y generar los contratos legales de prestación de servicios para respaldo del taller.',
    howTo: 'Crea un contrato nuevo desde una orden o selecciona uno existente para verlo en pantalla y descargarlo/imprimirlo en PDF.',
  },
  {
    name: '10. Quejas & CRM',
    purpose: 'Dar seguimiento a comentarios, inconformidades o garantías de clientes hasta su solución.',
    howTo: 'Abre cualquier queja activa, anota la solución aplicada y cambia el estado a "Resuelta" para cerrar el caso.',
  },
  {
    name: '11. Reportes & Rentabilidad',
    purpose: 'Analizar qué servicios dejan más ganancia, productividad de mecánicos y rendimiento del taller.',
    howTo: 'Selecciona el periodo o indicador que deseas evaluar para tomar decisiones basadas en números reales.',
  },
  {
    name: '12. Notificaciones',
    purpose: 'Ver el historial completo de avisos del sistema entre todas las áreas del taller.',
    howTo: 'Filtra entre "Sin leer" o "Todas". Toca una notificación para ir directo a la orden o módulo relacionado, o usa "Marcar todas leídas".',
  },
  {
    name: '13. Ajustes & Supabase',
    purpose: 'Configurar datos del taller (nombre, RFC, dirección, teléfono) y verificar la conexión con la base de datos.',
    howTo: 'Actualiza los datos fiscales que salen en tickets y reportes. Aquí también puedes sincronizar o limpiar datos de prueba si fuera necesario.',
  },
  {
    name: '14. Mi Perfil',
    purpose: 'Actualizar tus datos personales, descargar este Manual en PDF y cambiar tu contraseña de acceso.',
    howTo: 'Edita tu teléfono o correo y presiona "Guardar Cambios". Del lado derecho puedes generar o establecer una nueva contraseña segura.',
  },
]);

drawCalloutBox(
  'Cómo usar el Selector Multi-Rol de Administrador',
  'En la parte superior derecha encontrarás el botón con icono de escudo. Al tocarlo podrás entrar a cualquier panel (Recepción, Control de Marcas, Mecánico, Almacén o Portal Cliente) para revisar avances o apoyar en horas pico. Cuando termines, presiona el botón rojo "Volver a Admin" en la franja superior.',
  'red'
);

// ============================================================================
// PAGES 6-7: ROL 2 - RECEPCIÓN Y ASESORÍA
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '4',
  'Manual por Rol: Recepción y Asesoría',
  'Atención al cliente, ingreso de motos, venta en mostrador, cobros, tickets y WhatsApp.'
);

drawRoleBanner(
  '2',
  'RECEPCIÓN & ASESORÍA',
  'Asesor de Servicio, Recepcionista y Cajero(a) de Mostrador',
  'Es el puente entre el cliente y el taller. Recibe motocicletas con fotos, emite contratos PROFECO, vende refacciones en mostrador, avisa al cliente sobre presupuestos o motos listas, realiza cobros y hace el corte de caja.'
);

drawModulesTable([
  {
    name: '1. Recepción (Check-in)',
    purpose: 'Ingresar una motocicleta nueva al taller de forma ordenada y sin olvidar ningún detalle.',
    howTo: 'Elige o crea al cliente y su moto, anota kilometraje, gasolina, accesorios recibidos y falla que reporta. Presiona "Tomar Foto" para guardar evidencia de cómo llega, asigna mecánico y guarda.',
  },
  {
    name: '2. Historial Check-in',
    purpose: 'Consultar rápidamente qué motocicletas han entrado por fecha, cliente o placa.',
    howTo: 'Usa el buscador superior para localizar ingresos pasados y abrir su orden o ver sus fotos de entrada.',
  },
  {
    name: '3. Venta Mostrador & Caja',
    purpose: 'Vender refacciones o accesorios directamente en mostrador (sin abrir orden de taller) y hacer Corte de Caja.',
    howTo: 'Busca productos, agrégalos al carrito, elige método de pago (efectivo, tarjeta o transferencia) y cobra. Al final del día revisa la pestaña de Corte de Caja.',
  },
  {
    name: '4. Entregas & Alertas',
    purpose: 'Ver de inmediato qué motos ya están listas para entregar y qué trabajos extra esperan autorización del cliente.',
    howTo: 'Revisa los avisos marcados en rojo/verde. Comunícate con el cliente para autorizar adicionales o avisarle que ya puede pasar por su moto.',
  },
  {
    name: '5. Contrato PROFECO',
    purpose: 'Emitir el contrato oficial de servicio que protege al taller y al cliente.',
    howTo: 'Selecciona la orden del cliente, verifica los datos de servicio y presupuesto, genera el PDF e imprímelo para firma.',
  },
  {
    name: '6. Órdenes Activas',
    purpose: 'Consultar el Tablero OS con todas las motos actualmente en proceso en el taller.',
    howTo: 'Filtra por estado o busca por placa/nombre. Abre cualquier tarjeta para ver avances del mecánico, fotos o actualizar datos.',
  },
  {
    name: '7. Clientes CRM',
    purpose: 'Directorio organizado con teléfono, correo e historial de visitas de todos tus clientes.',
    howTo: 'Registra clientes nuevos, edita teléfonos de WhatsApp o consulta cuántas veces ha visitado el taller cada persona.',
  },
  {
    name: '8. Motos',
    purpose: 'Catálogo de todas las motocicletas registradas con marca, modelo, año, placas y número de serie (VIN).',
    howTo: 'Registra nuevas motos vinculadas a un cliente o busca una placa para ver su historial completo de servicios.',
  },
  {
    name: '9. Cotización & Cobro',
    purpose: 'Calcular el total a pagar, registrar anticipos/abonos, cobrar saldo pendiente, emitir ticket y enviar WhatsApp.',
    howTo: 'Abre la orden, revisa mano de obra y refacciones, registra el pago recibido y usa "Imprimir Ticket" o "Enviar WhatsApp" para compartir el resumen al cliente.',
  },
  {
    name: '10. Quejas & CRM',
    purpose: 'Capturar cualquier comentario o inconformidad del cliente para darle pronta atención.',
    howTo: 'Registra el motivo, dale seguimiento con el taller y marca como resuelta cuando el cliente quede satisfecho.',
  },
  {
    name: '11. Campañas WhatsApp',
    purpose: 'Atraer clientes de regreso mediante recordatorios de afinación, servicio o promociones por WhatsApp.',
    howTo: 'Selecciona el tipo de campaña o cliente objetivo y presiona el botón de WhatsApp para abrir el mensaje ya redactado listo para enviar.',
  },
  {
    name: '12. Notificaciones',
    purpose: 'Recibir avisos instantáneos cuando el mecánico reporta un hallazgo extra o termina una moto.',
    howTo: 'Toca la alerta flotante o abre este módulo para ir directo a la orden que requiere atención con el cliente.',
  },
  {
    name: '13. Mi Perfil',
    purpose: 'Editar tus datos personales, descargar este Manual y cambiar tu contraseña.',
    howTo: 'Actualiza tu información de contacto y presiona "Guardar Cambios".',
  },
]);

drawCalloutBox(
  'Tip de Oro para Recepción: Fotos + Anticipo + WhatsApp',
  'Al hacer el Check-in, toma al menos 3 fotos (frente, ambos costados y tablero). Si el cliente deja anticipo, regístralo en "Cotización & Cobro": el sistema restará el abono automáticamente para mostrar el saldo exacto al entregar.',
  'gray'
);

// ============================================================================
// PAGE 8: ROL 3 - MECÁNICO / TALLER (1 CRISP PAGE)
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '5',
  'Manual por Rol: Mecánico / Taller',
  'Ejecución de reparaciones, control de tiempos, pedido de refacciones y pruebas de calidad.'
);

drawRoleBanner(
  '3',
  'MECÁNICO / TALLER',
  'Técnicos y Mecánicos de Motocicletas',
  'Enfocado 100% en trabajar rápido desde su celular o tablet en el banco de trabajo. Ve únicamente sus motos asignadas, mide tiempos, pide piezas a Almacén sin caminar a la oficina, toma fotos de fallas extra y valida la calidad final.'
);

drawModulesTable(
  [
    {
      name: '1. Trabajos Asignados',
      purpose: 'Ver la lista exacta de motocicletas que te fueron asignadas y su estatus actual.',
      howTo: 'Abre la orden que vas a atender, revisa la falla reportada en recepción, escribe tu diagnóstico técnico y sube fotos de evidencia si es necesario.',
    },
    {
      name: '2. Control de Horas',
      purpose: 'Medir el tiempo real que toma cada servicio o reparación.',
      howTo: 'Presiona "Iniciar" cuando empieces a trabajar en la moto, "Pausar" si te detienes a esperar piezas y "Finalizar" al concluir la mano de obra.',
    },
    {
      name: '3. Trabajos Adicionales',
      purpose: 'Reportar fallas ocultas descubiertas al desarmar la moto (ej. balatas gastadas, retén roto) para que el cliente autorice.',
      howTo: 'Selecciona la orden, describe el hallazgo y costo estimado, presiona "Tomar Foto" para mostrar la pieza dañada y guarda. Recepción recibirá alerta automática.',
    },
    {
      name: '4. Pedir Refacciones',
      purpose: 'Solicitar piezas, aceites o consumibles al Almacén directamente desde tu lugar de trabajo.',
      howTo: 'Elige la orden de la moto, busca la refacción, indica la cantidad y envíala. Almacén recibirá un aviso con sonido para preparártela.',
    },
    {
      name: '5. Garantías & Reingresos',
      purpose: 'Identificar y atender con prioridad motos que regresan por garantía o revisión posterior.',
      howTo: 'Consulta los antecedentes del servicio anterior, documenta la causa técnica y registra la corrección realizada.',
    },
    {
      name: '6. Pruebas & Calidad',
      purpose: 'Verificar que la motocicleta salga segura y sin detalles antes de entregarla al cliente.',
      howTo: 'Marca los puntos del checklist (frenos, luces, niveles, prueba de manejo), toma fotos finales y cambia la orden a "Listo para entrega" (avisa a Recepción).',
    },
    {
      name: '7. Notificaciones',
      purpose: 'Enterarte al instante cuando te asignan una moto nueva, Almacén surtió tus piezas o el cliente aprobó un adicional.',
      howTo: 'Toca la ventana flotante o entra aquí para abrir la orden correspondiente.',
    },
    {
      name: '8. Mi Perfil',
      purpose: 'Actualizar tu nombre, especialidad mecánica y contraseña.',
      howTo: 'Edita tus datos o cambia tu contraseña de manera segura en cualquier momento.',
    },
  ],
  true
);

drawCalloutBox(
  'Consejo clave para Mecánicos',
  'Siempre que detectes una pieza dañada adicional, toma una foto clara con la cámara antes de cambiarla. Cuando el cliente ve la foto real de su moto en WhatsApp o en su Portal, autoriza el presupuesto mucho más rápido y con total confianza.',
  'red'
);

// ============================================================================
// PAGE 9: ROL 4 - CONTROL DE MARCAS (1 CRISP PAGE)
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '6',
  'Manual por Rol: Control de Marcas',
  'Gestión especializada de armado, activaciones, garantías y cobranza para 6 marcas oficiales.'
);

drawRoleBanner(
  '4',
  'CONTROL DE MARCAS',
  'Encargado de Garantías, Gestor de Agencias y Ensamble de Marcas',
  'Centraliza el trabajo con las 6 marcas oficiales que atiende el taller. Sustituye hojas sueltas de Excel por controles organizados con búsqueda por VIN/chasis, fotos de evidencia, seguimiento de facturación y exportación a Excel.'
);

drawModulesTable(
  [
    {
      name: '1. Vento',
      purpose: 'Control de VIN, tickets de servicio, activaciones, plataforma Ventonet y facturación Vento.',
      howTo: 'Registra cada unidad con su VIN y ticket, sube fotos de evidencia, actualiza el estatus en Ventonet y marca cuando quede facturada y cobrada.',
    },
    {
      name: '2. Dinamo',
      purpose: 'Control de números de chasis, agencias, gestores, prepagos y cobranza Dinamo.',
      howTo: 'Captura la agencia y gestor asignado, da seguimiento al estatus de prepago/autorización y controla el monto por cobrar.',
    },
    {
      name: '3. MB Motos',
      purpose: 'Control de tiendas, folios de cobro, armado de unidades y garantías MB Motos.',
      howTo: 'Registra tienda de origen, folio de cobro y tipo de servicio (armado o garantía), adjuntando las fotos que exige la marca.',
    },
    {
      name: '4. BDS',
      purpose: 'Control de modelos, facturas y cobro por unidad para BDS Motos.',
      howTo: 'Lleva el listado de unidades atendidas con su factura correspondiente y verifica qué pagos ya ingresaron.',
    },
    {
      name: '5. Veloci',
      purpose: 'Control integral de VIN, armado, activación, garantía y cobranza Veloci.',
      howTo: 'Registra cada moto por VIN, marca si corresponde a armado, activación o garantía, adjunta fotos y lleva el estatus de cobro.',
    },
    {
      name: '6. Carabela',
      purpose: 'Control oficial de garantías, armado y cobro para motocicletas Carabela.',
      howTo: 'Captura los datos de la unidad y evidencia fotográfica; actualiza el estatus hasta confirmar el pago oficial.',
    },
    {
      name: '7. Notificaciones y Perfil',
      purpose: 'Recibir alertas relacionadas con marcas y gestionar tus datos de usuario.',
      howTo: 'Revisa tus avisos pendientes en Notificaciones y mantén actualizada tu contraseña en Mi Perfil.',
    },
  ],
  true
);

drawCalloutBox(
  'Importar y Exportar Excel + Fotos en todas las Marcas',
  'En cualquiera de las 6 pestañas puedes usar "Exportar Excel" para enviar tu reporte mensual a la marca o contabilidad, "Importar Excel" para cargar listados masivos, y el botón de cámara para adjuntar evidencias de placa, VIN o pieza dañada.',
  'red'
);

// ============================================================================
// PAGE 10: ROL 5 - ALMACÉN Y REFACCIONES (1 CRISP PAGE)
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '7',
  'Manual por Rol: Almacén y Refacciones',
  'Control exacto de entradas, salidas a taller, compras, auditorías y alertas de stock bajo.'
);

drawRoleBanner(
  '5',
  'ALMACÉN & REFACCIONES',
  'Encargado de Almacén, Refaccionaria y Compras',
  'Garantiza que nunca falten piezas clave y que cada refacción entregada a un mecánico o vendida en mostrador quede registrada con exactitud. Evita fugas de inventario mediante el Kardex y conteos físicos.'
);

drawModulesTable(
  [
    {
      name: '1. Catálogo de Repuestos',
      purpose: 'Consultar y mantener al día todas las piezas, aceites, filtros y consumibles con su stock actual.',
      howTo: 'Busca cualquier producto por nombre, código o categoría. Agrega refacciones nuevas y define su stock mínimo para activar alertas automáticas.',
    },
    {
      name: '2. Surtir a Taller',
      purpose: 'Ver las refacciones que están pidiendo los mecánicos para las órdenes activas.',
      howTo: 'Revisa cada solicitud pendiente, entrega físicamente la pieza al mecánico y presiona "Surtir". El sistema descuenta el inventario y avisa al mecánico.',
    },
    {
      name: '3. Compras & Proveedores',
      purpose: 'Registrar las facturas y compras de mercancía nueva que llegan al taller.',
      howTo: 'Selecciona el proveedor, agrega las piezas compradas con su cantidad y costo unitario, y guarda para sumar automáticamente al inventario.',
    },
    {
      name: '4. Kardex de Movimientos',
      purpose: 'Consultar el historial completo de cada entrada, salida o ajuste de cualquier producto.',
      howTo: 'Filtra por producto o fecha para saber exactamente quién sacó una pieza, para qué orden fue y cuántas existencias quedaron después.',
    },
    {
      name: '5. Taller vs Mostrador',
      purpose: 'Comparar cuánto inventario se utiliza en reparaciones del taller frente a ventas directas de mostrador.',
      howTo: 'Consulta las gráficas y tablas comparativas para planificar mejor tus compras de refacciones de mayor rotación.',
    },
    {
      name: '6. Conteo Físico vs Sistema',
      purpose: 'Realizar inventarios físicos periódicos para verificar que lo que hay en anaquel coincida con el sistema.',
      howTo: 'Escribe la cantidad real contada en anaquel; el sistema te mostrará las diferencias y te permitirá registrar el ajuste justificado.',
    },
    {
      name: '7. Alertas Bajo Stock',
      purpose: 'Mostrar automáticamente los productos que ya llegaron a su mínimo o están agotados.',
      howTo: 'Revisa esta lista antes de hacer pedidos a tus proveedores para resurtir a tiempo y evitar retrasos en el taller.',
    },
    {
      name: '8. Notificaciones y Perfil',
      purpose: 'Recibir alertas sonoras al instante cuando un mecánico solicita piezas o un artículo cae en stock bajo.',
      howTo: 'Toca la alerta para ir directo a "Surtir a Taller" o "Alertas Bajo Stock". En Mi Perfil puedes cambiar tu contraseña.',
    },
  ],
  true
);

drawCalloutBox(
  'Consejo clave para Almacén: Inventario siempre exacto',
  'Nunca entregues una refacción sin presionar "Surtir" en la solicitud del mecánico (o registrarla en Venta Mostrador). Así el Kardex registrará cada movimiento automáticamente y tus conteos físicos cuadrarán sin sorpresas.',
  'gray'
);

// ============================================================================
// PAGE 11: ROL 6 - PORTAL DE CLIENTES (1 CRISP PAGE)
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '8',
  'Manual por Rol: Portal de Clientes',
  'Transparencia moderna para que el dueño de la motocicleta siga su servicio desde el celular.'
);

drawRoleBanner(
  '6',
  'PORTAL DE CLIENTES',
  'Clientes y Propietarios de Motocicletas',
  'Brinda una experiencia profesional y transparente que distingue a QROMOTOS de otros talleres. El cliente puede ver cómo va su moto sin necesidad de llamar por teléfono, ver fotos del trabajo y aprobar cotizaciones en segundos.'
);

drawModulesTable([
  {
    name: '1. Estatus en Vivo',
    purpose: 'Mostrar en qué etapa exacta está su motocicleta (Recepción, Diagnóstico, Reparación, Calidad o Lista).',
    howTo: 'Al entrar, el cliente ve su barra de progreso actualizada en tiempo real y puede ver las fotos de evidencia que subió el taller (solo consulta).',
  },
  {
    name: '2. Aprobar Cotización',
    purpose: 'Revisar el presupuesto de mano de obra, refacciones y trabajos adicionales sugeridos por el mecánico.',
    howTo: 'El cliente lee el detalle de precios y presiona "Aprobar" para autorizar al taller a continuar con la reparación de inmediato.',
  },
  {
    name: '3. Carnet de Servicio',
    purpose: 'Consultar el historial digital de todos los mantenimientos y reparaciones hechas a su moto en QROMOTOS.',
    howTo: 'Revisa fechas, kilometrajes y trabajos anteriores; ideal para llevar control de afinaciones y dar mayor valor de reventa a su moto.',
  },
  {
    name: '4. Quejas & Satisfacción',
    purpose: 'Calificar la atención recibida o enviar cualquier comentario o sugerencia al taller.',
    howTo: 'Llena el formulario sencillo; el Administrador y Recepción reciben el reporte al momento para atenderlo.',
  },
  {
    name: '5. Soporte & Garantía',
    purpose: 'Consultar las políticas de garantía del servicio y contactar rápidamente al taller.',
    howTo: 'Encuentra los datos de contacto oficial de QROMOTOS y los términos de garantía aplicables a su reparación.',
  },
  {
    name: '6. Mi Perfil',
    purpose: 'Mantener actualizados su teléfono, correo y contraseña privada.',
    howTo: 'Actualiza sus datos de contacto para asegurar que reciba todos los avisos por WhatsApp sin problema.',
  },
]);

drawCalloutBox(
  'Privacidad Garantizada para tus Clientes',
  'El cliente solo puede ver la información, fotografías y carnet de sus propias motocicletas. Nunca tiene acceso a datos internos del taller, costos de proveedor ni información de otros clientes.',
  'red'
);

// ============================================================================
// PAGE 12: BUENAS PRÁCTICAS Y PREGUNTAS FRECUENTES (1 CRISP FINAL PAGE)
// ============================================================================
doc.addPage();
y = 20;

drawSectionHeader(
  '9',
  'Buenas Prácticas y Preguntas Frecuentes',
  'Recomendaciones prácticas para aprovechar el sistema al 100% desde el primer día.'
);

drawSubheading('5 Reglas de Oro para el Éxito del Taller');

const bestPractices = [
  ['1. Fotos en cada Check-in', 'Toma siempre fotos al recibir la moto (frente, lados, tablero). Evita malentendidos sobre rayones o piezas faltantes.'],
  ['2. Todo pasa por Almacén', 'Asegúrate de que el mecánico pida las refacciones en la app y Almacén presione "Surtir". Así tu inventario siempre cuadrará.'],
  ['3. Corte de Caja diario', 'Al cerrar el día, Recepción revisa su caja y pagos recibidos (efectivo, tarjeta y transferencia) para evitar descuadres.'],
  ['4. Gastos al día = SAT listo', 'Registra cada gasto en el momento que ocurre. Al fin de mes solo descargas el PDF y se lo envías a tu contadora en 1 clic.'],
  ['5. Contraseñas personales', 'Cada empleado debe usar su propio usuario. Nunca compartas la cuenta de Administrador con otros puestos.'],
];

autoTable(doc, {
  startY: y,
  margin: { left: MARGIN_X, right: MARGIN_X, top: 20, bottom: 18 },
  rowPageBreak: 'avoid',
  body: bestPractices,
  theme: 'grid',
  styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.6, textColor: DARK_GRAY, lineColor: BORDER_GRAY, lineWidth: 0.25 },
  columnStyles: {
    0: { cellWidth: 48, fontStyle: 'bold', textColor: RED },
    1: { cellWidth: CONTENT_W - 48 },
  },
});

y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 6;

drawSubheading('Preguntas Frecuentes (Ayuda Rápida)');

const faqs = [
  ['¿Puedo usar QROMOTOS desde mi celular?', 'Sí. Funciona en cualquier Android o iPhone. Solo entra desde el navegador y presiona "Instalar App" en la barra superior para tener el icono en tu pantalla.'],
  ['¿Qué pasa si se va el internet unos minutos?', 'Verás una barra avisando "Modo Sin Conexión". En cuanto regrese el internet, presiona el botón verde de Sincronizar arriba para actualizar todo.'],
  ['¿Por qué no abre mi cámara al tomar evidencia?', 'Revisa los permisos de tu navegador (icono de candado junto a la dirección web) y verifica que el permiso de Cámara esté en "Permitir".'],
  ['¿Por qué no suena el "beep" de las notificaciones?', 'Los navegadores piden que hayas tocado la pantalla al menos una vez tras iniciar sesión y que tu dispositivo no esté en silencio.'],
  ['¿Olvidé mi contraseña, qué hago?', 'Pide al Administrador que entre a "Personal & Usuarios", seleccione tu cuenta y te asigne una nueva contraseña temporal. Luego cámbiala en "Mi Perfil".'],
];

autoTable(doc, {
  startY: y,
  margin: { left: MARGIN_X, right: MARGIN_X, top: 20, bottom: 18 },
  rowPageBreak: 'avoid',
  head: [['Pregunta común', 'Respuesta sencilla']],
  body: faqs,
  theme: 'grid',
  styles: { font: 'helvetica', fontSize: 8.4, cellPadding: 2.6, textColor: DARK_GRAY, lineColor: BORDER_GRAY, lineWidth: 0.25 },
  headStyles: { fillColor: BLACK, textColor: WHITE, fontStyle: 'bold', fontSize: 8.6 },
  columnStyles: {
    0: { cellWidth: 62, fontStyle: 'bold', textColor: BLACK },
    1: { cellWidth: CONTENT_W - 62 },
  },
});

y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 8;

drawCalloutBox(
  '¿Necesitas descargar una copia nueva de este Manual?',
  'Cualquier usuario puede volver a descargar este Manual de Usuario en PDF en todo momento desde el módulo "Mi Perfil" dentro de la aplicación QROMOTOS.',
  'red'
);

// ============================================================================
// RUNNING HEADER & FOOTER ON ALL CONTENT PAGES (PAGES 2..N)
// ============================================================================
const totalPages = doc.getNumberOfPages();
for (let p = 2; p <= totalPages; p++) {
  doc.setPage(p);

  doc.setFillColor(...BLACK);
  doc.rect(0, 0, PAGE_W, 12, 'F');
  doc.setFillColor(...RED);
  doc.rect(0, 12, PAGE_W, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...WHITE);
  doc.text('QROMOTOS  |  Manual de Usuario y Guía de Operación', MARGIN_X, 7.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(200, 200, 200);
  doc.text('Guía por Rol y Módulo', PAGE_W - MARGIN_X, 7.8, { align: 'right' });

  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, PAGE_H - 14, PAGE_W - MARGIN_X, PAGE_H - 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED_GRAY);
  doc.text('QROMOTOS — Sistema Integral de Taller de Motocicletas', MARGIN_X, PAGE_H - 9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  doc.text(`Página ${p} de ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 9, { align: 'right' });
}

const outPath = path.resolve('public/Manual_Usuario_QROMOTOS.pdf');
const arrayBuf = doc.output('arraybuffer');
fs.writeFileSync(outPath, Buffer.from(arrayBuf));

console.log(`PDF generado correctamente en: ${outPath}`);
console.log(`Total de páginas: ${totalPages}`);
console.log(`Tamaño: ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB`);
