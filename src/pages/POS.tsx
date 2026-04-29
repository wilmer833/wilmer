import React, { useState, useMemo } from 'react';
import { useCollection } from '../hooks/useCollection';
import { Product, SaleDetail, Sale, CashSession, Categoria, Insumo, Sabor } from '../types';
import { db, auth } from '../lib/firebase';
import { 
  addDoc, 
  collection, 
  doc, 
  updateDoc, 
  increment, 
  serverTimestamp,
  orderBy,
  deleteDoc
} from 'firebase/firestore';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  CheckCircle2, 
  Search,
  Filter,
  CreditCard,
  Banknote,
  AlertTriangle,
  Lock,
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
  Users,
  X,
  History,
  IceCream,
  BarChart3
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { handleFirestoreError, OperationType } from '../lib/error-handler';

export default function POSPage() {
  const { data: products } = useCollection<Product>('products', [orderBy('nombre')]);
  const { data: categories } = useCollection<Categoria>('categorias');
  const { data: flavors } = useCollection<Sabor>('sabores', [orderBy('nombre')]);
  const { data: sessions } = useCollection<CashSession>('cash_sessions');
  const { data: sales } = useCollection<Sale>('sales');
  const { data: insumosData } = useCollection<Insumo>('insumos');
  const { data: ordersOnHold } = useCollection<any>('orders_on_hold');
  
  const activeSession = sessions.find(s => s.estado === 'abierta');
  
  const [cart, setCart] = useState<{product: Product | Sabor, quantity: number, type: 'product' | 'flavor', selectedFlavors?: string[]}[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showFlavors, setShowFlavors] = useState(false);

  // Flavor Selection Modal State
  const [flavorProduct, setFlavorProduct] = useState<Product | null>(null);
  const [selectedFlavors, setSelectedFlavors] = useState<string[]>([]);
 
  // Payment & Table State
  const [metodoPago, setMetodoPago] = useState<'Efectivo' | 'Transferencia'>('Efectivo');
  const [isMesaModalOpen, setIsMesaModalOpen] = useState(false);
  const [mesaId, setMesaId] = useState<string>('');
  const [isPausing, setIsPausing] = useState(false);
  const [showHoldOrders, setShowHoldOrders] = useState(false);
  const [resumedOrderId, setResumedOrderId] = useState<string | null>(null);

  const [showHistory, setShowHistory] = useState(false);

  const stats = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = sales.filter(s => s.fecha.startsWith(today));
    
    const salesTotal = todaySales.reduce((acc, s) => acc + s.total, 0);
    
    // Calculate overall ingredient availability instead of product stock
    const insumosWithStock = insumosData.filter(i => i.cantidad_stock > 0).length;
    const stockPrc = insumosData.length > 0 ? (insumosWithStock / insumosData.length) * 100 : 0;

    return {
      salesTotal,
      stockPrc,
      ordersCount: todaySales.length,
      todaySales: todaySales.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
    };
  }, [sales, products]);

  const handleVoidSale = async (sale: Sale) => {
    if (!confirm('¿Estás seguro de anular esta venta? El stock será restaurado.')) return;
    
    try {
        // Restore Inventory - Only recipe ingredients (Insumos) and flavors
        let totalFlavorGramsToRestore = 0;
        for (const item of sale.detalle) {
            if (item.tipo === 'product') {
              // Restore ingredients if recipe exists
              const prod = products.find(p => p.id === item.producto_id);
              if (prod?.insumos && prod.insumos.length > 0) {
                for (const ing of prod.insumos) {
                  const insumoRef = doc(db, 'insumos', ing.insumo_id);
                  await updateDoc(insumoRef, {
                    cantidad_stock: increment(ing.cantidad * item.cantidad)
                  });
                }
              }

              // Restore specific flavors
              if (item.sabores && item.sabores.length > 0) {
                const gramsPerScoop = 80;
                totalFlavorGramsToRestore += item.sabores.length * gramsPerScoop * item.cantidad;
                for (const fId of item.sabores) {
                  const flavorRef = doc(db, 'sabores', fId);
                  await updateDoc(flavorRef, {
                    stock_peso: increment(gramsPerScoop * item.cantidad)
                  });
                }
              }
            } else if (item.tipo === 'flavor') {
              const grams = 80;
              totalFlavorGramsToRestore += grams * item.cantidad;
              const flavorRef = doc(db, 'sabores', item.producto_id);
              await updateDoc(flavorRef, {
                stock_peso: increment(grams * item.cantidad)
              });
            }
        }

        // Restore Global Flavor Stock
        const heladoInsumo = insumosData.find(i => i.nombre.toLowerCase().includes('bola') || i.nombre.toLowerCase().includes('helado'));
        if (heladoInsumo && totalFlavorGramsToRestore > 0) {
          const heladoRef = doc(db, 'insumos', heladoInsumo.id);
          await updateDoc(heladoRef, {
            cantidad_stock: increment(totalFlavorGramsToRestore)
          });
        }
 
      await deleteDoc(doc(db, 'sales', sale.id));
      alert('Venta anulada y stock restaurado con éxito');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sales/${sale.id}`);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.nombre.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = !category || p.categoria === category;
      return matchesSearch && matchesCategory && p.activo;
    });
  }, [products, search, category]);

  const filteredFlavors = useMemo(() => {
    return flavors.filter(f => 
      f.nombre.toLowerCase().includes(search.toLowerCase())
    );
  }, [flavors, search]);

  const scoopPrice = flavors.length > 0 ? (flavors[0].precio_venta || 0) : 0;

  const cartTotal = cart.reduce((acc, item) => {
    let pricePerUnit = 0;

    if (item.type === 'product') {
      const product = item.product as Product;
      pricePerUnit = product.precio_venta;
    } else {
      pricePerUnit = (item.product as Sabor).precio_venta || 0;
    }

    return acc + (pricePerUnit * item.quantity);
  }, 0);

  const addToCart = (item: Product | Sabor, type: 'product' | 'flavor', flavorIds?: string[]) => {
    if (!activeSession) return;
    
    // If it's a product that requires flavors and none are provided, open modal
    if (type === 'product' && (item as Product).max_sabores > 0 && !flavorIds) {
      setFlavorProduct(item as Product);
      setSelectedFlavors([]);
      return;
    }

    setCart(prev => {
      // For products with flavors, we don't group them if flavors are different
      if (type === 'product' && flavorIds && flavorIds.length > 0) {
        return [...prev, { product: item, quantity: 1, type, selectedFlavors: flavorIds }];
      }

      const existing = prev.find(p => p.product.id === item.id && !p.selectedFlavors && p.type === type);
      if (existing) {
        return prev.map(p => 
          (p.product.id === item.id && !p.selectedFlavors && p.type === type)
            ? { ...p, quantity: p.quantity + 1 } 
            : p
        );
      }
      return [...prev, { product: item, quantity: 1, type, selectedFlavors: flavorIds }];
    });
    setFlavorProduct(null);
  };

  const handleHoldOrder = async () => {
    if (!mesaId || cart.length === 0) {
      setIsMesaModalOpen(true);
      return;
    }
    setIsPausing(true);
    try {
      if (resumedOrderId) {
        await deleteDoc(doc(db, 'orders_on_hold', resumedOrderId));
      }
      await addDoc(collection(db, 'orders_on_hold'), {
        mesa: mesaId,
        cart: cart,
        usuario_id: auth.currentUser?.uid,
        fecha: new Date().toISOString()
      });
      setCart([]);
      setMesaId('');
      setResumedOrderId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders_on_hold');
    } finally {
      setIsPausing(false);
    }
  };

  const resumeOrder = (order: any) => {
    setCart(order.cart);
    setMesaId(order.mesa);
    setResumedOrderId(order.id);
    setShowHoldOrders(false);
  };

  const updateQuantity = (itemId: string, delta: number, type: 'product' | 'flavor', flavorIds?: string[]) => {
    setCart(prev => prev.map(item => {
      const matchesFlavors = (!flavorIds && !item.selectedFlavors) || 
                            (flavorIds && item.selectedFlavors && flavorIds.length === item.selectedFlavors.length && flavorIds.every(id => item.selectedFlavors!.includes(id)));
                            
      if (item.product.id === itemId && item.type === type && matchesFlavors) {
        const newQty = Math.max(0, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const handleCheckout = async () => {
    if (cart.length === 0 || !activeSession) return;
    setProcessing(true);
    try {
      const saleData: any = {
        fecha: new Date().toISOString(),
        total: cartTotal,
        usuario_id: auth.currentUser?.uid,
        metodo_pago: metodoPago,
        mesa: mesaId || 'Mostrador',
        detalle: cart.map(item => {
          const product = item.type === 'product' ? item.product as Product : null;
          const baseUnitPrice = product ? product.precio_venta : ((item.product as Sabor).precio_venta || 0);
          const flavorExtras = 0;

          return {
            producto_id: item.product.id,
            cantidad: item.quantity,
            precio_unitario: baseUnitPrice + flavorExtras,
            tipo: item.type,
            sabores: item.selectedFlavors || []
          };
        })
      };

      await addDoc(collection(db, 'sales'), saleData);
      
      if (resumedOrderId) {
        await deleteDoc(doc(db, 'orders_on_hold', resumedOrderId));
      }

      // Decrement Inventory - Only Insumos and Flavors
      let totalFlavorGrams = 0;
      for (const item of cart) {
        if (item.type === 'product') {
          const product = item.product as Product;
          
          // 1. Decrement recipe ingredients (Insumos)
          if (product.insumos && product.insumos.length > 0) {
            for (const ing of product.insumos) {
              const insumoRef = doc(db, 'insumos', ing.insumo_id);
              await updateDoc(insumoRef, {
                cantidad_stock: increment(-(ing.cantidad * item.quantity))
              });
            }
          }

          // 2. Deduct from specific flavor stocks (using 80g per scoop)
          if (item.selectedFlavors && item.selectedFlavors.length > 0) {
            const gramsPerScoop = 80;
            totalFlavorGrams += item.selectedFlavors.length * gramsPerScoop * item.quantity;
            for (const fId of item.selectedFlavors) {
              const flavorRef = doc(db, 'sabores', fId);
              await updateDoc(flavorRef, {
                stock_peso: increment(-(gramsPerScoop * item.quantity))
              });
            }
          }
        } else if (item.type === 'flavor') {
          const grams = 80;
          totalFlavorGrams += grams * item.quantity;
          const flavorRef = doc(db, 'sabores', item.product.id);
          await updateDoc(flavorRef, {
            stock_peso: increment(-(grams * item.quantity))
          });
        }
      }

      // 3. Global Flavor Deduction (Bolas de Helado)
      const heladoInsumo = insumosData.find(i => i.nombre.toLowerCase().includes('bola') || i.nombre.toLowerCase().includes('helado'));
      if (heladoInsumo && totalFlavorGrams > 0) {
        const heladoRef = doc(db, 'insumos', heladoInsumo.id);
        await updateDoc(heladoRef, {
          cantidad_stock: increment(-totalFlavorGrams)
        });
      }

      setCart([]);
      setMesaId('');
      setResumedOrderId(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'checkout-process');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-3 sm:gap-4 h-full overflow-hidden">
      {/* Products Section */}
      <section className="flex-1 lg:col-span-7 xl:col-span-8 flex flex-col space-y-3 sm:space-y-4 overflow-hidden min-h-0">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 h-auto shrink-0">
          <div className="bg-white p-2.5 sm:p-3 border border-slate-200 rounded-xl shadow-sm flex flex-col justify-center">
            <span className="text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Ventas Hoy</span>
            <span className="text-sm sm:text-xl font-black text-slate-800 tracking-tighter">${stats.salesTotal.toLocaleString('es-CO')}</span>
          </div>
          <div className="bg-white p-2.5 sm:p-3 border border-slate-200 rounded-xl shadow-sm flex flex-col justify-center">
            <span className="text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Stock Disponible</span>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-sm sm:text-xl font-black text-slate-800">{stats.stockPrc.toFixed(0)}%</span>
              <div className="flex-1 bg-slate-100 h-1 sm:h-1.5 rounded-full overflow-hidden">
                <div className="bg-sky-500 h-full rounded-full" style={{ width: `${stats.stockPrc}%` }}></div>
              </div>
            </div>
          </div>
          <div className="bg-white p-2.5 sm:p-3 border border-slate-200 rounded-xl shadow-sm flex flex-col justify-center cursor-pointer hover:bg-slate-50 transition-all" onClick={() => setShowHistory(true)}>
            <div className="flex justify-between items-center">
              <span className="text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest">Pedidos</span>
              <History className="w-3 h-3 text-sky-500" />
            </div>
            <span className="text-sm sm:text-xl font-black text-slate-800 tracking-tighter">{stats.ordersCount}</span>
          </div>
          <div className="hidden sm:flex bg-white p-3 border border-slate-200 rounded-xl shadow-sm flex-col justify-center relative overflow-hidden">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Canal</span>
            <span className="text-xl font-black text-emerald-600 tracking-tighter uppercase">Directo</span>
            <IceCream className="absolute -bottom-2 -right-2 w-10 h-10 text-slate-50 opacity-5" />
          </div>
        </div>

        <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col overflow-hidden min-h-0">
          <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-center bg-slate-50/50 gap-3 sm:gap-4">
            <h3 className="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest shrink-0">Selección Rápida</h3>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-48">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3 h-3" />
                <input 
                  type="text" 
                  placeholder="FILTRAR..." 
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded text-[9px] sm:text-[10px] font-bold uppercase tracking-widest focus:ring-1 focus:ring-sky-500 outline-none"
                />
              </div>
              <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                <button 
                  onClick={() => { setCategory(null); setShowFlavors(false); }}
                  className={`px-2.5 py-1.5 rounded text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${!category && !showFlavors ? 'bg-sky-100 text-sky-700 border border-sky-200' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  TODOS
                </button>
                <button 
                  onClick={() => { setShowFlavors(true); setCategory(null); }}
                  className={`px-2.5 py-1.5 rounded text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${showFlavors ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  SABORES
                </button>
                {categories && categories.map(cat => (
                  <button 
                    key={cat.id}
                    onClick={() => { setCategory(cat.nombre); setShowFlavors(false); }}
                    className={`px-2.5 py-1.5 rounded text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${category === cat.nombre ? 'bg-sky-100 text-sky-700 border border-sky-200' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    {cat.nombre}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex-1 p-2 sm:p-4 grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3 overflow-y-auto custom-scrollbar min-h-0">
            {showFlavors ? (
              filteredFlavors.map(flavor => (
                <motion.button
                  key={flavor.id}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => addToCart(flavor, 'flavor')}
                  disabled={!activeSession}
                  className="group bg-white border border-slate-100 rounded-xl p-2 text-center hover:border-indigo-400 hover:shadow-lg transition-all flex flex-col items-center relative"
                >
                  <div className="w-full aspect-square sm:h-24 bg-slate-50 rounded-lg mb-2 flex items-center justify-center overflow-hidden relative border border-slate-50 shadow-inner">
                    {flavor.imagen_url ? (
                      <img src={flavor.imagen_url} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                    ) : (
                      <IceCream className="w-6 h-6 sm:w-8 sm:h-8 text-slate-200" />
                    )}
                    {flavor.stock_peso <= 1500 && (
                      <div className="absolute top-1 right-1 bg-amber-500 text-white text-[7px] sm:text-[8px] font-black px-1.5 py-0.5 rounded-full shadow flex items-center gap-1">
                        <AlertTriangle className="w-2 h-2" />
                        LOW
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-black uppercase text-slate-700 tracking-tight leading-tight line-clamp-2 min-h-[2.5em]">{flavor.nombre}</span>
                  <span className="text-xs sm:text-sm text-indigo-600 font-black mt-1">${flavor.precio_venta || 0}</span>
                </motion.button>
              ))
            ) : (
              filteredProducts.map(product => (
                <motion.button
                  key={product.id}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => addToCart(product, 'product')}
                  disabled={!activeSession}
                  className={`
                    group bg-white border border-slate-100 rounded-xl p-2 text-center hover:border-sky-400 hover:shadow-lg transition-all flex flex-col items-center relative
                    ${!activeSession ? 'opacity-50 cursor-not-allowed grayscale' : ''}
                  `}
                >
                  <div className="w-full aspect-square sm:h-24 bg-slate-50 rounded-lg mb-2 flex items-center justify-center overflow-hidden relative border border-slate-50 shadow-inner">
                    {product.imagen_url ? (
                      <img src={product.imagen_url} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                    ) : (
                      <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest px-2">
                        {product.nombre.substring(0, 4)}
                      </span>
                    )}
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-black uppercase text-slate-700 tracking-tight leading-tight line-clamp-2 min-h-[2.5em]">{product.nombre}</span>
                  <span className="text-xs sm:text-sm text-emerald-600 font-black mt-1">${product.precio_venta}</span>
                </motion.button>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Cart Section */}
      <section className="lg:col-span-5 xl:col-span-4 flex flex-col lg:h-full lg:overflow-hidden">
        <div className="flex-1 bg-slate-900 rounded-2xl flex flex-col text-white overflow-hidden shadow-2xl border border-slate-800 min-h-[500px] lg:min-h-0">
          {!activeSession ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="bg-rose-500/20 w-16 h-16 rounded-full flex items-center justify-center mb-6 border border-rose-500/30">
                <Lock className="w-8 h-8 text-rose-500" />
              </div>
              <h2 className="text-lg font-black text-white uppercase tracking-tight mb-2">Caja Cerrada</h2>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed mb-8 max-w-[200px] mx-auto">
                Debes abrir una sesión en el módulo de caja para procesar ventas.
              </p>
              <Link 
                to="/cash"
                className="inline-flex items-center gap-2 bg-sky-500 text-white px-6 py-4 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-sky-400 transition-all shadow-lg"
              >
                Ir a Módulo de Caja
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <React.Fragment>
              <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <div className="bg-sky-500/20 p-2 rounded-lg">
                    <ShoppingCart className="w-4 h-4 text-sky-400" />
                  </div>
                  <h2 className="text-sm font-black uppercase tracking-widest">Carrito de Venta</h2>
                </div>
                <span className="text-[10px] bg-slate-800 px-2 py-1 rounded text-slate-400 font-mono">ID: #{(Math.random() * 10000).toFixed(0)}</span>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto custom-scrollbar bg-slate-900/30">
                <AnimatePresence initial={false}>
                  {cart.map(item => (
                    <motion.div 
                      key={item.product.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="flex justify-between items-center bg-slate-800/50 p-3 rounded-lg border border-slate-700 group"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-tight truncate pr-4">
                          {Math.round(item.quantity)}x {item.product.nombre}
                          {item.type === 'flavor' && <span className="ml-2 text-indigo-400 text-[8px] tracking-widest">[SABOR]</span>}
                        </span>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {item.selectedFlavors?.map(fId => {
                            const flavor = flavors.find(f => f.id === fId);
                            return (
                              <span key={fId} className="text-[8px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded-full font-black uppercase">
                                {flavor?.nombre} {flavor?.precio_venta ? `(+$${flavor.precio_venta})` : ''}
                              </span>
                            );
                          })}
                        </div>
                        <span className="text-[9px] text-slate-400 font-mono italic mt-1">
                          {(() => {
                            const product = item.type === 'product' ? item.product as Product : null;
                            const base = product ? product.precio_venta : ((item.product as Sabor).precio_venta || 0);
                            const extras = 0;
                            return `$${(base + extras).toLocaleString('es-CO')} c/u`;
                          })()}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-black text-sky-400 text-xs">
                          {(() => {
                            const product = item.type === 'product' ? item.product as Product : null;
                            const base = product ? product.precio_venta : ((item.product as Sabor).precio_venta || 0);
                            const extras = 0;
                            return `$${((base + extras) * item.quantity).toLocaleString('es-CO')}`;
                          })()}
                        </span>
                        <div className="flex bg-slate-900 rounded border border-slate-700 overflow-hidden">
                          <button 
                            onClick={() => updateQuantity(item.product.id, -1, item.type, item.selectedFlavors)}
                            className="p-1 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button 
                            onClick={() => updateQuantity(item.product.id, 1, item.type, item.selectedFlavors)}
                            className="p-1 hover:bg-sky-500/20 text-slate-400 hover:text-sky-400 border-l border-slate-700"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {cart.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center py-20 opacity-20 grayscale">
                    <IceCream className="w-16 h-16 mb-4" />
                    <p className="text-[10px] font-black uppercase tracking-[0.2em]">Carrito Vacío</p>
                  </div>
                )}
              </div>

              <div className="p-5 bg-slate-950 border-t border-slate-800 space-y-3">
                <div className="flex justify-between items-center text-slate-500 text-[10px] font-black uppercase tracking-widest">
                  <span>Subtotal</span>
                  <span className="font-mono text-slate-300">${Math.round(cartTotal).toLocaleString('es-CO')}</span>
                </div>
                <div className="h-px bg-slate-800/50 my-1"></div>
                <div className="flex justify-between items-center">
                  <span className="text-lg font-black uppercase tracking-tighter text-sky-400">Total Final</span>
                  <span className="text-3xl font-black text-white tracking-tighter">${Math.round(cartTotal).toLocaleString('es-CO')}</span>
                </div>

                <div className="flex gap-2 mb-2">
                  <button 
                    onClick={() => setMetodoPago('Efectivo')}
                    className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all flex items-center justify-center gap-2 ${metodoPago === 'Efectivo' ? 'bg-sky-500 text-white border-sky-400' : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'}`}
                  >
                    <Banknote className="w-3 h-3" />
                    EFECTIVO
                  </button>
                  <button 
                    onClick={() => setMetodoPago('Transferencia')}
                    className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all flex items-center justify-center gap-2 ${metodoPago === 'Transferencia' ? 'bg-sky-500 text-white border-sky-400' : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'}`}
                  >
                    <CreditCard className="w-3 h-3" />
                    TRANSFERENCIA
                  </button>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => setIsMesaModalOpen(true)}
                    className="flex-1 py-2 bg-slate-800 text-slate-300 rounded-lg text-[10px] font-black uppercase tracking-widest border border-slate-700 hover:bg-slate-700 transition-all flex items-center justify-center gap-2"
                  >
                    <Users className="w-3 h-3" />
                    {mesaId || 'ASIGNAR MESA'}
                  </button>
                  <button 
                    onClick={() => handleHoldOrder()}
                    disabled={cart.length === 0 || isPausing}
                    className="px-4 py-2 bg-amber-500/10 text-amber-500 rounded-lg text-[10px] font-black uppercase tracking-widest border border-amber-500/20 hover:bg-amber-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Pause className="w-3 h-3" />
                    PAUSAR
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-4">
                  <button 
                    onClick={() => handleCheckout()}
                    disabled={cart.length === 0 || processing}
                    className={`
                      col-span-2 py-4 rounded font-black text-xs uppercase tracking-[0.2em] transition-all relative overflow-hidden
                      ${cart.length === 0 || processing 
                        ? 'bg-slate-800 text-slate-600 cursor-not-allowed' 
                        : 'bg-emerald-500 hover:bg-emerald-400 text-emerald-950 shadow-lg shadow-emerald-500/10 active:scale-95'}
                    `}
                  >
                    {processing ? (
                      <div className="flex justify-center flex-col items-center">
                        <div className="w-4 h-4 border-2 border-emerald-950 border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    ) : success ? (
                      <div className="flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>PROCESADO</span>
                      </div>
                    ) : (
                      'PAGAR AHORA'
                    )}
                  </button>
                </div>
              </div>
            </React.Fragment>
          )}
        </div>
      </section>

      {/* Mobile Checkout Floating Bar */}
      {cart.length > 0 && (
        <motion.div 
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 flex items-center justify-between z-40"
        >
          <div className="flex flex-col">
            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Total Parcial</span>
            <span className="text-lg font-black text-slate-800 tracking-tighter">${Math.round(cartTotal).toLocaleString('es-CO')}</span>
          </div>
          <button 
            onClick={() => document.getElementById('checkout-anchor')?.scrollIntoView({ behavior: 'smooth' })}
            className="px-6 py-3 bg-emerald-500 text-emerald-950 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-200 flex items-center gap-2"
          >
            PAGAR ({cart.reduce((s, i) => s + i.quantity, 0)}) <ArrowRight className="w-4 h-4" />
          </button>
        </motion.div>
      )}

      {/* Flavor Selection Modal */}
      <div id="checkout-anchor" className="h-1 lg:hidden"></div>
      {flavorProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <motion.div initial={{scale:0.9, opacity:0}} animate={{scale:1, opacity:1}} className="bg-white rounded-[2rem] w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-8 bg-indigo-600 text-white flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tighter">Seleccionar Sabores</h2>
                <p className="text-[10px] font-bold text-indigo-200 uppercase tracking-widest mt-1">
                  Elige hasta {flavorProduct.max_sabores} sabores para {flavorProduct.nombre}
                </p>
              </div>
              <button onClick={() => setFlavorProduct(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-3 gap-3">
                {flavors.map(f => {
                  const isSelected = selectedFlavors.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      onClick={() => {
                        if (isSelected) setSelectedFlavors(prev => prev.filter(id => id !== f.id));
                        else if (selectedFlavors.length < flavorProduct.max_sabores) setSelectedFlavors(prev => [...prev, f.id]);
                      }}
                      className={`p-3 rounded-xl border-2 transition-all text-center flex flex-col items-center ${isSelected ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-md scale-105' : 'border-slate-100 bg-slate-50 text-slate-500 hover:border-slate-200'}`}
                    >
                      <div className="w-full aspect-square bg-white rounded-lg mb-2 overflow-hidden border border-slate-100 flex items-center justify-center">
                        {f.imagen_url ? <img src={f.imagen_url} alt="" className="w-full h-full object-cover" /> : <IceCream className="w-6 h-6 opacity-20" />}
                      </div>
                      <span className="text-[10px] font-black uppercase leading-none mb-1">{f.nombre}</span>
                      <span className="text-[9px] font-bold text-indigo-500">${f.precio_venta || 0}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Seleccionados</span>
                  <span className="text-xl font-black text-slate-800">{selectedFlavors.length} / {flavorProduct.max_sabores}</span>
                </div>
                <button 
                  disabled={selectedFlavors.length === 0}
                  onClick={() => addToCart(flavorProduct, 'product', selectedFlavors)}
                  className="px-8 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-200 hover:bg-indigo-500 transition-all disabled:opacity-50"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Tables Modal */}
      {isMesaModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <motion.div initial={{scale:0.9, opacity:0}} animate={{scale:1, opacity:1}} className="bg-white rounded-[2rem] w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center">
              <h2 className="text-xl font-black uppercase tracking-tighter text-slate-800">Asignar Mesa</h2>
              <button onClick={() => setIsMesaModalOpen(false)}><X className="w-6 h-6" /></button>
            </div>
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-3 gap-4">
                {['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4', 'Mesa 5', 'Mesa 6', 'Barra 1', 'Barra 2', 'Para Llevar'].map(m => (
                  <button
                    key={m}
                    onClick={() => { setMesaId(m); setIsMesaModalOpen(false); }}
                    className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center gap-2 transition-all ${mesaId === m ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200 hover:text-slate-600'}`}
                  >
                    <Users className="w-6 h-6" />
                    <span className="text-[10px] font-black uppercase">{m}</span>
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-1">Personalizado</label>
                <input 
                  type="text" 
                  placeholder="NOMBRE DE MESA O CLIENTE..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-sky-500 font-bold uppercase text-[10px] tracking-widest"
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                       setMesaId((e.target as HTMLInputElement).value);
                       setIsMesaModalOpen(false);
                    }
                  }}
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Floating Resume Button */}
      {ordersOnHold && ordersOnHold.length > 0 && (
        <button 
          onClick={() => setShowHoldOrders(true)}
          className="fixed bottom-8 left-8 bg-amber-500 text-white p-4 rounded-full shadow-2xl flex items-center justify-center gap-2 animate-bounce z-[60]"
        >
          <RotateCcw className="w-6 h-6" />
          <span className="text-[10px] font-black uppercase tracking-widest mr-2">{ordersOnHold.length} Pausados</span>
        </button>
      )}

      {/* Orders on Hold Modal */}
      {showHoldOrders && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <motion.div initial={{scale:0.9, opacity:0}} animate={{scale:1, opacity:1}} className="bg-white rounded-[2rem] w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-8 bg-amber-500 text-white flex justify-between items-center">
              <h2 className="text-xl font-black uppercase tracking-tighter">Pedidos en Pausa</h2>
              <button onClick={() => setShowHoldOrders(false)}><X className="w-6 h-6" /></button>
            </div>
            <div className="p-8 max-h-[60vh] overflow-y-auto space-y-4 font-sans">
              {ordersOnHold.map((order: any) => (
                <div key={order.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex justify-between items-center group hover:border-amber-500 transition-all">
                  <div>
                    <h4 className="text-lg font-black text-slate-800 uppercase tracking-tighter">{order.mesa}</h4>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{order.cart.length} productos • {new Date(order.fecha).toLocaleTimeString()}</span>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        if (confirm('Eliminar pedido pausado?')) {
                          deleteDoc(doc(db, 'orders_on_hold', order.id));
                        }
                      }}
                      className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-rose-500 hover:text-white transition-all shadow-sm"
                    >
                      <Trash2 className="w-5 h-5 text-rose-500 group-hover:text-inherit" />
                    </button>
                    <button 
                      onClick={() => resumeOrder(order)}
                      className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-amber-500 hover:text-white transition-all shadow-sm"
                    >
                      <Play className="w-5 h-5 fill-current" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}

      {/* Sales History Modal */}
      {showHistory && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <motion.div initial={{scale:0.9, opacity:0}} animate={{scale:1, opacity:1}} className="bg-white rounded-[2rem] w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="p-8 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tighter">Historial de Hoy</h2>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Ventas procesadas recientemente</p>
              </div>
              <button onClick={() => setShowHistory(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-8 max-h-[60vh] overflow-y-auto space-y-4">
              {stats.todaySales.length > 0 ? stats.todaySales.map((sale) => (
                <div key={sale.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex justify-between items-center group">
                  <div className="flex flex-col">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-black text-slate-800 tracking-tighter">${sale.total.toLocaleString('es-CO')}</span>
                      <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${sale.metodo_pago === 'Efectivo' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>
                        {sale.metodo_pago}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      {new Date(sale.fecha).toLocaleTimeString()} • {sale.mesa} • {sale.detalle.length} Items
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleVoidSale(sale)}
                      className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-rose-500 hover:text-white transition-all shadow-sm text-rose-500 group-hover:text-inherit"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )) : (
                <div className="text-center py-20 opacity-20 grayscale">
                  <BarChart3 className="w-16 h-16 mx-auto mb-4" />
                  <p className="text-[10px] font-black uppercase tracking-[0.2em]">Sin ventas procesadas</p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
