import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { aplicarDescuento, getErrorMessage, getErrorMessageExcept, money, numeroPedido, parseCurrencyInput, resolverFormaPago } from "../shared/utils";
import { ErrorState } from "../shared/EstadosVista";
import { useClaveIdempotencia } from "../shared/claveIdempotencia";
import { useAuthStore } from "../shared/store/authStore";
import { useTurnoStore } from "../shared/store/turnoStore";
import { useFiadoStore } from "../shared/store/fiadoStore";
import { AvisosVenta } from "./ventas/AvisosVenta";
import { CarritoLista } from "./ventas/CarritoLista";
import { AccionesCobro } from "./ventas/AccionesCobro";
import { BarraPedidoMovil } from "./ventas/BarraPedidoMovil";
import { compararCategorias } from "./ventas/iconosCategoria";
import { ClienteFiado } from "./ventas/ClienteFiado";
import { CategoriasChips } from "./ventas/CategoriasChips";
import { DatosClienteVenta } from "./ventas/DatosClienteVenta";
import { ModalCobro } from "./ventas/ModalCobro";
import { ModalDescuento } from "./ventas/ModalDescuento";
import { ModalElegirCliente } from "./ventas/ModalElegirCliente";
import { ProductGrid } from "./ventas/ProductGrid";
import { ResumenPedido } from "./ventas/ResumenPedido";
import { MEDIA_ESCRITORIO, useMediaQuery } from "../shared/hooks/useMediaQuery";
import type { ViewProduct } from "./ventas/tipos";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";
import { useComandaPrevia } from "./ventas/useComandaPrevia";
import { useCarrito } from "./ventas/useCarrito";
import { useDatosClienteVenta } from "./ventas/useDatosClienteVenta";

const CAMPOS_VENTA_VISIBLES = ["clienteNombre", "telefono", "direccion", "valorDomicilio"];

