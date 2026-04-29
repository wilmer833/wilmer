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
    { id: 'pos', name: 'Vender', path: '/pos', icon: ShoppingCart, roles: ['Admin', 'Vendedor', 'Caja'] },
    { id: 'cash', name: 'Caja', path: '/cash', icon: FolderSync, roles: ['Admin', 'Caja'] },
    { id: 'products', name: 'Productos', path: '/products', icon: IceCream, roles: ['Admin'] },
    { id: 'inventory', name: 'Inventario', path: '/inventory', icon: Package, roles: ['Admin'] },
    { id: 'categories', name: 'Categorías', path: '/categories', icon: Tags, roles: ['Admin'] },
    { id: 'dashboard', name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['Admin'] },
    { id: 'reports', name: 'Reportes', path: '/reports', icon: BarChart3, roles: ['Admin', 'Caja'] },
    { id: 'users', name: 'Usuarios', path: '/users', icon: UserIcon, roles: ['Admin'] },
    { id: 'settings', name: 'Configuración', path: '/settings', icon: SettingsIcon, roles: ['Admin'] },
  ].filter(item => {
    // Los administradores siempre tienen acceso a todo (o a lo que su rol diga si quieres limitarlos, pero usualmente Admin es todo)
    if (user.rol === 'Admin') return true;
    
    // El acceso es la unión de los permisos específicos Y los predeterminados del rol
    const hasRoleAccess = item.roles.includes(user.rol);
    const hasSpecificPermission = user.permissions?.includes(item.id as any);
    
    return hasRoleAccess || hasSpecificPermission;
  });

  return (
    <div className="flex h-screen w-full bg-slate-100 font-sans text-slate-900 overflow-hidden relative">
      {/* Sidebar Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 bg-slate-900 text-white flex flex-col border-r border-slate-800 shadow-xl w-60 transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0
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
              {config?.nombre_empresa || 'PARAÍSO ÁRTICO'}
            </h1>
            <p className="text-[8px] text-slate-400 mt-1 font-bold uppercase tracking-widest">Premium POS System</p>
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
        {/* Unified Global Header Bar */}
        <header className="h-14 sm:h-16 bg-white border-b border-slate-200 flex items-center justify-between px-3 sm:px-8 shadow-sm shrink-0">
          <div className="flex items-center gap-3 sm:gap-8">
            {/* Mobile Menu Trigger */}
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-1.5 hover:bg-slate-100 rounded-lg transition-colors border border-slate-100"
            >
              <Menu className="w-4 h-4 text-slate-600" />
            </button>

            <div className="flex flex-col sm:flex">
              <span className="text-[10px] uppercase text-slate-400 font-bold tracking-widest leading-none mb-1">Caja</span>
              <span className="text-[10px] sm:text-xs font-black text-emerald-600 flex items-center gap-1.5 cursor-default truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                ABIERTA
              </span>
            </div>

            <div className="hidden md:flex flex-col border-l border-slate-100 pl-4 sm:pl-8">
              <span className="text-[10px] uppercase text-slate-400 font-bold tracking-widest leading-none mb-1">Fecha</span>
              <span className="text-xs sm:text-sm font-bold text-slate-700">{new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <Link 
              to="/pos" 
              className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-slate-900 text-white rounded-lg text-[9px] sm:text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2"
            >
              <ShoppingCart className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Nueva Venta</span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 scroll-smooth custom-scrollbar">
          {children}
        </div>
      </main>
    </div>
  );
}

function ProtectedRoute({ children, requiredRoles, moduleId }: { children: React.ReactNode, requiredRoles?: Role[], moduleId?: string }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          setCurrentUser(userDoc.data() as User);
        } else {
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

  // Si es Admin, tiene acceso a todo por defecto si está en los roles requeridos o si no hay roles específicos
  if (currentUser.rol === 'Admin') {
    return <Layout user={currentUser}>{children}</Layout>;
  }

  // Verificar si tiene el permiso específico del módulo
  const hasModulePermission = moduleId && currentUser.permissions?.includes(moduleId as any);
  
  // Verificar si su rol está en los permitidos por defecto
  const hasRolePermission = requiredRoles && requiredRoles.includes(currentUser.rol);

  if (!hasModulePermission && !hasRolePermission) {
    return <Navigate to="/unauthorized" />;
  }

  return <Layout user={currentUser}>{children}</Layout>;
}

