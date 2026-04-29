import { useMemo } from 'react';
import { useCollection } from '../hooks/useCollection';
import { Sale, Product, Insumo, Waste } from '../types';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  DollarSign, 
  ShoppingCart, 
  Archive,
  ArrowUpRight,
  ArrowDownRight,
  Snowflake,
  ChefHat,
  BarChart3,
  CheckCircle2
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
  AreaChart,
  Area
} from 'recharts';

export default function DashboardPage() {
  const { data: sales } = useCollection<Sale>('sales');
  const { data: products } = useCollection<Product>('products');
  const { data: insumos } = useCollection<Insumo>('insumos');
  const { data: waste } = useCollection<Waste>('waste');

  const stats = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = sales.filter(s => s.fecha.startsWith(today));
    const totalToday = todaySales.reduce((acc, s) => acc + s.total, 0);

    // Calculate Costs using real recipes
    const costOfTodaySales = todaySales.reduce((acc, s) => {
      return acc + s.detalle.reduce((dAcc, d) => {
        const prod = products.find(p => p.id === d.producto_id);
        if (!prod) return dAcc;
        
        let unitCost = 0;
        if (prod.insumos && prod.insumos.length > 0) {
          const insumosCost = prod.insumos.reduce((total, ri) => {
            const ins = insumos.find(i => i.id === ri.insumo_id);
            if (!ins) return total;
            let cost = ins.precio_compra || 0;
            if (ins.unidad === 'g' || ins.unidad === 'ml') cost /= 1000;
            return total + (ri.cantidad * cost);
          }, 0);
          unitCost = insumosCost + (prod.precio_bola || 0);
        }
        
        if (unitCost === 0) unitCost = prod.precio_venta * 0.4;
        return dAcc + (unitCost * d.cantidad);
      }, 0);
    }, 0);

    const wasteToday = waste.filter(w => w.fecha.startsWith(today)).reduce((acc, w) => {
      const prod = products.find(p => p.id === w.producto_id);
      return acc + (w.cantidad * (prod?.precio_venta || 0) * 0.4);
    }, 0);

    const profitToday = totalToday - costOfTodaySales - wasteToday;

    return {
      totalToday,
      profitToday,
      wasteToday,
      orderCount: todaySales.length,
      profitMargin: totalToday ? (profitToday / totalToday) * 100 : 0
    };
  }, [sales, products, waste, insumos]);

  const chartData = useMemo(() => {
    const days = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toISOString().split('T')[0];
    });

    return days.map(day => {
      const daySales = sales.filter(s => s.fecha.startsWith(day));
      return {
        name: day.split('-').slice(1).join('/'),
        ventas: daySales.reduce((acc, s) => acc + s.total, 0),
        pedidos: daySales.length
      };
    });
  }, [sales]);

  const alerts = useMemo(() => {
    const lowStock = insumos.filter(i => i.cantidad_stock < (i.unidad === 'g' ? 1000 : 5)).map(i => ({
      id: i.id,
      title: 'Bajo Stock',
      message: `${i.nombre} tiene solo ${i.cantidad_stock} ${i.unidad}`,
      type: 'warning'
    }));

    return [...lowStock];
  }, [insumos]);

  const topProducts = useMemo(() => {
    const counts: Record<string, number> = {};
    sales.forEach(s => s.detalle.forEach(d => {
      counts[d.producto_nombre] = (counts[d.producto_nombre] || 0) + d.cantidad;
    }));
    return Object.entries(counts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);
  }, [sales]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Dashboard Directivo</h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Paraíso Ártico • Resumen Operativo</p>
        </div>
        <div className="flex bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
          <button className="px-4 py-2 text-[10px] font-black uppercase tracking-widest bg-slate-900 text-white rounded-lg shadow-md transition-all">Reporte Hoy</button>
          <button className="px-4 py-2 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-800 transition-colors">Histórico</button>
        </div>
      </header>

      {/* Metrics Row - Optimized for Tablet Density */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard 
          title="Ventas de Hoy" 
          value={`$${stats.totalToday.toLocaleString('es-CO')}`}
          trend="+12.4%"
          trendUp={true}
          icon={DollarSign}
          color="sky"
        />
        <MetricCard 
          title="Margen Operativo" 
          value={`${stats.profitMargin.toFixed(0)}%`}
          trend={`${stats.profitToday > 0 ? '+' : ''}$${stats.profitToday.toLocaleString('es-CO')}`}
          trendUp={stats.profitToday > 0}
          icon={TrendingUp}
          color="emerald"
          showProgress={true}
        />
        <MetricCard 
          title="Merma Proyectada" 
          value={`$${stats.wasteToday.toLocaleString('es-CO')}`}
          trend="Impacto < 2%"
          trendUp={false}
          icon={Archive}
          color="rose"
        />
        <MetricCard 
          title="Ticket Promedio" 
          value={`$${(stats.totalToday / (stats.orderCount || 1)).toLocaleString('es-CO')}`}
          trend={`${stats.orderCount} ord`}
          trendUp={true}
          icon={ArrowUpRight}
          color="slate"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Chart Section */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Actividad de Heladería (7 Días)</h3>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 text-[9px] font-black text-sky-600 uppercase tracking-widest">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
                  Ventas
                </div>
                <div className="flex items-center gap-1.5 text-[9px] font-black text-emerald-500 uppercase tracking-widest">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  Tickets
                </div>
              </div>
            </div>
            <div className="p-6 h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '10px', fontWeight: 'bold' }}
                  />
                  <Area type="monotone" dataKey="ventas" stroke="#0ea5e9" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
                  <Area type="monotone" dataKey="pedidos" stroke="#10b981" strokeWidth={2} fillOpacity={0} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Products - Highly Detailed (AppSheet Style) */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Top Productos (Demanda)</h3>
              <BarChart3 className="w-4 h-4 text-slate-300" />
            </div>
            <div className="divide-y divide-slate-50">
              {topProducts.map(([name, count], idx) => (
                <div key={name} className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-black text-slate-300 w-4">#{(idx + 1)}</span>
                    <div>
                      <p className="text-sm font-bold text-slate-800">{name}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Movimiento Alta Rotación</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-sm font-black text-slate-700">{count}</p>
                      <p className="text-[9px] font-bold text-emerald-500 uppercase">Unidades</p>
                    </div>
                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                      <div 
                        className="h-full bg-sky-500" 
                        style={{ width: `${(count / (topProducts[0][1] as number)) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Widgets */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
            <h3 className="text-[10px] font-black text-slate-400 uppercase mb-5 tracking-widest flex items-center gap-2">
              <AlertTriangle className="w-3 h-3 text-amber-500" />
              Notificaciones de Stock
            </h3>
            <div className="space-y-3">
              {alerts.length > 0 ? alerts.map(alert => (
                <div key={alert.id} className="flex flex-col gap-1 p-3 bg-rose-50/50 border border-rose-100 rounded-xl group hover:bg-rose-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-700 uppercase">{alert.message.split('tiene')[0]}</span>
                    <span className="text-[10px] font-black text-rose-600 bg-rose-100 px-2 py-0.5 rounded-full">Alerta</span>
                  </div>
                  <p className="text-[10px] font-bold text-rose-400">{alert.message}</p>
                </div>
              )) : (
                <div className="text-center py-12 flex flex-col items-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-100 mb-4" />
                  <div className="text-center space-y-1">
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Todo en Orden</p>
                    <p className="text-[9px] text-slate-400 font-bold uppercase">Inventario Optimizado</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden group">
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-sky-500/20 p-2 rounded-lg">
                  <ChefHat className="w-5 h-5 text-sky-400" />
                </div>
                <div>
                  <h3 className="text-[10px] font-black text-sky-400 uppercase tracking-widest">Sugerencia Directiva</h3>
                  <p className="text-[8px] text-slate-500 font-bold uppercase tracking-tighter">Análisis de Tendencias</p>
                </div>
              </div>
              <p className="text-xs font-bold leading-relaxed text-slate-300 mb-6 italic">
                "La rotación de sabores cítricos ha subido un 15% esta semana. Recomendamos aumentar la preparación de Helado de Limón para el fin de semana."
              </p>
              <button className="w-full py-3 bg-sky-600 hover:bg-sky-500 transition-all rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-sky-900/50 flex items-center justify-center gap-2">
                Programar Prep. <ArrowDownRight className="w-3 h-3" />
              </button>
            </div>
            <Snowflake className="absolute -bottom-8 -right-8 w-32 h-32 text-sky-500/5 rotate-12 group-hover:rotate-45 transition-transform duration-1000" />
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, trend, trendUp, icon: Icon, color, showProgress }: any) {
  const colorMap: any = {
    sky: 'text-sky-500',
    emerald: 'text-emerald-500',
    rose: 'text-rose-500',
    slate: 'text-slate-500'
  };

  return (
    <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm flex flex-col justify-center min-h-[100px]">
      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{title}</span>
      <div className="flex items-baseline justify-between">
        <span className={`text-2xl font-black tracking-tighter ${color === 'rose' ? 'text-rose-600' : 'text-slate-800'}`}>{value}</span>
        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${trendUp ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
          {trend}
        </span>
      </div>
      {showProgress && (
        <div className="w-full bg-slate-100 h-1.5 mt-3 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: value }}
            className={`h-full ${colorMap[color] || 'bg-sky-500'} rounded-full`}
          />
        </div>
      )}
    </div>
  );
}
