package com.pos.service;

import com.pos.dto.menu.ArmarMenuDTO;
import com.pos.entity.InventarioDiario;
import com.pos.entity.MenuDiario;
import com.pos.entity.Producto;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.Usuario;
import com.pos.exception.BadRequestException;
import com.pos.repository.InventarioDiarioRepository;
import com.pos.repository.MenuDiarioRepository;
import com.pos.repository.TurnoCajaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class MenuDiarioService {

    private final MenuDiarioRepository menuDiarioRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final InventarioDiarioRepository inventarioDiarioRepository;
    private final InventarioDiarioService inventarioDiarioService;
    private final ProductoService productoService;
    private final FechaOperativaService fechaOperativaService;
    private final AuditService auditService;

    @Transactional
    public MenuDiario crearMenuHoy(Usuario usuario) {
        turnoCajaRepository.bloquearTurnoAbierto();
        LocalDate hoy = fechaOperativaService.obtenerFechaOperativa();

        MenuDiario menuExistente = menuDiarioRepository.findByFecha(hoy).orElse(null);
        if (menuExistente != null && Boolean.TRUE.equals(menuExistente.getActivo())) {
            // Ya hay menú: repetir la petición no borra los platos ni las porciones vendidas.
            // Quien lo deja vacío para volver a armarlo es la apertura del turno.
            return menuExistente;
        }
        if (menuExistente != null) {
            // Estaba inactivo: vuelve sin los platos que tuviera
            inventarioDiarioRepository.deleteByMenuDiario(menuExistente);
            menuExistente.setActivo(true);
            menuExistente.setListo(false);
            menuExistente.setUsuario(usuario);
            return menuDiarioRepository.save(menuExistente);
        }

        MenuDiario menu = MenuDiario.builder()
                .fecha(hoy)
                .usuario(usuario)
                .activo(true)
                .build();

        return menuDiarioRepository.save(menu);
    }

    /** Menú activo de la fecha operativa, si ya se creó. */
    public Optional<MenuDiario> buscarMenuActivo() {
        return menuDiarioRepository.findByFechaAndActivoTrue(fechaOperativaService.obtenerFechaOperativa());
    }

    /** "Empezar a vender": cierra el armado del menú del turno. Idempotente. */
    @Transactional
    public MenuDiario marcarListo(Usuario usuario) {
        turnoCajaRepository.bloquearTurnoAbierto();
        MenuDiario menu = buscarMenuActivo()
                .orElseThrow(() -> new BadRequestException("Agrega al menos un plato al menú de hoy"));
        if (inventarioDiarioRepository.findByMenuDiario(menu).isEmpty()) {
            throw new BadRequestException("Agrega al menos un plato al menú de hoy");
        }
        if (Boolean.TRUE.equals(menu.getListo())) {
            return menu;
        }
        menu.setListo(true);
        MenuDiario guardado = menuDiarioRepository.save(menu);
        auditService.record(
                "MENU_DIA_LISTO",
                "MenuDiario",
                guardado.getId(),
                usuario,
                null,
                null,
                auditService.change("listo", false, true)
        );
        return guardado;
    }

    /**
     * Deja el menú de hoy con exactamente estos platos y lo marca listo; o se guardan todos o
     * ninguno. Si el menú ya estaba listo no cambia nada (doble toque o reintento).
     */
    @Transactional
    public MenuDiario armar(List<ArmarMenuDTO.Plato> platos, Usuario usuario) {
        turnoCajaRepository.bloquearTurnoAbierto();
        MenuDiario menu = buscarMenuActivo().orElseGet(() -> crearMenuHoy(usuario));
        if (Boolean.TRUE.equals(menu.getListo())) {
            return menu;
        }

        // Puede haber platos de un armado anterior que no se terminó
        Map<Long, InventarioDiario> anteriores = new HashMap<>();
        inventarioDiarioRepository.findByMenuDiarioWithProducto(menu)
                .forEach(inv -> anteriores.put(inv.getProducto().getId(), inv));

        for (ArmarMenuDTO.Plato plato : platos) {
            Producto producto = productoService.obtenerPorId(plato.productoId());
            if (!Boolean.TRUE.equals(producto.getActivo()) || producto.getTipoVenta() != TipoVentaProducto.MENU_DIARIO) {
                throw new BadRequestException(producto.getNombre() + " ya no está disponible para el menú del día");
            }
            InventarioDiario anterior = anteriores.remove(producto.getId());
            if (anterior == null) {
                inventarioDiarioService.crearInventario(producto.getId(), plato.porciones());
            } else if (producto.cuentaPorciones()) {
                cambiarPorciones(anterior, plato.porciones());
            }
        }

        for (InventarioDiario sobrante : anteriores.values()) {
            // Un mesero pudo venderlo: si se quita, esa venta ya no se podría anular
            if (vendidas(sobrante) > 0) {
                throw new BadRequestException(
                        "Ya se vendió " + sobrante.getProducto().getNombre() + ": no se puede quitar del menú de hoy");
            }
            inventarioDiarioRepository.delete(sobrante);
        }
        inventarioDiarioRepository.flush();
        return marcarListo(usuario);
    }

    private void cambiarPorciones(InventarioDiario inv, Integer porciones) {
        if (porciones == null) {
            throw new BadRequestException("Indica cuántas porciones hay de " + inv.getProducto().getNombre());
        }
        int quedan = Math.max(0, porciones - vendidas(inv));
        inv.setStockInicial(porciones);
        inv.setStockActual(quedan);
        inv.setAgotado(quedan == 0);
        inventarioDiarioRepository.save(inv);
    }

    private static int vendidas(InventarioDiario inv) {
        return inv.getStockInicial() - inv.getStockActual();
    }

    @Transactional
    public void reiniciarMenuParaNuevoTurno(Usuario usuario) {
        LocalDate hoy = fechaOperativaService.obtenerFechaOperativa();
        MenuDiario menu = menuDiarioRepository.findByFechaAndActivoTrue(hoy)
                .orElseGet(() -> menuDiarioRepository.save(MenuDiario.builder()
                        .fecha(hoy)
                        .usuario(usuario)
                        .activo(true)
                        .build()));

        inventarioDiarioRepository.deleteByMenuDiario(menu);
        // El turno nuevo arma su propio menú: hasta "Empezar a vender" no está listo
        menu.setListo(false);
        menuDiarioRepository.save(menu);
        auditService.record(
                "MENU_TURNO_REINICIADO",
                "MenuDiario",
                menu.getId(),
                usuario,
                null,
                "Apertura de turno — inventario limpiado",
                auditService.change("activo", null, menu.getActivo())
        );
    }
}
