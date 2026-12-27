import { useEffect, useState } from "react";

/** Igual que --dur-base en index.css. */
const DURACION_SALIDA_MS = 220;

/**
 * Mantiene montado un elemento mientras dura su animación de salida.
 * Renderiza si `montado`; con `saliendo` aplica la animación de salida.
 */
export function useSalida(visible: boolean) {
  const [retenido, setRetenido] = useState(visible);
  if (visible && !retenido) setRetenido(true);

  useEffect(() => {
    if (visible || !retenido) return;
    const timer = setTimeout(() => setRetenido(false), DURACION_SALIDA_MS);
    return () => clearTimeout(timer);
  }, [visible, retenido]);

  return { montado: visible || retenido, saliendo: retenido && !visible };
}
