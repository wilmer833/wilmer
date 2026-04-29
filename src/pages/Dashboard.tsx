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
  Snowflake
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

    // Calculate Costs using real recipes when possible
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
        
        // Fallback to 40% if no recipe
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
  }, [sales, products, waste]);

  const chartData = useMemo(() => {
    // Last 7 days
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

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Modo Gerente</h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Resumen de Operaciones</p>
        </div>
        <div className="flex bg-slate-200/50 rounded-lg p-1">
          <button className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest bg-white text-slate-900 rounded shadow-sm">Hoy</button>
          <button className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700">Semana</button>
          <button className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700">Mes</button>
        </div>
      </header>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard 
          title="Ganancia Diaria" 
          value={`$${stats.totalToday.toLocaleString()}`}
          trend="+12%"
          trendUp={true}
          icon={DollarSign}
          color="sky"
        />
        <MetricCard 
          title="Meta de Ventas" 
          value={`${stats.profitMargin.toFixed(0)}%`}
          trend={`+${(stats.profitMargin/2).toFixed(1)}%`}
          trendUp={stats.profitToday > 0}
          icon={TrendingUp}
          color="emerald"
          showProgress={true}
        />
        <MetricCard 
          title="Total Mermas" 
          value={`$${stats.wasteToday.toLocaleString()}`}
          trend="5 unidades"
          trendUp={false}
          icon={Archive}
          color="rose"
        />
        <MetricCard 
          title="Transacciones" 
          value={stats.orderCount.toString()}
          trend={`$${(stats.totalToday / (stats.orderCount || 1)).toFixed(2)} avg`}
          trendUp={true}
          icon={ShoppingCart}
          color="slate"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sales Chart */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Tendencia de Ventas</h3>
            <div className="flex items-center gap-2 text-[10px] font-black text-sky-600 uppercase tracking-widest">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
              Ventas Brutas
            </div>
          </div>
          <div className="p-6 h-72 w-full">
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
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '10px', fontWeight: 'bold' }}
                />
                <Area type="monotone" dataKey="ventas" stroke="#0ea5e9" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Alerts & Suggestion */}
        <div className="lg:col-span-4 space-y-4 flex flex-col">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 flex-1">
            <h3 className="text-[10px] font-black text-slate-400 uppercase mb-4 tracking-widest flex items-center gap-2">
              <AlertTriangle className="w-3 h-3 text-amber-500" />
              Alertas de Inventario
            </h3>
            <div className="space-y-2">
              {alerts.length > 0 ? alerts.map(alert => (
                <div key={alert.id} className="flex items-center justify-between p-2.5 bg-rose-50 border-l-4 border-rose-500 rounded text-[10px]">
                  <span className="font-bold text-slate-700">{alert.message.split('tiene')[0]}</span>
                  <span className="px-2 py-0.5 bg-rose-200 text-rose-700 rounded font-black">
                    {alert.message.split('solo')[1]}
                  </span>
                </div>
              )) : (
                <div className="text-center py-6 text-slate-400 italic text-[10px] font-bold uppercase tracking-widest font-mono">
                  SISTEMA ESTABLE • SIN ALERTAS
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 text-white shadow-xl relative overflow-hidden group">
            <div className="relative z-10">
              <h3 className="text-[10px] font-black text-sky-400 uppercase mb-2 tracking-widest">Sugerencia Ártica</h3>
              <p className="text-xs font-bold leading-relaxed text-slate-300">
                El stock de Frutilla está bajando rápidamente. Considera programar una producción mañana temprano para evitar quiebres.
              </p>
              <button className="mt-4 w-full py-2 bg-slate-800 hover:bg-slate-700 transition-colors rounded text-[10px] font-black uppercase tracking-widest border border-slate-700">
                Optimizar Stock
              </button>
            </div>
            <Snowflake className="absolute -bottom-6 -right-6 w-24 h-24 text-sky-500/10 rotate-12 group-hover:rotate-45 transition-transform duration-700" />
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
