import React, { useState, useMemo } from 'react';
import { useCollection } from '../hooks/useCollection';
import { CashSession, Sale, Insumo } from '../types';
import { db, auth } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { collection, addDoc, doc, updateDoc } from 'firebase/firestore';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Banknote, 
  Lock, 
  Unlock, 
  History, 
  TrendingUp,
  CreditCard,
  Plus,
  RefreshCcw,
  CheckCircle2,
  FileText,
  AlertTriangle,
  Download
} from 'lucide-react';
import { motion } from 'motion/react';

export default function CashFlow() {
  const { data: sessions, loading } = useCollection<CashSession>('cash_sessions');
  const { data: insumos } = useCollection<Insumo>('insumos');
  const activeSession = sessions.find(s => s.estado === 'abierta');
  
  const { data: sales } = useCollection<Sale>('sales');

  const [openingAmount, setOpeningAmount] = useState('');
  const [closingAmount, setClosingAmount] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const generateReport = (session: CashSession) => {
    const doc = new jsPDF();
    const sessionSales = sales.filter(s => new Date(s.fecha) >= new Date(session.fecha_apertura) && s.fecha <= (session.fecha_cierre || new Date().toISOString()));
    
    const efectivo = sessionSales.filter(s => s.metodo_pago === 'Efectivo').reduce((acc, s) => acc + s.total, 0);
    const transferencia = sessionSales.filter(s => s.metodo_pago === 'Transferencia').reduce((acc, s) => acc + s.total, 0);
    const total = efectivo + transferencia;

    // Header
    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42); // Slate 900
    doc.text('INFORME DE CIERRE DE CAJA', 105, 20, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Fecha: ${new Date().toLocaleString()}`, 105, 28, { align: 'center' });

    // Session Info
    doc.setDrawColor(226, 232, 240); // Slate 200
    doc.line(14, 35, 196, 35);
    
    doc.setFontSize(12);
    doc.setTextColor(51, 65, 85);
    doc.text('RESUMEN DE SESION', 14, 45);
    
    doc.setFontSize(10);
    doc.text(`Apertura: ${new Date(session.fecha_apertura).toLocaleString()}`, 14, 55);
    doc.text(`Cierre: ${session.fecha_cierre ? new Date(session.fecha_cierre).toLocaleString() : 'En curso'}`, 14, 62);
    doc.text(`Monto Inicial: $${session.monto_inicial.toLocaleString('es-CO')}`, 14, 69);
    doc.text(`Ventas Efectivo: $${efectivo.toLocaleString('es-CO')}`, 14, 76);
    doc.text(`Ventas Transferencia: $${transferencia.toLocaleString('es-CO')}`, 14, 83);
    doc.text(`TOTAL RECAUDADO: $${total.toLocaleString('es-CO')}`, 14, 90);
    doc.text(`Faltante/Sobrante: $${(session.monto_final ? (session.monto_final - (session.monto_inicial + efectivo)) : 0).toLocaleString('es-CO')}`, 14, 97);

    // Sales Table
    doc.setFontSize(12);
    doc.text('DETALLE DE VENTAS', 14, 110);
    
    autoTable(doc, {
      startY: 115,
      head: [['Fecha', 'Mesa', 'Método', 'Total']],
      body: sessionSales.map(s => [
        new Date(s.fecha).toLocaleTimeString(),
        s.mesa || 'Mostrador',
        s.metodo_pago,
        `$${s.total.toLocaleString('es-CO')}`
      ]),
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85] }
    });

    // Critical Inventory
    const criticalInsumos = insumos.filter(i => i.cantidad_stock < (i.unidad === 'g' ? 1000 : 5));
    if (criticalInsumos.length > 0) {
      doc.addPage();
      doc.setFontSize(14);
      doc.setTextColor(225, 29, 72); // Rose 600
      doc.text('ALERTAS DE INVENTARIO CRITICO', 14, 20);
      
      autoTable(doc, {
        startY: 25,
        head: [['Insumo', 'Stock Actual', 'Unidad']],
        body: criticalInsumos.map(i => [
          i.nombre,
          i.cantidad_stock.toLocaleString('es-CO'),
          i.unidad
        ]),
        theme: 'grid',
        headStyles: { fillColor: [225, 29, 72] }
      });
    }

    doc.save(`cierre_caja_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const sessionStats = useMemo(() => {
    if (!activeSession) return { total: 0, efectivo: 0, transferencia: 0 };
    const sessionSales = sales.filter(s => new Date(s.fecha) >= new Date(activeSession.fecha_apertura) && s.fecha <= (activeSession.fecha_cierre || new Date().toISOString()));
    
    const efectivo = sessionSales.filter(s => s.metodo_pago === 'Efectivo').reduce((acc, s) => acc + s.total, 0);
    const transferencia = sessionSales.filter(s => s.metodo_pago === 'Transferencia').reduce((acc, s) => acc + s.total, 0);
    
    return {
      total: efectivo + transferencia,
      efectivo,
      transferencia,
      expectedInCash: activeSession.monto_inicial + efectivo
    };
  }, [activeSession, sales]);

  const handleOpenRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openingAmount || !auth.currentUser) return;

    setIsProcessing(true);
    try {
      await addDoc(collection(db, 'cash_sessions'), {
        usuario_id: auth.currentUser.uid,
        fecha_apertura: new Date().toISOString(),
        monto_inicial: parseFloat(openingAmount),
        estado: 'abierta'
      });
      setOpeningAmount('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cash_sessions');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCloseRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !closingAmount) return;

    setIsProcessing(true);
    try {
      await updateDoc(doc(db, 'cash_sessions', activeSession.id), {
        fecha_cierre: new Date().toISOString(),
        monto_final: parseFloat(closingAmount),
        estado: 'cerrada'
      });
      generateReport({
        ...activeSession,
        fecha_cierre: new Date().toISOString(),
        monto_final: parseFloat(closingAmount),
        estado: 'cerrada'
      } as CashSession);
      setClosingAmount('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cash_sessions/${activeSession.id}`);
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) return <div className="h-96 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500"></div></div>;

  return (
    <div className="max-w-4xl mx-auto space-y-10 animate-in fade-in duration-500 pb-20">
      <header className="text-center">
        <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Módulo de Caja</h1>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Control diario de efectivo y cierres de turno</p>
      </header>

      {!activeSession ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="md:grid md:grid-cols-2">
            <div className="p-8 bg-slate-900 text-white flex flex-col justify-center">
              <div className="bg-sky-500/20 w-12 h-12 rounded-xl flex items-center justify-center mb-6">
                <Unlock className="w-6 h-6 text-sky-400" />
              </div>
              <h2 className="text-2xl font-black tracking-tight uppercase mb-4">Apertura de Caja</h2>
              <p className="text-slate-400 text-sm leading-relaxed">
                Debes registrar el monto inicial en efectivo disponible en el cajón para comenzar a recibir pagos.
              </p>
            </div>
            <div className="p-8">
              <form onSubmit={handleOpenRegister} className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Efectivo Inicial en Caja</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-slate-300">$</span>
                    <input 
                      required
                      type="number" 
                      step="1"
                      className="w-full pl-10 pr-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-3xl font-black outline-none focus:border-sky-500 transition-colors"
                      placeholder="0"
                      value={openingAmount}
                      onChange={e => setOpeningAmount(e.target.value)}
                    />
                  </div>
                </div>
                <button 
                  disabled={isProcessing}
                  className="w-full py-4 bg-sky-500 text-white font-black text-xs uppercase tracking-[0.2em] rounded-xl hover:bg-sky-600 shadow-lg shadow-sky-500/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {isProcessing ? <RefreshCcw className="w-5 h-5 animate-spin" /> : <Unlock className="w-5 h-5" />}
                  Abrir Sesión de Caja
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Efectivo Inicial</span>
              <span className="text-xl font-black text-slate-800">${Math.round(activeSession.monto_inicial).toLocaleString('es-CO')}</span>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center border-l-4 border-l-emerald-500">
              <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block mb-1">Ventas Efectivo</span>
              <span className="text-xl font-black text-slate-800">${Math.round(sessionStats.efectivo).toLocaleString('es-CO')}</span>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center border-l-4 border-l-sky-500">
              <span className="text-[10px] font-black text-sky-600 uppercase tracking-widest block mb-1">Transferencias</span>
              <span className="text-xl font-black text-slate-800">${Math.round(sessionStats.transferencia).toLocaleString('es-CO')}</span>
            </div>
            <div className="bg-slate-900 p-6 rounded-2xl shadow-xl flex flex-col justify-center relative overflow-hidden group">
              <div className="relative z-10">
                <span className="text-[10px] font-black text-sky-400 uppercase tracking-widest block mb-1">Total Esperado</span>
                <span className="text-xl font-black text-white">${Math.round(sessionStats.expectedInCash).toLocaleString('es-CO')}</span>
              </div>
              <Banknote className="absolute -bottom-2 -right-2 w-12 h-12 text-white/5 group-hover:scale-110 transition-transform" />
            </div>
          </div>

          <div className="bg-sky-500 p-6 rounded-3xl text-white shadow-lg shadow-sky-500/20 relative overflow-hidden">
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-4">
              <div>
                <span className="text-[10px] font-black text-sky-100 uppercase tracking-widest block mb-1">Session Activa</span>
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-sky-200" />
                  <span className="text-2xl font-black uppercase tracking-tight">Abierta y Operativa</span>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right">
                  <span className="text-[10px] font-black text-sky-100 uppercase tracking-widest block">Tiempo Transcurrido</span>
                  <span className="text-xl font-black">
                    {Math.floor((new Date().getTime() - new Date(activeSession.fecha_apertura).getTime()) / (1000 * 60 * 60))}h {' '}
                    {Math.floor(((new Date().getTime() - new Date(activeSession.fecha_apertura).getTime()) / (1000 * 60)) % 60)}m
                  </span>
                </div>
              </div>
            </div>
            <TrendingUp className="absolute -bottom-6 -right-6 w-32 h-32 text-white opacity-10" />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div className="flex items-center gap-3">
                <Lock className="w-5 h-5 text-slate-400" />
                <h2 className="text-sm font-black uppercase tracking-widest text-slate-600">Cierre de Caja</h2>
              </div>
              <span className="text-[10px] font-black px-2 py-1 bg-slate-200 text-slate-600 rounded">REQUERIDO AL FINAL DEL TURNO</span>
            </div>
            <div className="p-8 md:flex gap-8">
              <div className="flex-1 space-y-4">
                <p className="text-sm text-slate-500 font-medium">Contabilice todo el efectivo físico en caja y regístrelo para verificar contra las ventas del sistema.</p>
                <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded text-[10px] font-bold text-amber-800 uppercase tracking-widest">
                  El sistema comparará este monto con el subtotal de ventas procesadas.
                </div>
              </div>
              <div className="w-full md:w-80">
                <form onSubmit={handleCloseRegister} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Monto Final Físico</label>
                    <input 
                      required
                      type="number" 
                      step="1"
                      className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-3xl font-black text-center outline-none focus:border-rose-500 transition-colors"
                      placeholder="0"
                      value={closingAmount}
                      onChange={e => setClosingAmount(e.target.value)}
                    />
                  </div>
                  <button 
                    disabled={isProcessing}
                    className="w-full py-4 bg-slate-900 text-white font-black text-xs uppercase tracking-[0.2em] rounded-xl hover:bg-slate-800 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {isProcessing ? <RefreshCcw className="w-5 h-5 animate-spin" /> : <Lock className="w-5 h-5" />}
                    Cerrar Caja Hoy
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
          <History className="w-4 h-4 text-slate-400" />
          <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Historial Reciente</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left bg-slate-50/30">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Fecha</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Apertura</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Cierre</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Estado</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Inmforme</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 italic">
              {sessions.filter(s => s.estado === 'cerrada').slice(0, 5).map(session => (
                <tr key={session.id} className="text-xs">
                  <td className="px-6 py-4 font-bold text-slate-700">{new Date(session.fecha_apertura).toLocaleDateString()}</td>
                  <td className="px-6 py-4 font-mono">${Math.round(session.monto_inicial).toLocaleString('es-CO')}</td>
                  <td className="px-6 py-4 font-mono">${session.monto_final ? Math.round(session.monto_final).toLocaleString('es-CO') : '---'}</td>
                  <td className="px-6 py-4">
                    <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-black uppercase text-[9px]">Cerrada</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => generateReport(session)}
                      className="text-sky-500 hover:text-sky-600 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
