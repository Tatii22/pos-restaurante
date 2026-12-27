import { useEffect, useRef } from "react";

/**
 * Cierra un panel flotante con Escape o con un clic fuera de él. Los botones que
 * lo abren llevan data-panel-toggle para que su propio clic no lo cierre y reabra.
 */
export function usePanelFlotante<T extends HTMLElement>(onCerrar: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      const destino = e.target as HTMLElement;
      if (ref.current?.contains(destino) || destino.closest("[data-panel-toggle]")) return;
      onCerrar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [onCerrar]);
  return ref;
}
