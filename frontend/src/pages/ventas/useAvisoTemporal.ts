import { useEffect, useRef, useState } from "react";

/**
 * Valor de un aviso que se oculta solo: `mostrar` lo muestra y lo devuelve a
 * `vacio` tras `duracionMs`. `setValor` cambia el valor sin temporizador.
 */
export function useAvisoTemporal<T>(vacio: T, duracionMs: number) {
  const [valor, setValor] = useState<T>(vacio);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function mostrar(nuevo: T) {
    if (timerRef.current) clearTimeout(timerRef.current);
    setValor(nuevo);
    timerRef.current = setTimeout(() => {
      if (mountedRef.current) setValor(vacio);
    }, duracionMs);
  }

  return { valor, setValor, mostrar };
}
