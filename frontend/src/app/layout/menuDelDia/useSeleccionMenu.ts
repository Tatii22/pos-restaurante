import { useMemo, useState } from "react";
import type { InventarioDiario, PlatoMenu, Producto } from "../../../shared/types";

const CLAVE = "pos_menu_borrador";
const PORCIONES_INICIALES = "10";

/** Porciones escritas por plato elegido; "" mientras se corrige el número. */
type Seleccion = Record<number, string>;

/**
 * Platos marcados para el menú de hoy. No llegan al servidor hasta "Empezar a vender":
 * mientras tanto se guardan en este equipo para no perderlos al recargar.
 */
export function useSeleccionMenu(turnoId: number, platos: Producto[], yaEnMenu: InventarioDiario[]) {
  const [borrador, setBorrador] = useState<Seleccion | null>(() => leerBorrador(turnoId));

  const seleccion = useMemo(() => {
    const base = borrador ?? Object.fromEntries(yaEnMenu.map((i) => [i.productoId, String(i.stockInicial)]));
    // Un plato que ya no está disponible deja de contar
    const disponibles = new Set(platos.map((p) => p.id));
    return Object.fromEntries(Object.entries(base).filter(([id]) => disponibles.has(Number(id)))) as Seleccion;
  }, [borrador, yaEnMenu, platos]);

  function guardar(nueva: Seleccion) {
    setBorrador(nueva);
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ turnoId, seleccion: nueva }));
    } catch {
      // Sin almacenamiento solo se pierde el borrador al recargar
    }
  }

  const elegidos = platos.filter((p) => seleccion[p.id] !== undefined);

  return {
    seleccion,
    elegidos,
    /** Elegidos a los que les falta poner cuántas porciones hay. */
    sinCantidad: elegidos.filter((p) => p.contarPorciones !== false && !(Number(seleccion[p.id]) > 0)),
    platosParaGuardar: elegidos.map(
      (p): PlatoMenu => (p.contarPorciones === false ? { productoId: p.id } : { productoId: p.id, porciones: Number(seleccion[p.id]) })
    ),
    elegir: (id: number) => guardar({ ...seleccion, [id]: seleccion[id] ?? PORCIONES_INICIALES }),
    quitar: (id: number) => {
      const { [id]: _, ...resto } = seleccion;
      guardar(resto);
    },
    cambiarPorciones: (id: number, porciones: string) => guardar({ ...seleccion, [id]: porciones.replace(/\D/g, "").slice(0, 4) }),
    olvidarBorrador: () => localStorage.removeItem(CLAVE)
  };
}

function leerBorrador(turnoId: number): Seleccion | null {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    return guardado?.turnoId === turnoId && guardado.seleccion ? guardado.seleccion : null;
  } catch {
    return null;
  }
}
