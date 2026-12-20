package com.pos.service.venta;

import com.pos.dto.venta.VentaDespachoDTO;
import com.pos.entity.CondicionPago;
import com.pos.entity.EstadoVenta;
import com.pos.entity.FormaPago;
import com.pos.entity.TipoVenta;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.entity.VentaDetalle;
import com.pos.exception.BadRequestException;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.AuditService;
import com.pos.service.MovimientoFinancieroService;
import com.pos.service.VentaPagoDetalleService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Operaciones sobre domicilios en proceso: ajustar el valor del domicilio,
 * imprimir mientras está en proceso y despachar cobrando el pago.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class VentaDomicilioService {

    private final VentaRepository ventaRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final VentaPagoDetalleService ventaPagoDetalleService;
    private final MovimientoFinancieroService movimientoFinancieroService;
    private final AuditService auditService;
    private final VentaPagoCalculoService pagoCalculo;
    private final VentaImpresionService impresion;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public Venta despacharVenta(Long ventaId, VentaDespachoDTO dto, Usuario usuario) {
        Venta venta = ventaRepository.findByIdWithDetallesForUpdate(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));

        if (venta.getTipoVenta() != TipoVenta.DOMICILIO) {
            throw new BadRequestException("Solo domicilios se despachan");
        }

        if (venta.getEstado() != EstadoVenta.EN_PROCESO) {
            throw new BadRequestException("La venta no esta en proceso");
        }

        if (!"CAJA".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("Solo CAJA puede despachar");
        }

        if (dto == null) {
            throw new BadRequestException("Debe informar el pago para despachar la venta");
        }

        TurnoCaja turno = venta.getTurno();
        BigDecimal pagoEfectivo = pagoCalculo.nonNegative(dto.pagoEfectivo());
        BigDecimal pagoTransferencia = pagoCalculo.nonNegative(dto.pagoTransferencia());

        boolean esFiado = venta.getCondicionPago() == CondicionPago.FIADO;
        PagoAplicado pagoAplicado = esFiado
                ? PagoAplicado.cero()
                : pagoCalculo.calcularPagoAplicado(venta.getTotal(), pagoEfectivo, pagoTransferencia,
                        "El pago es insuficiente para despachar la venta");

        log.info("[DESPACHO] ventaId={} esFiado={} total={} efectivo={} transf={} saldoPendiente={}",
                venta.getId(), esFiado, venta.getTotal(), pagoEfectivo, pagoTransferencia,
                esFiado ? venta.getTotal() : BigDecimal.ZERO);

        venta.setEstado(EstadoVenta.DESPACHADA);
        venta.setFormaPago(esFiado ? FormaPago.FIADO
                : pagoCalculo.resolverFormaPago(dto.formaPago(), pagoEfectivo, pagoTransferencia));
        venta.setSaldoPendiente(esFiado ? venta.getTotal() : BigDecimal.ZERO);
        if (!esFiado) {
            turno.setTotalVentas(turno.getTotalVentas().add(pagoAplicado.totalAplicado()));
        }

        turnoCajaRepository.save(turno);
        Venta ventaGuardada = ventaRepository.save(venta);
        ventaPagoDetalleService.guardar(
                ventaGuardada.getId(),
                pagoAplicado.efectivoAplicado(),
                pagoAplicado.transferenciaAplicada(),
                pagoAplicado.efectivoRecibido(),
                pagoAplicado.transferenciaRecibida(),
                pagoAplicado.cambioEfectivo());
        if (esFiado) {
            movimientoFinancieroService.registrarVentaFiada(ventaGuardada, usuario);
        } else {
            movimientoFinancieroService.registrarVentaContado(
                    ventaGuardada,
                    usuario,
                    pagoAplicado.efectivoAplicado(),
                    pagoAplicado.transferenciaAplicada());
        }
        auditService.record(
                "VENTA_DESPACHADA",
                "Venta",
                ventaGuardada.getId(),
                usuario,
                turno,
                null,
                auditService.change("estado", EstadoVenta.EN_PROCESO, EstadoVenta.DESPACHADA),
                auditService.change("pagoEfectivo", null, pagoAplicado.efectivoAplicado()),
                auditService.change("pagoTransferencia", null, pagoAplicado.transferenciaAplicada()));

        if (impresion.isFacturaAutoEnabled() && !esFiado) {
            // Se imprime tras el commit (VentaImpresionListener) para no bloquear el turno con la impresora
            eventPublisher.publishEvent(new VentaFacturaPendienteEvent(
                    ventaGuardada.getId(), pagoAplicado.efectivoAplicado(), pagoAplicado.transferenciaAplicada()));
        }

        return ventaGuardada;
    }

    @Transactional
    public Venta actualizarValorDomicilio(Long ventaId, BigDecimal valorDomicilio, Usuario usuario) {
        Venta venta = ventaRepository.findByIdWithDetallesForUpdate(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));

        validarOperacionEnProcesoDomicilio(venta, usuario);

        if (valorDomicilio == null || valorDomicilio.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("El valor del domicilio es invalido");
        }

        BigDecimal anterior = venta.getValorDomicilio();
        venta.setValorDomicilio(valorDomicilio);
        recalcularTotales(venta);

        Venta guardada = ventaRepository.save(venta);
        auditService.record(
                "VENTA_VALOR_DOMICILIO_ACTUALIZADO",
                "Venta",
                guardada.getId(),
                usuario,
                guardada.getTurno(),
                null,
                auditService.change("valorDomicilio", anterior, valorDomicilio),
                auditService.change("total", null, guardada.getTotal()));
        return guardada;
    }

    public Venta imprimirFacturaEnProceso(Long ventaId, Usuario usuario) {
        Venta venta = ventaRepository.findById(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));

        validarOperacionEnProcesoDomicilio(venta, usuario);
        impresion.imprimirFacturaSeguro(venta);
        auditService.record("VENTA_FACTURA_REIMPRESA", "Venta", venta.getId(), usuario, venta.getTurno(), null);
        return venta;
    }

    public Venta imprimirTicketCocinaEnProceso(Long ventaId, Usuario usuario) {
        Venta venta = ventaRepository.findById(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));

        validarOperacionEnProcesoDomicilio(venta, usuario);
        impresion.imprimirTicketCocinaSeguro(venta);
        auditService.record("VENTA_COCINA_REIMPRESA", "Venta", venta.getId(), usuario, venta.getTurno(), null);
        return venta;
    }

    private void validarOperacionEnProcesoDomicilio(Venta venta, Usuario usuario) {
        if (venta.getTipoVenta() != TipoVenta.DOMICILIO) {
            throw new BadRequestException("Esta operacion aplica solo a ventas domicilio");
        }
        if (venta.getEstado() != EstadoVenta.EN_PROCESO) {
            throw new BadRequestException("Solo se permite cuando la venta esta en proceso");
        }
        if (usuario == null || usuario.getRol() == null) {
            throw new BadRequestException("Usuario no valido");
        }
        if (!esPedidoPorCaja(usuario) && !"DOMI".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("No autorizado para esta operacion");
        }
    }

    private void recalcularTotales(Venta venta) {
        BigDecimal subtotalProductos = venta.getDetalles() == null
                ? BigDecimal.ZERO
                : venta.getDetalles().stream()
                        .map(VentaDetalle::getSubtotal)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal base = subtotalProductos.add(
                venta.getValorDomicilio() == null ? BigDecimal.ZERO : venta.getValorDomicilio());

        BigDecimal descuentoValor = BigDecimal.ZERO;
        if (venta.getDescuentoPorcentaje() != null
                && venta.getDescuentoPorcentaje().compareTo(BigDecimal.ZERO) > 0) {
            descuentoValor = base
                    .multiply(venta.getDescuentoPorcentaje())
                    .divide(BigDecimal.valueOf(100));
        }

        venta.setDescuentoValor(descuentoValor);
        venta.setTotal(base.subtract(descuentoValor));
    }

    private boolean esPedidoPorCaja(Usuario usuario) {
        return usuario != null
                && usuario.getRol() != null
                && "CAJA".equals(usuario.getRol().getNombre());
    }
}
