import { useState } from "react";
import { aplicarTeclaMonto } from "../../shared/TecladoMonto";
import { money, montosRapidos } from "../../shared/utils";

export type MetodoPago = "EFECTIVO" | "TRANSFERENCIA";
export type PagoRegistrado = { metodo: MetodoPago; monto: number };

/** Botón "Agregar …" (.btn-soft): siempre visible; habilitado solo con monto y saldo pendiente. */
export type BotonAgregar = { etiqueta: string; habilitado: boolean };

/**
 * Botón "Finalizar venta" / "Confirmar fiado" (.btn-primary). Fuera de fiado solo se
 * habilita si no queda saldo, contando el monto escrito (un toque: escribe y finaliza).
 */
export type BotonFinalizar = { etiqueta: string; habilitado: boolean; ayuda: string | null };

const MAX_DIGITOS = 9;

function soloDigitos(valor: string): string {
  const limpio = valor.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "").slice(0, MAX_DIGITOS);
  return limpio || "0";
}

type Opciones = {
  total: number;
  modoFiado: boolean;
  /** Registra la venta con el efectivo RECIBIDO (incluye vueltos) y la transferencia. */
  onFinalizar: (efectivo: number, transferencia: number) => void;
};

/**
 * Estado del cobro: lista de pagos (un método = una fila), método activo, monto en
 * edición, pagado/pendiente/vueltos, montos rápidos y la acción del botón principal.
 *
 * El efectivo puede superar lo pendiente: el excedente son vueltos y el backend guarda
 * recibido y cambio (se envía lo recibido, como siempre). La transferencia nunca
 * supera lo pendiente: se recorta con un aviso.
 */
