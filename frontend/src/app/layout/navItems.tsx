import { Boxes, ClipboardList, HandCoins, History, LayoutDashboard, PackageOpen, Settings, ShoppingCart, Truck, UserCheck, Users, Wallet } from "lucide-react";
import type { Role } from "../../shared/types";

export type MenuItem = {
  to: string;
  label: string;
  roles: Role[];
  icon: JSX.Element;
};

/** Opciones de navegación y los roles que las ven (deben coincidir con router.tsx). */
export const items: MenuItem[] = [
  { to: "/dashboard", label: "Dashboard", roles: ["ADMIN"], icon: <LayoutDashboard size={16} /> },
  { to: "/ventas", label: "Ventas", roles: ["CAJA", "DOMI", "MESERO"], icon: <ShoppingCart size={16} /> },
  { to: "/mis-pedidos", label: "Mis pedidos", roles: ["MESERO"], icon: <ClipboardList size={16} /> },
  { to: "/meseros", label: "Meseros", roles: ["CAJA"], icon: <UserCheck size={16} /> },
  { to: "/historial", label: "Historial", roles: ["CAJA"], icon: <History size={16} /> },
  { to: "/domicilios", label: "Domicilios", roles: ["CAJA", "DOMI"], icon: <Truck size={16} /> },
  { to: "/gastos", label: "Gastos", roles: ["CAJA", "ADMIN"], icon: <Wallet size={16} /> },
  { to: "/reportes", label: "Reportes", roles: ["ADMIN"], icon: <LayoutDashboard size={16} /> },
  { to: "/inventario", label: "Inventario", roles: ["ADMIN"], icon: <PackageOpen size={16} /> },
  { to: "/clientes", label: "Clientes", roles: ["ADMIN"], icon: <HandCoins size={16} /> },
  { to: "/categorias", label: "Categorías", roles: ["ADMIN"], icon: <Boxes size={16} /> },
  { to: "/productos", label: "Productos", roles: ["ADMIN"], icon: <LayoutDashboard size={16} /> },
  { to: "/usuarios", label: "Usuarios", roles: ["ADMIN"], icon: <Users size={16} /> },
  { to: "/configuracion", label: "Configuración", roles: ["ADMIN"], icon: <Settings size={16} /> }
];
