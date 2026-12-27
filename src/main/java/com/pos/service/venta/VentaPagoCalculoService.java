package com.pos.service.venta;

import com.pos.entity.FormaPago;
import com.pos.exception.BadRequestException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Cálculos de pago de una venta (sin acceso a base de datos): forma de pago
 * resultante, pago aplicado al contado y abono parcial de fiado.
 */
@Service
public class VentaPagoCalculoService {

    /**
     * Resuelve la forma de pago real a partir de los montos recibidos.
     * Si se usa junto a una venta fiada, llamar directamente con FormaPago.FIADO.
     */
    public FormaPago resolverFormaPago(FormaPago formaPagoDeclarada, BigDecimal pagoEfectivo,
            BigDecimal pagoTransferencia) {
        // Si el caller ya sabe que es FIADO, respetarlo sin inspeccionar montos
        if (formaPagoDeclarada == FormaPago.FIADO)
            return FormaPago.FIADO;

        BigDecimal efectivo = pagoEfectivo == null ? BigDecimal.ZERO : pagoEfectivo;
        BigDecimal transferencia = pagoTransferencia == null ? BigDecimal.ZERO : pagoTransferencia;

        boolean tieneEfectivo = efectivo.compareTo(BigDecimal.ZERO) > 0;
        boolean tieneTransferencia = transferencia.compareTo(BigDecimal.ZERO) > 0;

        if (tieneTransferencia && !tieneEfectivo)
            return FormaPago.TRANSFERENCIA;
        if (tieneEfectivo && !tieneTransferencia)
            return FormaPago.EFECTIVO;
        if (tieneEfectivo && tieneTransferencia)
            return FormaPago.MIXTO;

        return formaPagoDeclarada != null ? formaPagoDeclarada : FormaPago.EFECTIVO;
    }

    /** Total de una venta ya redondeado: el dinero se maneja en pesos enteros. */
    public record TotalVenta(BigDecimal descuentoPorcentaje, BigDecimal descuentoValor, BigDecimal total) {
    }

    /**
     * Total a cobrar: (productos + domicilio) − descuento. La base y el descuento se redondean
     * al peso, para que lo que se cobra sea lo mismo que se ve (el frontend usa la misma regla).
     */
    public TotalVenta calcularTotal(BigDecimal subtotalProductos, BigDecimal valorDomicilio,
            BigDecimal descuentoPorcentaje) {
        BigDecimal base = nonNegative(subtotalProductos).add(nonNegative(valorDomicilio))
                .setScale(0, RoundingMode.HALF_UP);
        BigDecimal porcentaje = descuentoPorcentaje == null ? null
                : nonNegative(descuentoPorcentaje).setScale(2, RoundingMode.HALF_UP);
        BigDecimal descuento = porcentaje == null ? BigDecimal.ZERO
                : base.multiply(porcentaje).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
        return new TotalVenta(porcentaje, descuento, base.subtract(descuento));
    }

    /** FIADO solo es válido si la venta se registra como fiada. */
    public void validarFormaPagoContado(FormaPago formaPagoDeclarada) {
        if (formaPagoDeclarada == FormaPago.FIADO) {
            throw new BadRequestException("Para dejar la venta a crédito, regístrala como fiada");
        }
    }

    public BigDecimal nonNegative(BigDecimal value) {
        if (value == null || value.compareTo(BigDecimal.ZERO) < 0) {
            return BigDecimal.ZERO;
        }
        return value;
    }

    /**
     * Cálculo específico para abono parcial en venta fiada.
     * No exige que el pago cubra el total — el restante queda como saldo pendiente.
     */
    public PagoAplicado calcularPagoFiadoAbono(BigDecimal total, BigDecimal pagoEfectivo,
            BigDecimal pagoTransferencia) {
        BigDecimal totalVenta = total == null ? BigDecimal.ZERO : total;
        BigDecimal efectivoRecibido = nonNegative(pagoEfectivo);
        BigDecimal transferenciaRecibida = nonNegative(pagoTransferencia);

        if (transferenciaRecibida.compareTo(totalVenta) > 0) {
            throw new BadRequestException("La transferencia no puede superar el total de la venta");
        }

        BigDecimal faltante = totalVenta.subtract(transferenciaRecibida);
        BigDecimal efectivoAplicado = efectivoRecibido.min(faltante);
        BigDecimal cambio = efectivoRecibido.subtract(efectivoAplicado);

        return new PagoAplicado(efectivoAplicado, transferenciaRecibida, efectivoRecibido, transferenciaRecibida,
                cambio);
    }

    public PagoAplicado calcularPagoAplicado(BigDecimal total, BigDecimal pagoEfectivo, BigDecimal pagoTransferencia,
            String mensajeInsuficiente) {
        BigDecimal totalVenta = total == null ? BigDecimal.ZERO : total;
        BigDecimal efectivoRecibido = nonNegative(pagoEfectivo);
        BigDecimal transferenciaRecibida = nonNegative(pagoTransferencia);

        if (transferenciaRecibida.compareTo(totalVenta) > 0) {
            throw new BadRequestException("La transferencia no puede superar el total de la venta");
        }

        BigDecimal faltanteDespuesTransferencia = totalVenta.subtract(transferenciaRecibida);
        if (efectivoRecibido.add(transferenciaRecibida).compareTo(totalVenta) < 0) {
            throw new BadRequestException(mensajeInsuficiente);
        }

        BigDecimal efectivoAplicado = efectivoRecibido.min(faltanteDespuesTransferencia);
        BigDecimal cambio = efectivoRecibido.subtract(efectivoAplicado);
        if (cambio.compareTo(totalVenta.max(BigDecimal.valueOf(100000))) > 0) {
            throw new BadRequestException("El efectivo recibido supera un cambio razonable para la venta");
        }

        return new PagoAplicado(
                efectivoAplicado,
                transferenciaRecibida,
                efectivoRecibido,
                transferenciaRecibida,
                cambio);
    }
}
