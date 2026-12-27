import { useRef } from "react";

/** Clave aleatoria de 32 caracteres. `crypto.randomUUID` no existe en http por la red local (celular). */
function nuevaClave(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Clave de una operación de dinero (pedido, abono). Se manda la misma en cada reintento, así el
 * backend no la registra dos veces si la respuesta se perdió; `renovar` empieza otra operación.
 */
export function useClaveIdempotencia() {
  const clave = useRef<string | null>(null);

  return {
    actual: () => (clave.current ??= nuevaClave()),
    renovar: () => {
      clave.current = null;
    }
  };
}
