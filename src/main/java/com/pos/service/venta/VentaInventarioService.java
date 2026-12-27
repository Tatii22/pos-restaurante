package com.pos.service.venta;

import com.pos.entity.InventarioDiario;
import com.pos.entity.MenuDiario;
import com.pos.entity.Producto;
import com.pos.entity.Venta;
import com.pos.entity.VentaDetalle;
import com.pos.exception.BadRequestException;
import com.pos.repository.InventarioDiarioRepository;
import com.pos.repository.MenuDiarioRepository;
import com.pos.service.FechaOperativaService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Movimientos de stock del menú del día ligados a ventas: descontar al vender y
 * devolver al cancelar o anular.
 */
@Service
@RequiredArgsConstructor
public class VentaInventarioService {

    private final InventarioDiarioRepository inventarioDiarioRepository;
    private final MenuDiarioRepository menuDiarioRepository;
    private final FechaOperativaService fechaOperativaService;

    /** Menú activo de la fecha operativa; falla si no hay. */
    public MenuDiario obtenerMenuActivoOperativo() {
        return menuDiarioRepository
                .findByFechaAndActivoTrue(fechaOperativaService.obtenerFechaOperativa())
                .orElseThrow(() -> new BadRequestException("No hay menu activo hoy"));
    }

    /** Descuenta las porciones y devuelve de qué inventario salieron (null si el plato no las cuenta). */
    public Long descontarStock(Producto producto, MenuDiario menuActivo, int cantidad) {
        InventarioDiario inv = obtenerInventarioParaActualizar(
                producto,
                menuActivo,
                "Producto no esta en el menu");

        // Sin conteo de porciones (sopas): basta con que esté en el menú de hoy
        if (!producto.cuentaPorciones()) {
            return null;
        }

        if (inv.getStockActual() < cantidad) {
            throw new BadRequestException("Stock insuficiente");
        }

        inv.setStockActual(inv.getStockActual() - cantidad);
        inv.setAgotado(inv.getStockActual() <= 0);
        inventarioDiarioRepository.save(inv);
        return inv.getId();
    }

    /**
     * Devuelve exactamente las porciones que la venta descontó y al mismo inventario. Si ese
     * inventario ya no existe (se abrió otro turno, que arma su propio menú) no hay a dónde
     * devolverlas y la venta se cancela o anula igual.
     */
    public void devolverInventario(Venta venta) {
        for (VentaDetalle detalle : venta.getDetalles()) {
            if (detalle.getInventarioId() == null) {
                continue;
            }
            inventarioDiarioRepository.findByIdForUpdate(detalle.getInventarioId()).ifPresent(inv -> {
                inv.setStockActual(inv.getStockActual() + detalle.getCantidad());
                inv.setAgotado(inv.getStockActual() <= 0);
                inventarioDiarioRepository.save(inv);
            });
        }
    }

    private InventarioDiario obtenerInventarioParaActualizar(Producto producto, MenuDiario menuDiario,
            String errorMessage) {
        return inventarioDiarioRepository.findByProductoAndMenuDiarioForUpdate(producto, menuDiario)
                .orElseThrow(() -> new BadRequestException(errorMessage));
    }
}
