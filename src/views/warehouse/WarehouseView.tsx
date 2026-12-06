import React, { useState, useEffect, useRef } from 'react';
import { useCRM } from '../../context/CRMContext';
import { InventoryItem } from '../../types/crm';
import {
  AlertTriangle,
  Plus,
  Search,
  CheckCircle2,
  Eye,
  Edit2,
  Trash2,
  FileText,
  Download,
  X,
  Printer,
} from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { KardexAndAuditTab } from './KardexAndAuditTab';

interface WarehouseViewProps {
  activeModule?: string;
  onSelectModule?: (mod: string) => void;
}

export const WarehouseView: React.FC<WarehouseViewProps> = ({
  activeModule = 'catalog',
  onSelectModule,
}) => {
  const {
    inventory,
    orders,
    suppliers,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    adjustInventoryStock,
    dispenseInventoryItem,
    registerInventoryEntry,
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

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 20;

  // New Item Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [partNum, setPartNum] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Motul');
  const [category, setCategory] = useState<InventoryItem['category']>('aceites_fluidos');
  const [compatibles, setCompatibles] = useState('');
  const [costPrice, setCostPrice] = useState(200);
  const [salePrice, setSalePrice] = useState(350);
  const [stock, setStock] = useState(10);
  const [minStock, setMinStock] = useState(5);
  const [location, setLocation] = useState('Estante A-1');

  // Supplier Reception Form State
  const [entryPartId, setEntryPartId] = useState('');
  const [entryQty, setEntryQty] = useState<number>(5);
  const [entryCost, setEntryCost] = useState<number>(0);
  const [entrySupplierId, setEntrySupplierId] = useState('');
  const [entrySupplier, setEntrySupplier] = useState('');
  const [entryInvoiceRef, setEntryInvoiceRef] = useState('');
  const [entryCreatePayable, setEntryCreatePayable] = useState(true);
  const [entryDueDate, setEntryDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split('T')[0];
  });

  useEffect(() => {
    const inv = inventory.find((i) => i.id === entryPartId);
    if (inv) {
      setEntryCost(inv.costPrice);
    }
  }, [entryPartId, inventory]);

  // Pending parts requested in active orders
  const pendingRequests: {
    orderId: string;
    orderNumber: number;
    customerName: string;
    bikeModel: string;
    itemId: string;
    description: string;
    partNumber?: string;
    quantity: number;
    unitPrice: number;
  }[] = [];

  orders.forEach((o) => {
    if (o.status !== 'entregado') {
      o.items.forEach((it) => {
        if (it.type === 'repuesto' && it.approvedByClient && !it.isDispensed) {
          pendingRequests.push({
            orderId: o.id,
            orderNumber: o.orderNumber,
            customerName: o.customerName,
            bikeModel: `${o.motorcycleInfo.brand} ${o.motorcycleInfo.model}`,
            itemId: it.id,
            description: it.description,
            partNumber: it.partNumber,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          });
        }
      });
    }
  });

  const lowStockItems = inventory.filter((item) => item.stock <= item.minStock);

  const filteredInventory = inventory.filter((item) => {
    if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.partNumber.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q) ||
      item.compatibleModels.some((m) => m.toLowerCase().includes(q))
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredInventory.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedInventory = filteredInventory.slice(
    pageStartIndex,
    pageStartIndex + ITEMS_PER_PAGE
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !partNum) return;
    addInventoryItem({
      partNumber: partNum.toUpperCase(),
      name,
      brand,
      category,
      compatibleModels: compatibles.split(',').map((s) => s.trim()).filter(Boolean),
      costPrice: Number(costPrice),
      salePrice: Number(salePrice),
      stock: Number(stock),
      minStock: Number(minStock),
      location,
    });
    setPartNum('');
    setName('');
    setCompatibles('');
    setShowAddModal(false);
  };

  // Viewing, Editing and PDF states
  const [viewingItem, setViewingItem] = useState<InventoryItem | null>(null);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<InventoryItem | null>(null);
  const [showExportPdf, setShowExportPdf] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const catalogPdfRef = useRef<HTMLDivElement>(null);

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editPartNum, setEditPartNum] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editCategory, setEditCategory] = useState<InventoryItem['category']>('aceites_fluidos');
  const [editCostPrice, setEditCostPrice] = useState(0);
  const [editSalePrice, setEditSalePrice] = useState(0);
  const [editStock, setEditStock] = useState(0);
  const [editMinStock, setEditMinStock] = useState(0);
  const [editLocation, setEditLocation] = useState('');
  const [editCompatibles, setEditCompatibles] = useState('');

  const openEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditPartNum(item.partNumber);
    setEditBrand(item.brand);
    setEditCategory(item.category);
    setEditCostPrice(item.costPrice);
    setEditSalePrice(item.salePrice);
    setEditStock(item.stock);
    setEditMinStock(item.minStock);
    setEditLocation(item.location || '');
    setEditCompatibles(item.compatibleModels.join(', '));
  };

  const handleSaveEditItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    updateInventoryItem(editingItem.id, {
      name: editName,
      partNumber: editPartNum.toUpperCase(),
      brand: editBrand,
      category: editCategory,
      costPrice: Number(editCostPrice),
      salePrice: Number(editSalePrice),
      stock: Number(editStock),
      minStock: Number(editMinStock),
      location: editLocation,
      compatibleModels: editCompatibles.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setEditingItem(null);
  };

  const handleDeleteItem = (item: InventoryItem) => {
    setConfirmDeleteItem(item);
  };

  const handleDownloadCatalogPdf = async () => {
    if (!catalogPdfRef.current) return;
    setIsExportingPdf(true);
    try {
      const canvas = await html2canvas(catalogPdfRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      if (imgHeight <= pageHeight) {
        pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
      } else {
        let heightLeft = imgHeight;
        let position = 0;
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        while (heightLeft > 0) {
          position = position - pageHeight;
          pdf.addPage();
          pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }
      }
      pdf.save(`Catalogo_Almacen_QROMOTOS_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (err) {
      console.error(err);
      showToast('Error al generar el PDF del catálogo. Usa la opción de imprimir.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleRegisterEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryPartId || entryQty <= 0) {
      showToast('Selecciona una refacción y cantidad válida.', 'error');
      return;
    }
    const selectedSupplier = suppliers.find((s) => s.id === entrySupplierId);
    const invoiceNum = entryInvoiceRef.trim() || `ENT-${Date.now().toString().slice(-5)}`;
    registerInventoryEntry({
      itemId: entryPartId,
      quantity: Number(entryQty),
      newCostPrice: entryCost > 0 ? Number(entryCost) : undefined,
      supplierId: selectedSupplier?.id,
      invoiceNumber: invoiceNum,
      dueDate: entryDueDate,
      createPayable: entryCreatePayable && entryCost > 0,
      user: 'Almacén',
      notes: selectedSupplier ? undefined : entrySupplier.trim() || undefined,
    });
    showToast(
      entryCreatePayable && entryCost > 0
        ? `Entrada registrada (${entryQty} pzas), Kardex actualizado y cuenta por pagar creada.`
        : `Entrada registrada (${entryQty} pzas) y Kardex actualizado.`,
      'success'
    );
    setEntryQty(5);
    setEntryInvoiceRef('');
  };

  return (
    <div className="space-y-6">

      {/* SUBTAB: CATALOG */}
      {subTab === 'catalog' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  placeholder="Buscar repuesto, N° de parte o modelo..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-3.5 py-2 pl-9 bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm text-[#010101] placeholder:text-neutral-400 focus:outline-hidden focus:border-[#DD040F]"
                />
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
              </div>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="p-2 bg-white border border-neutral-200 rounded-xl text-xs font-semibold text-[#010101] focus:outline-hidden"
              >
                <option value="all">Todas las Categorías</option>
                <option value="aceites_fluidos">Aceites & Fluidos</option>
                <option value="frenos">Frenos (Balatas & Pastillas)</option>
                <option value="motor">Motor & Embrague</option>
                <option value="transmision">Transmisión & Cadena</option>
                <option value="electricidad">Electricidad & Bujías</option>
                <option value="filtros">Filtros</option>
                <option value="neumaticos">Neumáticos</option>
                <option value="accesorios">Accesorios</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowExportPdf(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#010101] hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer border border-[#AAA8A9]/40"
                title="Exportar inventario y catálogo en PDF oficial"
              >
                <FileText className="w-4 h-4 text-[#DD040F]" />
                <span>Exportar PDF</span>
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Repuesto</span>
              </button>
            </div>
          </div>

          {showAddModal && (
            <form onSubmit={handleCreateItem} className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm space-y-3">
              <h3 className="font-extrabold text-sm text-[#010101]">Dar de Alta Refacción en Catálogo</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Número de Parte *</label>
                  <input
                    type="text"
                    required
                    value={partNum}
                    onChange={(e) => setPartNum(e.target.value)}
                    placeholder="Ej. HIF-HF204"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Nombre / Descripción *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Filtro de Aceite Hiflofiltro Racing"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Marca</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Categoría</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  >
                    <option value="aceites_fluidos">Aceites & Fluidos</option>
                    <option value="frenos">Frenos</option>
                    <option value="motor">Motor</option>
                    <option value="transmision">Transmisión</option>
                    <option value="electricidad">Electricidad</option>
                    <option value="filtros">Filtros</option>
                    <option value="neumaticos">Neumáticos</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Precio Compra ($)</label>
                  <input
                    type="number"
                    min={0}
                    value={costPrice}
                    onChange={(e) => setCostPrice(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Precio Venta ($)</label>
                  <input
                    type="number"
                    min={0}
                    value={salePrice}
                    onChange={(e) => setSalePrice(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Stock Inicial</label>
                  <input
                    type="number"
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Stock Mínimo Alerta</label>
                  <input
                    type="number"
                    min={1}
                    value={minStock}
                    onChange={(e) => setMinStock(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Ubicación Estantería</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Estante B-2"
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Modelos Compatibles (Separar por comas)</label>
                  <input
                    type="text"
                    value={compatibles}
                    onChange={(e) => setCompatibles(e.target.value)}
                    placeholder="Yamaha MT-07, Honda CB650R, Universal 4T..."
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 bg-neutral-100 text-neutral-600 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#010101] text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-neutral-800"
                >
                  Registrar en Inventario
                </button>
              </div>
            </form>
          )}

          {/* Table */}
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#010101] text-white font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3">Número de Parte & Repuesto</th>
                  <th className="p-3">Marca / Categoría</th>
                  <th className="p-3">Compatibilidad</th>
                  <th className="p-3 text-right">P. Compra</th>
                  <th className="p-3 text-right">P. Venta</th>
                  <th className="p-3 text-center">Stock Actual</th>
                  <th className="p-3 text-center">Ajuste Rápido</th>
                  <th className="p-3 text-center w-32">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {paginatedInventory.map((item) => {
                  const isLow = item.stock <= item.minStock;
                  return (
                    <tr key={item.id} className="hover:bg-neutral-50 transition">
                      <td className="p-3">
                        <span className="font-mono text-[10px] font-bold text-[#DD040F] block">{item.partNumber}</span>
                        <strong className="text-[#010101] text-xs block">{item.name}</strong>
                        {item.location && <span className="text-[10px] text-neutral-400">Ub: {item.location}</span>}
                      </td>
                      <td className="p-3 text-neutral-600">
                        <span className="font-semibold block">{item.brand}</span>
                        <span className="text-[10px] text-neutral-400 capitalize">{item.category.replace('_', ' ')}</span>
                      </td>
                      <td className="p-3 text-[11px] text-neutral-500 max-w-xs">
                        {item.compatibleModels.slice(0, 3).join(', ')}
                        {item.compatibleModels.length > 3 && ` +${item.compatibleModels.length - 3}`}
                      </td>
                      <td className="p-3 text-right font-mono text-neutral-500">${item.costPrice}</td>
                      <td className="p-3 text-right font-mono font-bold text-[#010101]">${item.salePrice}</td>
                      <td className="p-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-mono font-bold text-xs ${
                            isLow ? 'bg-[#DD040F]/15 text-[#DD040F] border border-[#DD040F]/30' : 'bg-[#010101] text-white'
                          }`}
                        >
                          {item.stock} pzas
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() =>
                              adjustInventoryStock(item.id, -1, {
                                recordKardex: true,
                                reason: 'Ajuste rápido catálogo (-1)',
                                user: 'Almacén',
                              })
                            }
                            className="w-6 h-6 rounded bg-neutral-100 hover:bg-neutral-200 font-bold text-[#010101] text-xs flex items-center justify-center cursor-pointer"
                            title="Restar 1 pza"
                          >
                            -
                          </button>
                          <button
                            onClick={() =>
                              adjustInventoryStock(item.id, 1, {
                                recordKardex: true,
                                reason: 'Ajuste rápido catálogo (+1)',
                                user: 'Almacén',
                              })
                            }
                            className="w-6 h-6 rounded bg-neutral-100 hover:bg-neutral-200 font-bold text-[#010101] text-xs flex items-center justify-center cursor-pointer"
                            title="Sumar 1 pza"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setViewingItem(item)}
                            className="p-1.5 bg-[#010101] text-white rounded-lg text-xs hover:bg-neutral-800 transition cursor-pointer"
                            title="Ver ficha técnica"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEditItem(item)}
                            className="p-1.5 bg-neutral-100 hover:bg-neutral-200 text-[#010101] rounded-lg text-xs transition cursor-pointer"
                            title="Editar datos de refacción"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item)}
                            className="p-1.5 bg-neutral-100 hover:bg-[#DD040F]/15 text-neutral-500 hover:text-[#DD040F] rounded-lg text-xs transition cursor-pointer"
                            title="Eliminar del catálogo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredInventory.length > 0 && (
              <div className="px-4 py-3 bg-[#F8F9FA] border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-neutral-600 font-medium">
                  Mostrando <strong className="text-[#010101]">{pageStartIndex + 1}</strong> –{' '}
                  <strong className="text-[#010101]">
                    {Math.min(pageStartIndex + ITEMS_PER_PAGE, filteredInventory.length)}
                  </strong>{' '}
                  de <strong className="text-[#010101]">{filteredInventory.length}</strong> refacciones
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-[#010101] font-bold disabled:opacity-40 hover:bg-neutral-100 cursor-pointer"
                  >
                    Anterior
                  </button>
                  <span className="px-2.5 py-1 font-mono font-bold text-[#010101]">
                    Página {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-[#010101] font-bold disabled:opacity-40 hover:bg-neutral-100 cursor-pointer"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB: REQUESTS FROM TECHNICIANS */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs">
            <h3 className="font-extrabold text-sm text-[#010101]">
              Solicitudes de Refacciones Pendientes de Entrega
            </h3>
            <p className="text-xs text-neutral-500">
              Al dar "Aprobar y Surtir", el inventario se descuenta automáticamente en tiempo real.
            </p>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-neutral-200 text-neutral-400 text-xs">
              <CheckCircle2 className="w-8 h-8 text-[#010101] mx-auto mb-2" />
              <p className="font-bold text-[#010101]">Todas las órdenes están al día</p>
              <p>No hay solicitudes pendientes de surtir por mecánicos.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((req, idx) => (
                <div
                  key={idx}
                  className="bg-white p-4 rounded-xl border border-neutral-200 shadow-2xs flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-neutral-100 text-[#010101]">
                        {req.orderId}
                      </span>
                      <span className="font-extrabold text-sm text-[#010101]">{req.bikeModel}</span>
                      <span className="text-xs text-neutral-500">({req.customerName})</span>
                    </div>
                    <p className="font-bold text-xs text-[#DD040F]">
                      {req.description} {req.partNumber && `[NP: ${req.partNumber}]`}
                    </p>
                    <p className="text-xs text-neutral-500">
                      Cantidad requerida: <strong className="text-[#010101] font-mono">{req.quantity} pza(s)</strong> • Precio venta: ${req.unitPrice}
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      const res = dispenseInventoryItem(req.orderId, req.itemId);
                      if (!res.success) showToast(res.error || 'No se pudo surtir la pieza.', 'error');
                      else showToast('Pieza surtida, stock descontado y registrado en Kardex.', 'success');
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DD040F] hover:bg-[#b5030c] text-white font-bold text-xs transition shadow-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Aprobar y Surtir Pieza</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB: LOW STOCK ALERTS */}
      {subTab === 'low_stock' && (
        <div className="space-y-4">
          <div className="bg-[#010101] p-4 rounded-2xl border border-neutral-800 text-white shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#DD040F]" />
              <div>
                <h3 className="font-extrabold text-sm text-white">
                  Alertas de Stock Mínimo ({lowStockItems.length})
                </h3>
                <p className="text-xs text-[#AAA8A9]">Insumos críticos que requieren pedido urgente al proveedor</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#010101] text-white font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3">Clave / Refacción</th>
                  <th className="p-3">Marca / Ubicación</th>
                  <th className="p-3 text-center">Stock / Mínimo</th>
                  <th className="p-3 text-center">Sugerido Pedir</th>
                  <th className="p-3 text-center">Acción Rápida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {lowStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-neutral-400">
                      No hay insumos en alerta de stock mínimo en este momento.
                    </td>
                  </tr>
                ) : (
                  lowStockItems.map((item) => (
                    <tr key={item.id} className="hover:bg-neutral-50 transition">
                      <td className="p-3">
                        <span className="font-mono text-[10px] font-bold text-[#DD040F] block">
                          {item.partNumber}
                        </span>
                        <strong className="text-[#010101] text-xs">{item.name}</strong>
                      </td>
                      <td className="p-3 text-neutral-600">
                        <span className="font-semibold text-[#010101] block">{item.brand}</span>
                        <span className="text-[10px] text-neutral-400">{item.location || 'Sin ubicación'}</span>
                      </td>
                      <td className="p-3 text-center">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-[#DD040F]/10 text-[#DD040F] border border-[#DD040F]/30">
                          {item.stock} / Min: {item.minStock}
                        </span>
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-[#010101]">
                        {Math.max(1, item.minStock * 2 - item.stock)} pzas
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => {
                            adjustInventoryStock(item.id, 5, {
                              recordKardex: true,
                              reason: 'Reposición rápida desde alerta mínimo',
                              user: 'Almacén',
                            });
                            showToast(`+5 pzas recibidas de ${item.name} (registrado en Kardex).`, 'success');
                          }}
                          className="px-3 py-1.5 bg-[#010101] text-white rounded-lg text-[11px] font-bold hover:bg-neutral-800 transition cursor-pointer"
                        >
                          + Recibir 5 pzas
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB: ENTRIES / RECEPCION DE MERCANCIA */}
      {subTab === 'entries' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div>
              <h3 className="font-extrabold text-base text-[#010101]">Recepción & Entrada de Mercancía de Proveedores</h3>
              <p className="text-xs text-neutral-500">
                Registra compras de refacciones para alimentar existencias y actualizar precios de costo.
              </p>
            </div>

            <form onSubmit={handleRegisterEntry} className="bg-[#F8F9FA] p-4 rounded-xl border border-neutral-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Refacción a Reabastecer *</label>
                  <select
                    value={entryPartId}
                    onChange={(e) => setEntryPartId(e.target.value)}
                    required
                    className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-xs font-bold text-[#010101]"
                  >
                    <option value="">-- Seleccionar de catálogo --</option>
                    {inventory.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.name} [{inv.partNumber}] — Stock Actual: {inv.stock}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Cantidad a Ingresar *</label>
                  <input
                    type="number"
                    min={1}
                    value={entryQty}
                    onChange={(e) => setEntryQty(Number(e.target.value))}
                    required
                    className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Costo Unitario ($ MXN)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={entryCost}
                    onChange={(e) => setEntryCost(Number(e.target.value))}
                    className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Proveedor / Distribuidor</label>
                  {suppliers.length > 0 ? (
                    <select
                      value={entrySupplierId}
                      onChange={(e) => setEntrySupplierId(e.target.value)}
                      className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-xs text-[#010101]"
                    >
                      <option value="">-- Seleccionar proveedor registrado --</option>
                      {suppliers.map((sup) => (
                        <option key={sup.id} value={sup.id}>
                          {sup.name} ({sup.category})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={entrySupplier}
                      onChange={(e) => setEntrySupplier(e.target.value)}
                      placeholder="Distribuidor Autorizado Motul / Brembo / NGK"
                      className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-xs text-[#010101]"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Factura / Remisión</label>
                  <input
                    type="text"
                    value={entryInvoiceRef}
                    onChange={(e) => setEntryInvoiceRef(e.target.value)}
                    placeholder="FAC-1002"
                    className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Vencimiento Pago</label>
                  <input
                    type="date"
                    value={entryDueDate}
                    onChange={(e) => setEntryDueDate(e.target.value)}
                    className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-xs text-[#010101]"
                  />
                </div>

                <div className="sm:col-span-3 flex items-center gap-2 pt-1">
                  <input
                    id="create-payable-chk"
                    type="checkbox"
                    checked={entryCreatePayable}
                    onChange={(e) => setEntryCreatePayable(e.target.checked)}
                    className="rounded border-neutral-300 accent-[#DD040F]"
                  />
                  <label htmlFor="create-payable-chk" className="text-xs font-semibold text-neutral-700 cursor-pointer">
                    Registrar también factura en Cuentas por Pagar (Total compra: <strong className="font-mono">${(entryQty * entryCost).toLocaleString('es-MX')}</strong>)
                  </label>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white text-xs font-bold rounded-lg transition shadow-xs cursor-pointer"
                  >
                    + Registrar Entrada
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ver Ficha de Refacción */}
      {viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-neutral-300 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#DD040F] text-white">
                  {viewingItem.partNumber}
                </span>
                <h3 className="font-bold text-sm text-white">{viewingItem.name}</h3>
              </div>
              <button
                onClick={() => setViewingItem(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-[#F8F9FA] p-3 rounded-xl border border-neutral-200">
                <div>
                  <span className="text-[10px] text-neutral-400 block font-semibold">Marca & Fabricante</span>
                  <p className="font-bold text-sm text-[#010101]">{viewingItem.brand}</p>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block font-semibold">Categoría</span>
                  <p className="font-bold text-sm text-[#010101] capitalize">{viewingItem.category.replace('_', ' ')}</p>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block font-semibold">Precio Compra</span>
                  <p className="font-mono font-bold text-sm text-neutral-600">${viewingItem.costPrice} MXN</p>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block font-semibold">Precio Venta Público</span>
                  <p className="font-mono font-black text-sm text-[#DD040F]">${viewingItem.salePrice} MXN</p>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block font-semibold">Stock Actual</span>
                  <p className="font-mono font-black text-sm text-[#010101]">{viewingItem.stock} unidades</p>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 block font-semibold">Ubicación</span>
                  <p className="font-bold text-sm text-[#010101]">{viewingItem.location || 'No especificada'}</p>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                  Motos y Modelos Compatibles:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {viewingItem.compatibleModels.map((m, i) => (
                    <span key={i} className="px-2.5 py-1 bg-neutral-100 rounded-lg text-xs font-semibold text-[#010101]">
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => {
                    const it = viewingItem;
                    setViewingItem(null);
                    openEditItem(it);
                  }}
                  className="px-4 py-2 bg-[#010101] hover:bg-neutral-800 text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Editar Datos</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Editar Refacción */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-neutral-300 overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white">
              <h3 className="font-bold text-sm text-white">Editar Refacción en Catálogo</h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditItem} className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">N° de Parte *</label>
                  <input
                    type="text"
                    required
                    value={editPartNum}
                    onChange={(e) => setEditPartNum(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Nombre / Descripción *</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Marca</label>
                  <input
                    type="text"
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Categoría</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as any)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-semibold text-[#010101]"
                  >
                    <option value="aceites_fluidos">Aceites & Fluidos</option>
                    <option value="frenos">Frenos</option>
                    <option value="motor">Motor</option>
                    <option value="transmision">Transmisión</option>
                    <option value="electricidad">Electricidad</option>
                    <option value="filtros">Filtros</option>
                    <option value="neumaticos">Neumáticos</option>
                    <option value="accesorios">Accesorios</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Ubicación</label>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Precio Compra ($)</label>
                  <input
                    type="number"
                    min={0}
                    value={editCostPrice}
                    onChange={(e) => setEditCostPrice(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Precio Venta ($) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editSalePrice}
                    onChange={(e) => setEditSalePrice(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Stock Actual (pzas)</label>
                  <input
                    type="number"
                    min={0}
                    value={editStock}
                    onChange={(e) => setEditStock(Number(e.target.value))}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs font-mono font-bold text-[#010101]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Modelos Compatibles (separar por coma)</label>
                  <input
                    type="text"
                    value={editCompatibles}
                    onChange={(e) => setEditCompatibles(e.target.value)}
                    className="w-full p-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg text-xs text-[#010101]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 bg-neutral-100 text-neutral-600 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-xs"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmar Eliminación */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-neutral-200 overflow-hidden">
            <div className="bg-[#010101] px-5 py-3.5 text-white">
              <h3 className="font-black text-sm">Eliminar Refacción</h3>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-neutral-700">
                ¿Confirmas eliminar <strong>{confirmDeleteItem.name}</strong>{' '}
                <span className="font-mono text-[#DD040F]">[{confirmDeleteItem.partNumber}]</span> del catálogo de almacén?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteItem(null)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteInventoryItem(confirmDeleteItem.id);
                    showToast(`Refacción ${confirmDeleteItem.partNumber} eliminada.`, 'info');
                    setConfirmDeleteItem(null);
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

      {/* Modal Exportar Catálogo en PDF Oficial */}
      {showExportPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010101]/85 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-neutral-300 overflow-hidden my-auto flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#010101] text-white shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#DD040F]" />
                <h3 className="font-bold text-sm text-white">Catálogo de Almacén e Inventario Oficial (PDF)</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadCatalogPdf}
                  disabled={isExportingPdf}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#DD040F] hover:bg-[#b5030c] text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExportingPdf ? 'Generando...' : 'Descargar PDF'}</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
                <button
                  onClick={() => setShowExportPdf(false)}
                  className="p-1 rounded-lg text-neutral-400 hover:text-white transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto">
              <div
                ref={catalogPdfRef}
                className="bg-white p-6 border border-neutral-300 rounded-xl space-y-4 text-[#010101]"
              >
                {/* Header oficial */}
                <div className="flex items-center justify-between border-b-2 border-[#DD040F] pb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src="https://appdesignproyectos.com/qromotoslogo.png"
                      alt="QROMOTOS"
                      className="h-10 object-contain"
                    />
                    <div>
                      <h4 className="font-black text-sm uppercase tracking-wide text-[#010101]">
                        CATÁLOGO DE REFACCIONES & STOCK
                      </h4>
                      <p className="text-[10px] text-neutral-500">
                        Constituyentes (442) 224 9069 • Av. De la Luz (442) 736 1361
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-400 block font-mono">
                      Fecha: {new Date().toLocaleDateString('es-MX')}
                    </span>
                    <span className="text-xs font-bold font-mono text-[#DD040F]">
                      {filteredInventory.length} ítems en catálogo
                    </span>
                  </div>
                </div>

                <table className="w-full text-left text-[11px] border border-neutral-300">
                  <thead className="bg-[#010101] text-white uppercase font-bold text-[10px]">
                    <tr>
                      <th className="p-2 border border-neutral-400">N° Parte</th>
                      <th className="p-2 border border-neutral-400">Descripción / Producto</th>
                      <th className="p-2 border border-neutral-400">Marca</th>
                      <th className="p-2 border border-neutral-400">Compatibilidad</th>
                      <th className="p-2 border border-neutral-400 text-center">Stock</th>
                      <th className="p-2 border border-neutral-400 text-right">Precio Venta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {filteredInventory.map((item) => (
                      <tr key={item.id}>
                        <td className="p-2 font-mono font-bold text-[#DD040F] border border-neutral-200">
                          {item.partNumber}
                        </td>
                        <td className="p-2 font-bold text-[#010101] border border-neutral-200">
                          {item.name}
                        </td>
                        <td className="p-2 border border-neutral-200">{item.brand}</td>
                        <td className="p-2 text-[10px] text-neutral-600 border border-neutral-200">
                          {item.compatibleModels.join(', ')}
                        </td>
                        <td className="p-2 text-center font-mono font-bold border border-neutral-200">
                          {item.stock}
                        </td>
                        <td className="p-2 text-right font-mono font-bold text-[#010101] border border-neutral-200">
                          ${item.salePrice.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB: KARDEX DE MOVIMIENTOS */}
      {subTab === 'kardex' && <KardexAndAuditTab mode="kardex" />}

      {/* SUBTAB: DIVISIÓN DE NEGOCIO TALLER VS MOSTRADOR */}
      {subTab === 'division' && <KardexAndAuditTab mode="division" />}

      {/* SUBTAB: CONTEO FÍSICO VS SISTEMA */}
      {subTab === 'audit' && <KardexAndAuditTab mode="audit" />}
    </div>
  );
};
