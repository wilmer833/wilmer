import React, { useState } from 'react';
import { useCollection } from '../hooks/useCollection';
import { Insumo, Sabor } from '../types';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { addDoc, collection, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { fileToBase64 } from '../lib/image-utils';
import { 
  Package, 
  Plus, 
  Edit2, 
  History, 
  Search, 
  AlertCircle,
  MoreVertical,
  PlusCircle,
  ArrowRight,
  Scale,
  IceCream,
  ChevronDown,
  ChevronUp,
  X,
  Trash2,
  Image as ImageIcon,
  Upload
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';

export default function InventoryPage() {
  const { data: insumos } = useCollection<Insumo>('insumos');
  const { data: sabores } = useCollection<Sabor>('sabores');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaborModalOpen, setIsSaborModalOpen] = useState(false);
  const [editingInsumo, setEditingInsumo] = useState<Insumo | null>(null);
  const [editingSabor, setEditingSabor] = useState<Sabor | null>(null);
  const [search, setSearch] = useState('');
  const [selectedUnidad, setSelectedUnidad] = useState('g');
  const [isSaboresExpanded, setIsSaboresExpanded] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const totalIceCreamGrams = sabores.reduce((acc, s) => acc + (s.stock_peso || 0), 0);
  const BOLAS_WEIGHT = 80;
  const totalScoops = Math.floor(totalIceCreamGrams / BOLAS_WEIGHT);
  
  const heladoInsumo = insumos.find(i => i.nombre.toLowerCase().includes('bola') || i.nombre.toLowerCase().includes('helado'));
  
  // Use the price from the first flavor as the "Global Price" for the stock valuation
  const globalPrice = sabores.length > 0 ? (sabores[0].precio_venta || 0) : 0;
  const totalStockValue = totalScoops * globalPrice;

  const handleUpdateGlobalPrice = async (newPrice: number) => {
    if (isNaN(newPrice)) return;
    try {
      const batchPromises = sabores.map(s => 
        updateDoc(doc(db, 'sabores', s.id), { precio_venta: newPrice })
      );
      await Promise.all(batchPromises);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'sabores-bulk-price');
    }
  };

  const handleOpenModal = (insumo?: Insumo) => {
    setEditingInsumo(insumo || null);
    setSelectedUnidad(insumo?.unidad || 'g');
    setIsModalOpen(true);
  };

  const handleOpenSaborModal = (sabor?: Sabor) => {
    setEditingSabor(sabor || null);
    setImagePreview(sabor?.imagen_url || null);
    setIsSaborModalOpen(true);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file);
        setImagePreview(base64);
      } catch (err) {
        console.error("Error converting image:", err);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      nombre: formData.get('nombre') as string,
      unidad: formData.get('unidad') as string,
      precio_compra: Number(formData.get('precio_compra')),
      cantidad_stock: Number(formData.get('cantidad_stock')),
      updatedAt: new Date().toISOString()
    };

    try {
      if (editingInsumo) {
        await updateDoc(doc(db, 'insumos', editingInsumo.id), data);
      } else {
        await addDoc(collection(db, 'insumos'), data);
      }
      setIsModalOpen(false);
      setEditingInsumo(null);
    } catch (err) {
      handleFirestoreError(err, editingInsumo ? OperationType.UPDATE : OperationType.CREATE, `insumos/${editingInsumo?.id || ''}`);
    }
  };

  const handleSaborSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      nombre: formData.get('nombre') as string,
      stock_peso: Number(formData.get('stock_peso')),
      unidad: 'g',
      imagen_url: imagePreview || (formData.get('imagen_url') as string) || '',
      precio_venta: Number(formData.get('precio_venta')) || 0,
      ultima_actualizacion: new Date().toISOString()
    };

    try {
      if (editingSabor) {
        await updateDoc(doc(db, 'sabores', editingSabor.id), data);
      } else {
        await addDoc(collection(db, 'sabores'), data);
      }
      setIsSaborModalOpen(false);
      setEditingSabor(null);
    } catch (err) {
      handleFirestoreError(err, editingSabor ? OperationType.UPDATE : OperationType.CREATE, `sabores/${editingSabor?.id || ''}`);
    }
  };

  const deleteSabor = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar este sabor?')) return;
    try {
      await deleteDoc(doc(db, 'sabores', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sabores/${id}`);
    }
  };

  const deleteInsumo = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar este insumo?')) return;
    try {
      await deleteDoc(doc(db, 'insumos', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `insumos/${id}`);
    }
  };

  const filteredInsumos = insumos.filter(i => 
    i.nombre.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Gestión de Insumos</h1>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Control de materia prima y stock móvil</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => handleOpenSaborModal()}
            className="bg-indigo-50 border border-indigo-200 text-indigo-600 px-5 py-2.5 rounded text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-all flex items-center gap-2 active:scale-95"
          >
            <IceCream className="w-4 h-4" />
            Nuevo Sabor
          </button>
          <button 
            onClick={() => handleOpenModal()}
            className="bg-slate-900 text-white px-5 py-2.5 rounded text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg shadow-slate-100 flex items-center gap-2 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Nuevo Insumo
          </button>
        </div>
      </header>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3 h-3" />
            <input 
              type="text" 
              placeholder="FILTRAR POR NOMBRE..." 
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded text-[10px] font-bold uppercase tracking-widest focus:ring-1 focus:ring-sky-500 outline-none"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-6 text-[10px] text-slate-400 font-black uppercase tracking-widest">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              En Stock
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              Crítico
            </div>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase font-black tracking-widest text-slate-400">
                <th className="px-6 py-4">Materia Prima</th>
                <th className="px-6 py-4">Precio Compra</th>
                <th className="px-6 py-4">Stock Actual</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* Special Row for Grouped Flavors */}
              <tr className="bg-indigo-50/30 group border-b-2 border-indigo-100/50">
                <td className="px-6 py-5">
                  <div className="flex items-center gap-4">
                    <div className="bg-indigo-500 p-2.5 rounded-xl text-white shadow-lg shadow-indigo-100">
                      <IceCream className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-black text-slate-800 uppercase tracking-tight">Bolas de Helado (Sabores)</p>
                        <button 
                          onClick={() => setIsSaboresExpanded(!isSaboresExpanded)}
                          className="p-1 hover:bg-white rounded-full transition-colors"
                        >
                          {isSaboresExpanded ? <ChevronUp className="w-4 h-4 text-indigo-500" /> : <ChevronDown className="w-4 h-4 text-indigo-500" />}
                        </button>
                      </div>
                      <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Sabores = Bolas de Helado</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-5">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-slate-400 uppercase italic block">Precio Sugerido x Bola</span>
                    <div className="flex items-center gap-2">
                       <span className="text-xs font-black text-slate-400">$</span>
                       <input 
                        type="number" 
                        defaultValue={globalPrice}
                        onBlur={(e) => handleUpdateGlobalPrice(Number(e.target.value))}
                        className="w-20 bg-white border border-indigo-100 rounded px-2 py-1 text-xs font-black text-indigo-600 focus:ring-1 focus:ring-indigo-500 outline-none"
                       />
                    </div>
                  </div>
                </td>
                <td className="px-6 py-5">
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-2 bg-indigo-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-indigo-500 rounded-full" 
                        style={{ width: `${Math.min(100, (totalIceCreamGrams / 10000) * 100)}%` }}
                      ></div>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-black text-indigo-600 leading-tight">
                        {Math.round(totalIceCreamGrams).toLocaleString('es-CO')} g
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-black text-indigo-400 uppercase tracking-tight">
                          ≈ {totalScoops} BOLAS
                        </span>
                        <span className="text-[9px] font-black text-emerald-500 uppercase tracking-tight bg-emerald-50 px-1.5 rounded">
                          VALOR: ${totalStockValue.toLocaleString('es-CO')}
                        </span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-5 text-right">
                   <div className="flex justify-end items-center gap-2">
                      <button 
                        onClick={() => handleOpenSaborModal()}
                        className="p-2 hover:bg-white rounded-lg text-indigo-400 hover:text-indigo-600 transition-all border border-transparent"
                      >
                        <PlusCircle className="w-4 h-4" />
                      </button>
                   </div>
                </td>
              </tr>

              {/* Expanded Flavors List */}
              <AnimatePresence>
                {isSaboresExpanded && (
                  <motion.tr 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-indigo-50/10"
                  >
                    <td colSpan={4} className="px-6 sm:px-12 py-4">
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                        {sabores.map(sabor => {
                          const scoops = Math.floor(sabor.stock_peso / BOLAS_WEIGHT);
                          const remaining = sabor.stock_peso % BOLAS_WEIGHT;
                          return (
                            <div key={sabor.id} className="flex flex-col gap-1 bg-white p-3 rounded-xl border border-indigo-100 shadow-sm group/card relative">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200 shrink-0">
                                  {sabor.imagen_url ? <img src={sabor.imagen_url} className="w-full h-full object-cover" /> : <IceCream className="w-3 h-3 text-slate-300" />}
                                </div>
                                <span className="text-[10px] font-black text-slate-700 uppercase tracking-tight truncate">{sabor.nombre}</span>
                              </div>
                              <div className="flex flex-col mt-1 border-t border-slate-50 pt-1">
                                <div className="flex justify-between items-center">
                                  <span className="text-[9px] font-bold text-slate-400">{Math.round(sabor.stock_peso)}g</span>
                                  <span className="text-[9px] font-black text-indigo-500">{scoops} BOLAS</span>
                                </div>
                                {remaining > 0 && (
                                  <span className="text-[7px] font-bold text-indigo-300 uppercase tracking-widest mt-0.5">Resto: {Math.round(remaining)}g</span>
                                )}
                              </div>
                              <div className="absolute top-1 right-1 opacity-0 group-hover/card:opacity-100 transition-opacity flex gap-1">
                                <button 
                                  onClick={() => handleOpenSaborModal(sabor)}
                                  className="p-1.5 bg-white shadow-sm border border-slate-100 rounded-md text-slate-400 hover:text-sky-500"
                                >
                                  <Edit2 className="w-2.5 h-2.5" />
                                </button>
                                <button 
                                  onClick={() => deleteSabor(sabor.id)}
                                  className="p-1.5 bg-white shadow-sm border border-slate-100 rounded-md text-slate-400 hover:text-rose-500"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                        {sabores.length === 0 && (
                          <div className="col-span-full py-6 text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            No hay sabores registrados
                          </div>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                )}
              </AnimatePresence>

              {filteredInsumos.filter(i => i.id !== heladoInsumo?.id).map(insumo => (
                <tr key={insumo.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                      <div className="bg-slate-100 p-2.5 rounded-xl text-slate-500 group-hover:bg-white group-hover:text-sky-500 transition-colors">
                        <Package className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 leading-tight">{insumo.nombre}</p>
                        <p className="text-xs text-slate-400 capitalize">Unidad: {insumo.unidad}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <span className="font-bold text-slate-600">${insumo.precio_compra.toLocaleString('es-CO')}</span>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className={`w-24 h-2 bg-slate-100 rounded-full overflow-hidden`}>
                        <div 
                          className={`h-full rounded-full ${insumo.cantidad_stock < (insumo.unidad === 'g' ? 1000 : 5) ? 'bg-rose-500' : insumo.cantidad_stock < (insumo.unidad === 'g' ? 3000 : 15) ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${Math.min(100, (insumo.cantidad_stock / (insumo.unidad === 'g' ? 10000 : 50)) * 100)}%` }}
                        ></div>
                      </div>
                      <span className={`text-sm font-bold ${insumo.cantidad_stock < (insumo.unidad === 'g' ? 1000 : 5) ? 'text-rose-500' : 'text-slate-700'}`}>
                        {Math.round(insumo.cantidad_stock).toLocaleString('es-CO')} {insumo.unidad}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex justify-end items-center gap-2">
                      <button 
                        onClick={() => handleOpenModal(insumo)}
                        className="p-2 hover:bg-white rounded-lg text-slate-400 hover:text-sky-500 transition-all border border-transparent hover:border-slate-100"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => deleteInsumo(insumo.id)}
                        className="p-2 hover:bg-white rounded-lg text-slate-400 hover:text-rose-500 transition-all border border-transparent hover:border-slate-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile View */}
        <div className="md:hidden divide-y divide-slate-100">
          {/* Grouped Flavors Card Mobile */}
          <div className="p-4 bg-indigo-50/30">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="bg-indigo-500 p-2 rounded-lg text-white shadow-md">
                  <IceCream className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-800 uppercase tracking-tight">Sabores (Bolas)</p>
                  <p className="text-[10px] font-bold text-indigo-600">${totalStockValue.toLocaleString('es-CO')} total</p>
                </div>
              </div>
              <button 
                onClick={() => setIsSaboresExpanded(!isSaboresExpanded)}
                className="p-2 bg-white rounded-full border border-indigo-100 shadow-sm"
              >
                {isSaboresExpanded ? <ChevronUp className="w-4 h-4 text-indigo-500" /> : <ChevronDown className="w-4 h-4 text-indigo-500" />}
              </button>
            </div>
            
            <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-indigo-100 mb-3">
              <span className="text-[9px] font-black text-slate-400 uppercase">Precio sug. bola</span>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-black text-indigo-400">$</span>
                <input 
                  type="number" 
                  defaultValue={globalPrice}
                  onBlur={(e) => handleUpdateGlobalPrice(Number(e.target.value))}
                  className="w-16 bg-slate-50 border border-slate-100 rounded px-1.5 py-0.5 text-[10px] font-black text-indigo-600 outline-none"
                />
              </div>
            </div>

            <AnimatePresence>
              {isSaboresExpanded && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="grid grid-cols-2 gap-2 mt-2"
                >
                  {sabores.map(sabor => (
                    <div key={sabor.id} className="bg-white p-2.5 rounded-xl border border-indigo-50 shadow-sm relative overflow-hidden group">
                      <span className="text-[9px] font-black text-slate-700 block truncate mb-1">{sabor.nombre}</span>
                      <div className="flex justify-between items-center text-[9px] font-bold">
                        <span className="text-slate-400">{Math.round(sabor.stock_peso)}g</span>
                        <span className="text-indigo-500">{Math.floor(sabor.stock_peso / BOLAS_WEIGHT)}B</span>
                      </div>
                      <div className="mt-2 flex gap-1">
                        <button onClick={() => handleOpenSaborModal(sabor)} className="flex-1 py-1 bg-slate-50 rounded text-slate-400"><Edit2 className="w-3 h-3 mx-auto" /></button>
                        <button onClick={() => deleteSabor(sabor.id)} className="flex-1 py-1 bg-slate-50 rounded text-slate-400"><Trash2 className="w-3 h-3 mx-auto" /></button>
                      </div>
                    </div>
                  ))}
                  <button 
                    onClick={() => handleOpenSaborModal()}
                    className="aspect-square rounded-xl border-2 border-dashed border-indigo-100 flex items-center justify-center text-indigo-300 hover:text-indigo-500 hover:border-indigo-300 transition-all"
                  >
                    <Plus className="w-6 h-6" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Insumos Mobile Cards */}
          {filteredInsumos.filter(i => i.id !== heladoInsumo?.id).map(insumo => (
            <div key={insumo.id} className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-slate-100 p-2 rounded-lg text-slate-400">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-tight">{insumo.nombre}</h4>
                    <p className="text-[9px] text-slate-400 uppercase font-bold">Unidad: {insumo.unidad}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => handleOpenModal(insumo)} className="p-2 text-slate-400 hover:text-sky-500"><Edit2 className="w-4 h-4" /></button>
                  <button onClick={() => deleteInsumo(insumo.id)} className="p-2 text-slate-400 hover:text-rose-500"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-2 rounded-lg">
                  <span className="text-[8px] font-black text-slate-400 uppercase block mb-1">Precio Compra</span>
                  <span className="text-xs font-black text-slate-700">${insumo.precio_compra.toLocaleString('es-CO')}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg relative overflow-hidden">
                  <span className="text-[8px] font-black text-slate-400 uppercase block mb-1">Stock Actual</span>
                  <span className={`text-xs font-black ${insumo.cantidad_stock < (insumo.unidad === 'g' ? 1000 : 5) ? 'text-rose-500' : 'text-slate-700'}`}>
                    {Math.round(insumo.cantidad_stock).toLocaleString('es-CO')} {insumo.unidad}
                  </span>
                  <div className="absolute bottom-0 left-0 h-1 bg-slate-200 w-full">
                    <div 
                      className={`h-full ${insumo.cantidad_stock < (insumo.unidad === 'g' ? 1000 : 5) ? 'bg-rose-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, (insumo.cantidad_stock / (insumo.unidad === 'g' ? 10000 : 50)) * 100)}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredInsumos.length === 0 && (
          <div className="py-20 text-center text-slate-400 italic font-mono text-[10px] uppercase tracking-widest">
            No se encontraron insumos registrados
          </div>
        )}
      </div>

      {/* Modal Sabor */}
      <AnimatePresence>
        {isSaborModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-indigo-500 text-white">
                <div>
                  <h2 className="text-xl font-bold tracking-tight uppercase">
                    {editingSabor ? 'Editar Sabor' : 'Nuevo Sabor'}
                  </h2>
                  <p className="text-indigo-100 text-[10px] font-bold uppercase tracking-widest">Control auditado por cubeta</p>
                </div>
                <button onClick={() => setIsSaborModalOpen(false)}>
                  <X className="w-6 h-6" />
                </button>
              </div>
              <form onSubmit={handleSaborSubmit} className="p-8 space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Nombre del Sabor</label>
                  <input 
                    name="nombre" 
                    defaultValue={editingSabor?.nombre} 
                    required 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                    placeholder="Ej. Maracuya"
                  />
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Peso en Cubeta (g)</label>
                    <input 
                      name="stock_peso" 
                      type="number"
                      step="1"
                      defaultValue={editingSabor?.stock_peso} 
                      required 
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium font-mono"
                      placeholder="Ej. 4500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Precio por Bola ($)</label>
                    <input 
                      name="precio_venta" 
                      type="number"
                      step="1"
                      defaultValue={editingSabor?.precio_venta} 
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium font-mono"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="space-y-4 pt-4">
                  <h3 className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em]">Multimedia</h3>
                  <div className="flex items-center gap-6 p-6 bg-slate-900 rounded-[2rem] border border-slate-800">
                    <div className="w-24 h-24 bg-slate-800 rounded-2xl border border-slate-700 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                      {imagePreview ? (
                        <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-slate-700" />
                      )}
                    </div>
                    <div className="flex-1 space-y-3">
                      <label className="flex items-center justify-center gap-2 w-full py-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-white cursor-pointer transition-all">
                        <Upload className="w-3 h-3" />
                        Subir Imagen
                        <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                      </label>
                      <input name="imagen_url" defaultValue={editingSabor?.imagen_url} className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-[10px] text-slate-400 font-mono outline-none focus:border-indigo-500" placeholder="Alternativamente URL..." />
                    </div>
                  </div>
                </div>
                
                <div className="pt-4 flex gap-4">
                  <button 
                    type="button"
                    onClick={() => setIsSaborModalOpen(false)}
                    className="flex-1 px-6 py-4 rounded-2xl text-slate-500 font-bold hover:bg-slate-50 transition-all border border-slate-200 capitalize"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-[2] bg-indigo-500 text-white px-6 py-4 rounded-2xl font-bold hover:bg-indigo-600 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
                  >
                    <span>{editingSabor ? 'Guardar Cambios' : 'Registrar Sabor'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Insumo */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-sky-500 text-white">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">
                    {editingInsumo ? 'Editar Insumo' : 'Nuevo Insumo'}
                  </h2>
                  <p className="text-sky-100 text-sm">Completa los datos de la materia prima</p>
                </div>
                <button onClick={() => setIsModalOpen(false)}>
                  <X className="w-6 h-6" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-8 space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Nombre</label>
                  <input 
                    name="nombre" 
                    defaultValue={editingInsumo?.nombre} 
                    required 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    placeholder="Ej. Chocolate Amargo"
                  />
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Unidad</label>
                    <select 
                      name="unidad" 
                      defaultValue={editingInsumo?.unidad || 'g'}
                      onChange={(e) => setSelectedUnidad(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    >
                      <option value="g">Gramos (g)</option>
                      <option value="ml">Mililitros (ml)</option>
                      <option value="und">Unidad (und)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">
                      {selectedUnidad === 'g' ? 'Precio por Kilo ($)' : selectedUnidad === 'ml' ? 'Precio por Litro ($)' : 'Precio por Unidad ($)'}
                    </label>
                    <input 
                      name="precio_compra" 
                      type="number" 
                      step="1"
                      defaultValue={editingInsumo?.precio_compra} 
                      required 
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium font-mono"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">Cantidad en Stock</label>
                  <input 
                    name="cantidad_stock" 
                    type="number" 
                    step="1"
                    defaultValue={editingInsumo?.cantidad_stock} 
                    required 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium font-mono"
                  />
                </div>
                
                <div className="pt-4 flex gap-4">
                  <button 
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-6 py-4 rounded-2xl text-slate-500 font-bold hover:bg-slate-50 transition-all border border-slate-200"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-[2] bg-sky-500 text-white px-6 py-4 rounded-2xl font-bold hover:bg-sky-600 transition-all shadow-lg shadow-sky-100 flex items-center justify-center gap-2"
                  >
                    <span>{editingInsumo ? 'Actualizar Datos' : 'Registrar Insumo'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
