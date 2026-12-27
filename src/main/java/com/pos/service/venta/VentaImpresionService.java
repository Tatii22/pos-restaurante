package com.pos.service.venta;

import com.pos.dto.venta.VentaCocinaPreviewDTO;
import com.pos.dto.venta.VentaDetalleCreateDTO;
import com.pos.entity.Producto;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.entity.VentaDetalle;
import com.pos.exception.BadRequestException;
import com.pos.repository.ProductoRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.AuditService;
import com.pos.service.ConfiguracionService;
import com.pos.service.ImpresoraTtermicaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Impresión de facturas y tickets de cocina. En la impresión automática un fallo no
 * interrumpe la venta: se registra en el log y se continúa. Cuando alguien pide
 * imprimir ({@code ...Obligatoria}) sí se le avisa que no salió.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class VentaImpresionService {

    private final ImpresoraTtermicaService impresoraTtermicaService;
    private final ConfiguracionService configuracionService;
    private final ProductoRepository productoRepository;
    private final VentaRepository ventaRepository;
    private final AuditService auditService;

    /** Devuelve el aviso para quien vende si la comanda no salió, o null si todo fue bien. */
    public String imprimirTicketCocinaPreview(VentaCocinaPreviewDTO dto, Usuario usuario) {
        String rol = usuario != null && usuario.getRol() != null ? usuario.getRol().getNombre() : null;
        if (!"CAJA".equals(rol) && !"MESERO".equals(rol)) {
            throw new BadRequestException("Solo CAJA o MESERO pueden imprimir el ticket de cocina previo");
        }

        if (!isCocinaAutoEnabled()) {
            return null;
        }

        if (dto == null || dto.detalles() == null || dto.detalles().isEmpty()) {
            throw new BadRequestException("Debe enviar al menos un producto");
        }

        Venta ventaPreview = new Venta();
        ventaPreview.setId(System.currentTimeMillis());
        ventaPreview.setFecha(LocalDateTime.now());
        ventaPreview.setClienteNombre(dto.clienteNombre());
        ventaPreview.setParaLlevar(Boolean.TRUE.equals(dto.paraLlevar()));
        if ("MESERO".equals(rol)) {
            // La comanda previa también indica qué mesero tomó el pedido
            ventaPreview.setUsuario(usuario);
            ventaPreview.setCanalVenta(com.pos.entity.CanalVenta.MESERO);
        }

        List<VentaDetalle> detalles = new ArrayList<>();
        for (VentaDetalleCreateDTO d : dto.detalles()) {
            if (d.productoId() == null || d.cantidad() == null || d.cantidad() <= 0) {
                throw new BadRequestException("Detalle de producto invalido");
            }

            Producto producto = productoRepository.findById(d.productoId())
                    .orElseThrow(() -> new BadRequestException("Producto no existe"));

            VentaDetalle detalle = VentaDetalle.builder()
                    .venta(ventaPreview)
                    .producto(producto)
                    .cantidad(d.cantidad())
                    .precioUnitario(producto.getPrecio())
                    .subtotal(producto.getPrecio().multiply(BigDecimal.valueOf(d.cantidad())))
                    .observacion(d.observacion())
                    .build();
            detalles.add(detalle);
        }

        ventaPreview.setDetalles(detalles);
        try {
            impresoraTtermicaService.imprimirTicketCocina(ventaPreview);
            return null;
        } catch (Exception ex) {
            log.warn("No se pudo imprimir la comanda previa", ex);
            return "La comanda no se imprimió. Revisa la impresora y avísale a la cocina";
        }
    }

    public Venta reimprimirFactura(Long ventaId, Usuario usuario) {
        Venta venta = obtenerConDetalles(ventaId);
        imprimirFacturaObligatoria(venta);
        auditService.record("VENTA_FACTURA_REIMPRESA", "Venta", venta.getId(), usuario, venta.getTurno(), null);
        return venta;
    }

    public Venta reimprimirTicketCocina(Long ventaId, Usuario usuario) {
        Venta venta = obtenerConDetalles(ventaId);
        imprimirTicketCocinaObligatorio(venta);
        auditService.record("VENTA_COCINA_REIMPRESA", "Venta", venta.getId(), usuario, venta.getTurno(), null);
        return venta;
    }

    public void imprimirFacturaObligatoria(Venta venta) {
        try {
            impresoraTtermicaService.imprimirFactura(venta);
        } catch (Exception ex) {
            log.warn("No se pudo imprimir factura de la venta {}", venta.getId(), ex);
            throw new BadRequestException("La factura no se imprimió. Revisa que la impresora esté encendida y conectada");
        }
    }

    public void imprimirFacturaSeguro(Venta venta, BigDecimal pagoEfectivo, BigDecimal pagoTransferencia) {
        try {
            impresoraTtermicaService.imprimirFactura(venta, pagoEfectivo, pagoTransferencia);
        } catch (Exception ex) {
            log.warn("No se pudo imprimir factura de la venta {}", venta.getId(), ex);
        }
    }

    public void imprimirTicketCocinaObligatorio(Venta venta) {
        try {
            impresoraTtermicaService.imprimirTicketCocina(venta);
        } catch (Exception ex) {
            log.warn("No se pudo imprimir ticket de cocina para la venta {}", venta.getId(), ex);
            throw new BadRequestException("La comanda no se imprimió. Revisa que la impresora esté encendida y conectada");
        }
    }

    public boolean isFacturaAutoEnabled() {
        try {
            return configuracionService.obtener().imprimirFacturaAuto();
        } catch (Exception ex) {
            log.warn("No se pudo leer configuracion de impresion de factura, se usara habilitada por defecto", ex);
            return true;
        }
    }

    public boolean isCocinaAutoEnabled() {
        try {
            return configuracionService.obtener().imprimirCocinaAuto();
        } catch (Exception ex) {
            log.warn("No se pudo leer configuracion de impresion de cocina, se usara habilitada por defecto", ex);
            return true;
        }
    }

    private Venta obtenerConDetalles(Long ventaId) {
        return ventaRepository.findByIdWithDetalles(ventaId)
                .orElseThrow(() -> new BadRequestException("Venta no encontrada"));
    }
}
