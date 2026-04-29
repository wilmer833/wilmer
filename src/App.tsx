import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { User, Role } from './types';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  ChefHat, 
  IceCream, 
  BarChart3, 
  LogOut, 
  User as UserIcon,
  UserX,
  Menu,
  X,
  Trash2,
  Snowflake,
  Tags,
  Settings as SettingsIcon,
  FolderSync
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Pages (I'll create these files next)
import DashboardPage from './pages/Dashboard';
import POSPage from './pages/POS';
import InventoryPage from './pages/Inventory';
import ProductsPage from './pages/Products';
import ReportsPage from './pages/Reports';
import LoginPage from './pages/Login';
import UserManager from './pages/UserManager';
import CategoryManager from './pages/CategoryManager';
import CashFlow from './pages/CashFlow';
import Settings from './pages/Settings';

function Layout({ children, user }: { children: React.ReactNode, user: User }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const [config, setConfig] = useState<any>(null);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'config', 'general'));
        if (docSnap.exists()) setConfig(docSnap.data());
      } catch (err) {
        console.error(err);
      }
    };
    fetchConfig();
  }, []);

  if (!user.isActive && user.rol !== 'Admin') {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="bg-rose-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
            <UserX className="w-8 h-8 text-rose-500" />
          </div>
          <h1 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">Acceso Restringido</h1>
          <p className="text-sm text-slate-500 mb-8 font-medium">Tu cuenta ha sido desactivada por el administrador. Por favor, contacta con soporte para habilitar tu acceso.</p>
          <button 
            onClick={() => signOut(auth)}
            className="w-full py-3 bg-slate-900 text-white font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Cerrar Sesión
          </button>
        </div>
      </div>
    );
  }

  const navItems = [
    { name: 'Vender', path: '/pos', icon: ShoppingCart, roles: ['Admin', 'Vendedor', 'Caja'] },
    { name: 'Caja', path: '/cash', icon: FolderSync, roles: ['Admin', 'Caja'] },
    { name: 'Productos', path: '/products', icon: IceCream, roles: ['Admin'] },
    { name: 'Inventario', path: '/inventory', icon: Package, roles: ['Admin'] },
    { name: 'Categorías', path: '/categories', icon: Tags, roles: ['Admin'] },
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ['Admin'] },
    { name: 'Reportes', path: '/reports', icon: BarChart3, roles: ['Admin', 'Caja'] },
    { name: 'Usuarios', path: '/users', icon: UserIcon, roles: ['Admin'] },
    { name: 'Configuración', path: '/settings', icon: SettingsIcon, roles: ['Admin'] },
  ].filter(item => item.roles.includes(user.rol));

  return (
    <div className="flex h-screen w-full bg-slate-100 font-sans text-slate-900 overflow-hidden">
      {/* Mobile Header */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-2">
          {config?.logo_url ? (
            <img src={config.logo_url} alt="Logo" className="w-8 h-8 object-contain" />
          ) : (
            <Snowflake className="text-sky-500 w-6 h-6" />
          )}
          <span className="font-bold text-slate-800 text-lg uppercase tracking-tight">
            {config?.nombre_empresa || 'HELADERIA POST 360'}
          </span>
        </div>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
          {isMobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={`
        fixed inset-0 z-40 bg-slate-900 text-white flex flex-col border-r border-slate-800 shadow-xl w-64 transform transition-transform duration-300 md:relative md:translate-x-0
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center text-white overflow-hidden shrink-0">
             {config?.logo_url ? (
              <img src={config.logo_url} alt="Logo" className="w-full h-full object-contain" />
            ) : (
              <Snowflake className="w-6 h-6" />
            )}
          </div>
          <div>
            <h1 className="text-md font-black tracking-tight text-white uppercase leading-none">
              {config?.nombre_empresa || 'HELADERIA POST 360'}
            </h1>
            <p className="text-[8px] text-slate-400 mt-1 font-bold uppercase tracking-widest">POST 360 Premium System</p>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`
                  flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-semibold transition-colors
                  ${isActive 
                    ? 'bg-sky-600 text-white shadow-lg shadow-sky-900/20' 
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'}
                `}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-950">
          <div className="flex items-center gap-3 px-2 mb-4">
            <div className="w-8 h-8 bg-sky-500 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-inner">
              {user.nombre.substring(0, 2).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-white truncate">{user.nombre}</p>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{user.rol}</p>
            </div>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors uppercase tracking-widest"
          >
            <LogOut className="w-4 h-4" />
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Global Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shadow-sm shrink-0">
          <div className="flex space-x-8">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase text-slate-400 font-bold tracking-widest">Estado de Caja</span>
              <span className="text-sm font-bold text-emerald-600 flex items-center gap-1.5 cursor-default">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                ABIERTA
              </span>
            </div>
            <div className="hidden sm:flex flex-col border-l border-slate-100 pl-8">
              <span className="text-[10px] uppercase text-slate-400 font-bold tracking-widest">Fecha de Operación</span>
              <span className="text-sm font-bold text-slate-700">{new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <Link 
              to="/pos" 
              className="px-4 py-2 bg-slate-900 text-white rounded text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg shadow-slate-100"
            >
              Nueva Venta
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto p-6 scroll-smooth custom-scrollbar">
          {children}
        </div>
      </main>
    </div>
  );
}

function ProtectedRoute({ children, requiredRoles }: { children: React.ReactNode, requiredRoles?: Role[] }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          setCurrentUser(userDoc.data() as User);
        } else {
          // If user exists in Auth but not in DB, we handle it (could be first login)
          // For this specific app, we might want to auto-assign a default role or redirect to signup
          // But usually Admin creates the users in this POS system.
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
      }
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        >
          <Snowflake className="w-10 h-10 text-sky-500" />
        </motion.div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" />;
  }

  if (requiredRoles && !requiredRoles.includes(currentUser.rol)) {
    return <Navigate to="/" />;
  }

  return <Layout user={currentUser}>{children}</Layout>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={
          <ProtectedRoute requiredRoles={['Admin']}>
            <DashboardPage />
          </ProtectedRoute>
        } />
        <Route path="/pos" element={
          <ProtectedRoute requiredRoles={['Admin', 'Vendedor', 'Caja']}>
            <POSPage />
          </ProtectedRoute>
        } />
        <Route path="/inventory" element={
          <ProtectedRoute requiredRoles={['Admin']}>
            <InventoryPage />
          </ProtectedRoute>
        } />
        <Route path="/products" element={
          <ProtectedRoute requiredRoles={['Admin']}>
            <ProductsPage />
          </ProtectedRoute>
        } />
        <Route path="/reports" element={
          <ProtectedRoute requiredRoles={['Admin', 'Caja']}>
            <ReportsPage />
          </ProtectedRoute>
        } />
        <Route path="/users" element={
          <ProtectedRoute requiredRoles={['Admin']}>
            <UserManager />
          </ProtectedRoute>
        } />
        <Route path="/cash" element={
          <ProtectedRoute requiredRoles={['Admin', 'Caja']}>
            <CashFlow />
          </ProtectedRoute>
        } />
        <Route path="/categories" element={
          <ProtectedRoute requiredRoles={['Admin']}>
            <CategoryManager />
          </ProtectedRoute>
        } />
        <Route path="/settings" element={
          <ProtectedRoute requiredRoles={['Admin']}>
            <Settings />
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
  );
}
