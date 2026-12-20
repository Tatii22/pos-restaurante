import { useEffect, useRef, useState } from "react";
import { posApi } from "../../shared/api/posApi";
import { useClienteAutocomplete } from "../../shared/ClienteSearch";
import type { ClienteSearch as ClienteSearchType } from "../../types";
import { cleanDigits, cleanText } from "./tipos";

/**
 * Datos del cliente de la venta (nombre, teléfono, dirección, valor domicilio)
 * con autocompletado por teléfono exacto y sugerencias por nombre. Respeta lo
 * que el usuario edita a mano para no pisarlo con el autocompletado.
 */
export function useDatosClienteVenta() {
  const [clienteNombre, setClienteNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccion, setDireccion] = useState("");
  const [valorDomicilio, setValorDomicilio] = useState("0");
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [nombreEditadoManual, setNombreEditadoManual] = useState(false);
  const [direccionEditadaManual, setDireccionEditadaManual] = useState(false);
  const [clienteResuelto, setClienteResuelto] = useState(false); // true cuando se autocompletó un cliente por teléfono o selección de nombre

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // === Autocomplete reutilizable (hook extraído de ClienteSearch) ===
  const { results: nameSuggestionsRaw } = useClienteAutocomplete(clienteNombre);
  const nameSuggestions = nameSuggestionsRaw.slice(0, 5);
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);

  // Teléfono: autocompletar por match exacto (debounce, respeta edición manual)
  useEffect(() => {
    if (isAutoFilling) return;
    const limpio = telefono.replace(/\D/g, "");
    if (limpio.length < 7) return;

    const t = setTimeout(async () => {
      if (isAutoFilling) return;
      try {
        const res = await posApi.buscarClientesLigero(limpio);
        const exact = res.find((c) => c.telefono.replace(/\D/g, "") === limpio);
        if (exact) {
          setIsAutoFilling(true);
          setTelefono(exact.telefono); // por si había normalización

          // Autocompletar nombre solo si el usuario no lo ha editado manualmente
          if (!nombreEditadoManual) {
            setClienteNombre(exact.nombre);
          }

          // Autocompletar dirección solo si el usuario no la ha editado manualmente
          if (!direccionEditadaManual) {
            setDireccion(exact.direccionPredeterminada || "");
          }

          setClienteResuelto(true); // Cliente resuelto por teléfono → bloquear input de teléfono
          setTimeout(() => { if (mountedRef.current) setIsAutoFilling(false); }, 70);
        }
      } catch {
        /* silencioso para no romper flujo de caja */
      }
    }, 350);

    return () => {
      clearTimeout(t);
    };
  }, [telefono, isAutoFilling]); // Nota: intencionalmente NO depende de 'direccion' para evitar re-autocompletados mientras el usuario edita manualmente

  // Handlers que marcan edición manual (evitan loops de auto-fill)
  function handleNombreChange(v: string) {
    setClienteNombre(cleanText(v, 60));
    setNombreEditadoManual(true); // Usuario editó nombre manualmente → no volver a pisar con autocompletado
    setShowNameSuggestions(true);
    if (isAutoFilling) setIsAutoFilling(false);
  }
  function handleTelefonoChange(v: string) {
    setTelefono(cleanDigits(v, 15));
    setNombreEditadoManual(false);
    setDireccionEditadaManual(false);
    setClienteResuelto(false); // Usuario está escribiendo nuevo teléfono → desbloquear y permitir nuevo autocompletado
    if (isAutoFilling) setIsAutoFilling(false);
  }
  function handleDireccionChange(v: string) {
    setDireccion(cleanText(v, 120));
    setDireccionEditadaManual(true); // Usuario está editando manualmente → no volver a pisar
    if (isAutoFilling) setIsAutoFilling(false);
  }

  function seleccionarSugerenciaNombre(c: ClienteSearchType) {
    setIsAutoFilling(true);

    // Al seleccionar explícitamente desde dropdown, aceptamos los valores del cliente
    // y reseteamos los flags para que futuras ediciones manuales sean respetadas.
    setNombreEditadoManual(false);
    setDireccionEditadaManual(false);

    setClienteNombre(c.nombre);
    setTelefono(c.telefono);
    setDireccion(c.direccionPredeterminada || "");

    setClienteResuelto(true); // Cliente resuelto por selección de nombre → bloquear teléfono
    setShowNameSuggestions(false);
    setTimeout(() => { if (mountedRef.current) setIsAutoFilling(false); }, 70);
  }

  /** Limpia los datos tras registrar una venta. */
  function resetTrasVenta() {
    setClienteNombre("");
    setTelefono("");
    setDireccion("");
    setNombreEditadoManual(false);
    setDireccionEditadaManual(false);
    setClienteResuelto(false);
    setValorDomicilio("0");
  }

  return {
    clienteNombre,
    setClienteNombre,
    telefono,
    setTelefono,
    direccion,
    setDireccion,
    valorDomicilio,
    setValorDomicilio,
    setNombreEditadoManual,
    setDireccionEditadaManual,
    clienteResuelto,
    setClienteResuelto,
    nameSuggestions,
    showNameSuggestions,
    setShowNameSuggestions,
    handleNombreChange,
    handleTelefonoChange,
    handleDireccionChange,
    seleccionarSugerenciaNombre,
    resetTrasVenta,
    mountedRef,
  };
}

export type DatosClienteVentaState = ReturnType<typeof useDatosClienteVenta>;
