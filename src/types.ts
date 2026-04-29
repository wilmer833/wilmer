export type Role = 'Admin' | 'Vendedor' | 'Caja';
export type ModuleId = 'pos' | 'cash' | 'products' | 'inventory' | 'categories' | 'dashboard' | 'reports' | 'users' | 'settings';

export interface User {
  id: string;
  nombre: string;
  email: string;
  rol: Role;
  isActive: boolean;
  createdAt: string;
  permissions?: ModuleId[];
}

export interface Sabor {
  id: string;
  nombre: string;
  stock_peso: number; // Peso en gramos
  unidad: 'g' | 'und';
  imagen_url?: string;
  precio_venta?: number;
  ultima_actualizacion: string;
}

export interface Categoria {
  id: string;
  nombre: string;
  descripcion?: string;
}

export interface CashSession {
  id: string;
  usuario_id: string;
  fecha_apertura: string;
  fecha_cierre?: string;
  monto_inicial: number;
  monto_final?: number;
  estado: 'abierta' | 'cerrada';
}

export interface Insumo {
  id: string;
  nombre: string;
  unidad: string;
  precio_compra: number;
  cantidad_stock: number;
  updatedAt: string;
}

export interface RecipeInsumo {
  insumo_id: string;
  cantidad: number;
}

export interface Product {
  id: string;
  nombre: string;
  categoria: string;
  precio_venta: number;
  precio_bola?: number; // Precio de la bola de helado
  imagen_url: string;
  activo: boolean;
  stock: number;
  max_sabores: number;
  insumos: RecipeInsumo[]; // Receta integrada
}

export interface SaleDetail {
  producto_id: string;
  cantidad: number;
  precio_unitario: number;
  tipo?: 'product' | 'flavor';
  sabores?: string[]; // IDs de los sabores seleccionados
}

export interface Sale {
  id: string;
  fecha: string;
  total: number;
  usuario_id: string;
  metodo_pago: 'Efectivo' | 'Transferencia';
  mesa?: string;
  detalle: SaleDetail[];
}

export interface OrderOnHold {
  id: string;
  mesa: string;
  usuario_id: string;
  fecha: string;
  cart: any[]; // We'll store the cart state here
}

export interface Production {
  id: string;
  fecha: string;
  producto_id: string;
  cantidad: number;
  usuario_id: string;
}

export interface Waste {
  id: string;
  fecha: string;
  producto_id: string;
  cantidad: number;
  motivo: string;
}

export interface Financials {
  date: string;
  totalSales: number;
  totalCosts: number;
  totalWaste: number;
  netProfit: number;
}
