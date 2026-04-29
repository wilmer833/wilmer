import React, { useState } from 'react';
import { useCollection } from '../hooks/useCollection';
import { Product, Insumo, Categoria, RecipeInsumo, Sabor } from '../types';
import { db, auth } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { addDoc, collection, doc, updateDoc, increment } from 'firebase/firestore';
import { 
  IceCream, 
  Plus, 
  Edit2, 
  X, 
  Check, 
  Search, 
  Upload, 
  Image as ImageIcon, 
  ChefHat, 
  Trash2,
  PackageCheck,
  PackageMinus,
  AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { fileToBase64 } from '../lib/image-utils';

export default function ProductsPage() {
  const { data: products } = useCollection<Product>('products');
  const { data: insumos } = useCollection<Insumo>('insumos');
  const { data: categories } = useCollection<Categoria>('categorias');
  const { data: flavors } = useCollection<Sabor>('sabores');
  
  const scoopPrice = flavors.length > 0 ? (flavors[0].precio_venta || 0) : 0;
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  
  // Recipe State
  const [selectedInsumos, setSelectedInsumos] = useState<RecipeInsumo[]>([]);
  const [productionQty, setProductionQty] = useState(1);

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.nombre.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = !categoryFilter || p.categoria === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const calculateCost = (prodInsumos: RecipeInsumo[], maxSabores: number = 0) => {
    const insumosCost = prodInsumos.reduce((total, ri) => {
      const ins = insumos.find(i => i.id === ri.insumo_id);
      if (!ins) return total;
      let cost = ins.precio_compra || 0;
      if (ins.unidad === 'g' || ins.unidad === 'ml') cost /= 1000;
      return total + (ri.cantidad * cost);
    }, 0);
    
    // We treat each scoop (maxSabores) as an ingredient costing the global scoopPrice
    const scoopCost = maxSabores * scoopPrice; 
    
    return insumosCost + scoopCost;
  };

  const handleOpenModal = (product?: Product) => {
    setEditingProduct(product || null);
    setImagePreview(product?.imagen_url || null);
    setSelectedInsumos(product?.insumos || []);
    setIsModalOpen(true);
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

  const addIngredient = () => {
    setSelectedInsumos([...selectedInsumos, { insumo_id: '', cantidad: 0 }]);
  };

  const updateIngredient = (index: number, field: keyof RecipeInsumo, value: any) => {
    const newInsumos = [...selectedInsumos];
    newInsumos[index] = { ...newInsumos[index], [field]: field === 'cantidad' ? Number(value) : value };
    setSelectedInsumos(newInsumos);
  };

  const removeIngredient = (index: number) => {
    setSelectedInsumos(selectedInsumos.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      nombre: formData.get('nombre') as string,
      categoria: formData.get('categoria') as string,
      precio_venta: Number(formData.get('precio_venta')),
      max_sabores: Number(formData.get('max_sabores') || 0),
      imagen_url: imagePreview || (formData.get('imagen_url') as string),
      stock: 0, // Product stock is no longer used
      activo: true, // Always active on save
      insumos: selectedInsumos
    };

    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), data);
      } else {
        await addDoc(collection(db, 'products'), data);
      }
      setIsModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, editingProduct ? OperationType.UPDATE : OperationType.CREATE, `products/${editingProduct?.id || ''}`);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Catálogo de Productos</h1>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Gestión centralizada de recetas y producción</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative w-full sm:w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3 h-3" />
            <input 
              type="text" 
              placeholder="BUSCAR..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded text-[10px] font-bold uppercase tracking-widest focus:ring-1 focus:ring-sky-500 outline-none"
            />
          </div>
          <button 
            onClick={() => handleOpenModal()}
            className="w-full sm:w-auto bg-slate-900 text-white px-5 py-2.5 rounded text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg flex items-center justify-center gap-2 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Producto</span>
          </button>
        </div>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
        <button 
          onClick={() => setCategoryFilter(null)}
          className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${!categoryFilter ? 'bg-sky-500 text-white' : 'bg-white text-slate-400 border border-slate-200 hover:border-sky-300'}`}
        >
          Todos
        </button>
        {categories.map(cat => (
          <button 
            key={cat.id}
            onClick={() => setCategoryFilter(cat.nombre)}
            className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${categoryFilter === cat.nombre ? 'bg-sky-500 text-white' : 'bg-white text-slate-400 border border-slate-200 hover:border-sky-300'}`}
          >
            {cat.nombre}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
        {filteredProducts.map(product => {
          const cost = calculateCost(product.insumos || [], product.max_sabores);
          const totalPrice = product.precio_venta;
          const profit = totalPrice - cost;
          const margin = totalPrice ? (profit / totalPrice) * 100 : 0;
          
          return (
            <motion.div 
              key={product.id}
              whileHover={{ y: -4 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col group"
            >
              <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                {product.imagen_url ? (
                  <img src={product.imagen_url} alt={product.nombre} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <IceCream className="w-12 h-12 text-slate-300" />
                  </div>
                )}
                <div className="absolute top-4 left-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-700 shadow-sm">
                  {product.categoria}
                </div>
                {!product.activo && (
                  <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center">
                    <span className="bg-white text-slate-900 px-4 py-1 rounded-full text-xs font-bold uppercase tracking-widest">Inactivo</span>
                  </div>
                )}
                <div className="absolute bottom-4 right-4 flex gap-2 translate-y-12 group-hover:translate-y-0 transition-transform">
                  <button 
                    onClick={() => handleOpenModal(product)} 
                    className="bg-white text-slate-800 p-2.5 rounded-xl shadow-lg hover:bg-slate-50 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-slate-800 leading-tight group-hover:text-sky-600 transition-colors uppercase tracking-tight">{product.nombre}</h3>
                  </div>
                </div>

                <div className="space-y-4 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Precio Venta</span>
                    <span className="text-xl font-black text-slate-900">${totalPrice.toLocaleString('es-CO')}</span>
                  </div>
                  
                  <div className="bg-slate-50 p-4 rounded-2xl space-y-2 border border-slate-100">
                    <div className="flex justify-between text-xs font-medium text-slate-500">
                      <span>Costo Insumos</span>
                      <span className="font-bold text-slate-700">${Math.round(cost).toLocaleString('es-CO')}</span>
                    </div>
                    <div className="flex justify-between items-center pt-1 border-t border-slate-200/50 mt-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Margen</span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded ${margin > 40 ? 'bg-emerald-100 text-emerald-600' : margin > 20 ? 'bg-amber-100 text-amber-600' : 'bg-rose-100 text-rose-600'}`}>
                        {margin.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md overflow-hidden">
            <motion.div 
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              className="bg-white sm:rounded-[2.5rem] shadow-2xl w-full sm:max-w-4xl h-full sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="p-4 sm:p-8 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white shrink-0">
                <div>
                  <h2 className="text-lg sm:text-2xl font-black tracking-tight uppercase">{editingProduct ? 'Editar Producto' : 'Nuevo Producto'}</h2>
                  <p className="hidden sm:block text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">Defina ingredientes y configuración de venta</p>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-10">
                  <div className="space-y-6">
                    <div className="space-y-4">
                      <h3 className="text-[10px] font-black text-sky-500 uppercase tracking-[0.2em]">Capa de Información</h3>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Nombre del Producto</label>
                          <input name="nombre" defaultValue={editingProduct?.nombre} required placeholder="Nombre comercial..." className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-bold text-slate-800" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Categoría</label>
                             <select name="categoria" defaultValue={editingProduct?.categoria} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-bold text-slate-800">
                               <option value="">Selección...</option>
                               {categories.map(cat => (
                                 <option key={cat.id} value={cat.nombre}>{cat.nombre}</option>
                               ))}
                             </select>
                           </div>
                           <div className="space-y-2">
                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Max. Sabores</label>
                             <input name="max_sabores" type="number" defaultValue={editingProduct?.max_sabores || 0} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-black text-slate-800" />
                           </div>
                        </div>
                        <div className="grid grid-cols-1 gap-4">
                          <div className="space-y-2">
                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Precio de Venta ($)</label>
                             <input name="precio_venta" type="number" defaultValue={editingProduct?.precio_venta} required className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-2xl focus:border-sky-500 outline-none font-black text-slate-800 text-xl" />
                           </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 pt-4">
                      <h3 className="text-[10px] font-black text-sky-500 uppercase tracking-[0.2em]">Multimedia</h3>
                      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 p-4 sm:p-6 bg-slate-900 rounded-[2rem] border border-slate-800">
                        <div className="w-16 h-16 sm:w-24 sm:h-24 bg-slate-800 rounded-2xl border border-slate-700 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                          {imagePreview ? (
                            <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon className="w-6 h-6 sm:w-8 sm:h-8 text-slate-700" />
                          )}
                        </div>
                        <div className="flex-1 w-full space-y-3">
                          <label className="flex items-center justify-center gap-2 w-full py-2.5 sm:py-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-white cursor-pointer transition-all">
                            <Upload className="w-3 h-3" />
                            Subir Imagen
                            <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                          </label>
                          <input name="imagen_url" defaultValue={editingProduct?.imagen_url} className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-[10px] text-slate-400 font-mono outline-none focus:border-sky-500" placeholder="Alternativamente URL..." />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em]">Receta Integrada</h3>
                      <button 
                        type="button" 
                        onClick={addIngredient}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase tracking-tight transition-all shadow-lg shadow-emerald-900/10"
                      >
                        <Plus className="w-3 h-3" />
                        Añadir Insumo
                      </button>
                    </div>

                    <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                      {selectedInsumos.map((ri, i) => {
                        const insumo = insumos.find(ins => ins.id === ri.insumo_id);
                        return (
                          <div key={i} className="group p-4 bg-slate-50 border border-slate-100 rounded-[2rem] hover:border-sky-300 transition-all shadow-sm">
                            <div className="flex items-center gap-4">
                              <div className="flex-1 space-y-2">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest pl-1">Seleccionar Material</label>
                                <select 
                                  value={ri.insumo_id} 
                                  onChange={(e) => updateIngredient(i, 'insumo_id', e.target.value)}
                                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-sky-500"
                                >
                                  <option value="">Elegir Insumo...</option>
                                  {insumos.map(ins => (
                                    <option key={ins.id} value={ins.id}>{ins.nombre} ({ins.unidad})</option>
                                  ))}
                                </select>
                              </div>
                              <div className="w-24 space-y-2">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest pl-1">Cantidad</label>
                                <input 
                                  type="number" 
                                  value={ri.cantidad} 
                                  placeholder="0"
                                  onChange={(e) => updateIngredient(i, 'cantidad', e.target.value)}
                                  className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-700 text-center outline-none focus:border-sky-500"
                                />
                              </div>
                              <button 
                                type="button" 
                                onClick={() => removeIngredient(i)}
                                className="mt-6 p-2 text-slate-300 hover:text-rose-500 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {selectedInsumos.length === 0 && (
                        <div className="text-center py-10 border-2 border-dashed border-slate-100 rounded-[2.5rem]">
                          <ChefHat className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Este producto no consume insumos</p>
                        </div>
                      )}
                    </div>

                    <div className="bg-emerald-50 p-6 rounded-[2rem] border border-emerald-100 mt-6 shrink-0">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-emerald-800 uppercase tracking-widest">Costo Insumos + Helado</span>
                        <span className="text-2xl font-black text-emerald-600">${Math.round(calculateCost(selectedInsumos, editingProduct?.max_sabores || 0)).toLocaleString('es-CO')}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-12 flex gap-4 shrink-0">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 px-8 py-5 rounded-[1.5rem] text-slate-500 font-bold hover:bg-slate-50 transition-all border border-slate-200 uppercase tracking-widest text-[10px]">Cancelar</button>
                  <button type="submit" className="flex-[2] bg-sky-500 text-white px-8 py-5 rounded-[1.5rem] font-bold hover:bg-sky-600 shadow-xl shadow-sky-500/20 flex items-center justify-center gap-3 uppercase tracking-widest text-[10px] active:scale-[0.98]">
                    <Check className="w-5 h-5" />
                    <span>Confirmar y Guardar Producto</span>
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

