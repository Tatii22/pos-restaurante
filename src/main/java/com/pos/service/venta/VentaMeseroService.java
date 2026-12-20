package com.pos.service.venta;

import com.pos.dto.venta.ConfirmacionEntregaResponseDTO;
import com.pos.dto.venta.ConfirmarEntregaMeseroDTO;
import com.pos.dto.venta.MeseroPendientesDTO;
import com.pos.dto.venta.MisPedidosResponseDTO;
import com.pos.dto.venta.VentaCreateDTO;
import com.pos.dto.venta.VentaMeseroItemDTO;
import com.pos.entity.CanalVenta;
import com.pos.entity.EstadoEntregaCaja;
import com.pos.entity.EstadoTurno;
import com.pos.entity.EstadoVenta;
import com.pos.entity.TipoVenta;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.entity.VentaPagoDetalle;
import com.pos.exception.BadRequestException;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.UsuarioRepository;
import com.pos.repository.VentaPagoDetalleRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Ventas de mesero: validaciones al registrar, confirmación de la caja
 * (efectivo entregado / transferencia verificada), "mis pedidos" y el bloqueo
 * del cierre de turno mientras queden ventas sin confirmar.
 *
 * <p>La venta en sí la registra {@code VentaService.registrarVenta}, igual que una
 * venta de caja: nace DESPACHADA, descuenta inventario y registra sus movimientos.
 * Aquí solo se decide el canal y el estado de entrega.
 */
@Service
@RequiredArgsConstructor
public class VentaMeseroService {

    public static final String ROL_MESERO = "MESERO";
    private static final String ROL_CAJA = "CAJA";

    private final VentaRepository ventaRepository;
    private final VentaPagoDetalleRepository ventaPagoDetalleRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final UsuarioRepository usuarioRepository;
    private final AuditService auditService;

    // ─── Registro ───────────────────────────────────────────────────

    public boolean esMesero(Usuario usuario) {
        return tieneRol(usuario, ROL_MESERO);
    }

    /** El mesero solo vende en el local, de contado y sin descuento. */
    public void validarVentaMesero(VentaCreateDTO dto, Usuario usuario) {
        if (!esMesero(usuario)) {
            return;
        }
        if (dto.tipoVenta() != TipoVenta.LOCAL) {
            throw new BadRequestException("El mesero solo puede registrar ventas en el local");
        }
        if (Boolean.TRUE.equals(dto.fiado())) {
            throw new BadRequestException("El mesero no puede registrar ventas fiadas");
        }
        if (dto.descuentoPorcentaje() != null && dto.descuentoPorcentaje().compareTo(BigDecimal.ZERO) > 0) {
            throw new BadRequestException("El mesero no puede aplicar descuentos");
        }
    }

    /** Toda venta de mesero queda pendiente de confirmar por la caja, sea cual sea la forma de pago. */
    public void asignarCanal(Venta venta, Usuario usuario) {
        if (esMesero(usuario)) {
            venta.setCanalVenta(CanalVenta.MESERO);
            venta.setEstadoEntregaCaja(EstadoEntregaCaja.PENDIENTE);
        } else {
            venta.setCanalVenta(CanalVenta.CAJA);
            venta.setEstadoEntregaCaja(null);
        }
    }

    // ─── Consultas ──────────────────────────────────────────────────

