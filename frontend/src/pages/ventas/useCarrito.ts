import { useMemo, useState } from "react";
import type { CartItem, ViewProduct } from "./tipos";

/** Carrito de la venta: agrega respetando el stock del menú del día. */
export function useCarrito({ bloqueado, onSinStock }: { bloqueado: boolean; onSinStock: (mensaje: string) => void }) {
  const [cart, setCart] = useState<CartItem[]>([]);

  function addProduct(product: ViewProduct) {
    if (bloqueado || product.agotado) return;
    setCart((prev) => {
      const existing = prev.find((x) => x.id === product.id);
      const maxStock = typeof product.stockActual === "number" ? product.stockActual : Number.MAX_SAFE_INTEGER;
      const currentQty = existing?.cantidad ?? 0;
      if (maxStock <= 0 || currentQty >= maxStock) {
        onSinStock(`No hay más stock para ${product.nombre}`);
        return prev;
      }
      if (!existing) {
        return [...prev, { id: product.id, nombre: product.nombre, precio: product.precio, cantidad: 1, observacion: "" }];
      }
      return prev.map((x) => (x.id === product.id ? { ...x, cantidad: x.cantidad + 1 } : x));
    });
  }

  function removeItem(itemId: number) {
    setCart((prev) => prev.filter((x) => x.id !== itemId));
  }

  function cambiarObservacion(itemId: number, observacion: string) {
    setCart((prev) => prev.map((x) => (x.id === itemId ? { ...x, observacion } : x)));
  }

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.precio * item.cantidad, 0), [cart]);
  // Unidades del pedido (antes había "Ítems" = líneas y "Piezas" = unidades; se deja una sola cifra)
  const totalItems = cart.reduce((sum, item) => sum + item.cantidad, 0);

  return { cart, setCart, addProduct, removeItem, cambiarObservacion, subtotal, totalItems };
}
