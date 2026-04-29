import React, { useState } from 'react';
import { useCollection } from '../hooks/useCollection';
import { Categoria } from '../types';
import { db } from '../lib/firebase';
import { collection, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { 
  Tags, 
  Plus, 
  Trash2, 
  Edit3, 
  Search,
  X,
  Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function CategoryManager() {
  const { data: categories, loading } = useCollection<Categoria>('categorias');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Categoria | null>(null);
  const [search, setSearch] = useState('');
  
  const [newCat, setNewCat] = useState({
    nombre: '',
    descripcion: ''
  });

  const filteredCategories = categories.filter(c => 
    c.nombre.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        await updateDoc(doc(db, 'categorias', editingCategory.id), newCat);
      } else {
        await addDoc(collection(db, 'categorias'), newCat);
      }
      setIsModalOpen(false);
      setEditingCategory(null);
      setNewCat({ nombre: '', descripcion: '' });
    } catch (err) {
      handleFirestoreError(err, editingCategory ? OperationType.UPDATE : OperationType.WRITE, 'categorias');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar esta categoría? Los productos asociados podrían quedar sin categoría.')) return;
    try {
      await deleteDoc(doc(db, 'categorias', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categorias/${id}`);
    }
  };

  if (loading) return <div className="h-96 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500"></div></div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Categorías de Productos</h1>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Organización y clasificación del catálogo</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-slate-900 text-white px-5 py-2.5 rounded text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          Nueva Categoría
        </button>
      </header>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-[400px]">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3 h-3" />
            <input 
              type="text" 
              placeholder="BUSCAR CATEGORÍA..." 
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded text-[10px] font-bold uppercase tracking-widest focus:ring-1 focus:ring-sky-500 outline-none"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {filteredCategories.map((cat) => (
                <motion.div
                  key={cat.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-xl relative group hover:border-sky-300 transition-all"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-white border border-slate-200 rounded-lg text-slate-400 group-hover:text-sky-500 group-hover:border-sky-200 transition-colors">
                      <Layers className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-tight">{cat.nombre}</h3>
                  </div>
                  <p className="text-[10px] text-slate-500 font-medium line-clamp-2">{cat.descripcion || 'Sin descripción'}</p>
                  
                  <div className="mt-4 pt-4 border-t border-slate-100 flex gap-2">
                    <button 
                      onClick={() => {
                        setEditingCategory(cat);
                        setNewCat({ nombre: cat.nombre, descripcion: cat.descripcion || '' });
                        setIsModalOpen(true);
                      }}
                      className="text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-sky-600 transition-colors"
                    >
                      Editar
                    </button>
                    <button 
                      onClick={() => handleDelete(cat.id)}
                      className="text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-rose-600 transition-colors"
                    >
                      Eliminar
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h2 className="text-sm font-black uppercase tracking-widest">
                {editingCategory ? 'Editar Categoría' : 'Nueva Categoría'}
              </h2>
              <button onClick={() => {
                setIsModalOpen(false);
                setEditingCategory(null);
                setNewCat({ nombre: '', descripcion: '' });
              }}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Nombre</label>
                <input 
                  required
                  type="text" 
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded text-xs font-bold uppercase tracking-widest focus:ring-1 focus:ring-sky-500 outline-none"
                  value={newCat.nombre}
                  onChange={e => setNewCat({...newCat, nombre: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Descripción</label>
                <textarea 
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded text-xs font-bold uppercase tracking-widest focus:ring-1 focus:ring-sky-500 outline-none min-h-[100px]"
                  value={newCat.descripcion}
                  onChange={e => setNewCat({...newCat, descripcion: e.target.value})}
                />
              </div>
              <button className="w-full py-4 bg-emerald-500 text-emerald-950 font-black text-[10px] uppercase tracking-widest rounded-lg transition-all hover:bg-emerald-400">
                {editingCategory ? 'Actualizar Categoría' : 'Guardar Categoría'}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
