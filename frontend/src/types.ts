// src/types.ts — fuente única de verdad para todos los tipos del frontend.
// shared/types.ts es un alias que re-exporta desde aquí para compatibilidad.

export type Role = "ADMIN" | "CAJA" | "DOMI" | "MESERO";

export type ApiError = {
  timestamp?: string;
  status?: number;
  code?: string;
  message?: string;
  path?: string;
  fieldErrors?: Record<string, string>;
  mensaje?: string;
};

export type AuthMe = {
  username: string;
  roles: string[];
  /** Nombre para mostrar (en meseros temporales, el que puso la caja). */
  nombre?: string;
  temporal?: boolean;
};

export type Venta = {
  id: number;
  fecha: string;
  tipoVenta: "LOCAL" | "DOMICILIO";
  paraLlevar?: boolean | null;
  estado: "EN_PROCESO" | "DESPACHADA" | "CANCELADA" | "ANULADA";
  clienteNombre: string | null;
  telefono: string | null;
  direccion: string | null;
  valorDomicilio: number | null;
  descuentoPorcentaje: number | null;
  descuentoValor: number | null;
  total: number;
  formaPago: "EFECTIVO" | "TRANSFERENCIA" | "MIXTO" | "FIADO";
  pagoEfectivo?: number | null;
  pagoTransferencia?: number | null;
  condicionPago?: "CONTADO" | "FIADO";
  saldoPendiente?: number | null;
  clienteId?: number | null;
  /** CAJA (incluye domicilios) o MESERO. */
  canalVenta?: CanalVenta;
  /** Solo ventas de mesero: PENDIENTE hasta que la caja confirma el dinero. */
  estadoEntregaCaja?: EstadoEntregaCaja | null;
  /** Username de quien registró la venta. */
  usuario?: string | null;
  /** Nombre para mostrar de quien registró la venta. */
  usuarioNombre?: string | null;
  usuarioTemporal?: boolean | null;
  /** Número del pedido en el turno (1, 2, 3…): el que se muestra en toda la app. */
  numeroEnTurno?: number | null;
};

export type CanalVenta = "CAJA" | "MESERO";
export type EstadoEntregaCaja = "PENDIENTE" | "ENTREGADO";

/** Venta de mesero con lo que la caja debe recibir (efectivo) o verificar (transferencia). */
/** Un producto de un pedido, para reconocerlo en una lista. */
export type ProductoPedido = { nombre: string; cantidad: number; observacion: string | null };

export type VentaMesero = {
  id: number;
  fecha: string;
  total: number;
  formaPago: Venta["formaPago"];
  pagoEfectivo: number;
  pagoTransferencia: number;
  estado: Venta["estado"];
  estadoEntregaCaja: EstadoEntregaCaja | null;
  paraLlevar: boolean | null;
  numeroEnTurno: number | null;
  productos: ProductoPedido[];
};

/** Resumen de un mesero en el turno (sin ventas; el detalle va paginado). */
export type MeseroPendientes = {
  usuarioId: number;
  usuario: string;
  nombre: string;
  temporal: boolean;
  activo: boolean;
  /** 0 = mesero al día. */
  cantidadVentas: number;
  totalEfectivo: number;
  totalTransferencia: number;
};

/** TRANSFERENCIA incluye las ventas mixtas. */
export type FiltroPagoMesero = "TODAS" | "EFECTIVO" | "TRANSFERENCIA";

export type PendientesMeseroPagina = {
  ventas: VentaMesero[];
  page: number;
  size: number;
  totalElements: number;
  hasNext: boolean;
  cantidadTodas: number;
  cantidadEfectivo: number;
  cantidadTransferencia: number;
};

export type ConfirmacionEntrega = {
  confirmadas: number;
  totalEfectivo: number;
  totalTransferencia: number;
};

/** Mesero temporal del turno abierto (vista de la caja). */
export type MeseroTemporal = {
  id: number;
  nombre: string;
  activo: boolean;
  bloqueado: boolean;
  bloqueadoHasta: string | null;
  ventasPendientes: number;
};

export type MeseroTemporalCreado = { id: number; nombre: string; pin: string };
export type MeseroLoginOpcion = { id: number; nombre: string };

export type MisPedidos = {
  efectivoPorEntregar: number;
  transferenciaPorVerificar: number;
  ventasPorConfirmar: number;
  ventas: VentaMesero[];
};

