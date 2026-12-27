package com.pos.service;

import com.pos.entity.MenuDiario;
import com.pos.entity.Usuario;
import com.pos.exception.BadRequestException;
import com.pos.repository.InventarioDiarioRepository;
import com.pos.repository.MenuDiarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class MenuDiarioService {

    private final MenuDiarioRepository menuDiarioRepository;
    private final InventarioDiarioRepository inventarioDiarioRepository;
    private final FechaOperativaService fechaOperativaService;
    private final AuditService auditService;

    @Transactional
    public MenuDiario crearMenuHoy(Usuario usuario) {
        LocalDate hoy = fechaOperativaService.obtenerFechaOperativa();

        // Idempotente por dia: si ya existe registro (activo o inactivo), se reutiliza.
        MenuDiario menuExistente = menuDiarioRepository.findByFecha(hoy).orElse(null);
        if (menuExistente != null) {
            // Si se reutiliza el menu del dia, se limpia inventario previo para evitar
            // errores "Producto ya existe" al iniciar un nuevo turno.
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
