import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useCRM } from '../../context/CRMContext';
import { CustomerComplaint, ServiceOrder } from '../../types/crm';
import { formatOrderFolio, getOrderPaidAmount, getOrderBalance } from '../../lib/security';
import {
  Bike,
  Search,
  MessageCircle,
  Star,
  ShieldCheck,
  BookOpen,
  FileText,
  Lock,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2,
  Camera,
} from 'lucide-react';
import { HojaDeServicioPDFModal } from '../../components/HojaDeServicioPDFModal';
import { PhotoEvidenceUploader } from '../../components/PhotoEvidenceUploader';
import { ComplaintsAndCampaignsTab } from './ComplaintsAndCampaignsTab';

interface ClientPortalViewProps {
  activeModule?: string;
  onSelectModule?: (mod: string) => void;
}

export const ClientPortalView: React.FC<ClientPortalViewProps> = ({
  activeModule = 'status',
}) => {
  const {
    authUser,
    isAdminUser,
    orders,
    settings,
    toggleItemApproval,
    approveFinding,
    submitSatisfactionRating,
    clientLookupOrder,
    clientPerformOrderAction,
    showToast,
  } = useCRM();
  const [subTab, setSubTab] = useState<string>(activeModule);
  const isIsolatedClient = authUser?.role === 'client';

  useEffect(() => {
    if (activeModule) {
      setSubTab(activeModule);
    }
  }, [activeModule]);

  // PRIVACY: Never pre-fill another customer's plate or fall back to orders[0].
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [remoteOrder, setRemoteOrder] = useState<ServiceOrder | null>(null);
  const [remoteHistory, setRemoteHistory] = useState<ServiceOrder[]>([]);
  const [remoteComplaints, setRemoteComplaints] = useState<CustomerComplaint[]>([]);
  const [hasSearchedRemote, setHasSearchedRemote] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [pdfOrder, setPdfOrder] = useState<ServiceOrder | null>(null);

  const ownPhoneDigits = useMemo(() => {
    if (!authUser || authUser.role !== 'client') return '';
    return (authUser.phone || '').replace(/[^0-9]/g, '').slice(-10);
  }, [authUser]);

  const executeLookup = useCallback(
    async (rawQuery: string) => {
      const cleaned = rawQuery.trim();
      setSearchTerm(cleaned);
      setLookupError(null);

      if (cleaned.length < 3) {
        setRemoteOrder(null);
        setRemoteHistory([]);
        setRemoteComplaints([]);
        setHasSearchedRemote(false);
        return;
      }

      if (isIsolatedClient) {
        setLookupLoading(true);
        try {
          const res = await clientLookupOrder(cleaned);
          setHasSearchedRemote(true);
          if (!res.ok) {
            setLookupError(res.error || 'No se pudo consultar el estatus en el servidor.');
            setRemoteOrder(null);
            setRemoteHistory([]);
            setRemoteComplaints([]);
          } else if (res.found && res.order) {
            setRemoteOrder(res.order);
            setRemoteHistory(res.history || [res.order]);
            setRemoteComplaints(res.complaints || []);
          } else {
            setRemoteOrder(null);
            setRemoteHistory([]);
            setRemoteComplaints([]);
          }
        } finally {
          setLookupLoading(false);
        }
      }
    },
    [isIsolatedClient, clientLookupOrder]
  );

  // En modo Administrador (vista previa del portal) consulta en memoria local; en rol Cliente usa estrictamente la respuesta aislada del RPC
  const localMatchedOrder = useMemo(() => {
    if (isIsolatedClient) return null;
    const raw = searchTerm.trim();
    if (raw.length < 3) return null;
    const q = raw.toLowerCase();
    const qNormalized = q.replace(/^#/, '');
    const qDigits = raw.replace(/[^0-9]/g, '');

    return (
      orders.find((o) => {
        const plate = (o.motorcycleInfo.plate || '').trim().toLowerCase();
        const vin = (o.motorcycleInfo.vin || '').trim().toLowerCase();
        const folioStr = formatOrderFolio(o).toLowerCase();
        const orderNum = o.orderNumber ? String(o.orderNumber) : '';
        const phoneDigits = (o.customerPhone || '').replace(/[^0-9]/g, '');

        if (o.id.toLowerCase() === q || folioStr === q || folioStr === `#${qNormalized}`) return true;
        if (orderNum && (orderNum === qNormalized || `os-${orderNum}` === qNormalized)) return true;
        if (plate && plate === q) return true;
        if (vin && vin.length >= 6 && vin === q) return true;
        if (qDigits.length >= 10 && phoneDigits.endsWith(qDigits.slice(-10))) return true;
        return false;
      }) || null
    );
  }, [isIsolatedClient, orders, searchTerm]);

  const matchedOrder = isIsolatedClient ? remoteOrder : localMatchedOrder;

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeLookup(searchInput);
  };

  useEffect(() => {
    setRatingSubmitted(false);
    setRatingComment('');
    setRatingStars(5);
  }, [matchedOrder?.id]);

  const carnetOrders = useMemo(() => {
    if (!matchedOrder) return [];
    if (isIsolatedClient) {
      return remoteHistory.length > 0 ? remoteHistory : [matchedOrder];
    }
    const plateLower = (matchedOrder.motorcycleInfo.plate || '').trim().toLowerCase();
    return orders.filter((o) => {
      if (plateLower && (o.motorcycleInfo.plate || '').trim().toLowerCase() === plateLower) return true;
      if (o.motorcycleId && matchedOrder.motorcycleId && o.motorcycleId === matchedOrder.motorcycleId) return true;
      return o.id === matchedOrder.id;
    });
  }, [isIsolatedClient, remoteHistory, orders, matchedOrder]);

  const STEPS: { status: ServiceOrder['status']; label: string; desc: string }[] = [
    { status: 'pendiente', label: '1. Check-in', desc: 'Ingreso al taller' },
    { status: 'en_diagnostico', label: '2. Diagnóstico', desc: 'Revisión mecánica' },
    { status: 'esperando_aprobacion', label: '3. Presupuesto', desc: 'Validación de costos' },
    { status: 'en_reparacion', label: '4. En Reparación', desc: 'Manos a la obra' },
    { status: 'pruebas_calidad', label: '5. Calidad & Lavado', desc: 'Prueba de ruta' },
    { status: 'listo_entrega', label: '6. ¡Listo para Entrega!', desc: 'Pasa a recoger tu moto' },
  ];

  const getStepIndex = (status: ServiceOrder['status']) => {
    if (status === 'entregado') return 6;
    if (status === 'listo_entrega') return 5;
    if (status === 'pruebas_calidad') return 4;
    if (status === 'en_reparacion' || status === 'esperando_refaccion') return 3;
    if (status === 'esperando_aprobacion') return 2;
    if (status === 'en_diagnostico') return 1;
    return 0;
  };

  const currentStepIdx = matchedOrder ? getStepIndex(matchedOrder.status) : 0;
  const paidAmount = matchedOrder ? getOrderPaidAmount(matchedOrder) : 0;
  const remainingBalance = matchedOrder ? getOrderBalance(matchedOrder) : 0;

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedOrder) return;
    if (isIsolatedClient) {
      setActionBusy(true);
      try {
        const res = await clientPerformOrderAction(matchedOrder.id, 'submit_rating', {
          stars: ratingStars,
          comment: ratingComment,
        });
        if (!res.ok) {
          showToast(res.error || 'No se pudo enviar tu calificación.', 'error');
          return;
        }
        if (res.order) setRemoteOrder(res.order);
        setRatingSubmitted(true);
        showToast('¡Gracias por compartir tu calificación!', 'success');
      } finally {
        setActionBusy(false);
      }
      return;
    }
    submitSatisfactionRating(matchedOrder.id, ratingStars, ratingComment);
    setRatingSubmitted(true);
    showToast('¡Gracias por compartir tu calificación!', 'success');
  };

  const handleToggleItem = async (itemId: string, nextApproved: boolean) => {
    if (!matchedOrder) return;
    if (isIsolatedClient) {
      setActionBusy(true);
      try {
        const res = await clientPerformOrderAction(matchedOrder.id, 'toggle_item_approval', {
          itemId,
        });
        if (!res.ok) {
          showToast(res.error || 'No se pudo actualizar el concepto.', 'error');
          return;
        }
        if (res.order) setRemoteOrder(res.order);
        showToast(
          nextApproved ? 'Concepto autorizado en tu presupuesto.' : 'Concepto marcado como rechazado.',
          nextApproved ? 'success' : 'info'
        );
      } finally {
        setActionBusy(false);
      }
      return;
    }
    toggleItemApproval(matchedOrder.id, itemId, nextApproved);
    showToast(
      nextApproved ? 'Concepto autorizado en tu presupuesto.' : 'Concepto marcado como rechazado.',
      nextApproved ? 'success' : 'info'
    );
  };

  const handleApproveFinding = async (findingId: string) => {
    if (!matchedOrder) return;
    if (isIsolatedClient) {
      setActionBusy(true);
      try {
        const res = await clientPerformOrderAction(matchedOrder.id, 'approve_finding', {
          findingId,
        });
        if (!res.ok) {
          showToast(res.error || 'No se pudo autorizar el trabajo adicional.', 'error');
          return;
        }
        if (res.order) setRemoteOrder(res.order);
        showToast('Trabajo adicional autorizado y sumado al presupuesto.', 'success');
      } finally {
        setActionBusy(false);
      }
      return;
    }
    approveFinding(matchedOrder.id, findingId, true);
    showToast('Trabajo adicional autorizado y sumado al presupuesto.', 'success');
  };

  const handleClientComplaintSubmit = async (
    type: CustomerComplaint['type'],
    description: string
  ): Promise<boolean> => {
    if (!matchedOrder) return false;
    const res = await clientPerformOrderAction(matchedOrder.id, 'submit_complaint', {
      type,
      description,
    });
    if (!res.ok) {
      showToast(res.error || 'No se pudo registrar tu reporte.', 'error');
      return false;
    }
    if (res.complaint) {
      setRemoteComplaints((prev) => [res.complaint!, ...prev]);
    }
    return true;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Portal Header Card */}
      <div className="bg-[#010101] p-6 rounded-3xl text-white border border-neutral-800 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#DD040F]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[#DD040F] font-extrabold text-xs uppercase tracking-widest block">
              Portal del Cliente • Acceso Privado Cerrado
            </span>
            <h2 className="text-xl sm:text-2xl font-black mt-1">
              Seguimiento de tu Motocicleta en Vivo
            </h2>
            <p className="text-xs text-[#AAA8A9] mt-1">
              {settings.workshopName} • Consulta tu estatus por placa, folio de orden, VIN o teléfono.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {ownPhoneDigits.length >= 10 && !matchedOrder && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput(ownPhoneDigits);
                  void executeLookup(ownPhoneDigits);
                }}
                disabled={lookupLoading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-[#010101] hover:bg-neutral-200 text-xs font-bold transition cursor-pointer disabled:opacity-60"
              >
                <Bike className="w-3.5 h-3.5 text-[#DD040F]" />
                <span>Ver Mi Moto</span>
              </button>
            )}
            <a
              href={`https://wa.me/${settings.whatsapp.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold transition shadow-xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Contactar Asesor</span>
            </a>
          </div>
        </div>

        {/* Private Plate / Folio / VIN / Phone Lookup Form */}
        <form onSubmit={handleLookupSubmit} className="mt-5 pt-4 border-t border-neutral-800 space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Ingresa tu Placa exacta, Folio (ej. OS-1001), VIN o Teléfono (10 dígitos)..."
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!isIsolatedClient) {
                    setSearchTerm(e.target.value);
                  }
                }}
                className="w-full px-4 py-2.5 pl-10 pr-9 bg-[#141414] border border-neutral-700 rounded-xl text-white text-xs sm:text-sm font-mono placeholder:text-neutral-500 focus:outline-hidden focus:border-[#DD040F]"
              />
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearchTerm('');
                    setRemoteOrder(null);
                    setRemoteHistory([]);
                    setRemoteComplaints([]);
                    setHasSearchedRemote(false);
                    setLookupError(null);
                  }}
                  className="absolute right-2.5 top-2.5 p-0.5 text-neutral-400 hover:text-white cursor-pointer"
                  title="Limpiar consulta"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2.5 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-extrabold transition cursor-pointer shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {lookupLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Buscando...</span>
                </>
              ) : (
                <span>Consultar Estatus</span>
              )}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#AAA8A9]">
            <Lock className="w-3 h-3 text-[#DD040F]" />
            <span>
              Consulta 100% privada: únicamente se muestra la motocicleta que coincida exactamente con tu Placa, Folio, VIN o Teléfono.
              {isAdminUser ? ' (Modo vista previa de Administrador)' : ''}
            </span>
          </div>
          {lookupError && (
            <p className="text-[11px] text-amber-300 font-semibold">{lookupError}</p>
          )}
        </form>
      </div>

      {/* CONTACT TAB: always accessible without needing to look up an order */}
      {subTab === 'contact' ? (
        <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b pb-3 border-neutral-100">
            <ShieldCheck className="w-5 h-5 text-[#DD040F]" />
            <div>
              <h4 className="font-extrabold text-sm text-[#010101]">
                Información del Taller & Políticas de Garantía
              </h4>
              <p className="text-xs text-neutral-500">{settings.workshopName}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200 space-y-2">
              <span className="font-bold text-[#010101] block">Canales de Contacto Directo:</span>
              <p className="text-neutral-600">
                <strong>Dirección:</strong> {settings.address}
              </p>
              <p className="text-neutral-600">
                <strong>Teléfono:</strong> {settings.phone}
              </p>
              <p className="text-neutral-600">
                <strong>WhatsApp Oficial:</strong> {settings.whatsapp}
              </p>
              <p className="text-neutral-600">
                <strong>Email:</strong> {settings.email}
              </p>
              <div className="pt-2 flex gap-2">
                <a
                  href={`https://wa.me/${settings.whatsapp.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#DD040F] text-white rounded-lg font-bold text-xs hover:bg-[#b5030c] transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Enviar WhatsApp
                </a>
              </div>
            </div>

            <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200 space-y-2">
              <span className="font-bold text-[#010101] block">Términos de Garantía:</span>
              <p className="text-neutral-600 leading-relaxed">{settings.warrantyPolicy}</p>
              <span className="text-[10px] text-neutral-400 block pt-1">
                Presenta tu comprobante digital o físico en cualquier momento para hacer válida tu garantía.
              </span>
            </div>
          </div>
        </div>
      ) : matchedOrder ? (
        <div className="space-y-6">
          {/* Motorcycle & Order Summary Bar (always visible once verified) */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#010101] text-white flex items-center justify-center shrink-0">
                <Bike className="w-6 h-6 text-[#DD040F]" />
              </div>
              <div>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-neutral-100 text-[#010101]">
                  {formatOrderFolio(matchedOrder)}
                </span>
                <h3 className="text-lg font-black text-[#010101] mt-0.5">
                  {matchedOrder.motorcycleInfo.brand} {matchedOrder.motorcycleInfo.model}
                </h3>
                <p className="text-xs text-neutral-500 font-mono">
                  Placa: <strong className="text-[#010101]">{matchedOrder.motorcycleInfo.plate}</strong> • Odómetro:{' '}
                  {matchedOrder.checkIn.mileage.toLocaleString()} km
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
              <div className="text-right sm:text-left">
                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Estado Actual</span>
                <span className="inline-block px-3 py-1 rounded-full text-xs font-black bg-[#010101] text-white border border-neutral-800 uppercase mt-0.5">
                  {matchedOrder.status.replace(/_/g, ' ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPdfOrder(matchedOrder)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold transition shadow-xs cursor-pointer"
                title="Descargar Hoja Oficial de Servicio en PDF"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Hoja Oficial PDF</span>
              </button>
            </div>
          </div>

          {/* SUBTAB: STATUS (Progreso + Calificación si entregado) */}
          {subTab === 'status' && (
            <>
              <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-extrabold text-xs uppercase tracking-wider text-neutral-700">
                    Progreso del Servicio en Taller
                  </h4>
                  {matchedOrder.promisedDeliveryDate && (
                    <span className="text-[11px] font-semibold text-neutral-500">
                      Entrega estimada: <strong className="text-[#010101]">{matchedOrder.promisedDeliveryDate}</strong>
                    </span>
                  )}
                </div>

                {matchedOrder.status === 'esperando_refaccion' && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Tu motocicleta se encuentra en espera de una refacción solicitada al almacén/proveedor.</span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {STEPS.map((step, idx) => {
                    const isCompleted = currentStepIdx > idx;
                    const isCurrent = currentStepIdx === idx;
                    return (
                      <div
                        key={step.status}
                        className={`p-3 rounded-xl border flex flex-col items-center text-center transition ${
                          isCompleted
                            ? 'bg-[#010101] border-[#010101] text-white'
                            : isCurrent
                            ? 'bg-[#DD040F] border-[#DD040F] text-white shadow-md'
                            : 'bg-neutral-50 border-neutral-200 text-neutral-400 opacity-60'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs mb-1.5 ${
                            isCompleted
                              ? 'bg-neutral-800 text-white'
                              : isCurrent
                              ? 'bg-white text-[#DD040F] font-black'
                              : 'bg-neutral-200 text-neutral-500'
                          }`}
                        >
                          {isCompleted ? '✓' : idx + 1}
                        </div>
                        <span className="font-extrabold text-xs">{step.label}</span>
                        <span
                          className={`text-[10px] mt-0.5 ${
                            isCurrent || isCompleted ? 'text-neutral-200' : 'text-neutral-500'
                          }`}
                        >
                          {step.desc}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200 flex flex-wrap justify-between items-center gap-3 text-xs">
                  <div>
                    <span className="text-neutral-500">Motivo de ingreso: </span>
                    <strong className="text-[#010101]">{matchedOrder.reasonForVisit}</strong>
                  </div>
                  <div className="font-mono">
                    <span className="text-neutral-500">Saldo pendiente: </span>
                    <strong className="text-[#DD040F] font-black">
                      {remainingBalance > 0 ? `$${remainingBalance.toLocaleString('es-MX')} MXN` : 'Liquidado'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Galería de Evidencia Fotográfica (Solo Lectura para Cliente) */}
              {((matchedOrder.checkIn?.photos?.length || 0) > 0 || (matchedOrder.diagnosticPhotos?.length || 0) > 0) && (
                <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-5">
                  <div className="flex items-center gap-2 border-b pb-3 border-neutral-100">
                    <Camera className="w-5 h-5 text-[#DD040F]" />
                    <div>
                      <h4 className="font-extrabold text-sm text-[#010101]">
                        Evidencia Fotográfica de tu Motocicleta
                      </h4>
                      <p className="text-xs text-neutral-500">
                        Toca cualquier fotografía para verla en pantalla completa.
                      </p>
                    </div>
                  </div>

                  {matchedOrder.checkIn?.photos && matchedOrder.checkIn.photos.length > 0 && (
                    <PhotoEvidenceUploader
                      photos={matchedOrder.checkIn.photos}
                      readOnly
                      title="Fotografías de Ingreso (Check-in)"
                    />
                  )}

                  {matchedOrder.diagnosticPhotos && matchedOrder.diagnosticPhotos.length > 0 && (
                    <PhotoEvidenceUploader
                      photos={matchedOrder.diagnosticPhotos}
                      readOnly
                      title="Evidencia de Diagnóstico, Reparación y Entrega"
                    />
                  )}
                </div>
              )}

              {/* Customer Satisfaction Rating Section (Fase 7) */}
              {matchedOrder.status === 'entregado' && (
                <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-[#DD040F] fill-[#DD040F]" />
                    <div>
                      <h4 className="font-extrabold text-sm text-[#010101]">
                        Encuesta de Satisfacción Post-Venta
                      </h4>
                      <p className="text-xs text-neutral-500">¿Cómo has sentido tu motocicleta?</p>
                    </div>
                  </div>

                  {ratingSubmitted || matchedOrder.satisfactionRating ? (
                    <div className="p-4 rounded-xl bg-[#010101] text-white text-center space-y-1">
                      <div className="flex items-center justify-center gap-1 text-[#DD040F]">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-5 h-5 ${
                              s <= (matchedOrder.satisfactionRating?.stars || ratingStars)
                                ? 'fill-[#DD040F]'
                                : 'text-neutral-600'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="font-bold text-xs text-white">¡Muchas gracias por calificar nuestro servicio!</p>
                      <p className="text-[11px] text-[#AAA8A9]">
                        Tu retroalimentación nos ayuda a ser el mejor taller de motos.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleRatingSubmit} className="space-y-3">
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setRatingStars(star)}
                            className="p-1 hover:scale-110 transition cursor-pointer"
                          >
                            <Star
                              className={`w-7 h-7 ${
                                star <= ratingStars ? 'text-[#DD040F] fill-[#DD040F]' : 'text-neutral-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="text-xs font-bold text-[#010101] ml-2">{ratingStars} de 5 Estrellas</span>
                      </div>

                      <textarea
                        rows={2}
                        placeholder="Escribe tus comentarios sobre el servicio recibido..."
                        value={ratingComment}
                        onChange={(e) => setRatingComment(e.target.value)}
                        className="w-full p-2.5 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs text-[#010101]"
                      />

                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="px-4 py-2 bg-[#010101] hover:bg-neutral-800 text-white font-bold text-xs rounded-xl transition cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy ? 'Enviando...' : 'Enviar Calificación'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </>
          )}

          {/* SUBTAB: QUOTE (Presupuesto + Hallazgos Adicionales) */}
          {subTab === 'quote' && (
            <div className="space-y-5">
              <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b pb-3 border-neutral-100">
                  <div>
                    <h4 className="font-extrabold text-sm text-[#010101]">
                      Desglose del Presupuesto & Aprobación en Línea
                    </h4>
                    <p className="text-xs text-neutral-500">
                      Puedes autorizar o rechazar trabajos y refacciones desde tu teléfono.
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-[10px] text-neutral-400 block font-sans">Total Aprobado</span>
                    <span className="text-lg font-black text-[#DD040F]">
                      ${matchedOrder.total.toLocaleString('es-MX')} MXN
                    </span>
                  </div>
                </div>

                {matchedOrder.items.length === 0 ? (
                  <p className="text-xs text-neutral-400 text-center py-6">
                    El taller aún está integrando los conceptos de tu presupuesto.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {matchedOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 transition ${
                          item.approvedByClient
                            ? 'bg-white border-neutral-200'
                            : 'bg-neutral-100 border-neutral-300 text-neutral-400'
                        }`}
                      >
                        <div className="space-y-0.5 max-w-md">
                          <p
                            className={`font-bold text-xs ${
                              item.approvedByClient ? 'text-[#010101]' : 'text-neutral-500 line-through'
                            }`}
                          >
                            {item.description}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                            <span className="capitalize">{item.type.replace(/_/g, ' ')}</span>
                            <span>•</span>
                            <span>Cant: {item.quantity}</span>
                            <span>•</span>
                            <span className="font-mono">${item.unitPrice.toLocaleString('es-MX')} c/u</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-xs text-[#010101]">
                            ${item.totalPrice.toLocaleString('es-MX')}
                          </span>

                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleToggleItem(item.id, !item.approvedByClient)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                              item.approvedByClient
                                ? 'bg-[#010101] text-white hover:bg-neutral-800'
                                : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
                            }`}
                          >
                            {item.approvedByClient ? '✓ Autorizado' : '✕ Rechazado'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Total Balance */}
                <div className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200 flex flex-wrap justify-between items-center gap-2 text-xs">
                  <div>
                    <span className="text-neutral-500">Pagos y anticipos abonados: </span>
                    <strong className="font-mono text-[#010101]">${paidAmount.toLocaleString('es-MX')}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500">Saldo a liquidar al retirar: </span>
                    <strong className="font-mono text-[#DD040F] font-bold text-sm">
                      ${remainingBalance.toLocaleString('es-MX')} MXN
                    </strong>
                  </div>
                </div>

                {matchedOrder.diagnosticPhotos && matchedOrder.diagnosticPhotos.length > 0 && (
                  <div className="pt-3 border-t border-neutral-100">
                    <PhotoEvidenceUploader
                      photos={matchedOrder.diagnosticPhotos}
                      readOnly
                      compact
                      title="Evidencia Fotográfica de Diagnóstico y Piezas"
                      subtitle="Fotos tomadas por el taller para respaldar los conceptos presupuestados."
                    />
                  </div>
                )}
              </div>

              {/* Hallazgos Adicionales reportados por el mecánico */}
              {matchedOrder.additionalFindings && matchedOrder.additionalFindings.length > 0 && (
                <div className="bg-white p-6 rounded-2xl border border-amber-300 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2 border-b pb-3 border-amber-100">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                    <div>
                      <h4 className="font-extrabold text-sm text-[#010101]">
                        Hallazgos Adicionales Detectados en Revisión ({matchedOrder.additionalFindings.length})
                      </h4>
                      <p className="text-xs text-neutral-500">
                        El técnico encontró estos detalles durante el servicio. Puedes autorizarlos con un toque.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {matchedOrder.additionalFindings.map((finding) => (
                      <div
                        key={finding.id}
                        className={`p-4 rounded-xl border space-y-3 ${
                          finding.approvedByClient
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-amber-50/60 border-amber-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1 max-w-lg">
                            <p className="font-bold text-xs text-[#010101]">{finding.description}</p>
                            <p className="text-[11px] text-neutral-500">
                              Reportado por {finding.reportedBy} • Costo estimado:{' '}
                              <strong className="font-mono text-[#010101]">
                                ${finding.estimatedCost.toLocaleString('es-MX')} MXN
                              </strong>
                            </p>
                          </div>

                          {finding.approvedByClient ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Autorizado</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleApproveFinding(finding.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-[#DD040F] hover:bg-red-700 text-white text-xs font-bold transition cursor-pointer shadow-xs disabled:opacity-60"
                            >
                              Autorizar Trabajo Adicional
                            </button>
                          )}
                        </div>

                        {finding.photos && finding.photos.length > 0 && (
                          <PhotoEvidenceUploader
                            photos={finding.photos}
                            readOnly
                            compact
                            title="Evidencia fotográfica del hallazgo"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SUBTAB: CARNET */}
          {subTab === 'carnet' && (
            <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
              <div className="flex items-center gap-2 border-b pb-3 border-neutral-100">
                <BookOpen className="w-5 h-5 text-[#DD040F]" />
                <div>
                  <h4 className="font-extrabold text-sm text-[#010101]">
                    Carnet de Mantenimiento Digital
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Historial garantizado de servicios para tu moto {matchedOrder.motorcycleInfo.brand}{' '}
                    {matchedOrder.motorcycleInfo.model} ({matchedOrder.motorcycleInfo.plate})
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {carnetOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 rounded-xl bg-[#F8F9FA] border border-neutral-200 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#010101]">{formatOrderFolio(ord)}</span>
                      <span className="text-neutral-500">
                        {new Date(ord.createdAt).toLocaleDateString('es-MX', {
                          year: 'numeric',
                          month: 'short',
                          day: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="font-semibold text-[#010101]">"{ord.reasonForVisit}"</p>
                    <div className="flex items-center justify-between text-neutral-500 text-[11px] pt-1 border-t border-neutral-200">
                      <span>KM: {ord.checkIn.mileage.toLocaleString()} km</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPdfOrder(ord)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-200 hover:bg-[#DD040F] hover:text-white text-[#010101] font-bold text-[10px] transition cursor-pointer"
                          title="Ver Hoja de Servicio Oficial"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Hoja PDF</span>
                        </button>
                        <span className="font-mono font-bold text-[#010101]">
                          ${ord.total.toLocaleString('es-MX')} MXN
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SUBTAB: QUEJAS & SUGERENCIAS (Privado a la orden) */}
          {subTab === 'complaints' && (
            <ComplaintsAndCampaignsTab
              mode="complaints"
              isStaffView={false}
              scopedOrder={matchedOrder}
              scopedComplaints={isIsolatedClient ? remoteComplaints : undefined}
              onSubmitScopedComplaint={isIsolatedClient ? handleClientComplaintSubmit : undefined}
            />
          )}
        </div>
      ) : (
        <div className="bg-white p-10 rounded-2xl border border-neutral-200 text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-neutral-100 flex items-center justify-center text-neutral-400">
            {lookupLoading ? (
              <Loader2 className="w-6 h-6 animate-spin text-[#DD040F]" />
            ) : (isIsolatedClient ? hasSearchedRemote : searchTerm.trim().length >= 3) ? (
              <Bike className="w-6 h-6" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </div>
          {(isIsolatedClient ? hasSearchedRemote : searchTerm.trim().length >= 3) && !lookupLoading ? (
            <>
              <p className="font-bold text-[#010101] text-sm">
                No encontramos una orden con los datos ingresados
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Verifica que tu número de placa, folio de orden (ej. OS-1001) o VIN esté escrito exactamente como aparece en tu comprobante de ingreso.
              </p>
            </>
          ) : (
            <>
              <p className="font-bold text-[#010101] text-sm">
                {lookupLoading ? 'Consultando estatus de tu motocicleta...' : 'Consulta Privada de tu Orden de Servicio'}
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Por seguridad de tus datos, ingresa tu número de placa exacto, folio de orden o VIN en el buscador superior y presiona Consultar Estatus.
              </p>
            </>
          )}
        </div>
      )}

      {pdfOrder && (
        <HojaDeServicioPDFModal order={pdfOrder} onClose={() => setPdfOrder(null)} />
      )}
    </div>
  );
};