export type VentaDetalleItem = {
  productoId: number | null;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  observacion: string | null;
};

export type VentaDetalle = Venta & {
  pagoEfectivo: number;
  pagoTransferencia: number;
  condicionPago: "CONTADO" | "FIADO";
  saldoPendiente: number;
  clienteId?: number | null;
  fechaAnulacion: string | null;
  motivoAnulacion: string | null;
  detalles: VentaDetalleItem[];
};

export type Cliente = {
  id: number;
  nombre: string;
  telefono: string;
  direccionPredeterminada?: string | null;
  notas?: string | null;
  activo: boolean;
  tieneDeuda?: boolean;
  deudaTotal: number;
  ventasPendientes: number;
  /** Fecha del pedido sin pagar más antiguo. */
  deudaDesde?: string | null;
};

/**
 * DTO ligero devuelto por /clientes/buscar-ligero.
 * Usado en el componente ClienteSearch para autocomplete.
 */
export type ClienteSearch = {
  id: number;
  nombre: string;
  telefono: string;
  direccionPredeterminada?: string | null;
  deudaActual: number;
  tieneDeuda: boolean;
};

export type AbonoFiado = {
  id: number;
  fecha: string;
  monto: number;
  montoEfectivo: number;
  montoTransferencia: number;
  formaPago: "EFECTIVO" | "TRANSFERENCIA" | "MIXTO";
  observacion: string | null;
  usuario: string;
  turnoId: number | null;
  /** Efectivo que el cajero debe devolver al cliente. Cero si no aplica. */
  cambioEfectivo?: number;
  /** Se recibió al registrar una venta fiada: se anula junto con la venta. */
  inicial: boolean;
  fechaAnulacion: string | null;
  motivoAnulacion: string | null;
  /** Este usuario puede anularlo (la caja, solo los del turno abierto). */
  anulable: boolean;
};

export type ClienteDetalle = {
  id: number;
  nombre: string;
  telefono: string;
  direccionPredeterminada?: string | null;
  notas?: string | null;
  tieneDeuda?: boolean;
  deudaTotal: number;
  ventasPendientes: Venta[];
  abonos: AbonoFiado[];
  /** Ids de las ventas pendientes que este usuario puede anular. */
  ventasAnulables: number[];
  /** Productos de cada venta pendiente, por id de venta. */
  productosPorVenta?: Record<string, ProductoPedido[]>;
};