export function useCobro({ total, modoFiado, onFinalizar }: Opciones) {
  const [pagos, setPagos] = useState<PagoRegistrado[]>([]);
  const [metodo, setMetodoState] = useState<MetodoPago>("EFECTIVO");
  // En fiado se abre sin monto: lo normal es no abonar nada
  const [montoTexto, setMontoTexto] = useState(() => (modoFiado ? "0" : String(Math.max(0, Math.ceil(total)))));
  // Recién precargado: la primera tecla del teclado en pantalla reemplaza en vez de sumar dígitos
  const [precargado, setPrecargado] = useState(true);
  const [avisoRecorte, setAvisoRecorte] = useState<string | null>(null);
  // Cambia cada vez que se precarga un monto, para que la vista re-seleccione el campo
  const [seleccion, setSeleccion] = useState(0);

  const efectivo = pagos.filter((p) => p.metodo === "EFECTIVO").reduce((s, p) => s + p.monto, 0);
  const transferencia = pagos.filter((p) => p.metodo === "TRANSFERENCIA").reduce((s, p) => s + p.monto, 0);
  const recibido = efectivo + transferencia;
  const pagado = Math.min(total, recibido);
  const pendiente = Math.max(0, total - recibido);
  const vueltos = Math.max(0, recibido - total);

  const monto = Number(montoTexto);
  const vueltosConMonto = Math.max(0, recibido + monto - total);
  const rapidos = metodo === "EFECTIVO" ? montosRapidos(pendiente) : [];

  function precargar(valor: number) {
    setMontoTexto(String(Math.max(0, Math.ceil(valor))));
    setPrecargado(true);
    setSeleccion((n) => n + 1);
  }

  /** La transferencia no puede superar lo pendiente. */
  function limitar(texto: string, metodoActual: MetodoPago): string {
    if (metodoActual === "TRANSFERENCIA" && Number(texto) > pendiente) {
      setAvisoRecorte(`La transferencia no puede superar lo pendiente (${money.format(pendiente)}).`);
      return String(pendiente);
    }
    setAvisoRecorte(null);
    return texto;
  }

  function setMetodo(nuevo: MetodoPago) {
    setMetodoState(nuevo);
    setMontoTexto((actual) => limitar(actual, nuevo));
    setSeleccion((n) => n + 1);
  }

  /** Teclado físico o del celular: el campo de texto completo. */
  function escribir(valor: string) {
    setPrecargado(false);
    setMontoTexto(limitar(soloDigitos(valor), metodo));
  }

  /** Teclado en pantalla. */
  function tecla(t: string) {
    const base = precargado ? "0" : montoTexto;
    setPrecargado(false);
    setMontoTexto(limitar(soloDigitos(aplicarTeclaMonto(base, t)), metodo));
  }

  function usarMonto(valor: number) {
    setPrecargado(false);
    setMontoTexto(limitar(String(valor), metodo));
  }

  function agregarALista(lista: PagoRegistrado[], metodoPago: MetodoPago, valor: number): PagoRegistrado[] {
    if (valor <= 0) return lista;
    const existe = lista.some((p) => p.metodo === metodoPago);
    return existe
      ? lista.map((p) => (p.metodo === metodoPago ? { ...p, monto: p.monto + valor } : p))
      : [...lista, { metodo: metodoPago, monto: valor }];
  }

  function quitarPago(metodoPago: MetodoPago) {
    const lista = pagos.filter((p) => p.metodo !== metodoPago);
    setPagos(lista);
    const recibidoLista = lista.reduce((s, p) => s + p.monto, 0);
    precargar(modoFiado ? 0 : Math.max(0, total - recibidoLista));
    setAvisoRecorte(null);
  }

  function finalizarCon(lista: PagoRegistrado[]) {
    const ef = lista.filter((p) => p.metodo === "EFECTIVO").reduce((s, p) => s + p.monto, 0);
    const tr = lista.filter((p) => p.metodo === "TRANSFERENCIA").reduce((s, p) => s + p.monto, 0);
    onFinalizar(ef, tr);
  }

  const metodoTexto = metodo === "EFECTIVO" ? "efectivo" : "transferencia";
  // Lo que faltaría si el monto escrito se agregara ahora
  const pendienteConMonto = Math.max(0, total - recibido - monto);

  const agregar: BotonAgregar =
    pendiente === 0
      ? { etiqueta: "Pago completo", habilitado: false }
      : { etiqueta: `Agregar ${metodoTexto} · ${money.format(monto)}`, habilitado: monto > 0 };

  /** Regla de negocio: fuera de fiado no se registra una venta con saldo pendiente. */
  const puedeFinalizar = modoFiado || pendienteConMonto === 0;
  const finalizar: BotonFinalizar = modoFiado
    ? { etiqueta: "Confirmar fiado", habilitado: true, ayuda: null }
    : {
        etiqueta: "Finalizar venta",
        habilitado: puedeFinalizar,
        ayuda: puedeFinalizar ? null : `Falta ${money.format(pendienteConMonto)} por pagar`
      };

  // Con un monto que alcanza, los vueltos se ven antes de finalizar ("$50.000" → vueltos $15.000)
  const vueltosVista = Math.max(vueltos, pendiente > 0 && monto >= pendiente ? vueltosConMonto : 0);

  /** Agrega el monto escrito a la lista y precarga lo que falta. */
  function agregarPago() {
    if (!agregar.habilitado) return;
    const lista = agregarALista(pagos, metodo, monto);
    setPagos(lista);
    const recibidoLista = lista.reduce((s, p) => s + p.monto, 0);
    precargar(modoFiado ? 0 : Math.max(0, total - recibidoLista));
    setAvisoRecorte(null);
  }

  /** Registra la venta; el monto escrito cuenta como pago (un toque). */
  function finalizarVenta() {
    if (!puedeFinalizar) return;
    const lista = agregarALista(pagos, metodo, monto);
    setPagos(lista);
    precargar(0);
    finalizarCon(lista);
  }

  /** Enter en el campo de monto: finaliza si ya alcanza; si no, agrega el pago. */
  function enter() {
    if (!modoFiado && puedeFinalizar) finalizarVenta();
    else if (agregar.habilitado) agregarPago();
    else if (modoFiado) finalizarVenta();
  }

  return {
    pagos,
    metodo,
    setMetodo,
    montoTexto,
    monto,
    escribir,
    tecla,
    usarMonto,
    quitarPago,
    seleccion,
    avisoRecorte,
    efectivo,
    transferencia,
    pagado,
    pendiente,
    vueltos: vueltosVista,
    rapidos,
    agregar,
    finalizar,
    agregarPago,
    finalizarVenta,
    enter
  };
}

export type EstadoCobro = ReturnType<typeof useCobro>;
