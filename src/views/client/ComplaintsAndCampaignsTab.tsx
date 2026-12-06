import React, { useState, useMemo, useEffect } from 'react';
import { useCRM } from '../../context/CRMContext';
import { CustomerComplaint, ServiceOrder } from '../../types/crm';
import { formatOrderFolio } from '../../lib/security';
import {
  HeartHandshake,
  CheckCircle2,
  Send,
  Sparkles,
  ShieldCheck,
  User,
  Lock,
  Filter,
} from 'lucide-react';

interface ComplaintsAndCampaignsProps {
  mode: 'complaints' | 'campaigns';
  matchedOrder?: ServiceOrder | null;
  scopedOrder?: ServiceOrder | null;
  scopedComplaints?: CustomerComplaint[];
  onSubmitScopedComplaint?: (type: CustomerComplaint['type'], description: string) => Promise<boolean>;
  isStaffView?: boolean;
}

export const ComplaintsAndCampaignsTab: React.FC<ComplaintsAndCampaignsProps> = ({
  mode,
  matchedOrder,
  scopedOrder,
  scopedComplaints,
  onSubmitScopedComplaint,
  isStaffView = false,
}) => {
  const {
    complaints,
    customers,
    motorcycles,
    orders,
    addComplaint,
    resolveComplaint,
    settings,
    showToast,
  } = useCRM();

  const activeOrder = scopedOrder ?? matchedOrder ?? null;

  // Complaint state
  const [complaintType, setComplaintType] = useState<CustomerComplaint['type']>('queja_calidad');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [complaintSubmitted, setComplaintSubmitted] = useState(false);

  // Staff-only state for filing a complaint on behalf of a customer/order
  const [staffOrderId, setStaffOrderId] = useState<string>('');
  const [staffCustomerName, setStaffCustomerName] = useState<string>('');
  const [staffCustomerPhone, setStaffCustomerPhone] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'abierta' | 'resuelta'>('all');

  // Resolution modal (Admin / Reception only)
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolutionText, setResolutionText] = useState('');

  // Campaigns recipient selector (Staff view)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  useEffect(() => {
    if (isStaffView && !selectedCustomerId && customers.length > 0) {
      setSelectedCustomerId(customers[0].id);
    }
  }, [isStaffView, customers, selectedCustomerId]);

  const selectedCustomer = useMemo(() => {
    if (!isStaffView) return null;
    return customers.find((c) => c.id === selectedCustomerId) || null;
  }, [isStaffView, customers, selectedCustomerId]);

  const selectedCustomerMoto = useMemo(() => {
    if (!selectedCustomer) return null;
    return motorcycles.find((m) => m.customerId === selectedCustomer.id) || null;
  }, [selectedCustomer, motorcycles]);

  const normalizeDigits = (phone?: string) => (phone || '').replace(/[^0-9]/g, '');

  // PRIVACY: Client portal sees ONLY complaints belonging to their active matched order/customer
  const visibleComplaints = useMemo(() => {
    let list = scopedComplaints ?? complaints;
    if (!isStaffView && !scopedComplaints) {
      if (!activeOrder) return [];
      const orderPhone = normalizeDigits(activeOrder.customerPhone);
      list = complaints.filter((c) => {
        if (c.orderId && c.orderId === activeOrder.id) return true;
        if (c.customerId && activeOrder.customerId && c.customerId === activeOrder.customerId) return true;
        if (orderPhone.length >= 7 && normalizeDigits(c.customerPhone) === orderPhone) return true;
        return false;
      });
    }
    if (statusFilter !== 'all') {
      list = list.filter((c) => c.status === statusFilter);
    }
    return list;
  }, [scopedComplaints, complaints, isStaffView, activeOrder, statusFilter]);

  const openCount = useMemo(
    () => (isStaffView ? complaints : visibleComplaints).filter((c) => c.status !== 'resuelta').length,
    [complaints, visibleComplaints, isStaffView]
  );

  const resolvedCount = useMemo(
    () => (isStaffView ? complaints : visibleComplaints).filter((c) => c.status === 'resuelta').length,
    [complaints, visibleComplaints, isStaffView]
  );

  const handleStaffOrderPick = (orderId: string) => {
    setStaffOrderId(orderId);
    const ord = orders.find((o) => o.id === orderId);
    if (ord) {
      setStaffCustomerName(ord.customerName);
      setStaffCustomerPhone(ord.customerPhone);
    }
  };

  const handleRegisterComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintDesc.trim()) return;

    if (!isStaffView) {
      if (!activeOrder) {
        showToast('Primero consulta tu orden con tu placa o folio para enviar una queja.', 'error');
        return;
      }
      if (onSubmitScopedComplaint) {
        const ok = await onSubmitScopedComplaint(complaintType, complaintDesc.trim());
        if (!ok) return;
      } else {
        addComplaint({
          customerId: activeOrder.customerId,
          customerName: activeOrder.customerName,
          customerPhone: activeOrder.customerPhone,
          orderId: activeOrder.id,
          type: complaintType,
          description: complaintDesc.trim(),
          status: 'abierta',
        });
      }
    } else {
      const ord = orders.find((o) => o.id === staffOrderId);
      const finalName = staffCustomerName.trim() || ord?.customerName || '';
      const finalPhone = staffCustomerPhone.trim() || ord?.customerPhone || '';
      if (!finalName) {
        showToast('Selecciona una orden o indica el nombre del cliente.', 'error');
        return;
      }
      addComplaint({
        customerId: ord?.customerId || 'cust-manual',
        customerName: finalName,
        customerPhone: finalPhone || 'N/E',
        orderId: ord?.id,
        type: complaintType,
        description: complaintDesc.trim(),
        status: 'abierta',
      });
      setStaffOrderId('');
      setStaffCustomerName('');
      setStaffCustomerPhone('');
    }

    setComplaintDesc('');
    setComplaintSubmitted(true);
    showToast('Queja / reporte registrado correctamente.', 'success');
    setTimeout(() => setComplaintSubmitted(false), 4000);
  };

  const handleConfirmResolve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStaffView || !resolvingId || !resolutionText.trim()) return;

    resolveComplaint(resolvingId, resolutionText.trim());
    showToast('Resolución guardada y queja marcada como resuelta.', 'success');
    setResolvingId(null);
    setResolutionText('');
  };

  // Campaign recipient data
  const campaignRecipientName = isStaffView
    ? selectedCustomer?.fullName || 'estimado cliente'
    : activeOrder?.customerName || 'amigo motero';
  const campaignRecipientPhone = isStaffView
    ? selectedCustomer?.whatsapp || selectedCustomer?.phone || ''
    : activeOrder?.customerPhone || '';
  const campaignMotoLabel = isStaffView
    ? selectedCustomerMoto
      ? `${selectedCustomerMoto.brand} ${selectedCustomerMoto.model}`
      : 'moto'
    : activeOrder
    ? `${activeOrder.motorcycleInfo.brand} ${activeOrder.motorcycleInfo.model}`
    : 'moto';

  const campaigns = [
    {
      id: 'cmp-1',
      title: 'Recordatorio de Próximo Servicio Preventivo',
      type: 'recordatorio',
      description: 'Envío automático al cumplir 3,000 km o 3 meses del último servicio.',
      template: `¡Hola ${campaignRecipientName}! Te saluda el equipo de ${settings.workshopName}. Notamos que tu ${campaignMotoLabel} está próxima a su mantenimiento preventivo. Agenda tu cita y recibe una revisión de frenos y lubricación de cadena de cortesía.`,
    },
    {
      id: 'cmp-2',
      title: 'Agradecimiento Post-Entrega & Encuesta',
      type: 'agradecimiento',
      description: 'Mensaje 24 hrs después de que el cliente retira su motocicleta del taller.',
      template: `¡Hola ${campaignRecipientName}! Gracias por confiar en ${settings.workshopName}. ¿Cómo sentiste tu ${campaignMotoLabel} en el camino? Tu satisfacción es nuestra prioridad. Tu servicio cuenta con 90 días de garantía oficial PROFECO.`,
    },
    {
      id: 'cmp-3',
      title: 'Oferta Especial del Mes: Afinación Mayor con 15% OFF',
      type: 'oferta',
      description: 'Campaña comercial para reactivación de clientes con más de 6 meses sin visita.',
      template: `¡Hola ${campaignRecipientName}! Aprovecha este mes en ${settings.workshopName}: 15% de descuento en Afinación Mayor (incluye bujía, aceite sintético y sincronización). Válido al mostrar este mensaje.`,
    },
    {
      id: 'cmp-4',
      title: 'Felicitación de Cumpleaños + Regalo en Taller',
      type: 'cumpleanos',
      description: 'Contacto personalizado en la fecha de cumpleaños del cliente registrado.',
      template: `¡Feliz Cumpleaños ${campaignRecipientName}! Todo el equipo de ${settings.workshopName} te desea excelentes rutas. Pasa al taller durante este mes y te regalamos el lavado y detallado de tu motocicleta.`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* --- MODO 1: QUEJAS & SATISFACCIÓN --- */}
      {mode === 'complaints' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#DD040F]/10 text-[#DD040F]">
                {isStaffView ? 'CRM Operativo • Gestión de Inconformidades' : 'Atención Inmediata & Garantía de Calidad'}
              </span>
              <h2 className="text-xl font-black text-[#010101] tracking-tight mt-1">
                Registro y Seguimiento de Quejas & Inconformidades
              </h2>
              <p className="text-xs text-neutral-500">
                {isStaffView
                  ? 'Administra quejas registradas por clientes en el portal o en recepción y documenta su resolución oficial.'
                  : 'Nos comprometemos a resolver cualquier inquietud sobre la calidad de tu servicio, tiempos de entrega o atención.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-center">
                <span className="text-[10px] uppercase font-bold text-rose-700 block">Abiertas</span>
                <span className="font-mono font-black text-base text-rose-800">{openCount}</span>
              </div>
              <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                <span className="text-[10px] uppercase font-bold text-emerald-700 block">Resueltas</span>
                <span className="font-mono font-black text-base text-emerald-800">{resolvedCount}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Formulario para registrar queja */}
            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
              <h3 className="font-extrabold text-sm text-[#010101] flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-[#DD040F]" />
                <span>Registrar Nueva Inconformidad</span>
              </h3>

              {!isStaffView && activeOrder && (
                <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-[11px] text-neutral-600">
                  Vinculado a tu orden <strong className="font-mono text-[#010101]">{formatOrderFolio(activeOrder)}</strong> ({activeOrder.motorcycleInfo.brand} {activeOrder.motorcycleInfo.model})
                </div>
              )}

              {complaintSubmitted && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isStaffView
                      ? 'Reporte registrado en el historial de CRM.'
                      : 'Tu reporte fue recibido. La dirección del taller se comunicará contigo de inmediato.'}
                  </span>
                </div>
              )}

              <form onSubmit={handleRegisterComplaint} className="space-y-3 text-xs">
                {isStaffView && (
                  <>
                    <div>
                      <label className="block font-bold text-neutral-700 mb-1">Vincular a Orden (Opcional)</label>
                      <select
                        value={staffOrderId}
                        onChange={(e) => handleStaffOrderPick(e.target.value)}
                        className="w-full border border-neutral-300 rounded-lg p-2 text-xs outline-none focus:ring-1 focus:ring-[#DD040F]"
                      >
                        <option value="">-- Sin orden específica --</option>
                        {orders.map((o) => (
                          <option key={o.id} value={o.id}>
                            {formatOrderFolio(o)} • {o.customerName} ({o.motorcycleInfo.plate})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-neutral-700 mb-1">Cliente *</label>
                        <input
                          type="text"
                          required
                          placeholder="Nombre del cliente"
                          value={staffCustomerName}
                          onChange={(e) => setStaffCustomerName(e.target.value)}
                          className="w-full border border-neutral-300 rounded-lg p-2 text-xs outline-none focus:ring-1 focus:ring-[#DD040F]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-neutral-700 mb-1">Teléfono</label>
                        <input
                          type="text"
                          placeholder="442-000-0000"
                          value={staffCustomerPhone}
                          onChange={(e) => setStaffCustomerPhone(e.target.value)}
                          className="w-full border border-neutral-300 rounded-lg p-2 text-xs outline-none focus:ring-1 focus:ring-[#DD040F]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Motivo / Tipo de Queja *</label>
                  <select
                    value={complaintType}
                    onChange={(e) => setComplaintType(e.target.value as CustomerComplaint['type'])}
                    className="w-full border border-neutral-300 rounded-lg p-2 text-xs outline-none focus:ring-1 focus:ring-[#DD040F]"
                  >
                    <option value="queja_calidad">Calidad del Trabajo / Falla Persistente</option>
                    <option value="demora">Demora en la Fecha de Entrega</option>
                    <option value="costo">Inconformidad con el Costo / Presupuesto</option>
                    <option value="atencion">Atención o Trato del Personal</option>
                    <option value="garantia">Solicitud de Garantía PROFECO 90 días</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">
                    Describe lo sucedido con detalle *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Cuéntanos el motivo de la queja para resolverlo..."
                    value={complaintDesc}
                    onChange={(e) => setComplaintDesc(e.target.value)}
                    className="w-full border border-neutral-300 rounded-lg p-2 text-xs outline-none focus:ring-1 focus:ring-[#DD040F]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#DD040F] text-white rounded-xl font-bold text-xs hover:bg-red-700 transition shadow-sm shadow-[#DD040F]/30 cursor-pointer"
                >
                  {isStaffView ? 'Registrar Reporte en CRM' : 'Enviar Queja a Dirección'}
                </button>
              </form>
            </div>

            {/* Historial de quejas y resoluciones */}
            <div className="md:col-span-2 bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-extrabold text-sm text-[#010101] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>
                    {isStaffView
                      ? `Seguimiento de Quejas Registradas (${visibleComplaints.length})`
                      : `Tus Reportes & Resoluciones (${visibleComplaints.length})`}
                  </span>
                </h3>

                {isStaffView && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <Filter className="w-3.5 h-3.5 text-neutral-400" />
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'all' | 'abierta' | 'resuelta')}
                      className="border border-neutral-300 rounded-lg px-2 py-1 text-xs font-semibold bg-neutral-50"
                    >
                      <option value="all">Todas</option>
                      <option value="abierta">Solo Abiertas</option>
                      <option value="resuelta">Solo Resueltas</option>
                    </select>
                  </div>
                )}
              </div>

              {visibleComplaints.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-400 space-y-1">
                  <Lock className="w-6 h-6 mx-auto text-neutral-300" />
                  <p>
                    {isStaffView
                      ? 'No hay quejas registradas con el filtro actual.'
                      : 'No tienes quejas registradas para esta orden.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleComplaints.map((c) => {
                    const linkedOrd = c.orderId ? orders.find((o) => o.id === c.orderId) : undefined;
                    return (
                      <div
                        key={c.id}
                        className={`p-4 rounded-xl border space-y-2 text-xs ${
                          c.status === 'resuelta'
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-rose-50/50 border-rose-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#010101] capitalize">
                              {c.type.replace(/_/g, ' ')}
                            </span>
                            {(linkedOrd || c.orderId) && (
                              <span className="px-2 py-0.5 rounded bg-neutral-900 text-white font-mono text-[10px] font-bold">
                                {linkedOrd ? formatOrderFolio(linkedOrd) : c.orderId}
                              </span>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              c.status === 'resuelta'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="text-neutral-700">{c.description}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-neutral-500 pt-1 border-t border-neutral-200/50">
                          <span>
                            Reportó: <strong className="text-neutral-700">{c.customerName}</strong> ({c.customerPhone})
                          </span>
                          <span>Fecha: {c.date}</span>
                        </div>

                        {c.resolutionNotes && (
                          <div className="bg-white p-2.5 rounded-lg border border-emerald-300 text-[11px] text-emerald-900 mt-2">
                            <span className="font-bold block">Resolución Oficial del Taller:</span>
                            {c.resolutionNotes}
                          </div>
                        )}

                        {isStaffView && c.status !== 'resuelta' && (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setResolvingId(c.id);
                                setResolutionText('');
                              }}
                              className="px-3 py-1 bg-neutral-900 text-white rounded-lg text-[10px] font-bold hover:bg-black transition cursor-pointer"
                            >
                              Dictaminar & Resolver Queja
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Modal Resolver Queja (Solo Staff) */}
          {isStaffView && resolvingId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
              <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-neutral-200">
                <div className="bg-[#010101] px-5 py-4 text-white flex items-center justify-between">
                  <h3 className="font-black text-sm">Dictaminar Solución a Queja</h3>
                  <button
                    type="button"
                    onClick={() => setResolvingId(null)}
                    className="text-neutral-400 hover:text-white cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <form onSubmit={handleConfirmResolve} className="p-5 space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-neutral-700 mb-1">
                      Solución ofrecida al cliente (descuento, garantía, cortesía) *
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Ej: Se acordó aplicar garantía de 90 días con mano de obra sin costo y cortesía de lubricación..."
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                      className="w-full border border-neutral-300 rounded-lg p-2 text-xs outline-none focus:ring-1 focus:ring-[#DD040F]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setResolvingId(null)}
                      className="px-4 py-2 border border-neutral-200 text-neutral-600 rounded-xl font-bold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 cursor-pointer"
                    >
                      Guardar Resolución
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- MODO 2: CAMPAÑAS COMERCIALES & CONTACTO AUTOMÁTICO --- */}
      {mode === 'campaigns' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#DD040F]/10 text-[#DD040F]">
                CRM de Fidelización & Marketing
              </span>
              <h2 className="text-xl font-black text-[#010101] tracking-tight mt-1">
                Campañas Comerciales & WhatsApp Directo
              </h2>
              <p className="text-xs text-neutral-500">
                Selecciona un cliente de tu cartera para personalizar y enviar mensajes de seguimiento, ofertas y recordatorios.
              </p>
            </div>

            {isStaffView && (
              <div className="min-w-[260px]">
                <label className="text-[10px] font-bold uppercase text-neutral-500 flex items-center gap-1 mb-1">
                  <User className="w-3 h-3 text-[#DD040F]" />
                  <span>Cliente Destinatario</span>
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8F9FA] border border-neutral-300 rounded-xl text-xs font-bold text-[#010101] focus:border-[#DD040F] outline-none"
                >
                  {customers.length === 0 ? (
                    <option value="">Sin clientes registrados</option>
                  ) : (
                    customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.whatsapp || c.phone})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((camp) => {
              const cleanPhone = normalizeDigits(campaignRecipientPhone);
              const waHref = cleanPhone
                ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(camp.template)}`
                : `https://wa.me/?text=${encodeURIComponent(camp.template)}`;
              return (
                <div
                  key={camp.id}
                  className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-neutral-100 text-neutral-700">
                        {camp.type}
                      </span>
                      <Sparkles className="w-3.5 h-3.5 text-[#DD040F]" />
                    </div>
                    <h4 className="font-extrabold text-sm text-[#010101]">{camp.title}</h4>
                    <p className="text-[11px] text-neutral-500 mt-1">{camp.description}</p>

                    <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200 mt-3 text-neutral-800 text-xs font-mono">
                      "{camp.template}"
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-neutral-400 font-mono truncate">
                      {cleanPhone ? `Destino: ${campaignRecipientPhone}` : 'Sin teléfono registrado'}
                    </span>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition shadow-xs shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar WhatsApp</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
