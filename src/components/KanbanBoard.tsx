import React, { useMemo, useState } from 'react';
import { ServiceOrder, OrderStatus } from '../types/crm';
import { useCRM } from '../context/CRMContext';
import {
  Clock,
  User,
  Bike,
  ArrowRight,
  ArrowLeft,
  Printer,
  MessageCircle,
  AlertCircle,
  Eye,
  Wrench,
  FileText,
  Edit2,
  Trash2,
  Camera,
  Search,
  LayoutList,
  Layers,
  X,
} from 'lucide-react';
import { TicketModal } from './TicketModal';
import { WhatsAppModal } from './WhatsAppModal';
import { HojaDeServicioPDFModal } from './HojaDeServicioPDFModal';
import { EditOrderModal } from './EditOrderModal';
import { OrderDetailModal, OrderDetailTab } from './OrderDetailModal';
import { getOrderBalance } from '../lib/security';

interface KanbanProps {
  onSelectOrder?: (order: ServiceOrder) => void;
  mechanicFilterId?: string;
}

interface StageConfig {
  id: OrderStatus;
  title: string;
  shortTitle: string;
  dotColor: string;
  textColor: string;
}

const STAGES: StageConfig[] = [
  { id: 'pendiente', title: 'Pendiente', shortTitle: 'Pendiente', dotColor: 'bg-neutral-400', textColor: 'text-neutral-700' },
  { id: 'en_diagnostico', title: 'En Diagnóstico', shortTitle: 'Diagnóstico', dotColor: 'bg-[#010101]', textColor: 'text-[#010101]' },
  { id: 'esperando_aprobacion', title: 'Esperando Aprobación', shortTitle: 'Aprobación', dotColor: 'bg-amber-500', textColor: 'text-amber-800' },
  { id: 'en_reparacion', title: 'En Reparación', shortTitle: 'Reparación', dotColor: 'bg-[#DD040F]', textColor: 'text-[#DD040F]' },
  { id: 'esperando_refaccion', title: 'Esperando Refacción', shortTitle: 'Refacción', dotColor: 'bg-orange-500', textColor: 'text-orange-700' },
  { id: 'pruebas_calidad', title: 'Pruebas y Calidad', shortTitle: 'Calidad', dotColor: 'bg-blue-600', textColor: 'text-blue-700' },
  { id: 'listo_entrega', title: 'Listo para Entrega', shortTitle: 'Listo', dotColor: 'bg-emerald-600', textColor: 'text-emerald-700' },
  { id: 'entregado', title: 'Entregado', shortTitle: 'Entregado', dotColor: 'bg-neutral-500', textColor: 'text-neutral-600' },
];

const ORDER_FLOW: OrderStatus[] = STAGES.map((s) => s.id);

const STAGE_MAP: Record<OrderStatus, StageConfig> = STAGES.reduce((acc, s) => {
  acc[s.id] = s;
  return acc;
}, {} as Record<OrderStatus, StageConfig>);

function getOrderPhotoList(order: ServiceOrder): string[] {
  const checkInPhotos = Array.isArray(order.checkIn?.photos) ? order.checkIn.photos : [];
  const diagPhotos = Array.isArray(order.diagnosticPhotos) ? order.diagnosticPhotos : [];
  const findingPhotos = Array.isArray(order.additionalFindings)
    ? order.additionalFindings.flatMap((f) => (Array.isArray(f.photos) ? f.photos : []))
    : [];
  return Array.from(new Set([...checkInPhotos, ...diagPhotos, ...findingPhotos].filter(Boolean)));
}

