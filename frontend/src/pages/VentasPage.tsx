import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { getErrorMessage, getErrorMessageExcept, money, numeroPedido, parseCurrencyInput } from "../shared/utils";
import { ErrorState } from "../shared/EstadosVista";
import { aplicarTeclaMonto } from "../shared/TecladoMonto";
import { useAuthStore } from "../shared/store/authStore";
import { useTurnoStore } from "../shared/store/turnoStore";
import { useFiadoStore } from "../shared/store/fiadoStore";
import { AvisosVenta } from "./ventas/AvisosVenta";
import { CarritoLista } from "./ventas/CarritoLista";
import { CategoriasSidebar } from "./ventas/CategoriasSidebar";
import { DatosClienteVenta } from "./ventas/DatosClienteVenta";
import { ModalCobro } from "./ventas/ModalCobro";
import { ModalDescuento } from "./ventas/ModalDescuento";
import { ModoFiadoPanel } from "./ventas/ModoFiadoPanel";
import { ProductGrid } from "./ventas/ProductGrid";
import type { CampoPago, ViewProduct } from "./ventas/tipos";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";
import { useCarrito } from "./ventas/useCarrito";
import { useDatosClienteVenta } from "./ventas/useDatosClienteVenta";

const CAMPOS_VENTA_VISIBLES = ["clienteNombre", "telefono", "direccion", "valorDomicilio"];

