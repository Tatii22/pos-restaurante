import { useEffect, useState } from "react";

/** true mientras la media query se cumpla (se actualiza al cambiar el tamaño). */
export function useMediaQuery(query: string): boolean {
  const [coincide, setCoincide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setCoincide(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return coincide;
}

/** Escritorio (≥ lg, 1024 px): layout de 3 zonas en Ventas. */
export const MEDIA_ESCRITORIO = "(min-width: 1024px)";
