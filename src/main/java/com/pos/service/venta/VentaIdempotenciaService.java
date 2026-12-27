package com.pos.service.venta;

import com.pos.dto.venta.VentaCreateDTO;
import com.pos.dto.venta.VentaDetalleCreateDTO;
import com.pos.entity.CondicionPago;
import com.pos.entity.TipoVenta;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.entity.VentaDetalle;
import com.pos.entity.VentaPagoDetalle;
import com.pos.exception.BadRequestException;
import com.pos.repository.VentaPagoDetalleRepository;
import com.pos.repository.VentaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Evita registrar dos veces el mismo pedido cuando el frontend lo reintenta (doble toque, red
 * lenta, respuesta perdida). El frontend manda una clave por pedido (cabecera Idempotency-Key).
 */
@Service
@RequiredArgsConstructor
public class VentaIdempotenciaService {

    private static final int LARGO_MAXIMO = 64;

    private final VentaRepository ventaRepository;
    private final VentaPagoDetalleRepository ventaPagoDetalleRepository;

    /** Clave lista para guardar; null si la petición no la trae. */
    public static String normalizar(String clave) {
        if (clave == null || clave.isBlank()) {
            return null;
        }
        String limpia = clave.trim();
        if (limpia.length() > LARGO_MAXIMO) {
            throw new BadRequestException("La clave de la petición no puede superar " + LARGO_MAXIMO + " caracteres");
        }
        return limpia;
    }

    /**
     * La venta que ya se registró con esa clave, o null si es nueva. Llamar con el turno bloqueado:
     * dos peticiones iguales a la vez se atienden de una en una y la segunda encuentra a la primera.
     */
    public Venta buscarRepetida(String clave, VentaCreateDTO dto, Usuario usuario) {
        if (clave == null) {
            return null;
        }
        Venta previa = ventaRepository.findByClaveIdempotencia(clave).orElse(null);
        if (previa != null && !esLaMisma(previa, dto, usuario)) {
            // Se registró, pero la caja cambió algo antes de reintentar: no se pueden mezclar
            throw new BadRequestException("Este pedido ya quedó registrado con el número "
                    + previa.getNumeroEnTurno() + " y con otros datos. Revísalo antes de cobrar y vacía el pedido para empezar uno nuevo");
        }
        return previa;
    }

    private boolean esLaMisma(Venta venta, VentaCreateDTO dto, Usuario usuario) {
        boolean esFiado = Boolean.TRUE.equals(dto.fiado());
        return Objects.equals(venta.getUsuario().getId(), usuario.getId())
                && venta.getTipoVenta() == dto.tipoVenta()
                && (venta.getCondicionPago() == CondicionPago.FIADO) == esFiado
                && iguales(venta.getDescuentoPorcentaje(), dto.descuentoPorcentaje())
                && iguales(venta.getValorDomicilio(), dto.valorDomicilio())
                && productosDe(venta).equals(productosDe(dto))
                && (dto.tipoVenta() == TipoVenta.DOMICILIO || mismoPago(venta, dto));
    }

    private boolean mismoPago(Venta venta, VentaCreateDTO dto) {
        VentaPagoDetalle pago = ventaPagoDetalleRepository.findById(venta.getId()).orElse(null);
        return iguales(pago != null ? pago.getRecibidoEfectivo() : null, dto.pagoEfectivo())
                && iguales(pago != null ? pago.getRecibidoTransferencia() : null, dto.pagoTransferencia());
    }

    private static Map<Long, Integer> productosDe(Venta venta) {
        return venta.getDetalles().stream().collect(Collectors.toMap(
                d -> d.getProducto().getId(), VentaDetalle::getCantidad, Integer::sum));
    }

    private static Map<Long, Integer> productosDe(VentaCreateDTO dto) {
        return dto.detalles().stream().collect(Collectors.toMap(
                VentaDetalleCreateDTO::productoId, VentaDetalleCreateDTO::cantidad, Integer::sum));
    }

    private static boolean iguales(BigDecimal a, BigDecimal b) {
        return (a == null ? BigDecimal.ZERO : a).compareTo(b == null ? BigDecimal.ZERO : b) == 0;
    }
}
