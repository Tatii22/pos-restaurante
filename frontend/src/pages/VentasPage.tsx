import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { useClienteAutocomplete } from "../shared/ClienteSearch";
import { formatCurrencyInput, getErrorMessage, getErrorMessageExcept, getFieldError, money, normalizeCurrencyInput, parseCurrencyInput } from "../shared/utils";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";

const CAMPOS_VENTA_VISIBLES = ["clienteNombre", "telefono", "direccion", "valorDomicilio"];
import { useAuthStore } from "../shared/store/authStore";
import { useTurnoStore } from "../shared/store/turnoStore";
import { useFiadoStore } from "../shared/store/fiadoStore";
import { CakeSlice, Coffee, CupSoda, HandCoins, LayoutGrid, Search, ShoppingCart, Trash2, UtensilsCrossed, X } from "lucide-react";
import type { Cliente, ClienteSearch as ClienteSearchType } from "../types";

type CartItem = { id: number; nombre: string; precio: number; cantidad: number; observacion: string };

type ViewProduct = {
  id: number;
  nombre: string;
  precio: number;
  agotado: boolean;
  categoria: string;
  stockInicial?: number;
  stockActual?: number;
  stockMinimo?: number;
};

function ForkKnifeIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} fill="currentColor" className={className} viewBox="0 0 16 16">
      <path d="M13 .5c0-.276-.226-.506-.498-.465-1.703.257-2.94 2.012-3 8.462a.5.5 0 0 0 .498.5c.56.01 1 .13 1 1.003v5.5a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5zM4.25 0a.25.25 0 0 1 .25.25v5.122a.128.128 0 0 0 .256.006l.233-5.14A.25.25 0 0 1 5.24 0h.522a.25.25 0 0 1 .25.238l.233 5.14a.128.128 0 0 0 .256-.006V.25A.25.25 0 0 1 6.75 0h.29a.5.5 0 0 1 .498.458l.423 5.07a1.69 1.69 0 0 1-1.059 1.711l-.053.022a.92.92 0 0 0-.58.884L6.47 15a.971.971 0 1 1-1.942 0l.202-6.855a.92.92 0 0 0-.58-.884l-.053-.022a1.69 1.69 0 0 1-1.059-1.712L3.462.458A.5.5 0 0 1 3.96 0z" />
    </svg>
  );
}

function PatchPlusIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} fill="currentColor" className={className} viewBox="0 0 16 16">
      <path
        fillRule="evenodd"
        d="M8 5.5a.5.5 0 0 1 .5.5v1.5H10a.5.5 0 0 1 0 1H8.5V10a.5.5 0 0 1-1 0V8.5H6a.5.5 0 0 1 0-1h1.5V6a.5.5 0 0 1 .5-.5"
      />
      <path d="m10.273 2.513-.921-.944.715-.698.622.637.89-.011a2.89 2.89 0 0 1 2.924 2.924l-.01.89.636.622a2.89 2.89 0 0 1 0 4.134l-.637.622.011.89a2.89 2.89 0 0 1-2.924 2.924l-.89-.01-.622.636a2.89 2.89 0 0 1-4.134 0l-.622-.637-.89.011a2.89 2.89 0 0 1-2.924-2.924l.01-.89-.636-.622a2.89 2.89 0 0 1 0-4.134l.637-.622-.011-.89a2.89 2.89 0 0 1 2.924-2.924l.89.01.622-.636a2.89 2.89 0 0 1 4.134 0l-.715.698a1.89 1.89 0 0 0-2.704 0l-.92.944-1.32-.016a1.89 1.89 0 0 0-1.911 1.912l.016 1.318-.944.921a1.89 1.89 0 0 0 0 2.704l.944.92-.016 1.32a1.89 1.89 0 0 0 1.912 1.911l1.318-.016.921.944a1.89 1.89 0 0 0 2.704 0l.92-.944 1.32.016a1.89 1.89 0 0 0 1.911-1.912l-.016-1.318.944-.921a1.89 1.89 0 0 0 0-2.704l-.944-.92.016-1.32a1.89 1.89 0 0 0-1.912-1.911z" />
    </svg>
  );
}

function categoryIcon(name: string) {
  const key = name.toLowerCase();
  if (key.includes("coffee") || key.includes("cafe")) return <Coffee size={18} />;
  if (key.includes("beverage") || key.includes("bebida")) return <CupSoda size={18} />;
  if (key.includes("food") || key.includes("plato") || key.includes("almuerzo") || key.includes("comida")) return <ForkKnifeIcon />;
  if (key.includes("adicional") || key.includes("extra")) return <PatchPlusIcon />;
  if (key.includes("appetizer") || key.includes("entrada")) return <PatchPlusIcon />;
  if (key.includes("baker") || key.includes("pan") || key.includes("bakery")) return <CakeSlice size={18} />;
  return <LayoutGrid size={18} />;
}