export function VentasPage() {
  const { role } = useAuthStore();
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

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [descuento, setDescuento] = useState(0);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [descuentoInput, setDescuentoInput] = useState("0");
  // Número real del último pedido registrado (el del historial), para el aviso de venta exitosa
  const [ultimoPedido, setUltimoPedido] = useState<string | null>(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [transferAmount, setTransferAmount] = useState("0");
  const [cashAmount, setCashAmount] = useState("0");
  const [activeCalcField, setActiveCalcField] = useState<CampoPago>("EFECTIVO");
  const [checkoutMode, setCheckoutMode] = useState<"SALON" | "LLEVAR">("SALON");

  const successToast = useAvisoTemporal(false, 2200);
  const stockWarn = useAvisoTemporal<string | null>(null, 2000);
  const validationWarns = useAvisoTemporal<string[]>([], 3200);
  const setValidationWarns = validationWarns.setValor;

  const { cart, setCart, addProduct, removeItem, cambiarObservacion, subtotal, totalItems, totalPieces } = useCarrito({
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
  const modoFiado = fiadoStore.modoFiado && !esMesero;

  const createSale = useMutation({
    // Nota sobre fechas en BD: Las columnas DATETIME(6) almacenan microsegundos (hasta 6 decimales).
    // Esto explica valores como "2026-05-25 18:06:01.000000". No es un bug, es comportamiento normal de MySQL/MariaDB con precisión alta.
    mutationFn: (payload: unknown) => posApi.crearVenta(payload),
    onSuccess: (venta) => {
      const wasFiado = modoFiado;
      setUltimoPedido(numeroPedido(venta));
      setCart([]);
      setDescuento(0);
      setDescuentoInput("0");
      datos.resetTrasVenta();
      setShowPayModal(false);
      setTransferAmount("0");
      setCashAmount("0");
      setCheckoutMode("SALON");
      successToast.mostrar(true);
      qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      qc.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      qc.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
      qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      qc.invalidateQueries({ queryKey: ["mis-pedidos"] });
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

  const printKitchenPreviewM = useMutation({
    mutationFn: (payload: {
      clienteNombre?: string;
      paraLlevar?: boolean;
      detalles: Array<{ productoId: number; cantidad: number; observacion?: string }>;
    }) => posApi.imprimirCocinaPreview(payload)
  });

  const products = useMemo(() => {
    const metaMap = new Map((productsQ.data || []).map((p) => [p.id, p]));
    const invMap = new Map((inventarioQ.data || []).map((i) => [i.productoId, i]));
    const menu = (catalogQ.data?.menuDiario || []).map<ViewProduct>((p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: Number(p.precio),
      agotado: p.agotado,
      categoria: p.categoriaNombre || metaMap.get(p.id)?.categoriaNombre || "Sin categoria",
      stockInicial: invMap.get(p.id)?.stockInicial,
      stockActual: invMap.get(p.id)?.stockActual,
      stockMinimo: invMap.get(p.id)?.stockMinimo
    }));
    const siempre = (catalogQ.data?.siempreDisponibles || []).map<ViewProduct>((p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: Number(p.precio),
      agotado: p.agotado,
      categoria: p.categoriaNombre || metaMap.get(p.id)?.categoriaNombre || "Sin categoria"
    }));
    return [...menu, ...siempre];
  }, [catalogQ.data, productsQ.data, inventarioQ.data]);

  const categories = useMemo(() => {
    const fromProductos = products.map((p) => p.categoria);
    const uniques = Array.from(new Set([...fromProductos])).sort();
    return ["ALL", ...uniques];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => selectedCategory === "ALL" || p.categoria === selectedCategory)
      .filter((p) => p.nombre.toLowerCase().includes(search.toLowerCase()));
  }, [products, selectedCategory, search]);

  const total = subtotal - subtotal * (descuento / 100);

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
        messages.push("El telefono es obligatorio.");
      } else if (!telefonoValido) {
        messages.push("El telefono debe tener entre 7 y 15 digitos.");
      }

      if (!direccionLimpia) {
        messages.push("La direccion es obligatoria.");
      } else if (!direccionValida) {
        messages.push("La direccion debe tener al menos 5 caracteres.");
      }

      if (!valorDomicilio.trim().length) {
        messages.push("El valor domicilio es obligatorio.");
      } else if (!valorDomicilioValido) {
        messages.push("El valor domicilio debe ser un numero valido.");
      }
    }

    return messages;
  }

  const transfer = parseCurrencyInput(transferAmount);
  const cash = parseCurrencyInput(cashAmount);
  const paid = transfer + cash;
  const remaining = Math.max(0, total - paid);
  const change = Math.max(0, paid - total);

  function resolveFormaPagoFrom(transferValue: number, cashValue: number): "EFECTIVO" | "TRANSFERENCIA" | "FIADO" {
    if (transferValue > 0 && cashValue === 0) return "TRANSFERENCIA";
    if (cashValue > 0 && transferValue === 0) return "EFECTIVO";
    return cashValue >= transferValue ? "EFECTIVO" : "TRANSFERENCIA";
  }

  function buildSalePayload(transferValue: number, cashValue: number) {
    const esFiadoSinPago = modoFiado && !!selectedCliente && transferValue === 0 && cashValue === 0;
    const formaPago = esFiadoSinPago ? "FIADO" : resolveFormaPagoFrom(transferValue, cashValue);

    const payload: Record<string, unknown> = {
      tipoVenta: (esDomi ? "DOMICILIO" : "LOCAL") as "LOCAL" | "DOMICILIO",
      formaPago,
      pagoEfectivo: esFiadoSinPago ? 0 : cashValue,
      pagoTransferencia: esFiadoSinPago ? 0 : transferValue,
      clienteNombre: clienteNombre.trim() ? clienteNombre.trim() : undefined,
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

  function pushCalcValue(token: string) {
    if (activeCalcField === "TRANSFERENCIA") {
      setTransferAmount((prev) => aplicarTeclaMonto(prev, token));
    } else {
      setCashAmount((prev) => aplicarTeclaMonto(prev, token));
    }
  }

  async function setExactPayment() {
    const remainingNow = Math.max(0, total - (parseCurrencyInput(transferAmount) + parseCurrencyInput(cashAmount)));
    const transferNow = parseCurrencyInput(transferAmount);
    const cashNow = parseCurrencyInput(cashAmount);
    if (bloqueado || cart.length === 0 || createSale.isPending) return;

    let transferFinal = transferNow;
    let cashFinal = cashNow;

    if (remainingNow > 0) {
      if (activeCalcField === "TRANSFERENCIA") {
        transferFinal = transferNow + remainingNow;
        setTransferAmount(String(transferFinal));
      } else {
        cashFinal = cashNow + remainingNow;
        setCashAmount(String(cashFinal));
      }
    }

    await createSale.mutateAsync(buildSalePayload(transferFinal, cashFinal));
  }

  async function registerSale() {
    if (bloqueado || cart.length === 0) return;

    if (modoFiado) {
      if (!selectedCliente) {
        setValidationWarns(["Debes seleccionar un cliente para registrar una venta fiada"]);
        return;
      }
      try {
        await createSale.mutateAsync(buildSalePayload(transfer, cash));
      } catch (err: any) {
        setValidationWarns([getErrorMessage(err)]);
      }
      return;
    }

    if (remaining > 0) return;
    await createSale.mutateAsync(buildSalePayload(transfer, cash));
  }

  async function startCajaCheckout(mode: "SALON" | "LLEVAR") {
    const validationMessages = getCheckoutValidationMessages(false);
    if (validationMessages.length) {
      showValidationWarns(validationMessages);
      return;
    }

    setCheckoutMode(mode);
    await printKitchenPreviewM.mutateAsync({
      clienteNombre: clienteNombre.trim() ? clienteNombre.trim() : undefined,
      paraLlevar: mode === "LLEVAR",
      detalles: cart.map((i) => ({ productoId: i.id, cantidad: i.cantidad, observacion: i.observacion }))
    });
    setShowPayModal(true);
    setActiveCalcField("EFECTIVO");
  }

  const showInventarioError = inventarioQ.isError && role === "CAJA";
  const showMetaError = productsMetaEnabled && productsQ.isError;
  const hasError =
    catalogQ.isError || showMetaError || createSale.isError || printKitchenPreviewM.isError || turnoActivoDomiQ.isError || showInventarioError;
  const pageErrorMessage = hasError
    ? getErrorMessageExcept(
        catalogQ.error ||
          (showMetaError ? productsQ.error : undefined) ||
          createSale.error ||
          printKitchenPreviewM.error ||
          turnoActivoDomiQ.error ||
          (showInventarioError ? inventarioQ.error : undefined),
        CAMPOS_VENTA_VISIBLES
      )
    : "";
  const catalogoCargando = catalogQ.isLoading || (productsMetaEnabled && productsQ.isLoading);
  const hasUsableData = products.length > 0 || !!catalogQ.data;
  const showInlineError = hasError && !(pageErrorMessage === "Acceso denegado" && hasUsableData);

  return (
    <div className="grid gap-4 xl:grid-cols-[130px_1fr_390px]">
      {bloqueado && (
        <div className="xl:col-span-3 rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 text-sm text-pos-warning">
          Ventas bloqueadas: no hay turno ACTIVO de caja para operar.
        </div>
      )}

      <CategoriasSidebar categories={categories} selectedCategory={selectedCategory} onSelect={setSelectedCategory} />

      <ProductGrid
        search={search}
        onSearchChange={setSearch}
        selectedCategory={selectedCategory}
        catalogoCargando={catalogoCargando}
        catalogoError={catalogQ.isError}
        filteredProducts={filteredProducts}
        cart={cart}
        bloqueado={bloqueado}
        onAdd={addProduct}
      />

      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Resumen del Pedido</h3>
        </div>

        <DatosClienteVenta datos={datos} esDomi={esDomi} valorDomicilioValido={valorDomicilioValido} error={createSale.error} />

        <CarritoLista cart={cart} onRemove={removeItem} onObservacionChange={cambiarObservacion} />

        <div className="mt-3 border-t border-pos-border pt-3">
          {!esMesero && (
            <button className="btn-ghost w-full" onClick={() => setShowDiscountModal(true)} disabled={bloqueado || esDomi}>
              Descuento: {descuento}%
            </button>
          )}
          <div className="mt-2 text-sm text-pos-muted">
            <p>Items: {totalItems}</p>
            <p>Piezas: {totalPieces}</p>
            <p>Subtotal: {money.format(subtotal)}</p>
          </div>
          <p className="mt-2 text-3xl font-bold">{money.format(total)}</p>
        </div>

        <div className="mt-4 grid gap-2">
          {modoFiado && (
            <ModoFiadoPanel
              selectedCliente={selectedCliente}
              setSelectedCliente={setSelectedCliente}
              salirModoFiado={salirModoFiado}
            />
          )}
          {esDomi ? (
            <button
              className="btn-primary"
              disabled={createSale.isPending || printKitchenPreviewM.isPending}
              onClick={async () => {
                const validationMessages = getCheckoutValidationMessages(true);
                if (validationMessages.length) {
                  showValidationWarns(validationMessages);
                  return;
                }
                await createSale.mutateAsync(buildSalePayload(0, total));
              }}
            >
              {createSale.isPending ? "Guardando…" : "Enviar pedido"}
            </button>
          ) : modoFiado ? (
            <button
              className="btn-primary"
              disabled={createSale.isPending || !selectedCliente}
              onClick={async () => {
                if (!selectedCliente) {
                  setValidationWarns(["Debes seleccionar un cliente para registrar una venta fiada"]);
                  return;
                }
                if (cart.length === 0) {
                  setValidationWarns(["Agrega al menos un producto al pedido"]);
                  return;
                }
                setShowPayModal(true);
                setActiveCalcField("EFECTIVO");
              }}
              title={!selectedCliente ? "Selecciona un cliente para continuar" : ""}
            >
              REGISTRAR FIADO
            </button>
          ) : (
            <>
              <button
                className="btn-primary"
                disabled={createSale.isPending || printKitchenPreviewM.isPending}
                onClick={() => startCajaCheckout("SALON")}
              >
                {printKitchenPreviewM.isPending && checkoutMode === "SALON" ? "Enviando a cocina…" : "COBRAR"}
              </button>
              <button
                className="btn-soft border border-pos-accent/50 bg-pos-accentSoft text-pos-forest hover:opacity-80"
                disabled={createSale.isPending || printKitchenPreviewM.isPending}
                onClick={() => startCajaCheckout("LLEVAR")}
              >
                {printKitchenPreviewM.isPending && checkoutMode === "LLEVAR" ? "Enviando a cocina…" : "COBRAR PARA LLEVAR"}
              </button>
            </>
          )}
          {esDomi && (
            <p className="text-xs text-pos-muted">
              Para domicilio debes completar telefono, direccion y valor de domicilio.
            </p>
          )}
          {esMesero && (
            <p className="text-xs text-pos-muted">
              La caja debe confirmar el efectivo que entregues y las transferencias recibidas.
            </p>
          )}
        </div>

        {showInlineError && !showPayModal && <ErrorState className="mt-3" message={pageErrorMessage} />}
      </section>

      {showDiscountModal && (
        <ModalDescuento
          descuento={descuento}
          setDescuento={setDescuento}
          descuentoInput={descuentoInput}
          setDescuentoInput={setDescuentoInput}
          onClose={() => setShowDiscountModal(false)}
        />
      )}

      <AvisosVenta
        showSuccessToast={successToast.valor}
        numeroPedido={ultimoPedido}
        setShowSuccessToast={successToast.setValor}
        stockWarn={stockWarn.valor}
        setStockWarn={stockWarn.setValor}
        validationWarns={validationWarns.valor}
        setValidationWarns={setValidationWarns}
      />

      {showPayModal && (
        <ModalCobro
          modoFiado={modoFiado}
          selectedCliente={selectedCliente}
          esDomi={esDomi}
          datosDomicilioValidos={datosDomicilioValidos}
          total={total}
          paid={paid}
          remaining={remaining}
          change={change}
          activeCalcField={activeCalcField}
          setActiveCalcField={setActiveCalcField}
          transferAmount={transferAmount}
          setTransferAmount={setTransferAmount}
          cashAmount={cashAmount}
          setCashAmount={setCashAmount}
          pushCalcValue={pushCalcValue}
          setExactPayment={setExactPayment}
          registerSale={registerSale}
          onClose={() => setShowPayModal(false)}
          guardando={createSale.isPending}
          huboError={createSale.isError}
          error={createSale.error}
        />
      )}
    </div>
  );
}