export type PageResponse<T> = {
  content: T[];
  page?: {
    number: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
};

export type ProductoVenta = {
  id: number;
  nombre: string;
  precio: number;
  agotado: boolean;
  categoriaNombre?: string;
};

export type CatalogoHoy = {
  menuDiario: ProductoVenta[];
  siempreDisponibles: ProductoVenta[];
};

export type Producto = {
  id: number;
  nombre: string;
  precio: number;
  activo: boolean;
  categoriaId: number;
  categoriaNombre: string;
  tipoVenta?: "MENU_DIARIO" | "SIEMPRE_DISPONIBLE";
  /** Menú del día: false = la caja solo lo elige, sin porciones (sopas). */
  contarPorciones?: boolean;
};

export type Categoria = {
  id: number;
  nombre: string;
  activa: boolean;
};

export type Usuario = {
  id: number;
  username: string;
  rol: "ADMIN" | "CAJA" | "DOMI" | "MESERO" | string;
  activo: boolean;
  /** Mesero temporal creado por la caja: solo lectura para el ADMIN. */
  temporal?: boolean;
  nombreVisible?: string | null;
  turnoId?: number | null;
  /** Número del turno para mostrar (turnoId es interno). */
  turnoNumero?: number | null;
  turnoFechaApertura?: string | null;
};

export type TipoGasto = {
  id: number;
  nombre: string;
};

export type GastoCaja = {
  id: number;
  fecha: string;
  descripcion: string;
  valor: number;
  montoEfectivo?: number | null;
  montoTransferencia?: number | null;
};

export type GastoAdmin = {
  id: number;
  fecha: string;
  descripcion: string;
  monto: number;
  montoEfectivo?: number | null;
  montoTransferencia?: number | null;
  tipoGasto?: string;
  usuario?: string;
};

export type MenuDiaActivo = {
  id: number;
  fecha: string;
  activo: boolean;
  /** La caja ya pulsó "Empezar a vender" en este turno. */
  listo: boolean;
};

/** Plato elegido para el menú del día; sin `porciones` si no se cuentan (sopas). */
export type PlatoMenu = { productoId: number; porciones?: number };

export type InventarioDiario = {
  id: number;
  fecha: string;
  productoId: number;
  producto: string;
  stockInicial: number;
  stockActual: number;
  stockMinimo: number;
  agotado: boolean;
  /** false: plato sin conteo (sopa); su stock no aplica. */
  contarPorciones?: boolean;
};

export type Turno = {
  id: number;
  numeroTurno?: number | null;
  fechaApertura: string;
  fechaCierre: string | null;
  montoInicial: number;
  recaudoBruto: number;
  totalVentas?: number | null;
  totalGastos: number;
  totalGastosAdmin?: number | null;
  totalGastosCombinados?: number | null;
  gananciaNeta?: number | null;
  esperado: number | null;
  faltante: number | null;
  transferenciasNetas?: number | null;
  totalOperativoTurno?: number | null;
  efectivoOperativo?: number | null;
  transferenciasOperativas?: number | null;
  totalOperativoNeto?: number | null;
  efectivoContado?: number | null;
  transferenciasVerificadas?: number | null;
  diferenciaEfectivo?: number | null;
  diferenciaTransferencias?: number | null;
  totalVerificado?: number | null;
  diferenciaTotal?: number | null;
  estado: "ABIERTO" | "CERRADO";
  usuario: string;
  umbralDescuadre?: number;
  observacionCierre?: string | null;
};

export type ReporteVentas = {
  fechaInicio: string;
  fechaFin: string;
  totalVentas: number;
  totalBruto: number;
  totalDescuentos: number;
  totalNeto: number;
  totalEfectivo: number;
  totalTransferencia: number;
  totalAbonos?: number;
  totalAbonosEfectivo?: number;
  totalAbonosTransferencia?: number;
  totalVentasContado?: number;
  totalVentasFiadas?: number;
  totalMontoContado?: number;
  totalMontoFiado?: number;
  carteraGenerada?: number;
  carteraPendiente?: number;
  carteraPendienteTotal?: number;
  recaudoReal?: number;
  ventas: Venta[];
};

/** Un día de la gráfica del dashboard (GET /reportes/serie-diaria). */
export type SerieDiaria = {
  fecha: string;
  ventasNetas: number;
  gastos: number;
};

export type GastoReporte = {
  id: number;
  fecha: string;
  descripcion: string;
  monto: number;
  origen: "CAJA" | "ADMIN" | string;
  tipo?: string | null;
};

export type ReporteRentabilidad = {
  fechaInicio: string;
  fechaFin: string;
  totalVentas: number;
  totalVentasEfectivo?: number;
  totalVentasTransferencia?: number;
  totalVentasComerciales?: number;
  ventasContado?: number;
  ventasFiadas?: number;
  carteraGenerada?: number;
  recaudoReal?: number;
  totalGastos: number;
  totalGastosEfectivo?: number;
  totalGastosTransferencia?: number;
  gananciaNeta: number;
  /** Suma de diferencias de caja de los turnos cerrados del período. */
  diferenciaAcumulada?: number;
  /** Ganancia + diferencias de caja. */
  resultadoRealAjustado?: number;
  ventas: Venta[];
  gastos: GastoReporte[];
};

export type ReporteCierreTurno = {
  turnoId: number;
  apertura: string;
  cierre: string | null;
  totalVentas: number;
  totalEfectivo: number;
  totalTransferencia: number;
  totalGastos: number;
  totalGastosEfectivo: number;
  totalGastosTransferencia: number;
  gananciaEfectivo: number;
  gananciaTransferencia: number;
  netoEnCaja: number;
  cajaFisicaEsperada?: number;
  transferenciasNetas?: number;
  totalOperativoTurno?: number;
  cajaContada?: number | null;
  diferenciaCaja?: number | null;
  totalAbonos?: number;
  totalAbonosEfectivo?: number;
  totalAbonosTransferencia?: number;
  ventas: Venta[];
  gastos: GastoCaja[];
};

export type AdminConfig = {
  negocioNombre: string;
  negocioNit: string;
  negocioTelefono: string;
  negocioDireccion: string;
  ticketEncabezado: string;
  ticketPie: string;
  imprimirFacturaAuto: boolean;
  imprimirCocinaAuto: boolean;
};