export function VentasPage() {
  const { role, token, username } = useAuthStore();
  const { isActivo, setTurno } = useTurnoStore();
  const esDomi = role === "DOMI";
  // El mesero vende como la caja (salón o para llevar), sin fiado ni descuento
  const esMesero = role === "MESERO";
  const qc = useQueryClient();
  const turnoActivoDomiQ = useQuery({
    queryKey: ["turno-activo-domi-ventas", role],
    queryFn: () => posApi.getTurnoActivo(),
    enabled: esDomi || esMesero,
    retry: false
  });
  const bloqueado = role === "CAJA" ? !isActivo() : !turnoActivoDomiQ.data;
  // Misma consulta que el layout (comparte caché): nombre para mostrar de quien cobra
  const sesionQ = useQuery({ queryKey: ["auth-me-layout", token], queryFn: () => posApi.me(), enabled: !!token, retry: false });
  const usuarioCobro = sesionQ.data?.nombre || username || "";

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [descuento, setDescuento] = useState(0);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  // Número real del último pedido registrado (el del historial), para el aviso de venta exitosa
  const [ultimoPedido, setUltimoPedido] = useState<string | null>(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState<"SALON" | "LLEVAR">("SALON");
  // ≥ lg: resumen como panel lateral fijo; debajo, barra inferior + hoja con el resumen
  const esEscritorio = useMediaQuery(MEDIA_ESCRITORIO);
  const [verPedido, setVerPedido] = useState(false);

  const successToast = useAvisoTemporal(false, 2200);
  const stockWarn = useAvisoTemporal<string | null>(null, 2000);
  const impresionWarn = useAvisoTemporal<string | null>(null, 8000);
  const validationWarns = useAvisoTemporal<string[]>([], 3200);
  const setValidationWarns = validationWarns.setValor;

  const { cart, setCart, addProduct, removeItem, cambiarObservacion, subtotal, totalItems } = useCarrito({
    bloqueado,
    onSinStock: stockWarn.mostrar
  });
  const datos = useDatosClienteVenta();
  const { clienteNombre, telefono, direccion, valorDomicilio } = datos;

  const productsMetaEnabled = role === "CAJA";
  const catalogQ = useQuery({ queryKey: ["catalogo-hoy"], queryFn: () => posApi.catalogoHoy() });
  const productsQ = useQuery({
    queryKey: ["productos-for-pos", role],
    queryFn: () => posApi.getProductos(),
    enabled: productsMetaEnabled,
    retry: false
  });
  const inventarioQ = useQuery({
    queryKey: ["inventario-ventas"],
    queryFn: () => posApi.getInventarioDiario(),
    retry: false
  });

  const fiadoStore = useFiadoStore();
  const { selectedCliente, salirModoFiado, setSelectedCliente } = fiadoStore;
  const modoFiado = fiadoStore.modoFiado && !esMesero && !esDomi;
  const [eligiendoCliente, setEligiendoCliente] = useState(false);

  const clave = useClaveIdempotencia();
  const comanda = useComandaPrevia(impresionWarn.mostrar);
  // Sin productos se acabó ese pedido (cobrado o vaciado): el siguiente es otro
  const pedidoVacio = cart.length === 0;
  useEffect(() => {
    if (!pedidoVacio) return;
    clave.renovar();
    comanda.reiniciar();
  }, [pedidoVacio]);

  const createSale = useMutation({
    // Nota sobre fechas en BD: Las columnas DATETIME(6) almacenan microsegundos (hasta 6 decimales).
    // Esto explica valores como "2026-05-25 18:06:01.000000". No es un bug, es comportamiento normal de MySQL/MariaDB con precisión alta.
    mutationFn: (payload: unknown) => posApi.crearVenta(payload, clave.actual()),
    onSuccess: (venta) => {
      const wasFiado = modoFiado;
      setUltimoPedido(numeroPedido(venta));
      setCart([]);
      setDescuento(0);
      datos.resetTrasVenta();
      setShowPayModal(false);
      setVerPedido(false);
      setCheckoutMode("SALON");
      successToast.mostrar(true);
      qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      qc.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      qc.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
      qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      qc.invalidateQueries({ queryKey: ["mis-pedidos"] });
      qc.invalidateQueries({ queryKey: ["fiados-clientes-menu"] });
      qc.refetchQueries({ queryKey: ["catalogo-hoy"], type: "active" });
      qc.refetchQueries({ queryKey: ["inventario-ventas"], type: "active" });
      if (wasFiado) {
        salirModoFiado();
      }
      if (role === "CAJA") {
        posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      }
    }
  });

  const products = useMemo(() => {
    const metaMap = new Map((productsQ.data || []).map((p) => [p.id, p]));
    // Los platos sin conteo de porciones (sopas) se venden sin límite: no traen stock
    const invMap = new Map((inventarioQ.data || []).filter((i) => i.contarPorciones !== false).map((i) => [i.productoId, i]));
    const menu = (catalogQ.data?.menuDiario || []).map<ViewProduct>((p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: Number(p.precio),
      agotado: p.agotado,
      categoria: p.categoriaNombre || metaMap.get(p.id)?.categoriaNombre || "Sin categoría",
      stockInicial: invMap.get(p.id)?.stockInicial,
      stockActual: invMap.get(p.id)?.stockActual,
      stockMinimo: invMap.get(p.id)?.stockMinimo
    }));
    const siempre = (catalogQ.data?.siempreDisponibles || []).map<ViewProduct>((p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: Number(p.precio),
      agotado: p.agotado,
      categoria: p.categoriaNombre || metaMap.get(p.id)?.categoriaNombre || "Sin categoría"
    }));
    return [...menu, ...siempre];
  }, [catalogQ.data, productsQ.data, inventarioQ.data]);

  const categories = useMemo(() => {
    const fromProductos = products.map((p) => p.categoria);
    const uniques = Array.from(new Set([...fromProductos])).sort(compararCategorias);
    return ["ALL", ...uniques];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => selectedCategory === "ALL" || p.categoria === selectedCategory)
      .filter((p) => p.nombre.toLowerCase().includes(search.toLowerCase()));
  }, [products, selectedCategory, search]);

  const { rebaja, total } = aplicarDescuento(subtotal, descuento);

  const telefonoLimpio = telefono.trim();
  const direccionLimpia = direccion.trim();
  const valorDomicilioNumero = parseCurrencyInput(valorDomicilio);
  const telefonoValido = !esDomi || /^\d{7,15}$/.test(telefonoLimpio);
  const direccionValida = !esDomi || direccionLimpia.length >= 5;
  const valorDomicilioValido = !esDomi || (valorDomicilio.trim().length > 0 && valorDomicilioNumero >= 0);
  const datosDomicilioValidos = telefonoValido && direccionValida && valorDomicilioValido;

  function showValidationWarns(messages: string[]) {
    if (!messages.length) return;
    validationWarns.mostrar(messages);
  }

  function getCheckoutValidationMessages(forDomi: boolean): string[] {
    const messages: string[] = [];
    if (bloqueado) messages.push("No hay turno activo para operar.");
    if (!cart.length) messages.push("Agrega al menos un producto al pedido.");

    if (forDomi) {
      if (!telefonoLimpio) {
        messages.push("El teléfono es obligatorio.");
      } else if (!telefonoValido) {
        messages.push("El teléfono debe tener entre 7 y 15 dígitos.");
      }

      if (!direccionLimpia) {
        messages.push("La dirección es obligatoria.");
      } else if (!direccionValida) {
        messages.push("La dirección debe tener al menos 5 caracteres.");
      }

      if (!valorDomicilio.trim().length) {
        messages.push("El valor domicilio es obligatorio.");
      } else if (!valorDomicilioValido) {
        messages.push("El valor domicilio debe ser un número válido.");
      }
    }

    return messages;
  }

  function buildSalePayload(transferValue: number, cashValue: number) {
    const esFiadoSinPago = modoFiado && !!selectedCliente && transferValue === 0 && cashValue === 0;
    const formaPago = esFiadoSinPago ? "FIADO" : resolverFormaPago(cashValue, transferValue);

    const payload: Record<string, unknown> = {
      tipoVenta: (esDomi ? "DOMICILIO" : "LOCAL") as "LOCAL" | "DOMICILIO",
      formaPago,
      pagoEfectivo: esFiadoSinPago ? 0 : cashValue,
      pagoTransferencia: esFiadoSinPago ? 0 : transferValue,
      // En fiado el nombre es el del cliente elegido (lo pone el backend)
      clienteNombre: modoFiado ? undefined : clienteNombre.trim() || undefined,
      telefono: esDomi ? telefono.trim() : undefined,
      direccion: esDomi ? direccion.trim() : undefined,
      valorDomicilio: esDomi ? valorDomicilioNumero : undefined,
      paraLlevar: !esDomi && checkoutMode === "LLEVAR",
      descuentoPorcentaje: esDomi ? 0 : descuento,
      detalles: cart.map((i) => ({ productoId: i.id, cantidad: i.cantidad, observacion: i.observacion }))
    };

    if (modoFiado && selectedCliente) {
      payload.fiado = true;
      payload.clienteId = selectedCliente.id;
    }

    return payload;
  }

  /** Lo llama el modal de cobro con el efectivo recibido (incluye vueltos) y la transferencia. */
  function finalizarCobro(efectivo: number, transferencia: number) {
    if (bloqueado || cart.length === 0 || createSale.isPending) return;
    if (modoFiado) {
      if (!selectedCliente) {
        setValidationWarns(["Debes seleccionar un cliente para registrar una venta fiada"]);
        return;
      }
      createSale.mutate(buildSalePayload(transferencia, efectivo), {
        onError: (err) => setValidationWarns([getErrorMessage(err)])
      });
      return;
    }
    // Fuera de fiado no se registra con saldo pendiente
    if (efectivo + transferencia < total) return;
    createSale.mutate(buildSalePayload(transferencia, efectivo));
  }

  async function startCajaCheckout(mode: "SALON" | "LLEVAR") {
    const validationMessages = getCheckoutValidationMessages(false);
    if (validationMessages.length) {
      showValidationWarns(validationMessages);
      return;
    }

    setCheckoutMode(mode);
    await comanda.enviar(cart, clienteNombre, mode === "LLEVAR");
    createSale.reset();
    setShowPayModal(true);
  }

  const showInventarioError = inventarioQ.isError && role === "CAJA";
  const showMetaError = productsMetaEnabled && productsQ.isError;
  const hasError =
    catalogQ.isError || showMetaError || createSale.isError || turnoActivoDomiQ.isError || showInventarioError;
  const pageErrorMessage = hasError
    ? getErrorMessageExcept(
        catalogQ.error ||
          (showMetaError ? productsQ.error : undefined) ||
          createSale.error ||
          turnoActivoDomiQ.error ||
          (showInventarioError ? inventarioQ.error : undefined),
        CAMPOS_VENTA_VISIBLES
      )
    : "";
  const catalogoCargando = catalogQ.isLoading || (productsMetaEnabled && productsQ.isLoading);
  const hasUsableData = products.length > 0 || !!catalogQ.data;
  // Sin catálogo, el error va donde irían los productos (en el celular el resumen está cerrado)
  const errorCatalogo = catalogQ.isError && !catalogQ.data ? pageErrorMessage : null;
  const showInlineError = hasError && !errorCatalogo && !(pageErrorMessage === "Acceso denegado" && hasUsableData);

  async function enviarDomicilio() {
    const validationMessages = getCheckoutValidationMessages(true);
    if (validationMessages.length) {
      showValidationWarns(validationMessages);
      return;
    }
    await createSale.mutateAsync(buildSalePayload(0, total));
  }

  function abrirCobroFiado() {
    if (cart.length === 0) {
      setValidationWarns(["Agrega al menos un producto al pedido"]);
      return;
    }
    if (!selectedCliente) {
      setEligiendoCliente(true);
      return;
    }
    createSale.reset();
    setShowPayModal(true);
  }

  const resumen = (
    <ResumenPedido
      totalItems={totalItems}
      subtotal={subtotal}
      total={total}
      onCerrar={esEscritorio ? undefined : () => setVerPedido(false)}
      extras={
        !esMesero && !esDomi ? (
          <button className="btn-ghost min-h-11 w-full" onClick={() => setShowDiscountModal(true)} disabled={bloqueado}>
            Descuento: {descuento}%
          </button>
        ) : null
      }
      acciones={
        <AccionesCobro
          esDomi={esDomi}
          esMesero={esMesero}
          modoFiado={modoFiado}
          guardando={createSale.isPending}
          enviandoCocina={comanda.enviando}
          checkoutMode={checkoutMode}
          onEnviarDomicilio={enviarDomicilio}
          onRegistrarFiado={abrirCobroFiado}
          onCobrar={startCajaCheckout}
        />
      }
      error={showInlineError && !showPayModal ? <ErrorState message={pageErrorMessage} /> : null}
    >
      {modoFiado ? (
        <ClienteFiado cliente={selectedCliente} onElegir={() => setEligiendoCliente(true)} onSalir={salirModoFiado} />
      ) : (
        <DatosClienteVenta datos={datos} esDomi={esDomi} valorDomicilioValido={valorDomicilioValido} error={createSale.error} />
      )}
      <CarritoLista cart={cart} onRemove={removeItem} onObservacionChange={cambiarObservacion} />
    </ResumenPedido>
  );

  return (
    // Escritorio: categorías arriba, productos con scroll propio y resumen fijo a la derecha (alto completo)
    <div className="grid gap-3 pb-28 lg:h-[calc(100dvh-var(--header-h,8rem)-3rem)] lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-4 lg:pb-0 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-h-0 min-w-0 flex-col gap-3">
        {bloqueado && (
          <div className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 text-sm text-pos-warning">
            Ventas bloqueadas: no hay turno abierto de caja para operar.
          </div>
        )}
        <CategoriasChips categories={categories} selectedCategory={selectedCategory} onSelect={setSelectedCategory} />
        <ProductGrid
          search={search}
          onSearchChange={setSearch}
          selectedCategory={selectedCategory}
          catalogoCargando={catalogoCargando}
          catalogoError={errorCatalogo}
          onReintentar={() => catalogQ.refetch()}
          filteredProducts={filteredProducts}
          cart={cart}
          bloqueado={bloqueado}
          onAdd={addProduct}
        />
      </div>

      {esEscritorio ? (
        <aside className="card flex min-h-0 flex-col overflow-hidden p-0" aria-labelledby="titulo-resumen-pedido">
          {resumen}
        </aside>
      ) : (
        <BarraPedidoMovil
          totalItems={totalItems}
          total={total}
          abierto={verPedido}
          onAbrir={() => setVerPedido(true)}
          onCerrar={() => setVerPedido(false)}
          onCobrar={!esDomi && !modoFiado && cart.length > 0 ? () => startCajaCheckout("SALON") : undefined}
          modalEncima={showDiscountModal || showPayModal || eligiendoCliente}
          cobrando={comanda.enviando || createSale.isPending}
        >
          {resumen}
        </BarraPedidoMovil>
      )}

      {eligiendoCliente && (
        <ModalElegirCliente
          busquedaInicial={selectedCliente ? "" : clienteNombre}
          onElegir={(cliente) => {
            setSelectedCliente(cliente);
            setEligiendoCliente(false);
          }}
          onClose={() => setEligiendoCliente(false)}
        />
      )}

      {showDiscountModal && (
        <ModalDescuento
          descuento={descuento}
          subtotal={subtotal}
          onAplicar={(porcentaje) => {
            setDescuento(porcentaje);
            setShowDiscountModal(false);
          }}
          onClose={() => setShowDiscountModal(false)}
        />
      )}

      <AvisosVenta
        showSuccessToast={successToast.valor}
        numeroPedido={ultimoPedido}
        setShowSuccessToast={successToast.setValor}
        impresionWarn={impresionWarn.valor}
        setImpresionWarn={impresionWarn.setValor}
        stockWarn={stockWarn.valor}
        setStockWarn={stockWarn.setValor}
        validationWarns={validationWarns.valor}
        setValidationWarns={setValidationWarns}
      />

      {showPayModal && (
        <ModalCobro
          titulo={modoFiado ? "Fiar pedido" : undefined}
          total={total}
          cart={cart}
          descuentoValor={rebaja}
          usuario={usuarioCobro}
          modoFiado={modoFiado}
          selectedCliente={selectedCliente}
          esDomi={esDomi}
          datosDomicilioValidos={datosDomicilioValidos}
          guardando={createSale.isPending}
          error={createSale.isError ? createSale.error : null}
          onClose={() => setShowPayModal(false)}
          onFinalizar={finalizarCobro}
        />
      )}
    </div>
  );
}
