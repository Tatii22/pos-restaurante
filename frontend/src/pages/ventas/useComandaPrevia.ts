import { useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { getErrorMessage } from "../../shared/utils";
import type { CartItem } from "./tipos";

/**
 * Comanda de cocina que sale al abrir el cobro. Si la caja cierra el cobro y lo vuelve a abrir
 * sin cambiar el pedido no se repite; si la impresora falla se avisa y el cobro sigue.
 */
export function useComandaPrevia(onAdvertencia: (mensaje: string) => void) {
  const enviada = useRef<string | null>(null);

  const comandaM = useMutation({
    mutationFn: (payload: Parameters<typeof posApi.imprimirCocinaPreview>[0]) => posApi.imprimirCocinaPreview(payload)
  });

  async function enviar(cart: CartItem[], clienteNombre: string, paraLlevar: boolean) {
    const payload = {
      clienteNombre: clienteNombre.trim() || undefined,
      paraLlevar,
      detalles: cart.map((i) => ({ productoId: i.id, cantidad: i.cantidad, observacion: i.observacion }))
    };
    const pedido = JSON.stringify(payload);
    if (enviada.current === pedido) return;
    try {
      const { advertencia } = await comandaM.mutateAsync(payload);
      if (advertencia) {
        onAdvertencia(advertencia);
        return;
      }
      enviada.current = pedido;
    } catch (error) {
      onAdvertencia(`No se pudo imprimir la comanda: ${getErrorMessage(error)}`);
    }
  }

  return {
    enviar,
    enviando: comandaM.isPending,
    /** Pedido nuevo: su comanda sale aunque sea igual a la anterior. */
    reiniciar: () => {
      enviada.current = null;
    }
  };
}
