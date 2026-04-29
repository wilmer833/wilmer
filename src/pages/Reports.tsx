import { useMemo } from 'react';
import { useCollection } from '../hooks/useCollection';
import { Sale, Product, Insumo, User } from '../types';
import { 
  BarChart3, 
  Calendar, 
  ChevronRight, 
  Download, 
  PieChart as PieChartIcon, 
  Target, 
  ArrowUpRight,
  History,
  TrendingUp,
  CreditCard,
  User as UserIcon,
  DollarSign
} from 'lucide-react';
import { motion } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const COLORS = ['#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#f97316'];

export default function ReportsPage() {
  const { data: sales } = useCollection<Sale>('sales');
  const { data: products } = useCollection<Product>('products');
  const { data: users } = useCollection<User>('users');
  const { data: insumos } = useCollection<Insumo>('insumos');

  const calculateProductCost = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) return 0;
    
    const insumosCost = (product.insumos || []).reduce((total, ri) => {
      const ins = insumos.find(i => i.id === ri.insumo_id);
      if (!ins) return total;
      
      let unitCost = ins.precio_compra || 0;
      if (ins.unidad === 'g' || ins.unidad === 'ml') {
        unitCost = unitCost / 1000;
      }
      
      return total + (ri.cantidad * unitCost);
    }, 0);

    return insumosCost + (product.precio_bola || 0);
  };

  const financials = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = sales.filter(s => s.fecha.startsWith(today));
    
    const totalSales = todaySales.reduce((acc, s) => acc + s.total, 0);
    
    let totalCost = 0;
    todaySales.forEach(sale => {
      sale.detalle.forEach(d => {
        totalCost += calculateProductCost(d.producto_id) * d.cantidad;
      });
    });

    const profit = totalSales - totalCost;

    return {
      totalSales,
      totalCost,
      profit
    };
  }, [sales, products, insumos]);

  const salesByVendor = useMemo(() => {
    const vendors: Record<string, number> = {};
    sales.forEach(s => {
      const user = users.find(u => u.id === s.usuario_id);
      const name = user?.nombre || 'Vendedor Desconocido';
      vendors[name] = (vendors[name] || 0) + s.total;
    });

    return Object.entries(vendors).map(([name, total]) => ({ name, total }));
  }, [sales, users]);

  const topProducts = useMemo(() => {
    const counts: Record<string, number> = {};
    sales.forEach(s => {
      s.detalle.forEach(d => {
        counts[d.producto_id] = (counts[d.producto_id] || 0) + d.cantidad;
      });
    });

    return Object.entries(counts)
      .map(([id, qty]) => {
        const prod = products.find(p => p.id === id);
        return {
          name: prod?.nombre || 'Producto Desconocido',
          value: qty
        };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [sales, products]);

  const salesByCategory = useMemo(() => {
    const categories: Record<string, number> = {};
    sales.forEach(s => {
      s.detalle.forEach(d => {
        const prod = products.find(p => p.id === d.producto_id);
        const cat = prod?.categoria || 'Otros';
        categories[cat] = (categories[cat] || 0) + (d.cantidad * d.precio_unitario);
      });
    });

    return Object.entries(categories).map(([name, price]) => ({ name, price }));
  }, [sales, products]);

  const recentTransactions = useMemo(() => {
    return [...sales]
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
      .slice(0, 10);
  }, [sales]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Reportes de Inteligencia</h1>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Análisis detallado de ventas y rendimiento financiero</p>
        </div>
        <button className="bg-white border border-slate-200 px-5 py-2.5 rounded text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2 active:scale-95 shadow-sm">
          <Download className="w-4 h-4 text-slate-400" />
          Exportar Datos
        </button>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-4 text-sky-500">
            <CreditCard className="w-5 h-5" />
            <span className="text-[10px] font-black uppercase tracking-wider">Ventas del Día</span>
          </div>
          <span className="text-2xl font-black text-slate-800">${Math.round(financials.totalSales).toLocaleString('es-CO')}</span>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm border-l-4 border-l-rose-500">
          <div className="flex items-center gap-3 mb-4 text-rose-500">
            <DollarSign className="w-5 h-5" />
            <span className="text-[10px] font-black uppercase tracking-wider">Costo Estimado Hoy</span>
          </div>
          <span className="text-2xl font-black text-slate-800">${Math.round(financials.totalCost).toLocaleString('es-CO')}</span>
        </div>
        <div className="bg-emerald-500 p-6 rounded-3xl border border-emerald-400 shadow-lg shadow-emerald-500/20">
          <div className="flex items-center gap-3 mb-4 text-white/80">
            <TrendingUp className="w-5 h-5" />
            <span className="text-[10px] font-black uppercase tracking-wider">Ganancia Estimada</span>
          </div>
          <span className="text-2xl font-black text-white">${Math.round(financials.profit).toLocaleString('es-CO')}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Sales by Vendor */}
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
              <UserIcon className="w-6 h-6 text-indigo-500" />
              Ventas por Vendedor
            </h3>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Acumulado</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesByVendor}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10, fontWeight: 700}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} />
                <Tooltip 
                   cursor={{fill: '#f8fafc'}}
                   contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="total" fill="#6366f1" radius={[8, 8, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Products */}
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
              <PieChartIcon className="w-6 h-6 text-violet-500" />
              Los 5 Más Vendidos
            </h3>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Por Volumen</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={topProducts}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={8}
                  dataKey="value"
                >
                  {topProducts.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} cornerRadius={4} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {topProducts.map((p, i) => (
              <div key={p.name} className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></span>
                <span className="truncate">{p.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sales by Category */}
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
              <BarChart3 className="w-6 h-6 text-sky-500" />
              Ventas por Categoría
            </h3>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">En Pesos</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesByCategory} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 11, fontWeight: 700}} width={100} />
                <Tooltip 
                   cursor={{fill: '#f8fafc'}}
                   contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="price" fill="#0ea5e9" radius={[0, 8, 8, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
            <History className="w-6 h-6 text-slate-400" />
            Transacciones Recientes
          </h3>
          <button className="text-sky-500 text-sm font-bold hover:underline flex items-center gap-1">
            Ver todas
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase font-black tracking-widest text-slate-400">
                <th className="px-8 py-4">ID Venta</th>
                <th className="px-8 py-4">Fecha</th>
                <th className="px-8 py-4">Productos</th>
                <th className="px-8 py-4">Monto Total</th>
                <th className="px-8 py-4 text-right">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm font-medium">
              {recentTransactions.map(sale => (
                <tr key={sale.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-8 py-5 font-mono text-xs text-slate-400">#{sale.id.slice(0,8)}</td>
                  <td className="px-8 py-5 text-slate-600">{new Date(sale.fecha).toLocaleString()}</td>
                  <td className="px-8 py-5 text-slate-800">{Math.round(sale.detalle.reduce((acc, d) => acc + d.cantidad, 0))} items</td>
                  <td className="px-8 py-5 font-bold text-slate-900">${sale.total.toLocaleString()}</td>
                  <td className="px-8 py-5 text-right">
                    <span className="bg-emerald-100 text-emerald-600 px-3 py-1 rounded-full text-[10px] uppercase font-black tracking-widest">Completada</span>
                  </td>
                </tr>
              ))}
              {recentTransactions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-20 text-center text-slate-400 italic">No hay transacciones registradas</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