function HomeRedirect() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) setUser(userDoc.data() as User);
      }
      setLoading(false);
    });
  }, []);

  if (loading) return null;
  if (!user) return <Navigate to="/login" />;

  // Encontrar el primer módulo al que tiene acceso
  const navItems = [
    { id: 'pos', path: '/pos', roles: ['Admin', 'Vendedor', 'Caja'] },
    { id: 'cash', path: '/cash', roles: ['Admin', 'Caja'] },
    { id: 'products', path: '/products', roles: ['Admin'] },
    { id: 'inventory', path: '/inventory', roles: ['Admin'] },
    { id: 'categories', path: '/categories', roles: ['Admin'] },
    { id: 'dashboard', path: '/dashboard', roles: ['Admin'] },
    { id: 'reports', path: '/reports', roles: ['Admin', 'Caja'] },
    { id: 'users', path: '/users', roles: ['Admin'] },
    { id: 'settings', path: '/settings', roles: ['Admin'] },
  ].filter(item => {
    if (user.rol === 'Admin') return true;
    if (user.permissions && user.permissions.includes(item.id as any)) return true;
    return item.roles.includes(user.rol);
  });

  if (navItems.length > 0) {
    return <Navigate to={navItems[0].path} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="text-center">
        <UserX className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h1 className="text-lg font-bold text-slate-800">Sin Permisos</h1>
        <p className="text-sm text-slate-500">No tienes módulos asignados. Contacta al admin.</p>
        <button onClick={() => signOut(auth)} className="mt-4 text-sky-500 font-bold uppercase text-[10px] tracking-widest">Cerrar Sesión</button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/unauthorized" element={
           <div className="min-h-screen flex items-center justify-center bg-slate-50">
             <div className="text-center">
               <h1 className="text-2xl font-black text-slate-800">ACCESO DENEGADO</h1>
               <p className="text-slate-500 mb-4">No tienes los permisos necesarios para este módulo.</p>
               <Link to="/" className="text-sky-500 font-bold uppercase text-xs tracking-widest">Volver al inicio</Link>
             </div>
           </div>
        } />
        <Route path="/" element={<HomeRedirect />} />
        
        <Route path="/dashboard" element={
          <ProtectedRoute requiredRoles={['Admin']} moduleId="dashboard">
            <DashboardPage />
          </ProtectedRoute>
        } />
        <Route path="/pos" element={
          <ProtectedRoute requiredRoles={['Admin', 'Vendedor', 'Caja']} moduleId="pos">
            <POSPage />
          </ProtectedRoute>
        } />
        <Route path="/inventory" element={
          <ProtectedRoute requiredRoles={['Admin']} moduleId="inventory">
            <InventoryPage />
          </ProtectedRoute>
        } />
        <Route path="/products" element={
          <ProtectedRoute requiredRoles={['Admin']} moduleId="products">
            <ProductsPage />
          </ProtectedRoute>
        } />
        <Route path="/reports" element={
          <ProtectedRoute requiredRoles={['Admin', 'Caja']} moduleId="reports">
            <ReportsPage />
          </ProtectedRoute>
        } />
        <Route path="/users" element={
          <ProtectedRoute requiredRoles={['Admin']} moduleId="users">
            <UserManager />
          </ProtectedRoute>
        } />
        <Route path="/cash" element={
          <ProtectedRoute requiredRoles={['Admin', 'Caja']} moduleId="cash">
            <CashFlow />
          </ProtectedRoute>
        } />
        <Route path="/categories" element={
          <ProtectedRoute requiredRoles={['Admin']} moduleId="categories">
            <CategoryManager />
          </ProtectedRoute>
        } />
        <Route path="/settings" element={
          <ProtectedRoute requiredRoles={['Admin']} moduleId="settings">
            <Settings />
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
  );
}