function productAccent(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("cafe") || n.includes("coffee")) return "from-pos-warningSoft to-pos-card";
  if (n.includes("pizza") || n.includes("burger") || n.includes("hamb")) return "from-pos-dangerSoft to-pos-warningSoft";
  if (n.includes("jugo") || n.includes("soda") || n.includes("gaseosa")) return "from-pos-infoSoft to-pos-card";
  return "from-pos-bg to-pos-card";
}

function categoryCardIcon(name: string): JSX.Element {
  const key = name.toLowerCase();
  if (key.includes("coffee") || key.includes("cafe")) return <Coffee size={34} />;
  if (key.includes("beverage") || key.includes("bebida")) return <CupSoda size={34} />;
  if (key.includes("food") || key.includes("plato") || key.includes("almuerzo") || key.includes("comida")) return <ForkKnifeIcon size={34} className="leading-none" />;
  if (key.includes("adicional") || key.includes("extra")) return <PatchPlusIcon size={34} className="leading-none" />;
  if (key.includes("appetizer") || key.includes("entrada")) return <PatchPlusIcon size={34} className="leading-none" />;
  if (key.includes("baker") || key.includes("pan") || key.includes("bakery")) return <CakeSlice size={34} />;
  return <ForkKnifeIcon size={34} className="leading-none" />;
}