export const KanbanBoard: React.FC<KanbanProps> = ({ onSelectOrder, mechanicFilterId }) => {
  const { orders, updateOrderStatus, deleteServiceOrder, showToast } = useCRM();
  const [selectedTicketOrder, setSelectedTicketOrder] = useState<ServiceOrder | null>(null);
  const [selectedWhatsAppOrder, setSelectedWhatsAppOrder] = useState<ServiceOrder | null>(null);
  const [selectedPdfOrder, setSelectedPdfOrder] = useState<ServiceOrder | null>(null);
  const [selectedEditOrder, setSelectedEditOrder] = useState<ServiceOrder | null>(null);
  const [viewingOrder, setViewingOrder] = useState<{ id: string; tab?: OrderDetailTab } | null>(null);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<ServiceOrder | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<OrderStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grouped'>('list');

  // Base list filtered by mechanic and search text
  const searchedOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (mechanicFilterId && o.assignedMechanicId !== mechanicFilterId) return false;
      if (!query) return true;
      return (
        o.id.toLowerCase().includes(query) ||
        o.customerName.toLowerCase().includes(query) ||
        o.customerPhone.toLowerCase().includes(query) ||
        o.motorcycleInfo.plate.toLowerCase().includes(query) ||
        o.motorcycleInfo.model.toLowerCase().includes(query) ||
        o.motorcycleInfo.brand.toLowerCase().includes(query) ||
        (o.assignedMechanicName || '').toLowerCase().includes(query) ||
        o.reasonForVisit.toLowerCase().includes(query)
      );
    });
  }, [orders, mechanicFilterId, searchQuery]);

  // Stage counts across searchedOrders
  const stageCounts = useMemo(() => {
    const counts: Record<OrderStatus, number> = {
      pendiente: 0,
      en_diagnostico: 0,
      esperando_aprobacion: 0,
      en_reparacion: 0,
      esperando_refaccion: 0,
      pruebas_calidad: 0,
      listo_entrega: 0,
      entregado: 0,
    };
    for (const o of searchedOrders) {
      if (counts[o.status] !== undefined) {
        counts[o.status] += 1;
      }
    }
    return counts;
  }, [searchedOrders]);

  // Final visible orders (filtered by stageFilter)
  const visibleOrders = useMemo(() => {
    if (stageFilter === 'all') return searchedOrders;
    return searchedOrders.filter((o) => o.status === stageFilter);
  }, [searchedOrders, stageFilter]);

  const handleMoveOrder = (orderId: string, currentStatus: OrderStatus, direction: 'forward' | 'backward') => {
    const currentIndex = ORDER_FLOW.indexOf(currentStatus);
    if (currentIndex === -1) return;
    const targetIndex = direction === 'forward' ? currentIndex + 1 : currentIndex - 1;
    if (targetIndex >= 0 && targetIndex < ORDER_FLOW.length) {
      updateOrderStatus(orderId, ORDER_FLOW[targetIndex]);
    }
  };

  const renderHorizontalCard = (order: ServiceOrder) => {
    const balance = getOrderBalance(order);
    const stage = STAGE_MAP[order.status] || STAGES[0];
    const stageIndex = ORDER_FLOW.indexOf(order.status);
    const photos = getOrderPhotoList(order);
    const previewPhoto = photos[0];
    const createdDate = order.createdAt
      ? new Date(order.createdAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })
      : '';

    return (
      <div
        key={order.id}
        className="w-full bg-white rounded-2xl border border-neutral-200 hover:border-neutral-300 transition-colors p-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Column 1–4: Order Folio, Stage, Motorcycle & Photo Thumbnail */}
          <div className="lg:col-span-4 flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setViewingOrder({ id: order.id, tab: 'diagnostic' })}
              title={photos.length > 0 ? `Ver ${photos.length} evidencia(s) fotográfica(s)` : 'Capturar o subir evidencias fotográficas'}
              className="relative w-12 h-12 rounded-xl overflow-hidden border border-neutral-200 bg-neutral-50 hover:border-[#DD040F] shrink-0 flex items-center justify-center transition cursor-pointer group"
            >
              {previewPhoto ? (
                <>
                  <img
                    src={previewPhoto}
                    alt={`Evidencia ${order.id}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute bottom-0 right-0 bg-[#010101]/85 text-white text-[9px] font-mono font-bold px-1 leading-tight rounded-tl-md tabular-nums">
                    {photos.length}
                  </span>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-neutral-400 group-hover:text-[#DD040F] transition">
                  <Camera className="w-4 h-4" />
                  <span className="text-[8px] font-bold uppercase mt-0.5">Fotos</span>
                </div>
              )}
            </button>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectOrder) {
                      onSelectOrder(order);
                    } else {
                      setViewingOrder({ id: order.id, tab: 'overview' });
                    }
                  }}
                  className="font-mono text-xs font-extrabold text-[#010101] hover:text-[#DD040F] transition cursor-pointer"
                >
                  {order.id}
                </button>
                <span className="text-neutral-300">·</span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${stage.textColor}`}>
                  <span className={`w-2 h-2 rounded-full ${stage.dotColor}`} />
                  {stage.title}
                </span>
                {order.priority === 'urgente' && (
                  <>
                    <span className="text-neutral-300">·</span>
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#DD040F]">
                      Urgente
                    </span>
                  </>
                )}
                {order.isTimerRunning && (
                  <>
                    <span className="text-neutral-300">·</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#010101]">
                      <Clock className="w-3 h-3 text-[#DD040F]" />
                      En curso
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <Bike className="w-3.5 h-3.5 text-[#DD040F] shrink-0" />
                <p className="text-sm font-extrabold text-[#010101] truncate">
                  {order.motorcycleInfo.brand} {order.motorcycleInfo.model}
                </p>
              </div>

              <p className="text-xs text-neutral-500 font-mono truncate">
                Placa: <strong className="text-[#010101]">{order.motorcycleInfo.plate || 'S/P'}</strong>
                {order.motorcycleInfo.displacement ? ` · ${order.motorcycleInfo.displacement}` : ''}
                {order.motorcycleInfo.year ? ` · ${order.motorcycleInfo.year}` : ''}
                {createdDate ? ` · Ingreso ${createdDate}` : ''}
              </p>
            </div>
          </div>

          {/* Column 5–7: Customer, Reason for Visit & Mechanic */}
          <div className="lg:col-span-3 min-w-0 space-y-1 lg:border-l lg:border-neutral-100 lg:pl-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#010101] truncate">
              <User className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <span className="truncate">{order.customerName}</span>
            </div>
            <p className="text-xs text-neutral-600 line-clamp-2 leading-snug">
              {order.reasonForVisit || 'Sin motivo registrado'}
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 truncate">
              <Wrench className="w-3 h-3 text-neutral-400 shrink-0" />
              <span className="truncate">
                {order.assignedMechanicName ? `Técnico: ${order.assignedMechanicName}` : 'Sin técnico asignado'}
              </span>
            </div>
          </div>

          {/* Column 8–9: Financials & Photo Evidence Shortcut */}
          <div className="lg:col-span-2 flex lg:flex-col items-center lg:items-end justify-between gap-2 lg:border-l lg:border-neutral-100 lg:pl-4">
            <div className="lg:text-right">
              <p className="text-[11px] text-neutral-500">Total orden</p>
              <p className="text-base font-extrabold font-mono text-[#010101] tabular-nums leading-tight">
                ${order.total.toLocaleString()}
              </p>
              {balance > 0 ? (
                <p className="text-xs font-bold font-mono text-[#DD040F] tabular-nums">
                  Saldo: ${balance.toLocaleString()}
                </p>
              ) : (
                <p className="text-xs font-bold text-emerald-700">Liquidado</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setViewingOrder({ id: order.id, tab: 'diagnostic' })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-[#DD040F] hover:text-[#DD040F] bg-neutral-50 text-neutral-700 text-[11px] font-bold transition cursor-pointer shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {photos.length > 0 ? `${photos.length} foto${photos.length === 1 ? '' : 's'}` : 'Subir fotos'}
              </span>
            </button>
          </div>

          {/* Column 10–12: Direct Status Controls & Quick Actions */}
          <div className="lg:col-span-3 flex flex-col gap-2.5 lg:border-l lg:border-neutral-100 lg:pl-4">
            {/* Stage Transition Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={stageIndex <= 0}
                onClick={() => handleMoveOrder(order.id, order.status, 'backward')}
                title="Mover a etapa anterior"
                className="p-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-35 disabled:cursor-not-allowed text-[#010101] transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>

              <select
                value={order.status}
                onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                aria-label={`Cambiar estado de ${order.id}`}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-[#F8F9FA] text-xs font-bold text-[#010101] focus:outline-hidden focus:border-[#DD040F] cursor-pointer"
              >
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={stageIndex >= ORDER_FLOW.length - 1}
                onClick={() => handleMoveOrder(order.id, order.status, 'forward')}
                title="Avanzar a siguiente etapa"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#DD040F] hover:bg-[#b5030c] disabled:opacity-35 disabled:cursor-not-allowed text-white text-xs font-bold transition cursor-pointer shrink-0"
              >
                <span className="hidden xl:inline">Avanzar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Action Icon Bar */}
            <div className="flex items-center justify-between gap-1 pt-1 border-t border-neutral-100">
              <div className="flex items-center flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectOrder) {
                      onSelectOrder(order);
                    } else {
                      setViewingOrder({ id: order.id, tab: 'overview' });
                    }
                  }}
                  title="Ver detalle completo"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-neutral-100 hover:bg-[#010101] hover:text-white text-[#010101] text-[11px] font-bold transition cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Abrir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPdfOrder(order)}
                  title="Hoja de Servicio PDF"
                  className="p-1.5 rounded-lg bg-red-50 hover:bg-[#DD040F] hover:text-white text-[#DD040F] transition cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEditOrder(order)}
                  title="Editar orden y vehículo"
                  className="p-1.5 rounded-lg bg-neutral-100 hover:bg-[#010101] hover:text-white text-[#010101] transition cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTicketOrder(order)}
                  title="Imprimir ticket"
                  className="p-1.5 rounded-lg bg-neutral-100 hover:bg-[#010101] hover:text-white text-[#010101] transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedWhatsAppOrder(order)}
                  title="Enviar notificación por WhatsApp"
                  className="p-1.5 rounded-lg bg-[#010101] hover:bg-[#DD040F] text-white transition cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setConfirmDeleteOrder(order)}
                title="Eliminar orden"
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-red-50 hover:text-[#DD040F] transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Search, View Switch & Count */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por folio, placa, cliente, moto o mecánico..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-[#F8F9FA] border border-neutral-200 rounded-xl text-xs sm:text-sm text-[#010101] placeholder:text-neutral-400 focus:outline-hidden focus:bg-white focus:border-[#DD040F] transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-[#010101] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
            <span className="text-xs text-neutral-600 font-medium tabular-nums">
              Mostrando <strong className="text-[#010101] font-mono">{visibleOrders.length}</strong> de{' '}
              <strong className="text-[#010101] font-mono">{searchedOrders.length}</strong> órdenes
            </span>

            <div className="inline-flex rounded-xl bg-neutral-100 p-1 border border-neutral-200">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#010101] text-white'
                    : 'text-neutral-600 hover:text-[#010101]'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'grouped'
                    ? 'bg-[#010101] text-white'
                    : 'text-neutral-600 hover:text-[#010101]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Por etapa</span>
              </button>
            </div>
          </div>
        </div>

        {/* Wrap-Friendly Stage Filter Bar (Zero Horizontal Scroll) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-neutral-100">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              stageFilter === 'all'
                ? 'bg-[#010101] border-[#010101] text-white'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-400'
            }`}
          >
            <span>Todas</span>
            <span className={`font-mono text-[11px] tabular-nums ${stageFilter === 'all' ? 'text-neutral-300' : 'text-neutral-400'}`}>
              {searchedOrders.length}
            </span>
          </button>

          {STAGES.map((stage) => {
            const count = stageCounts[stage.id];
            const isSelected = stageFilter === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setStageFilter(isSelected ? 'all' : stage.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#DD040F] border-[#DD040F] text-white'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-400'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-white' : stage.dotColor}`} />
                <span>{stage.shortTitle}</span>
                <span className={`font-mono text-[11px] tabular-nums ${isSelected ? 'text-white/85' : 'text-neutral-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Vertical List of Horizontal Order Cards (Zero Horizontal Scroll) */}
      {visibleOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-neutral-300 p-10 text-center space-y-2">
          <Bike className="w-8 h-8 text-neutral-300 mx-auto" />
          <p className="text-sm font-bold text-[#010101]">No hay órdenes de servicio que coincidan</p>
          <p className="text-xs text-neutral-500">
            Prueba limpiando el filtro de etapa o buscando otra placa, folio o nombre de cliente.
          </p>
          {(stageFilter !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setStageFilter('all');
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-2 rounded-xl bg-[#010101] hover:bg-[#DD040F] text-white text-xs font-bold transition cursor-pointer"
            >
              Ver todas las órdenes
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-3">
          {visibleOrders.map((order) => renderHorizontalCard(order))}
        </div>
      ) : (
        <div className="space-y-6">
          {STAGES.filter((s) => stageFilter === 'all' || stageFilter === s.id).map((stage) => {
            const stageOrders = visibleOrders.filter((o) => o.status === stage.id);
            if (stageOrders.length === 0) return null;
            return (
              <section key={stage.id} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${stage.dotColor}`} />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#010101]">
                      {stage.title}
                    </h3>
                    <span className="text-xs font-mono font-bold text-neutral-500 tabular-nums">
                      ({stageOrders.length})
                    </span>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {stageOrders.map((order) => renderHorizontalCard(order))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Ticket Modal */}
      {selectedTicketOrder && (
        <TicketModal order={selectedTicketOrder} onClose={() => setSelectedTicketOrder(null)} />
      )}

      {/* WhatsApp Modal */}
      {selectedWhatsAppOrder && (
        <WhatsAppModal
          order={selectedWhatsAppOrder}
          onClose={() => setSelectedWhatsAppOrder(null)}
          defaultType={
            selectedWhatsAppOrder.status === 'listo_entrega'
              ? 'ready'
              : selectedWhatsAppOrder.status === 'esperando_aprobacion'
                ? 'quote'
                : 'checkin'
          }
        />
      )}

      {/* PDF Hoja de Servicio Modal */}
      {selectedPdfOrder && (
        <HojaDeServicioPDFModal order={selectedPdfOrder} onClose={() => setSelectedPdfOrder(null)} />
      )}

      {/* Edit Order Modal */}
      {selectedEditOrder && (
        <EditOrderModal order={selectedEditOrder} onClose={() => setSelectedEditOrder(null)} />
      )}

      {/* Order Detail Modal */}
      {viewingOrder && (
        <OrderDetailModal
          orderId={viewingOrder.id}
          initialTab={viewingOrder.tab}
          onClose={() => setViewingOrder(null)}
        />
      )}

      {/* Inline Delete Confirmation Modal */}
      {confirmDeleteOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl p-5 shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-red-50 text-[#DD040F] shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-sm text-[#010101]">Eliminar Orden {confirmDeleteOrder.id}</h4>
                <p className="text-xs text-neutral-600 mt-1">
                  ¿Confirmas eliminar la orden de <strong>{confirmDeleteOrder.customerName}</strong>? Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOrder(null)}
                className="px-3.5 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-bold text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteServiceOrder(confirmDeleteOrder.id);
                  showToast(`Orden ${confirmDeleteOrder.id} eliminada.`, 'info');
                  setConfirmDeleteOrder(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold cursor-pointer"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
