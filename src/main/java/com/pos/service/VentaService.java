package com.pos.service;

import com.pos.dto.venta.VentaCocinaPreviewDTO;
import com.pos.dto.venta.VentaCreateDTO;
import com.pos.dto.venta.VentaDetalleResponseDTO;
import com.pos.dto.venta.VentaDespachoDTO;
import com.pos.dto.venta.VentaFiadoDTO;
import com.pos.dto.venta.VentaDetalleCreateDTO;
import com.pos.dto.venta.VentaItemResponseDTO;
import com.pos.dto.venta.VentaPagoDetalleDTO;
import com.pos.entity.*;
import com.pos.exception.BadRequestException;
import com.pos.mapper.VentaMapper;
import com.pos.repository.ProductoRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.venta.PagoAplicado;
import com.pos.service.venta.VentaAnulacionService;
import com.pos.service.venta.VentaDomicilioService;
import com.pos.service.venta.VentaFacturaPendienteEvent;
import com.pos.service.venta.VentaFiadoService;
import com.pos.service.venta.VentaIdempotenciaService;
import com.pos.service.venta.VentaImpresionService;
import com.pos.service.venta.VentaInventarioService;
import com.pos.service.venta.VentaMeseroService;
import com.pos.service.venta.VentaPagoCalculoService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Punto de entrada de las ventas. Registra ventas y consulta; el resto de
 * operaciones se delega a los servicios de {@code com.pos.service.venta}.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class VentaService {

    /** Tope de una página del listado de ventas. */
    private static final int MAX_PAGINA = 500;

    private final VentaRepository ventaRepository;
    private final ProductoRepository productoRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final VentaPagoDetalleService ventaPagoDetalleService;
    private final FiadoService fiadoService;
    private final MovimientoFinancieroService movimientoFinancieroService;
    private final AuditService auditService;
    private final VentaPagoCalculoService pagoCalculo;
    private final VentaInventarioService inventario;
    private final VentaImpresionService impresion;
    private final VentaDomicilioService domicilios;
    private final VentaFiadoService fiados;
    private final VentaAnulacionService anulaciones;
    private final VentaMeseroService meseros;
    private final VentaIdempotenciaService idempotencia;
    private final ApplicationEventPublisher eventPublisher;

    public Venta obtenerPorId(Long ventaId) {
        return ventaRepository.findByIdWithDetalles(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));
    }

    public VentaDetalleResponseDTO obtenerDetallePorId(Long ventaId) {
        Venta venta = obtenerPorId(ventaId);
        VentaPagoDetalleDTO pago = ventaPagoDetalleService.obtener(venta.getId());
        FormaPago formaPago = pagoCalculo.resolverFormaPago(
                venta.getFormaPago(),
                pago != null ? pago.pagoEfectivo() : BigDecimal.ZERO,
                pago != null ? pago.pagoTransferencia() : BigDecimal.ZERO);

        return new VentaDetalleResponseDTO(
                venta.getId(),
                venta.getFecha(),
                venta.getTipoVenta(),
                venta.getEstado(),
                venta.getClienteNombre(),
                venta.getTelefono(),
                venta.getDireccion(),
                venta.getValorDomicilio(),
                venta.getParaLlevar(),
                venta.getDescuentoPorcentaje(),
                venta.getDescuentoValor(),
                venta.getTotal(),
                formaPago,
                pago != null ? pago.pagoEfectivo() : BigDecimal.ZERO,
                pago != null ? pago.pagoTransferencia() : BigDecimal.ZERO,
                venta.getCondicionPago(),
                venta.getSaldoPendiente(),
                venta.getCliente() != null ? venta.getCliente().getId() : null,
                venta.getFechaAnulacion(),
                venta.getMotivoAnulacion(),
                venta.getDetalles() == null
                        ? List.of()
                        : venta.getDetalles().stream()
                                .map(d -> new VentaItemResponseDTO(
                                        d.getProducto() != null ? d.getProducto().getId() : null,
                                        d.getProducto() != null ? d.getProducto().getNombre() : "Producto",
                                        d.getCantidad(),
                                        d.getPrecioUnitario(),
                                        d.getSubtotal(),
                                        d.getObservacion()))
                                .toList(),
                venta.getCanalVenta(),
                venta.getEstadoEntregaCaja(),
                VentaMapper.username(venta),
                VentaMapper.nombreUsuario(venta),
                VentaMapper.usuarioTemporal(venta),
                venta.getNumeroEnTurno());
    }

    public com.pos.dto.venta.VentaResponseDTO construirRespuesta(Venta venta) {
        VentaPagoDetalleDTO pago = venta.getId() != null
                ? ventaPagoDetalleService.obtener(venta.getId())
                : null;
        return construirRespuesta(venta, pago);
    }

    /** Listados y reportes: los pagos de todas las ventas en una sola consulta. */
    public List<com.pos.dto.venta.VentaResponseDTO> construirRespuestas(List<Venta> ventas) {
        java.util.Map<Long, VentaPagoDetalleDTO> pagos = ventaPagoDetalleService.obtenerVarios(
                ventas.stream().map(Venta::getId).filter(java.util.Objects::nonNull).toList());
        return ventas.stream().map(v -> construirRespuesta(v, pagos.get(v.getId()))).toList();
    }

    private com.pos.dto.venta.VentaResponseDTO construirRespuesta(Venta venta, VentaPagoDetalleDTO pago) {
        FormaPago formaPago = pagoCalculo.resolverFormaPago(
                venta.getFormaPago(),
                pago != null ? pago.pagoEfectivo() : BigDecimal.ZERO,
                pago != null ? pago.pagoTransferencia() : BigDecimal.ZERO);

        return new com.pos.dto.venta.VentaResponseDTO(
                venta.getId(),
                venta.getFecha(),
                venta.getTipoVenta(),
                venta.getEstado(),
                venta.getClienteNombre(),
                venta.getTelefono(),
                venta.getDireccion(),
                venta.getValorDomicilio(),
                venta.getParaLlevar(),
                venta.getDescuentoPorcentaje(),
                venta.getDescuentoValor(),
                venta.getTotal(),
                formaPago,
                pago != null ? pago.pagoEfectivo() : BigDecimal.ZERO,
                pago != null ? pago.pagoTransferencia() : BigDecimal.ZERO,
                venta.getCondicionPago(),
                venta.getSaldoPendiente(),
                venta.getCliente() != null ? venta.getCliente().getId() : null,
                venta.getCanalVenta(),
                venta.getEstadoEntregaCaja(),
                VentaMapper.username(venta),
                VentaMapper.nombreUsuario(venta),
                VentaMapper.usuarioTemporal(venta),
                venta.getNumeroEnTurno());
    }

    public Page<Venta> listarOperativas(
            EstadoVenta estado,
            TipoVenta tipoVenta,
            Long turnoId,
            LocalDate fechaInicio,
            LocalDate fechaFin,
            String clienteNombre,
            String telefono,
            int page,
            int size) {
        Specification<Venta> spec = Specification.unrestricted();

        if (estado != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("estado"), estado));
        }
        if (tipoVenta != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("tipoVenta"), tipoVenta));
        }
        if (turnoId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("turno").get("id"), turnoId));
        }
        if (fechaInicio != null) {
            spec = spec.and((root, query, cb) -> cb.greaterThanOrEqualTo(
                    root.get("fecha"),
                    fechaInicio.atStartOfDay()));
        }
        if (fechaFin != null) {
            spec = spec.and((root, query, cb) -> cb.lessThanOrEqualTo(
                    root.get("fecha"),
                    fechaFin.atTime(23, 59, 59)));
        }
        if (clienteNombre != null && !clienteNombre.isBlank()) {
            String pattern = "%" + clienteNombre.toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.like(cb.lower(root.get("clienteNombre")), pattern));
        }
        if (telefono != null && !telefono.isBlank()) {
            String pattern = "%" + telefono.toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.like(cb.lower(root.get("telefono")), pattern));
        }

        Page<Venta> pageResult = ventaRepository.findAll(
                spec,
                PageRequest.of(
                        Math.max(page, 0),
                        Math.min(Math.max(size, 1), MAX_PAGINA),
                        org.springframework.data.domain.Sort.by(
                                org.springframework.data.domain.Sort.Direction.DESC,
                                "fecha")));

        return pageResult;
    }

    @Transactional
    public Venta registrarVenta(VentaCreateDTO dto, Usuario usuario) {
        return registrarVenta(dto, usuario, null);
    }

    /** Con {@code claveIdempotencia}, reintentar el mismo pedido devuelve la venta ya registrada. */
    @Transactional
    public Venta registrarVenta(VentaCreateDTO dto, Usuario usuario, String claveIdempotencia) {
        String clave = VentaIdempotenciaService.normalizar(claveIdempotencia);
        Optional<TurnoCaja> turnoAbierto = turnoCajaRepository.bloquearTurnoAbierto();
        Venta repetida = idempotencia.buscarRepetida(clave, dto, usuario);
        if (repetida != null) {
            return repetida;
        }
        TurnoCaja turno = turnoAbierto.orElseThrow(() -> new BadRequestException("No hay turno activo"));

        meseros.validarVentaMesero(dto, usuario);

        if (dto.tipoVenta() == TipoVenta.LOCAL
                && !"CAJA".equals(usuario.getRol().getNombre())
                && !meseros.esMesero(usuario)) {
            throw new BadRequestException("Solo CAJA o MESERO pueden registrar ventas locales");
        }

        if (dto.tipoVenta() == TipoVenta.DOMICILIO && !"DOMI".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("Solo DOMI puede registrar ventas a domicilio");
        }

        if (dto.tipoVenta() == TipoVenta.DOMICILIO && turno.getEstado() != EstadoTurno.ABIERTO) {
            throw new BadRequestException("Para crear domicilios el turno debe estar ABIERTO");
        }

        if (dto.tipoVenta() == TipoVenta.DOMICILIO) {
            if (!Boolean.TRUE.equals(dto.fiado()) && (dto.telefono() == null || dto.telefono().isBlank())) {
                throw new BadRequestException("El telefono es obligatorio");
            }
            if (dto.direccion() == null || dto.direccion().isBlank()) {
                throw new BadRequestException("La direccion es obligatoria");
            }
        }

        Venta venta = new Venta();
        venta.setFecha(LocalDateTime.now());
        venta.setTipoVenta(dto.tipoVenta());
        venta.setClaveIdempotencia(clave);

        BigDecimal pagoEfectivo = pagoCalculo.nonNegative(dto.pagoEfectivo());
        BigDecimal pagoTransferencia = pagoCalculo.nonNegative(dto.pagoTransferencia());
        boolean esFiado = Boolean.TRUE.equals(dto.fiado());
        if (!esFiado) {
            pagoCalculo.validarFormaPagoContado(dto.formaPago());
        }

        Cliente cliente;
        if (dto.tipoVenta() == TipoVenta.DOMICILIO) {
            // Para cualquier domicilio (contado, transferencia o fiado) sincronizamos el
            // cliente maestro automáticamente
            cliente = fiadoService.resolverOActualizarCliente(
                    dto.clienteNombre(),
                    dto.telefono(),
                    dto.direccion());
        } else if (esFiado) {
            cliente = fiadoService.resolverClienteVenta(true, dto.clienteId(), dto.clienteNombre(), dto.telefono());
        } else {
            cliente = null;
        }

        log.info("[VENTA] Cliente resuelto: id={} nombre={} telefono={}",
                cliente != null ? cliente.getId() : null,
                cliente != null ? cliente.getNombre() : dto.clienteNombre(),
                cliente != null ? cliente.getTelefono() : dto.telefono());

        venta.setCondicionPago(esFiado ? CondicionPago.FIADO : CondicionPago.CONTADO);
        venta.setUsuario(usuario);
        venta.setTurno(turno);
        // El turno está bloqueado (FOR UPDATE): el consecutivo no se repite entre ventas simultáneas.
        // max(...) con el conteo cubre ventas anteriores a la migración que aún no tengan número.
        venta.setNumeroEnTurno((int) Math.max(ventaRepository.maxNumeroEnTurno(turno),
                ventaRepository.countByTurno(turno)) + 1);
        venta.setEstado(dto.tipoVenta() == TipoVenta.LOCAL ? EstadoVenta.DESPACHADA : EstadoVenta.EN_PROCESO);
        venta.setCliente(cliente);
        // El nombre escrito para este pedido va en la venta aunque el teléfono sea de otro cliente
        venta.setClienteNombre(
                cliente != null && (dto.clienteNombre() == null || dto.clienteNombre().isBlank())
                        ? cliente.getNombre()
                        : dto.clienteNombre());
        venta.setTelefono(
                cliente != null
                        ? cliente.getTelefono()
                        : dto.telefono());
        venta.setDireccion(dto.direccion());
        venta.setValorDomicilio(dto.valorDomicilio());
        venta.setParaLlevar(dto.tipoVenta() == TipoVenta.LOCAL && Boolean.TRUE.equals(dto.paraLlevar()));
        meseros.asignarCanal(venta, usuario);

        BigDecimal subtotalProductos = BigDecimal.ZERO;
        List<VentaDetalle> detalles = new ArrayList<>();
        MenuDiario menuActivo = null;

        for (VentaDetalleCreateDTO d : dto.detalles()) {
            if (d.cantidad() == null || d.cantidad() <= 0) {
                throw new BadRequestException("La cantidad de cada producto debe ser mayor a cero");
            }

            Producto producto = productoRepository.findById(d.productoId())
                    .orElseThrow(() -> new BadRequestException("Producto no existe"));

            if (!Boolean.TRUE.equals(producto.getActivo())) {
                throw new BadRequestException(producto.getNombre() + " ya no está disponible. Quítalo del pedido");
            }

            if (producto.getTipoVenta() == TipoVentaProducto.MENU_DIARIO && menuActivo == null) {
                menuActivo = inventario.obtenerMenuActivoOperativo();
            }

            BigDecimal subtotal = producto.getPrecio()
                    .multiply(BigDecimal.valueOf(d.cantidad()));

            subtotalProductos = subtotalProductos.add(subtotal);

            VentaDetalle detalle = VentaDetalle.builder()
                    .venta(venta)
                    .producto(producto)
                    .cantidad(d.cantidad())
                    .precioUnitario(producto.getPrecio())
                    .subtotal(subtotal)
                    .observacion(d.observacion())
                    .build();

            detalles.add(detalle);

            if (producto.getTipoVenta() == TipoVentaProducto.MENU_DIARIO) {
                detalle.setInventarioId(inventario.descontarStock(producto, menuActivo, d.cantidad()));
            }
        }

        if (dto.descuentoPorcentaje() != null && dto.descuentoPorcentaje().compareTo(BigDecimal.ZERO) > 0
                && !"CAJA".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("Solo CAJA puede aplicar descuentos");
        }
        VentaPagoCalculoService.TotalVenta cobro = pagoCalculo.calcularTotal(
                subtotalProductos,
                dto.tipoVenta() == TipoVenta.DOMICILIO ? dto.valorDomicilio() : null,
                dto.descuentoPorcentaje());
        BigDecimal total = cobro.total();

        venta.setDescuentoPorcentaje(cobro.descuentoPorcentaje());
        venta.setDescuentoValor(cobro.descuentoValor());
        venta.setTotal(total);
        venta.setDetalles(detalles);

        boolean hayAbonoParcial = esFiado
                && (pagoEfectivo.compareTo(BigDecimal.ZERO) > 0 || pagoTransferencia.compareTo(BigDecimal.ZERO) > 0);
        boolean cobraContado = dto.tipoVenta() == TipoVenta.LOCAL && !esFiado;
        PagoAplicado pagoAplicado;
        if (cobraContado) {
            pagoAplicado = pagoCalculo.calcularPagoAplicado(total, pagoEfectivo, pagoTransferencia,
                    "El pago es insuficiente para registrar la venta");
        } else if (hayAbonoParcial) {
            pagoAplicado = pagoCalculo.calcularPagoFiadoAbono(total, pagoEfectivo, pagoTransferencia);
        } else {
            pagoAplicado = PagoAplicado.cero();
        }

        // Con lo aplicado, no con lo recibido: efectivo que se devuelve entero no hace la venta mixta
        venta.setFormaPago(esFiado ? FormaPago.FIADO
                : pagoCalculo.resolverFormaPago(dto.formaPago(), pagoAplicado.efectivoAplicado(),
                        pagoAplicado.transferenciaAplicada()));
        venta.setSaldoPendiente(
                hayAbonoParcial ? total.subtract(pagoAplicado.totalAplicado()) : (esFiado ? total : BigDecimal.ZERO));

        log.info(
                "[VENTA] tipo={} fiado={} total={} efectivo={} transf={} cobraContado={} hayAbonoParcial={} saldoPendiente={}",
                dto.tipoVenta(), esFiado, total, pagoEfectivo, pagoTransferencia, cobraContado, hayAbonoParcial,
                venta.getSaldoPendiente());

        // Un domicilio fiado con abono también deja ese dinero en la caja desde ya
        if (cobraContado || hayAbonoParcial) {
            turno.setTotalVentas(turno.getTotalVentas().add(pagoAplicado.totalAplicado()));
            turnoCajaRepository.save(turno);
        }

        Venta ventaGuardada = ventaRepository.save(venta);
        ventaPagoDetalleService.guardar(
                ventaGuardada.getId(),
                pagoAplicado.efectivoAplicado(),
                pagoAplicado.transferenciaAplicada(),
                pagoAplicado.efectivoRecibido(),
                pagoAplicado.transferenciaRecibida(),
                pagoAplicado.cambioEfectivo());
        if (esFiado) {
            if (hayAbonoParcial) {
                movimientoFinancieroService.registrarVentaFiadaConAbono(ventaGuardada, usuario,
                        pagoAplicado.efectivoAplicado(), pagoAplicado.transferenciaAplicada());
            } else {
                movimientoFinancieroService.registrarVentaFiada(ventaGuardada, usuario);
            }
        } else if (ventaGuardada.getEstado() == EstadoVenta.DESPACHADA) {
            movimientoFinancieroService.registrarVentaContado(
                    ventaGuardada,
                    usuario,
                    pagoAplicado.efectivoAplicado(),
                    pagoAplicado.transferenciaAplicada());
        }
        if (hayAbonoParcial && ventaGuardada.getCliente() != null) {
            BigDecimal efectivoAplicado = pagoAplicado.efectivoAplicado();
            BigDecimal transferenciaAplicada = pagoAplicado.transferenciaAplicada();
            BigDecimal montoAbono = efectivoAplicado.add(transferenciaAplicada);
            log.info("[ABONO_INICIAL] ventaId={} clienteId={} monto={} efectivo={} transferencia={}",
                    ventaGuardada.getId(), ventaGuardada.getCliente().getId(), montoAbono, efectivoAplicado,
                    transferenciaAplicada);

            fiados.guardarAbonoInicial(ventaGuardada, usuario, turno, pagoAplicado);
        }

        auditService.record(
                esFiado ? "VENTA_FIADA_REGISTRADA" : "VENTA_REGISTRADA",
                "Venta",
                ventaGuardada.getId(),
                usuario,
                turno,
                null,
                auditService.change("total", null, ventaGuardada.getTotal()),
                auditService.change("estado", null, ventaGuardada.getEstado()),
                auditService.change("condicionPago", null, ventaGuardada.getCondicionPago()));

        if (ventaGuardada.getEstado() == EstadoVenta.DESPACHADA && impresion.isFacturaAutoEnabled()) {
            // Se imprime tras el commit (VentaImpresionListener) para no bloquear el turno con la impresora
            eventPublisher.publishEvent(new VentaFacturaPendienteEvent(
                    ventaGuardada.getId(), pagoAplicado.efectivoAplicado(), pagoAplicado.transferenciaAplicada()));
        }

        return ventaGuardada;
    }

    public String imprimirTicketCocinaPreview(VentaCocinaPreviewDTO dto, Usuario usuario) {
        return impresion.imprimirTicketCocinaPreview(dto, usuario);
    }

    @Transactional
    public Venta despacharVenta(Long ventaId, VentaDespachoDTO dto, Usuario usuario) {
        return domicilios.despacharVenta(ventaId, dto, usuario);
    }

    @Transactional
    public Venta marcarVentaDomicilioComoFiado(Long ventaId, VentaFiadoDTO dto, Usuario usuario) {
        return fiados.marcarVentaDomicilioComoFiado(ventaId, dto, usuario);
    }

    @Transactional
    public Venta cancelarVenta(Long ventaId, Usuario usuario) {
        return anulaciones.cancelarVenta(ventaId, usuario);
    }

    @Transactional
    public Venta anularVenta(Long ventaId, Usuario usuario) {
        return anulaciones.anularVenta(ventaId, null, usuario);
    }

    @Transactional
    public Venta anularVenta(Long ventaId, String motivo, Usuario usuario) {
        return anulaciones.anularVenta(ventaId, motivo, usuario);
    }

    @Transactional
    public Venta actualizarValorDomicilio(Long ventaId, BigDecimal valorDomicilio, Usuario usuario) {
        return domicilios.actualizarValorDomicilio(ventaId, valorDomicilio, usuario);
    }

    public Venta imprimirFacturaEnProceso(Long ventaId, Usuario usuario) {
        return domicilios.imprimirFacturaEnProceso(ventaId, usuario);
    }

    public Venta imprimirTicketCocinaEnProceso(Long ventaId, Usuario usuario) {
        return domicilios.imprimirTicketCocinaEnProceso(ventaId, usuario);
    }

    public Venta reimprimirFactura(Long ventaId, Usuario usuario) {
        return impresion.reimprimirFactura(ventaId, usuario);
    }

    public Venta reimprimirTicketCocina(Long ventaId, Usuario usuario) {
        return impresion.reimprimirTicketCocina(ventaId, usuario);
    }
}
