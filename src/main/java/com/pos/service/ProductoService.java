package com.pos.service;

import com.pos.dto.producto.ProductoVentaDTO;
import com.pos.dto.producto.ProductosVentaHoyDTO;
import com.pos.entity.MenuDiario;
import com.pos.entity.Producto;
import com.pos.entity.TipoVentaProducto;
import com.pos.repository.InventarioDiarioRepository;
import com.pos.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.pos.exception.ResourceNotFoundException;
import com.pos.exception.BadRequestException;
import com.pos.repository.MenuDiarioRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductoService {

    private final ProductoRepository productoRepository;
    private final InventarioDiarioRepository inventarioDiarioRepository;
    private final MenuDiarioRepository menuDiarioRepository;
    private final FechaOperativaService fechaOperativaService;
    private final AuditService auditService;
    private final ActorResolver actorResolver;

    public Producto crear(Producto producto) {
        if (producto == null) {
            throw new BadRequestException("Producto no puede ser nulo");
        }
        Producto guardado = productoRepository.save(producto);
        auditService.record(
                "PRODUCTO_CREADO",
                "Producto",
                guardado.getId(),
                actorResolver.currentActorOrNull(),
                null,
                null,
                auditService.change("nombre", null, guardado.getNombre()),
                auditService.change("precio", null, guardado.getPrecio())
        );
        return guardado;
    }

    public List<Producto> listar() {
        return productoRepository.findAllWithCategoria();
    }

    public Producto obtenerPorId(Long id) {
        if (id == null) {
            throw new BadRequestException("ID no puede ser nulo");
        }
        return productoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado"));
    }


    public Producto actualizar(Long id, Producto producto) {
        Producto existente = obtenerPorId(id);
        var actor = actorResolver.currentActorOrNull();
        var precioAnterior = existente.getPrecio();
        var nombreAnterior = existente.getNombre();
        existente.setNombre(producto.getNombre());
        existente.setPrecio(producto.getPrecio());
        existente.setActivo(producto.getActivo());
        existente.setCategoria(producto.getCategoria());
        existente.setTipoVenta(producto.getTipoVenta());
        existente.setContarPorciones(producto.getContarPorciones());
        Producto guardado = productoRepository.save(existente);
        auditService.record(
                "PRODUCTO_ACTUALIZADO",
                "Producto",
                guardado.getId(),
                actor,
                null,
                null,
                auditService.change("nombre", nombreAnterior, guardado.getNombre()),
                auditService.change("precio", precioAnterior, guardado.getPrecio()),
                auditService.change("activo", null, guardado.getActivo())
        );
        return guardado;
    }

    /** Un producto ya vendido no se borra: las ventas lo necesitan. */
    @Transactional
    public void eliminar(Long id) {
        if (id == null) {
            throw new BadRequestException("ID no puede ser nulo");
        }
        Producto producto = obtenerPorId(id);
        auditService.record(
                "PRODUCTO_ELIMINADO",
                "Producto",
                producto.getId(),
                actorResolver.currentActorOrNull(),
                null,
                null,
                auditService.change("nombre", producto.getNombre(), null),
                auditService.change("precio", producto.getPrecio(), null)
        );
        try {
            productoRepository.delete(producto);
            productoRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new BadRequestException(producto.getNombre()
                    + " ya tiene ventas o inventario y no se puede eliminar. Desactívalo para dejar de venderlo.");
        }
    }

   public ProductosVentaHoyDTO productosVentaHoy() {

        // 1️⃣ Menú activo hoy
        MenuDiario menuActivo = menuDiarioRepository
                .findByFechaAndActivoTrue(fechaOperativaService.obtenerFechaOperativa())
                .orElse(null);

        // 2️⃣ Inventario del menú (si existe)
        List<ProductoVentaDTO> menuDiario = List.of();

        if (menuActivo != null) {
            menuDiario = inventarioDiarioRepository
                    .findByMenuDiarioWithProducto(menuActivo)
                    .stream()
                    .filter(inv -> Boolean.TRUE.equals(inv.getProducto().getActivo()))
                    .map(inv -> new ProductoVentaDTO(
                            inv.getProducto().getId(),
                            inv.getProducto().getNombre(),
                            inv.getProducto().getPrecio(),
                            inv.getAgotado(),
                            inv.getProducto().getCategoria() != null
                                    ? inv.getProducto().getCategoria().getNombre()
                                    : "Sin categoria"
                    ))
                    .toList();
        }

        // 3️⃣ Siempre disponibles
        List<ProductoVentaDTO> siempreDisponibles =
                productoRepository
                        .findByTipoVentaAndActivoTrueWithCategoria(
                                TipoVentaProducto.SIEMPRE_DISPONIBLE
                        )
                        .stream()
                        .map(p -> new ProductoVentaDTO(
                                p.getId(),
                                p.getNombre(),
                                p.getPrecio(),
                                false,
                                p.getCategoria() != null
                                        ? p.getCategoria().getNombre()
                                        : "Sin categoria"
                        ))
                        .toList();

        return ProductosVentaHoyDTO.builder()
                .menuDiario(menuDiario)
                .siempreDisponibles(siempreDisponibles)
                .build();
    }

    
}