    /** Pendientes del turno abierto agrupados por mesero (vista de la caja). */
    @Transactional(readOnly = true)
    public List<MeseroPendientesDTO> resumenPendientes() {
        return turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO)
                .map(this::resumenPendientes)
                .orElseGet(List::of);
    }

    /** Ventas del mesero en el turno abierto y sus totales pendientes. */
    @Transactional(readOnly = true)
    public MisPedidosResponseDTO misPedidos(Usuario mesero) {
        if (!esMesero(mesero)) {
            throw new BadRequestException("Solo un mesero puede consultar sus pedidos");
        }
        Optional<TurnoCaja> turno = turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO);
        if (turno.isEmpty()) {
            return new MisPedidosResponseDTO(BigDecimal.ZERO, BigDecimal.ZERO, 0, List.of());
        }

        List<Venta> ventas = ventaRepository.findByTurnoAndCanalVentaAndUsuarioOrderByFechaDesc(
                turno.get(), CanalVenta.MESERO, mesero);
        List<VentaMeseroItemDTO> items = aItems(ventas);

        List<VentaMeseroItemDTO> pendientes = items.stream().filter(VentaMeseroService::esPendiente).toList();
        return new MisPedidosResponseDTO(
                sumar(pendientes, VentaMeseroItemDTO::pagoEfectivo),
                sumar(pendientes, VentaMeseroItemDTO::pagoTransferencia),
                pendientes.size(),
                items);
    }

    /**
     * Mensaje para bloquear el cierre de turno si quedan ventas de mesero sin
     * confirmar, con el detalle por mesero. Vacío si no hay pendientes.
     */
    public Optional<String> mensajeBloqueoCierre(TurnoCaja turno) {
        List<MeseroPendientesDTO> pendientes = resumenPendientes(turno);
        if (pendientes.isEmpty()) {
            return Optional.empty();
        }
        String detalle = pendientes.stream()
                .map(p -> p.nombre() + (p.temporal() ? " (temporal)" : "") + " (" + p.cantidadVentas()
                        + (p.cantidadVentas() == 1 ? " venta: " : " ventas: ")
                        + formatear(p.totalEfectivo()) + " efectivo, "
                        + formatear(p.totalTransferencia()) + " transferencia)")
                .collect(Collectors.joining("; "));
        return Optional.of("No puedes cerrar turno. Pendientes por confirmar: " + detalle);
    }

    // ─── Confirmación de la caja ────────────────────────────────────

    /**
     * Marca como ENTREGADO las ventas indicadas o todas las pendientes de un mesero.
     * Idempotente: las que ya estaban confirmadas se ignoran.
     */
    @Transactional
    public ConfirmacionEntregaResponseDTO confirmar(ConfirmarEntregaMeseroDTO dto, Usuario cajero) {
        if (!tieneRol(cajero, ROL_CAJA)) {
            throw new BadRequestException("Solo CAJA puede confirmar las ventas de los meseros");
        }
        boolean porVentas = dto != null && dto.ventaIds() != null && !dto.ventaIds().isEmpty();
        boolean porMesero = dto != null && dto.usuario() != null && !dto.usuario().isBlank();
        if (porVentas == porMesero) {
            throw new BadRequestException("Indica las ventas a confirmar o el mesero, no ambos");
        }

        List<Venta> ventas = porVentas
                ? ventasPorIds(dto.ventaIds())
                : pendientesDeMesero(dto.usuario().trim());

        List<Venta> porConfirmar = ventas.stream()
                .filter(v -> v.getEstadoEntregaCaja() == EstadoEntregaCaja.PENDIENTE)
                .toList();
        Map<Long, VentaPagoDetalle> pagos = pagosPorVenta(porConfirmar);

        BigDecimal totalEfectivo = BigDecimal.ZERO;
        BigDecimal totalTransferencia = BigDecimal.ZERO;
        for (Venta venta : porConfirmar) {
            VentaPagoDetalle pago = pagos.get(venta.getId());
            BigDecimal efectivo = pago != null ? valor(pago.getPagoEfectivo()) : BigDecimal.ZERO;
            BigDecimal transferencia = pago != null ? valor(pago.getPagoTransferencia()) : BigDecimal.ZERO;

            venta.setEstadoEntregaCaja(EstadoEntregaCaja.ENTREGADO);
            ventaRepository.save(venta);
            auditService.record(
                    "ENTREGA_CAJA_CONFIRMADA",
                    "Venta",
                    venta.getId(),
                    cajero,
                    venta.getTurno(),
                    null,
                    auditService.change("estadoEntregaCaja", EstadoEntregaCaja.PENDIENTE, EstadoEntregaCaja.ENTREGADO),
                    auditService.change("mesero", null, venta.getUsuario().getUsername()),
                    auditService.change("efectivo", null, efectivo),
                    auditService.change("transferencia", null, transferencia));

            totalEfectivo = totalEfectivo.add(efectivo);
            totalTransferencia = totalTransferencia.add(transferencia);
        }
        return new ConfirmacionEntregaResponseDTO(porConfirmar.size(), totalEfectivo, totalTransferencia);
    }

    // ─── Internos ───────────────────────────────────────────────────

    private List<MeseroPendientesDTO> resumenPendientes(TurnoCaja turno) {
        List<Venta> ventas = ventaRepository.findByTurnoAndCanalVentaAndEstadoAndEstadoEntregaCajaOrderByFechaAsc(
                turno, CanalVenta.MESERO, EstadoVenta.DESPACHADA, EstadoEntregaCaja.PENDIENTE);
        Map<Long, VentaPagoDetalle> pagos = pagosPorVenta(ventas);

        Map<String, List<VentaMeseroItemDTO>> porMesero = new LinkedHashMap<>();
        Map<String, Usuario> meseros = new LinkedHashMap<>();
        for (Venta venta : ventas) {
            String username = venta.getUsuario().getUsername();
            meseros.putIfAbsent(username, venta.getUsuario());
            porMesero.computeIfAbsent(username, k -> new ArrayList<>())
                    .add(aItem(venta, pagos.get(venta.getId())));
        }
        return porMesero.entrySet().stream()
                .map(e -> new MeseroPendientesDTO(
                        e.getKey(),
                        meseros.get(e.getKey()).nombreParaMostrar(),
                        meseros.get(e.getKey()).esTemporal(),
                        e.getValue().size(),
                        sumar(e.getValue(), VentaMeseroItemDTO::pagoEfectivo),
                        sumar(e.getValue(), VentaMeseroItemDTO::pagoTransferencia),
                        e.getValue()))
                .toList();
    }

    private List<Venta> ventasPorIds(List<Long> ids) {
        List<Long> unicos = new ArrayList<>(new LinkedHashSet<>(ids));
        if (unicos.stream().anyMatch(Objects::isNull)) {
            throw new BadRequestException("Hay una venta sin identificador en la selección");
        }
        List<Venta> ventas = ventaRepository.findByIdInForUpdate(unicos);
        for (Long id : unicos) {
            Venta venta = ventas.stream()
                    .filter(v -> Objects.equals(v.getId(), id))
                    .findFirst()
                    .orElseThrow(() -> new BadRequestException("Venta #" + id + " no encontrada"));
            if (venta.getCanalVenta() != CanalVenta.MESERO) {
                throw new BadRequestException("La venta #" + id + " no es de un mesero");
            }
            if (venta.getEstado() != EstadoVenta.DESPACHADA) {
                throw new BadRequestException("La venta #" + id + " está " + venta.getEstado().name().toLowerCase()
                        + " y no se puede confirmar");
            }
        }
        return ventas;
    }

    private List<Venta> pendientesDeMesero(String username) {
        Usuario mesero = usuarioRepository.findByUsername(username)
                .filter(this::esMesero)
                .orElseThrow(() -> new BadRequestException("Mesero no encontrado: " + username));
        TurnoCaja turno = turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO)
                .orElseThrow(() -> new BadRequestException("No hay turno activo"));
        return ventaRepository.findPendientesMeseroForUpdate(turno, mesero.getUsername());
    }

    private Map<Long, VentaPagoDetalle> pagosPorVenta(List<Venta> ventas) {
        if (ventas.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = ventas.stream().map(Venta::getId).toList();
        return ventaPagoDetalleRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(VentaPagoDetalle::getVentaId, Function.identity()));
    }

    private List<VentaMeseroItemDTO> aItems(List<Venta> ventas) {
        Map<Long, VentaPagoDetalle> pagos = pagosPorVenta(ventas);
        return ventas.stream().map(v -> aItem(v, pagos.get(v.getId()))).toList();
    }

    private VentaMeseroItemDTO aItem(Venta venta, VentaPagoDetalle pago) {
        return new VentaMeseroItemDTO(
                venta.getId(),
                venta.getFecha(),
                venta.getTotal(),
                venta.getFormaPago(),
                pago != null ? valor(pago.getPagoEfectivo()) : BigDecimal.ZERO,
                pago != null ? valor(pago.getPagoTransferencia()) : BigDecimal.ZERO,
                venta.getEstado(),
                venta.getEstadoEntregaCaja(),
                venta.getParaLlevar());
    }

    private static boolean esPendiente(VentaMeseroItemDTO item) {
        return item.estado() == EstadoVenta.DESPACHADA && item.estadoEntregaCaja() == EstadoEntregaCaja.PENDIENTE;
    }

    private static BigDecimal sumar(List<VentaMeseroItemDTO> items, Function<VentaMeseroItemDTO, BigDecimal> campo) {
        return items.stream().map(campo).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal valor(BigDecimal monto) {
        return monto != null ? monto : BigDecimal.ZERO;
    }

    private static boolean tieneRol(Usuario usuario, String rol) {
        return usuario != null && usuario.getRol() != null && rol.equals(usuario.getRol().getNombre());
    }

    /** $ 45.000 → "$45.000" (pesos sin decimales, miles con punto). */
    private static String formatear(BigDecimal monto) {
        DecimalFormatSymbols simbolos = new DecimalFormatSymbols();
        simbolos.setGroupingSeparator('.');
        simbolos.setDecimalSeparator(',');
        DecimalFormat formato = new DecimalFormat("#,##0", simbolos);
        return "$" + formato.format(valor(monto));
    }
}
