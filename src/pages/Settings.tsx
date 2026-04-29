import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Upload, Save, Check, Building2, Image as ImageIcon } from 'lucide-react';
import { fileToBase64 } from '../lib/image-utils';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { motion } from 'motion/react';

export default function Settings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [config, setConfig] = useState({
    nombre_empresa: 'HELADERIA POST 360',
    nit: '',
    direccion: '',
    telefono: '',
    mensaje_recibo: '¡Gracias por su compra!',
    logo_url: ''
  });

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'config', 'general'));
        if (docSnap.exists()) {
          const data = docSnap.data() as any;
          setConfig(data);
          setLogoPreview(data.logo_url || null);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'config/general');
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, []);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file);
        setLogoPreview(base64);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'config', 'general'), {
        ...config,
        logo_url: logoPreview || config.logo_url
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      // Reload page to apply logo everywhere (simplest way)
      window.location.reload();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/general');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-96 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500"></div></div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <header>
        <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Configuración de Empresa</h1>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Identidad visual y datos de facturación</p>
      </header>

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-1 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm text-center">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Logo de la Empresa</h3>
            <div className="w-32 h-32 mx-auto bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden mb-6 group relative">
              {logoPreview ? (
                <img src={logoPreview} alt="Logo" className="w-full h-full object-contain p-2" />
              ) : (
                <Building2 className="w-12 h-12 text-slate-200" />
              )}
              <label className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                <Upload className="w-6 h-6 text-white" />
                <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
              </label>
            </div>
            <p className="text-[9px] text-slate-400 font-medium leading-relaxed">
              Formatos aceptados: JPG, PNG.<br/>Tamaño recomendado: 512x512px.
            </p>
          </div>
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="col-span-2 space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Nombre Comercial</label>
                <input 
                  required
                  type="text" 
                  value={config.nombre_empresa}
                  onChange={e => setConfig({...config, nombre_empresa: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-bold"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">NIT / Documento</label>
                <input 
                  type="text" 
                  value={config.nit}
                  onChange={e => setConfig({...config, nit: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Teléfono</label>
                <input 
                  type="text" 
                  value={config.telefono}
                  onChange={e => setConfig({...config, telefono: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="col-span-2 space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Dirección</label>
                <input 
                  type="text" 
                  value={config.direccion}
                  onChange={e => setConfig({...config, direccion: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="col-span-2 space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Pie de Recibo (Mensaje)</label>
                <textarea 
                  value={config.mensaje_recibo}
                  onChange={e => setConfig({...config, mensaje_recibo: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[100px]"
                />
              </div>
            </div>

            <button 
              disabled={saving}
              className="w-full py-4 bg-emerald-500 text-emerald-950 font-black text-xs uppercase tracking-[0.2em] rounded-2xl transition-all hover:bg-emerald-400 shadow-xl shadow-emerald-500/10 flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
            >
              {saving ? (
                <div className="w-5 h-5 border-2 border-emerald-950 border-t-transparent rounded-full animate-spin"></div>
              ) : success ? (
                <>
                  <Check className="w-5 h-5" />
                  GUARDADO CORRECTAMENTE
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  GUARDAR CONFIGURACIÓN
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