// ─────────────────────────────────────────────────────────────────────────────
// FiadoClienteSelector
// Componente inline para el bloque de modo fiado en VentasPage.
// Dos modos en una misma UI:
//   1. Buscar cliente existente (input búsqueda + dropdown)
//   2. Crear nuevo directamente con inputs nombre + teléfono
// El modo 2 siempre es visible como fallback sin tener que buscar primero.
// ─────────────────────────────────────────────────────────────────────────────
function FiadoClienteSelector({
  onSelect,
}: {
  onSelect: (cliente: Cliente) => void;
}) {
  const [tab, setTab] = useState<"buscar" | "nuevo">("buscar");

  // ── Tab "buscar" ──
  const [q, setQ] = useState("");
  const { results, loading } = useClienteAutocomplete(q);
  const [showDrop, setShowDrop] = useState(false);

  // ── Tab "nuevo" ──
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [error, setError] = useState<string | null>(null);

  const crearM = useMutation({
    mutationFn: () =>
      posApi.crearCliente({
        nombre: nombre.trim(),
        telefono: telefono.replace(/\D/g, ""),
      }),
    onSuccess: (data) => {
      onSelect(data);
    },
    onError: (err: unknown) => {
      const msg = getErrorMessageExcept(err, ["nombre", "telefono"]);
      setError(msg.toLowerCase().includes("duplicate") ? "Ya existe un cliente con ese teléfono" : msg);
    },
  });

  function handleCrear() {
    setError(null);
    const tel = telefono.replace(/\D/g, "");
    if (!nombre.trim()) { setError("El nombre es obligatorio"); return; }
    if (tel.length < 7 || tel.length > 15) { setError("El teléfono debe tener entre 7 y 15 dígitos"); return; }
    crearM.mutate();
  }

  function seleccionar(c: ClienteSearchType) {
    onSelect({
      id: c.id, nombre: c.nombre, telefono: c.telefono,
      activo: true, deudaTotal: c.deudaActual ?? 0, ventasPendientes: 0,
      direccionPredeterminada: c.direccionPredeterminada ?? undefined,
    });
  }

  return (
    <div className="space-y-2">
      {/* Tabs */}
      <div className="flex rounded-lg border border-pos-warning/30 overflow-hidden text-xs">
        <button
          className={`flex-1 py-1.5 font-medium transition-colors ${
            tab === "buscar" ? "bg-pos-warning text-white" : "bg-pos-card text-pos-warning hover:bg-pos-warningSoft"
          }`}
          onClick={() => setTab("buscar")}
        >
          Buscar cliente
        </button>
        <button
          className={`flex-1 py-1.5 font-medium transition-colors ${
            tab === "nuevo" ? "bg-pos-warning text-white" : "bg-pos-card text-pos-warning hover:bg-pos-warningSoft"
          }`}
          onClick={() => setTab("nuevo")}
        >
          Nuevo cliente
        </button>
      </div>

      {tab === "buscar" && (
        <div className="relative">
          <input
            className="input w-full"
            placeholder="Nombre o teléfono..."
            value={q}
            onChange={(e) => { setQ(e.target.value); setShowDrop(true); }}
            onFocus={() => q && setShowDrop(true)}
          />
          {loading && (
            <span className="absolute right-3 top-2.5 inline-block h-4 w-4 animate-spin rounded-full border-2 border-pos-border border-t-pos-warning" />
          )}
          {showDrop && results.length > 0 && (
            <div className="absolute z-20 mt-1 w-full rounded-lg border border-pos-border bg-pos-card shadow-lg max-h-52 overflow-auto">
              {results.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); seleccionar(c); setShowDrop(false); setQ(""); }}
                  className="w-full px-3 py-2 text-left hover:bg-pos-warningSoft text-sm"
                >
                  <p className="font-semibold">{c.nombre}</p>
                  <div className="flex justify-between text-xs text-pos-muted">
                    <span>{c.telefono}</span>
                    {c.tieneDeuda && (
                      <span className="font-medium text-pos-danger">Debe {money.format(c.deudaActual)}</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
          {showDrop && !loading && results.length === 0 && q.trim() && (
            <div className="absolute z-20 mt-1 w-full rounded-lg border border-pos-border bg-pos-card p-3 shadow-lg text-sm text-pos-muted">
              Sin resultados.
              <button
                type="button"
                className="ml-2 text-pos-warning underline text-xs"
                onMouseDown={(e) => { e.preventDefault(); setTab("nuevo"); setShowDrop(false); }}
              >
                Crear nuevo
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "nuevo" && (
        <div className="space-y-2">
          <label className="label text-xs">
            Nombre *
            <input
              className="input mt-0.5 w-full"
              value={nombre}
              onChange={(e) => setNombre(e.target.value.slice(0, 100))}
              placeholder="Ej: Juan Pérez"
              autoFocus
              maxLength={100}
              aria-describedby="fiado-nuevo-nombre-error"
            />
            <FieldError id="fiado-nuevo-nombre-error" message={getFieldError(crearM.error, "nombre")} />
          </label>
          <label className="label text-xs">
            Teléfono *
            <input
              className="input mt-0.5 w-full"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value.replace(/\D/g, "").slice(0, 15))}
              placeholder="Ej: 3001234567"
              inputMode="numeric"
              maxLength={15}
              aria-describedby="fiado-nuevo-telefono-error"
            />
            <FieldError id="fiado-nuevo-telefono-error" message={getFieldError(crearM.error, "telefono")} />
          </label>
          {error && <ErrorState message={error} className="text-xs" />}
          <button
            className="btn-primary w-full text-sm"
            disabled={!nombre.trim() || telefono.replace(/\D/g, "").length < 7 || crearM.isPending}
            onClick={handleCrear}
          >
            {crearM.isPending ? "Guardando…" : "Crear y seleccionar"}
          </button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
export function VentasPage() {
  const { role } = useAuthStore();
  const { isActivo, setTurno } = useTurnoStore();
  const esDomi = role === "DOMI";
  const qc = useQueryClient();
  const turnoActivoDomiQ = useQuery({
    queryKey: ["turno-activo-domi-ventas", role],
    queryFn: () => posApi.getTurnoActivo(),
    enabled: esDomi,
    retry: false
  });
  const bloqueado = role === "CAJA" ? !isActivo() : !turnoActivoDomiQ.data;

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [descuento, setDescuento] = useState(0);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [descuentoInput, setDescuentoInput] = useState("0");
  const [clienteNombre, setClienteNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccion, setDireccion] = useState("");
  const [valorDomicilio, setValorDomicilio] = useState("0");
  const [orderCode, setOrderCode] = useState(() => String(Math.floor(Math.random() * 9000) + 1000));
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [stockWarn, setStockWarn] = useState<string | null>(null);
  const [validationWarns, setValidationWarns] = useState<string[]>([]);
  const [showPayModal, setShowPayModal] = useState(false);
  const [transferAmount, setTransferAmount] = useState("0");
  const [cashAmount, setCashAmount] = useState("0");
  const [activeCalcField, setActiveCalcField] = useState<"TRANSFERENCIA" | "EFECTIVO">("EFECTIVO");
  const [checkoutMode, setCheckoutMode] = useState<"SALON" | "LLEVAR">("SALON");
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [nombreEditadoManual, setNombreEditadoManual] = useState(false);
  const [direccionEditadaManual, setDireccionEditadaManual] = useState(false);
  const [clienteResuelto, setClienteResuelto] = useState(false); // true cuando se autocompletó un cliente por teléfono o selección de nombre

  const mountedRef = useRef(true);
  const successToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stockWarnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validationWarnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (successToastTimerRef.current) clearTimeout(successToastTimerRef.current);
      if (stockWarnTimerRef.current) clearTimeout(stockWarnTimerRef.current);
      if (validationWarnTimerRef.current) clearTimeout(validationWarnTimerRef.current);
    };
  }, []);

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

  const { modoFiado, selectedCliente, salirModoFiado, setSelectedCliente } = useFiadoStore();

  const createSale = useMutation({
    // Nota sobre fechas en BD: Las columnas DATETIME(6) almacenan microsegundos (hasta 6 decimales).
    // Esto explica valores como "2026-05-25 18:06:01.000000". No es un bug, es comportamiento normal de MySQL/MariaDB con precisión alta.
    mutationFn: (payload: unknown) => posApi.crearVenta(payload),
    onSuccess: () => {
      const wasFiado = modoFiado;
      setCart([]);
      setDescuento(0);
      setDescuentoInput("0");
      setClienteNombre("");
      setTelefono("");
      setDireccion("");
      setNombreEditadoManual(false);
      setDireccionEditadaManual(false);
      setClienteResuelto(false);
      setValorDomicilio("0");
      setOrderCode(String(Math.floor(Math.random() * 9000) + 1000));
      setShowPayModal(false);
      setTransferAmount("0");
      setCashAmount("0");
      setCheckoutMode("SALON");
      if (successToastTimerRef.current) clearTimeout(successToastTimerRef.current);
      setShowSuccessToast(true);
      successToastTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setShowSuccessToast(false);
      }, 2200);
      qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      qc.invalidateQueries({ queryKey: ["inventario-arranque-caja"] });
      qc.invalidateQueries({ queryKey: ["catalogo-alertas-caja"] });
      qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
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

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.precio * item.cantidad, 0), [cart]);
  const total = subtotal - subtotal * (descuento / 100);
  const totalItems = cart.length;
  const totalPieces = cart.reduce((sum, item) => sum + item.cantidad, 0);

  function cleanText(value: string, maxLen: number): string {
    return value.slice(0, maxLen);
  }

  function cleanDigits(value: string, maxLen = 10): string {
    return value.replace(/[^\d]/g, "").slice(0, maxLen);
  }

  function addProduct(product: ViewProduct) {
    if (bloqueado || product.agotado) return;
    setCart((prev) => {
      const existing = prev.find((x) => x.id === product.id);
      const maxStock = typeof product.stockActual === "number" ? product.stockActual : Number.MAX_SAFE_INTEGER;
      const currentQty = existing?.cantidad ?? 0;
      if (maxStock <= 0 || currentQty >= maxStock) {
        if (stockWarnTimerRef.current) clearTimeout(stockWarnTimerRef.current);
        setStockWarn(`No hay mas stock para ${product.nombre}`);
        stockWarnTimerRef.current = setTimeout(() => {
          if (mountedRef.current) setStockWarn(null);
        }, 2000);
        return prev;
      }
      if (!existing) {
        return [...prev, { id: product.id, nombre: product.nombre, precio: product.precio, cantidad: 1, observacion: "" }];
      }
      return prev.map((x) => (x.id === product.id ? { ...x, cantidad: x.cantidad + 1 } : x));
    });
  }

  function removeItem(itemId: number) {
    setCart((prev) => prev.filter((x) => x.id !== itemId));
  }

  function handleCurrencyChange(
    value: string,
    setValue: (next: string) => void
  ) {
    const result = normalizeCurrencyInput(value, { maxDigits: 9, allowZero: true });
    if (result.value !== null) {
      setValue(result.value || "0");
    }
  }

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

  const telefonoLimpio = telefono.trim();
  const direccionLimpia = direccion.trim();
  const valorDomicilioNumero = parseCurrencyInput(valorDomicilio);
  const telefonoValido = !esDomi || /^\d{7,15}$/.test(telefonoLimpio);
  const direccionValida = !esDomi || direccionLimpia.length >= 5;
  const valorDomicilioValido = !esDomi || (valorDomicilio.trim().length > 0 && valorDomicilioNumero >= 0);
  const datosDomicilioValidos = telefonoValido && direccionValida && valorDomicilioValido;

  function showValidationWarns(messages: string[]) {
    if (!messages.length) return;
    if (validationWarnTimerRef.current) clearTimeout(validationWarnTimerRef.current);
    setValidationWarns(messages);
    validationWarnTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setValidationWarns([]);
    }, 3200);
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
    const update = (curr: string) => {
      if (token === "C") return "0";
      if (token === "<") return curr.length <= 1 ? "0" : curr.slice(0, -1);
      if (curr === "0") return token;
      return curr + token;
    };
    if (activeCalcField === "TRANSFERENCIA") {
      setTransferAmount((prev) => update(prev));
    } else {
      setCashAmount((prev) => update(prev));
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

      <aside className="card p-3">
        <p className="mb-2 text-xs uppercase tracking-wide text-pos-muted">Categorias</p>
        <div className="grid max-h-[70vh] gap-2 overflow-y-auto pr-1">
          {categories.map((c) => {
            const selected = c === selectedCategory;
            return (
              <button
                key={c}
                className={`flex w-full min-w-0 items-center gap-2 rounded-xl border px-2 py-2 text-left text-sm ${
                  selected ? "border-pos-warning/30 bg-pos-warningSoft text-pos-warning" : "border-pos-border hover:bg-pos-bg"
                }`}
                onClick={() => setSelectedCategory(c)}
              >
                {c === "ALL" ? <LayoutGrid size={18} /> : categoryIcon(c)}
                <span className="truncate">{c === "ALL" ? "Todas" : c}</span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="card p-4">
        <h2 className="mb-3 text-xl font-semibold">Seleccion de Productos</h2>
        <div className="mb-3">
          <input
            className="input max-w-sm"
            placeholder="Buscar producto..."
            value={search}
            onChange={(e) => setSearch(cleanText(e.target.value, 80))}
            maxLength={80}
          />
        </div>

        {catalogoCargando && <LoadingState label="Cargando productos…" rows={4} />}
        {!catalogoCargando && !catalogQ.isError && filteredProducts.length === 0 && (
          search.trim() || selectedCategory !== "ALL" ? (
            <EmptyState icon={Search} message="No hay productos que coincidan con la búsqueda o la categoría." />
          ) : (
            <EmptyState icon={UtensilsCrossed} message="Aún no hay productos disponibles hoy. Revisa el menú del día o el catálogo." />
          )
        )}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
          {filteredProducts.map((p) => {
            const qty = cart.find((x) => x.id === p.id)?.cantidad || 0;
            const canAddMore = !bloqueado && !p.agotado && (typeof p.stockActual !== "number" || qty < p.stockActual);
            return (
              <button
                key={p.id}
                className={`rounded-2xl border bg-pos-card p-2 text-left shadow-sm transition ${
                  qty > 0 ? "border-pos-warning/30 ring-1 ring-pos-warning/30" : "border-pos-border"
                } ${p.agotado || bloqueado ? "opacity-60" : "hover:-translate-y-0.5"}`}
                onClick={() => addProduct(p)}
                disabled={!canAddMore}
              >
                <div className={`relative h-28 rounded-xl bg-gradient-to-br ${productAccent(p.nombre)} p-3`}>
                  <div className="text-xs font-semibold text-pos-muted">{p.categoria}</div>
                  <div className="mt-4 text-pos-text">{categoryCardIcon(p.categoria)}</div>
                  {qty > 0 && (
                    <span className="absolute right-2 top-2 rounded-full bg-pos-warning px-2 py-0.5 text-xs font-semibold text-white">
                      {qty}
                    </span>
                  )}
                </div>
                <div className="px-1 pb-1 pt-2">
                  <p className="truncate font-semibold">{p.nombre}</p>
                  <p className="text-sm text-pos-muted">{money.format(p.precio)}</p>
                  {typeof p.stockActual === "number" && (
                    <p className="mt-1 text-xs font-semibold text-pos-muted">
                      Stock: {p.stockActual}
                    </p>
                  )}
                  {typeof p.stockActual === "number" && p.stockActual <= 5 && (
                    <p className="mt-1 text-xs font-semibold text-pos-warning">
                      Alerta: la comida se esta acabando
                    </p>
                  )}
                  {typeof p.stockActual === "number" && qty >= p.stockActual && (
                    <p className="mt-1 text-xs font-semibold text-pos-danger">
                      Limite por inventario alcanzado
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Resumen del Pedido</h3>
          <span className="rounded-lg bg-pos-bg px-2 py-1 text-xs">#{orderCode}</span>
        </div>

        <div className="mb-3 grid grid-cols-1 gap-2">
          {/* Nombre con autocomplete dropdown (siempre visible y editable) */}
          <div className="relative">
            <label className="label">
              Nombre {esDomi ? "(para domicilio)" : "(opcional)"}
              <input
                className="input mt-1"
                value={clienteNombre}
                onChange={(e) => handleNombreChange(e.target.value)}
                onFocus={() => setShowNameSuggestions(true)}
                onBlur={() => setTimeout(() => { if (mountedRef.current) setShowNameSuggestions(false); }, 180)}
                placeholder="Ej: Juan Perez"
                maxLength={60}
                aria-describedby="venta-nombre-error"
              />
              <FieldError id="venta-nombre-error" message={getFieldError(createSale.error, "clienteNombre")} />
            </label>

            {/* Dropdown de sugerencias (máx 5) - solo asistencia, no reemplaza inputs */}
            {showNameSuggestions && nameSuggestions.length > 0 && (
              <div className="absolute z-10 mt-1 w-full rounded-md border border-pos-border bg-pos-card shadow-lg max-h-44 overflow-auto text-sm">
                {nameSuggestions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => seleccionarSugerenciaNombre(c)}
                    className="w-full px-3 py-1.5 text-left hover:bg-pos-infoSoft focus:bg-pos-infoSoft"
                  >
                    <div className="font-medium text-pos-text">{c.nombre}</div>
                    <div className="text-[10px] text-pos-muted flex items-center gap-x-2">
                      <span>{c.telefono}</span>
                      {c.direccionPredeterminada && <span className="truncate max-w-[140px]">{c.direccionPredeterminada}</span>}
                      {c.tieneDeuda && <span className="text-pos-danger font-medium">Debe ${c.deudaActual.toLocaleString("es-CO")}</span>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Teléfono y Dirección SIEMPRE visibles y editables para DOMI */}
          {esDomi && (
            <>
               <label className="label">
                 Teléfono
                 <div className="flex gap-2 items-center">
                   <input
                     className="input mt-1 flex-1"
                     value={telefono}
                     onChange={(e) => handleTelefonoChange(e.target.value)}
                     placeholder="Ej: 3001234567"
                     inputMode="numeric"
                     maxLength={15}
                      readOnly={esDomi && clienteResuelto} // Bloquear teléfono solo después de resolver un cliente por autocompletado
                   />
                    {esDomi && clienteResuelto && (
                      <button
                        type="button"
                        onClick={() => {
                          setTelefono("");
                          setClienteNombre("");
                          setDireccion("");
                          setNombreEditadoManual(false);
                          setDireccionEditadaManual(false);
                          setClienteResuelto(false);
                          setShowNameSuggestions(false);
                        }}
                        className="text-xs px-2 py-1 mt-1 bg-pos-border hover:opacity-80 rounded text-pos-text"
                      >
                        Cambiar cliente
                      </button>
                   )}
                 </div>
                 <FieldError id="venta-telefono-error" message={getFieldError(createSale.error, "telefono")} />
               </label>

              <label className="label">
                Dirección (editable)
                <input
                  className="input mt-1"
                  value={direccion}
                  onChange={(e) => handleDireccionChange(e.target.value)}
                  placeholder="Ej: Calle 10 # 15-20"
                  maxLength={120}
                  aria-describedby="venta-direccion-error"
                />
                <FieldError id="venta-direccion-error" message={getFieldError(createSale.error, "direccion")} />
              </label>

              <label className="label">
                Valor domicilio
                <input
                  className="input mt-1"
                  value={formatCurrencyInput(valorDomicilio)}
                  onChange={(e) => handleCurrencyChange(e.target.value, setValorDomicilio)}
                  inputMode="numeric"
                  maxLength={9}
                />
                <FieldError
                  id="venta-domicilio-error"
                  message={!valorDomicilioValido ? "Ingresa un valor de domicilio válido." : getFieldError(createSale.error, "valorDomicilio")}
                />
              </label>
            </>
          )}
        </div>

        <div className="max-h-72 space-y-2 overflow-auto pr-1">
          {cart.length === 0 && (
            <EmptyState icon={ShoppingCart} message="El pedido está vacío. Toca un producto para agregarlo." className="py-4" />
          )}
          {cart.map((item) => (
            <div key={item.id} className="rounded-xl border border-pos-border p-2">
              <div className="flex items-center justify-between">
                <p className="font-medium">{item.nombre}</p>
                <div className="flex items-center gap-1">
                  <p className="text-sm">{money.format(item.precio * item.cantidad)}</p>
                  <button
                    className="btn-ghost inline-flex h-8 w-8 items-center justify-center p-0 text-pos-danger hover:bg-pos-dangerSoft"
                    onClick={() => removeItem(item.id)}
                    title="Quitar producto"
                    aria-label="Quitar producto"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
              <p className="text-xs text-pos-muted">
                {item.cantidad} x {money.format(item.precio)}
              </p>
              <input
                className="input mt-2"
                placeholder="Observacion"
                value={item.observacion}
                onChange={(e) =>
                  setCart((prev) => prev.map((x) => (x.id === item.id ? { ...x, observacion: cleanText(e.target.value, 120) } : x)))
                }
                maxLength={120}
              />
            </div>
          ))}
        </div>

        <div className="mt-3 border-t border-pos-border pt-3">
          <button className="btn-ghost w-full" onClick={() => setShowDiscountModal(true)} disabled={bloqueado || esDomi}>
            Descuento: {descuento}%
          </button>
          <div className="mt-2 text-sm text-pos-muted">
            <p>Items: {totalItems}</p>
            <p>Piezas: {totalPieces}</p>
            <p>Subtotal: {money.format(subtotal)}</p>
          </div>
          <p className="mt-2 text-3xl font-bold">{money.format(total)}</p>
        </div>

<div className="mt-4 grid gap-2">
          {modoFiado && (
            <div className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-pos-warning">
                  <HandCoins size={16} />
                  Modo fiado activo
                </div>
                <button className="btn-ghost text-xs text-pos-warning" onClick={salirModoFiado}>
                  Salir
                </button>
              </div>
              {selectedCliente ? (
                // ── Cliente ya seleccionado ───────────────────────────
                <div className="space-y-2">
                  <div className="rounded-lg border border-pos-warning/30 bg-pos-card p-2">
                    <p className="font-semibold">{selectedCliente.nombre}</p>
                    <p className="text-xs text-pos-muted">{selectedCliente.telefono}</p>
                    {selectedCliente.deudaTotal > 0 && (
                      <p className="mt-1 text-xs font-semibold text-pos-danger">
                        Deuda actual: {money.format(selectedCliente.deudaTotal)}
                      </p>
                    )}
                  </div>
                  <button
                    className="btn-ghost text-xs text-pos-danger w-full"
                    onClick={() => setSelectedCliente(null)}
                  >
                    Cambiar cliente
                  </button>
                </div>
              ) : (
                // ── Selector de cliente: buscar existente O crear nuevo ─
                <FiadoClienteSelector
                  onSelect={(c) => setSelectedCliente(c)}
                />
              )}
            </div>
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
        </div>

        {showInlineError && !showPayModal && <ErrorState className="mt-3" message={pageErrorMessage} />}
      </section>

      {showDiscountModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-md p-5">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-semibold">Seleccionar descuento</h4>
              <button aria-label="Cerrar"
                className="btn-ghost p-1"
                onClick={() => {
                  setDescuento(0);
                  setDescuentoInput("0");
                  setShowDiscountModal(false);
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map((v) => (
                <button
                  key={v}
                  className={descuento === v ? "btn-soft border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost"}
                  onClick={() => {
                    setDescuento(v);
                    setDescuentoInput(String(v));
                  }}
                >
                  {v}%
                </button>
              ))}
            </div>
            <label className="label mt-3">
              Porcentaje manual
              <input
                className="input mt-1"
                value={descuentoInput}
                onChange={(e) => setDescuentoInput(cleanDigits(e.target.value, 3))}
                inputMode="numeric"
                maxLength={3}
              />
            </label>
            <div className="mt-3 flex gap-2">
              <button
                className="btn-ghost flex-1"
                onClick={() => {
                  setDescuento(0);
                  setDescuentoInput("0");
                  setShowDiscountModal(false);
                }}
              >
                Cancelar
              </button>
              <button
                className="btn-primary flex-1"
                onClick={() => {
                  const value = Math.min(100, Math.max(0, Number(descuentoInput || 0)));
                  setDescuento(value);
                  setShowDiscountModal(false);
                }}
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuccessToast && (
        <div className="fixed right-4 top-20 z-50 flex items-center gap-3 rounded-xl border border-pos-accent/50 bg-pos-accentSoft px-4 py-3 text-sm font-semibold text-pos-forest shadow-pos">
          <span>Venta exitosa</span>
          <button aria-label="Cerrar aviso" className="ml-auto btn-ghost p-0.5" onClick={() => setShowSuccessToast(false)}>
            <X size={18} />
          </button>
        </div>
      )}

      {stockWarn && (
        <div className="fixed right-4 top-36 z-50 flex items-center gap-3 rounded-xl border border-pos-warning/30 bg-pos-warningSoft px-4 py-3 text-sm font-semibold text-pos-warning shadow-pos">
          <span>{stockWarn}</span>
          <button aria-label="Cerrar aviso" className="ml-auto btn-ghost p-0.5" onClick={() => setStockWarn(null)}>
            <X size={18} />
          </button>
        </div>
      )}

      {validationWarns.length > 0 && (
        <div className="fixed right-4 top-52 z-50 max-w-md rounded-xl border border-pos-warning/30 bg-pos-warningSoft px-4 py-3 text-sm text-pos-warning shadow-pos">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">No se puede continuar por estas validaciones:</p>
            <button aria-label="Cerrar aviso" className="btn-ghost p-0.5 shrink-0" onClick={() => setValidationWarns([])}>
              <X size={18} />
            </button>
          </div>
          <ul className="mt-1 list-disc pl-5">
            {validationWarns.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      {showPayModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-lg p-5">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-semibold">{modoFiado ? "Confirmar venta fiada" : "Cobro de la venta"}</h4>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => setShowPayModal(false)}>
                <X size={18} />
              </button>
            </div>

            {modoFiado && selectedCliente && (
              <div className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 mb-3">
                <p className="text-sm font-semibold text-pos-warning">Venta fiada para {selectedCliente.nombre}</p>
                <p className="text-xs text-pos-muted">{selectedCliente.telefono}</p>
                {selectedCliente.deudaTotal > 0 && (
                  <p className="text-xs font-semibold text-pos-danger mt-1">
                    Deuda anterior: ${selectedCliente.deudaTotal.toLocaleString("es-CO")}
                  </p>
                )}
                <p className="text-xs text-pos-muted mt-1">
                  Nueva venta: {money.format(total)} {paid > 0 ? `(abonando ${money.format(paid)})` : "(sin pago, quedará pendiente)"}
                </p>
              </div>
            )}
            <div className="grid gap-2 rounded-xl border border-pos-border bg-pos-bg p-3 text-sm">
              <p>Total venta: <span className="font-semibold">{money.format(total)}</span></p>
              <p>Pagado ahora: <span className="font-semibold text-pos-forest">{money.format(paid)}</span></p>
              <p>Saldo pendiente: <span className="font-semibold text-pos-warning">{money.format(remaining)}</span></p>
              {change > 0 && <p>Vueltos: <span className="font-semibold text-pos-forest">{money.format(change)}</span></p>}
              {modoFiado && selectedCliente && selectedCliente.deudaTotal > 0 && (
                <div className="border-t border-pos-border pt-2 mt-2">
                  <p className="text-xs font-semibold text-pos-danger">
                    Deuda total después: ${(selectedCliente.deudaTotal + remaining).toLocaleString("es-CO")}
                  </p>
                </div>
              )}
            </div>

          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <div>
              <button
                className={activeCalcField === "TRANSFERENCIA" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                onClick={() => setActiveCalcField("TRANSFERENCIA")}
              >
                Transferencia
              </button>
              <input
                className="input mt-2"
                value={formatCurrencyInput(transferAmount)}
                onChange={(e) => handleCurrencyChange(e.target.value, setTransferAmount)}
                inputMode="numeric"
                maxLength={9}
              />
            </div>
            <div>
              <button
                className={activeCalcField === "EFECTIVO" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                onClick={() => setActiveCalcField("EFECTIVO")}
              >
                Efectivo
              </button>
              <input
                className="input mt-2"
                value={formatCurrencyInput(cashAmount)}
                onChange={(e) => handleCurrencyChange(e.target.value, setCashAmount)}
                inputMode="numeric"
                maxLength={9}
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <button className="btn-soft col-span-3" onClick={setExactPayment}>
              Pagar exacto ({money.format(remaining)})
            </button>
            {["7", "8", "9", "4", "5", "6", "1", "2", "3", "000", "0", "<"].map((k) => (
              <button key={k} className="btn-ghost" onClick={() => pushCalcValue(k)}>
                {k}
              </button>
            ))}
            <button className="btn-ghost col-span-3" onClick={() => pushCalcValue("C")}>
              Limpiar
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => setShowPayModal(false)} disabled={createSale.isPending}>
              Cancelar
            </button>
            <button
              className="btn-primary flex-1"
              disabled={createSale.isPending || (esDomi && !datosDomicilioValidos)}
              onClick={registerSale}
            >
              {createSale.isPending ? "Guardando…" : modoFiado ? "Confirmar fiado" : remaining > 0 ? "Pagar parcial" : "Confirmar cobro"}
            </button>
          </div>
          {createSale.isError && <ErrorState className="mt-2" message={getErrorMessageExcept(createSale.error, [])} />}
          {modoFiado && (
            <div className="mt-2 rounded-lg bg-pos-infoSoft p-2 text-xs text-pos-info">
              {paid > 0 ? (
                <p>Se registrará una venta fiada con abono de {money.format(paid)} y saldo pendiente de {money.format(remaining)}.</p>
              ) : (
                <p>Se registrará una venta fiada SIN PAGO. El total de {money.format(total)} quedará pendiente.</p>
              )}
            </div>
          )}
          {esDomi && !datosDomicilioValidos && (
            <p className="mt-2 text-xs text-pos-warning">Revisa telefono, direccion y valor de domicilio antes de continuar.</p>
          )}
        </div>
      </div>
      )}
    </div>
  );
}


