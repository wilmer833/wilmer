import React, { useState } from 'react';
import { useCollection } from '../hooks/useCollection';
import { User, Role, ModuleId } from '../types';
import { db } from '../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/error-handler';
import { 
  Users, 
  UserCheck, 
  UserX, 
  Search,
  Mail,
  Settings as SettingsIcon,
  ShoppingCart,
  FolderSync,
  IceCream,
  Package,
  Tags,
  LayoutDashboard,
  BarChart3,
  User as UserIcon,
  CheckCircle2,
  Circle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const MODULES: { id: ModuleId; label: string; icon: any }[] = [
  { id: 'pos', label: 'Vender', icon: ShoppingCart },
  { id: 'cash', label: 'Caja', icon: FolderSync },
  { id: 'products', label: 'Productos', icon: IceCream },
  { id: 'inventory', label: 'Inventario', icon: Package },
  { id: 'categories', label: 'Categorías', icon: Tags },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reports', label: 'Reportes', icon: BarChart3 },
  { id: 'users', label: 'Usuarios', icon: UserIcon },
  { id: 'settings', label: 'Configuración', icon: SettingsIcon },
];

export default function UserManager() {
  const { data: users, loading } = useCollection<User>('users');
  const [search, setSearch] = useState('');

  const filteredUsers = users.filter(u => 
    u.nombre.toLowerCase().includes(search.toLowerCase()) || 
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  const toggleUserStatus = async (user: User) => {
    try {
      await updateDoc(doc(db, 'users', user.id), {
        isActive: !user.isActive
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
    }
  };

  const changeUserRole = async (userId: string, newRole: Role) => {
    try {
      await updateDoc(doc(db, 'users', userId), {
        rol: newRole
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const togglePermission = async (user: User, moduleId: ModuleId) => {
    try {
      const currentPermissions = user.permissions || [];
      const newPermissions = currentPermissions.includes(moduleId)
        ? currentPermissions.filter(id => id !== moduleId)
        : [...currentPermissions, moduleId];
      
      await updateDoc(doc(db, 'users', user.id), {
        permissions: newPermissions
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
    }
  };

  if (loading) return (
    <div className="h-96 flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500"></div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header>
        <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Administración de Usuarios</h1>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Gestión de accesos y roles del sistema</p>
      </header>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-[500px] flex flex-col">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3 h-3" />
            <input 
              type="text" 
              placeholder="BUSCAR POR NOMBRE O EMAIL..." 
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded text-[10px] font-bold uppercase tracking-widest focus:ring-1 focus:ring-sky-500 outline-none"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-4 text-[10px] font-black uppercase tracking-widest text-slate-400">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div> Activos
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-rose-500"></div> Inactivos
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100 text-left">
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Usuario</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Rol Asignado</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Permisos de Módulos</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Estado</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <AnimatePresence>
                {filteredUsers.map((user) => (
                  <motion.tr 
                    key={user.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black text-white ${user.isActive ? 'bg-sky-500' : 'bg-slate-300'}`}>
                          {user.nombre.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-xs font-black text-slate-800 uppercase tracking-tight">{user.nombre}</p>
                          <div className="flex items-center gap-1 mt-0.5 text-slate-400">
                            <Mail className="w-2.5 h-2.5" />
                            <span className="text-[9px] font-bold">{user.email}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div className="flex flex-col gap-1.5 w-max">
                        {(['Admin', 'Vendedor', 'Caja'] as Role[]).map((role) => {
                           const isCurrent = user.rol === role;
                           return (
                             <button
                               key={role}
                               onClick={() => changeUserRole(user.id, role)}
                               className={`
                                 px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest transition-all text-left flex items-center justify-between gap-4
                                 ${isCurrent 
                                   ? 'bg-sky-100 text-sky-700 border border-sky-200' 
                                   : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}
                               `}
                             >
                               {role}
                               {isCurrent && <CheckCircle2 className="w-3 h-3" />}
                             </button>
                           );
                        })}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {user.rol === 'Admin' ? (
                        <div className="flex items-center gap-2 text-emerald-600 font-bold text-[9px] uppercase tracking-widest bg-emerald-50 px-3 py-2 rounded-lg w-fit">
                          <CheckCircle2 className="w-3 h-3" />
                          Acceso Total (Admin)
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-3 gap-1.5 min-w-[120px]">
                          {MODULES.map((mod) => {
                            const hasAccess = user.permissions?.includes(mod.id);
                            return (
                              <button
                                key={mod.id}
                                onClick={() => togglePermission(user, mod.id)}
                                title={mod.label}
                                className={`
                                  flex items-center gap-1.5 p-1.5 rounded transition-all group
                                  ${hasAccess 
                                    ? 'bg-emerald-50 text-emerald-600' 
                                    : 'bg-slate-100/50 text-slate-400 hover:bg-slate-200'}
                                `}
                              >
                                <mod.icon className="w-3 h-3 shrink-0" />
                                <span className="text-[9px] font-bold uppercase tracking-tight truncate hidden sm:block">
                                  {mod.label}
                                </span>
                                {hasAccess ? (
                                  <CheckCircle2 className="ml-auto w-2.5 h-2.5 text-emerald-500" />
                                ) : (
                                  <Circle className="ml-auto w-2.5 h-2.5 text-slate-200" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`
                        inline-flex items-center gap-1.5 px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest
                        ${user.isActive 
                          ? 'bg-emerald-50 text-emerald-600' 
                          : 'bg-rose-50 text-rose-600'}
                      `}>
                        {user.isActive ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                        {user.isActive ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => toggleUserStatus(user)}
                        className={`
                          px-4 py-1.5 rounded text-[10px] font-black uppercase tracking-widest transition-all
                          ${user.isActive 
                            ? 'text-rose-600 bg-rose-50 hover:bg-rose-100' 
                            : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'}
                        `}
                      >
                        {user.isActive ? 'Suspender' : 'Activar'}
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
          {filteredUsers.length === 0 && (
            <div className="py-20 text-center flex flex-col items-center justify-center grayscale opacity-30">
              <Users className="w-16 h-16 text-slate-300 mb-4" />
              <p className="text-[10px] font-black uppercase tracking-widest">No se encontraron usuarios</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
