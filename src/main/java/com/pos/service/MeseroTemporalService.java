package com.pos.service;

import com.pos.dto.mesero.MeseroLoginOpcionDTO;
import com.pos.dto.mesero.MeseroPinDTO;
import com.pos.dto.mesero.MeseroTemporalCreadoDTO;
import com.pos.dto.mesero.MeseroTemporalDTO;
import com.pos.entity.EstadoTurno;
import com.pos.entity.Rol;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.exception.BadRequestException;
import com.pos.exception.TooManyRequestsException;
import com.pos.exception.UnauthorizedException;
import com.pos.repository.RolRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.UsuarioRepository;
import com.pos.repository.VentaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * Meseros temporales: los crea la caja durante su turno con solo un nombre y
 * entran con un PIN de 4 dígitos. Al cerrar el turno se desactivan.
 *
 * <p>Venden, se confirman y bloquean el cierre igual que los meseros fijos: para
 * el resto del sistema son usuarios con rol MESERO.
 */
@Service
@RequiredArgsConstructor
public class MeseroTemporalService {

    public static final String PREFIJO_USERNAME = "mt-";
    static final int MAX_INTENTOS = 5;
    static final Duration DURACION_BLOQUEO = Duration.ofMinutes(5);

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UsuarioRepository usuarioRepository;
    private final RolRepository rolRepository;
    private final TurnoCajaRepository turnoCajaRepository;
    private final VentaRepository ventaRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    // ─── Gestión de la caja ─────────────────────────────────────────

    @Transactional
    public MeseroTemporalCreadoDTO crear(String nombreIngresado, Usuario cajero) {
        validarCaja(cajero);
        TurnoCaja turno = turnoCajaRepository.bloquearTurnoAbierto()
                .orElseThrow(() -> new BadRequestException("Abre el turno antes de agregar meseros"));

        String nombre = normalizarNombre(nombreIngresado);
        if (nombre.isEmpty()) {
            throw new BadRequestException("El nombre es obligatorio");
        }
        if (usuarioRepository.existsByTurnoAndTemporalTrueAndNombreVisibleIgnoreCase(turno, nombre)) {
            throw new BadRequestException("Ya hay un mesero llamado " + nombre + " en este turno. Usa otro nombre");
        }

        Rol rolMesero = rolRepository.findByNombre("MESERO")
                .orElseThrow(() -> new BadRequestException("No existe el rol MESERO"));

        String pin = generarPin();
        Usuario mesero = usuarioRepository.save(Usuario.builder()
                .username(generarUsername(turno, nombre))
                .password(passwordEncoder.encode(pin))
                .rol(rolMesero)
                .activo(true)
                .temporal(true)
                .nombreVisible(nombre)
                .turno(turno)
                .intentosFallidos(0)
                .build());

        auditService.record(
                "MESERO_TEMPORAL_CREADO", "Usuario", mesero.getId(), cajero, turno, null,
                auditService.change("nombre", null, nombre),
                auditService.change("username", null, mesero.getUsername()));

        return new MeseroTemporalCreadoDTO(mesero.getId(), nombre, pin);
    }

    @Transactional(readOnly = true)
    public List<MeseroTemporalDTO> listarDelTurno() {
        TurnoCaja turno = turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO).orElse(null);
        if (turno == null) {
            return List.of();
        }
        Map<Long, Long> pendientes = new HashMap<>();
        for (Object[] fila : ventaRepository.contarPendientesMeseroPorUsuario(turno)) {
            pendientes.put((Long) fila[0], (Long) fila[1]);
        }
        LocalDateTime ahora = LocalDateTime.now();
        return usuarioRepository.findByTurnoAndTemporalTrueOrderByIdAsc(turno).stream()
                .map(u -> new MeseroTemporalDTO(
                        u.getId(),
                        u.nombreParaMostrar(),
                        Boolean.TRUE.equals(u.getActivo()),
                        estaBloqueado(u, ahora),
                        estaBloqueado(u, ahora) ? u.getBloqueadoHasta() : null,
                        pendientes.getOrDefault(u.getId(), 0L)))
                .toList();
    }

    /** PIN nuevo; también quita el bloqueo por intentos fallidos. */
    @Transactional
    public MeseroPinDTO regenerarPin(Long id, Usuario cajero) {
        validarCaja(cajero);
        Usuario mesero = temporalDelTurnoAbierto(id);
        if (!Boolean.TRUE.equals(mesero.getActivo())) {
            throw new BadRequestException(mesero.nombreParaMostrar() + " está desactivado");
        }
        String pin = generarPin();
        mesero.setPassword(passwordEncoder.encode(pin));
        mesero.invalidarSesiones();
        mesero.setIntentosFallidos(0);
        mesero.setBloqueadoHasta(null);
        usuarioRepository.save(mesero);

        auditService.record(
                "MESERO_TEMPORAL_PIN_REGENERADO", "Usuario", mesero.getId(), cajero, mesero.getTurno(), null,
                auditService.change("nombre", null, mesero.nombreParaMostrar()));
        return new MeseroPinDTO(pin);
    }

    /** Idempotente: desactivar uno ya inactivo no falla. Sus ventas pendientes siguen en /meseros. */
    @Transactional
    public void desactivar(Long id, Usuario cajero) {
        validarCaja(cajero);
        Usuario mesero = temporalDelTurnoAbierto(id);
        if (!Boolean.TRUE.equals(mesero.getActivo())) {
            return;
        }
        mesero.setActivo(false);
        usuarioRepository.save(mesero);
        auditService.record(
                "MESERO_TEMPORAL_DESACTIVADO", "Usuario", mesero.getId(), cajero, mesero.getTurno(), null,
                auditService.change("activo", true, false),
                auditService.change("nombre", null, mesero.nombreParaMostrar()));
    }

    /** Al cerrar el turno (en su misma transacción): ningún temporal sigue activo. */
    public void desactivarTemporalesDelTurno(TurnoCaja turno, Usuario cajero) {
        for (Usuario mesero : usuarioRepository.findByTurnoAndTemporalTrueAndActivoTrueOrderByNombreVisibleAsc(turno)) {
            mesero.setActivo(false);
            usuarioRepository.save(mesero);
            auditService.record(
                    "MESERO_TEMPORAL_DESACTIVADO", "Usuario", mesero.getId(), cajero, turno, "Cierre de turno",
                    auditService.change("activo", true, false),
                    auditService.change("nombre", null, mesero.nombreParaMostrar()));
        }
    }

    // ─── Login con PIN ──────────────────────────────────────────────

    /** Nombres para la pantalla de login; vacío si no hay turno abierto. */
    @Transactional(readOnly = true)
    public List<MeseroLoginOpcionDTO> opcionesLogin() {
        return turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO)
                .map(turno -> usuarioRepository.findByTurnoAndTemporalTrueAndActivoTrueOrderByNombreVisibleAsc(turno)
                        .stream()
                        .map(u -> new MeseroLoginOpcionDTO(u.getId(), u.nombreParaMostrar()))
                        .toList())
                .orElseGet(List::of);
    }

    /**
     * Valida el PIN y devuelve el username para el JWT. Los intentos fallidos se
     * guardan aunque se lance la excepción (noRollbackFor); al quinto se bloquea.
     */
    @Transactional(noRollbackFor = {UnauthorizedException.class, TooManyRequestsException.class})
    public String autenticar(Long usuarioId, String pin) {
        Usuario mesero = usuarioRepository.findByIdForUpdate(usuarioId)
                .filter(Usuario::esTemporal)
                .orElseThrow(() -> new UnauthorizedException("Mesero no encontrado"));

        if (!Boolean.TRUE.equals(mesero.getActivo())) {
            throw new UnauthorizedException("Tu acceso de mesero ya no está activo. Pide uno nuevo a la caja");
        }
        if (mesero.getTurno() == null || mesero.getTurno().getEstado() != EstadoTurno.ABIERTO) {
            throw new UnauthorizedException("El turno de caja está cerrado");
        }

        LocalDateTime ahora = LocalDateTime.now();
        if (estaBloqueado(mesero, ahora)) {
            throw bloqueado(mesero, ahora);
        }

        if (!passwordEncoder.matches(pin, mesero.getPassword())) {
            int intentos = (mesero.getIntentosFallidos() != null ? mesero.getIntentosFallidos() : 0) + 1;
            if (intentos >= MAX_INTENTOS) {
                mesero.setIntentosFallidos(0);
                mesero.setBloqueadoHasta(ahora.plus(DURACION_BLOQUEO));
                usuarioRepository.save(mesero);
                throw bloqueado(mesero, ahora);
            }
            mesero.setIntentosFallidos(intentos);
            usuarioRepository.save(mesero);
            int restantes = MAX_INTENTOS - intentos;
            throw new UnauthorizedException("PIN incorrecto. Te quedan " + restantes
                    + (restantes == 1 ? " intento" : " intentos"));
        }

        mesero.setIntentosFallidos(0);
        mesero.setBloqueadoHasta(null);
        usuarioRepository.save(mesero);
        return mesero.getUsername();
    }

    // ─── Internos ───────────────────────────────────────────────────

    private Usuario temporalDelTurnoAbierto(Long id) {
        TurnoCaja turno = turnoCajaRepository.bloquearTurnoAbierto()
                .orElseThrow(() -> new BadRequestException("No hay turno activo"));
        Usuario mesero = usuarioRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new BadRequestException("Mesero no encontrado"));
        if (!mesero.esTemporal()) {
            throw new BadRequestException("Los meseros fijos los gestiona el administrador");
        }
        if (mesero.getTurno() == null || !Objects.equals(mesero.getTurno().getId(), turno.getId())) {
            throw new BadRequestException("Ese mesero no es del turno actual");
        }
        return mesero;
    }

    private static void validarCaja(Usuario usuario) {
        if (usuario == null || usuario.getRol() == null || !"CAJA".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("Solo CAJA puede gestionar los meseros del día");
        }
    }

    private static boolean estaBloqueado(Usuario u, LocalDateTime ahora) {
        return u.getBloqueadoHasta() != null && u.getBloqueadoHasta().isAfter(ahora);
    }

    private static TooManyRequestsException bloqueado(Usuario u, LocalDateTime ahora) {
        long segundos = Math.max(1, Duration.between(ahora, u.getBloqueadoHasta()).getSeconds());
        long minutos = (segundos + 59) / 60;
        return new TooManyRequestsException("Demasiados intentos con PIN incorrecto. Intenta de nuevo en "
                + minutos + (minutos == 1 ? " minuto" : " minutos") + " o pide a la caja un PIN nuevo");
    }

    private static String generarPin() {
        return String.format("%04d", RANDOM.nextInt(10_000));
    }

    /** "  juan   pablo " → "juan pablo" (se respetan mayúsculas para mostrar). */
    private static String normalizarNombre(String nombre) {
        return nombre == null ? "" : nombre.trim().replaceAll("\\s+", " ");
    }

    /** mt-<turnoId>-<nombre sin tildes>, con sufijo si ya existe. */
    private String generarUsername(TurnoCaja turno, String nombre) {
        String slug = Normalizer.normalize(nombre, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-+|-+$)", "");
        if (slug.isEmpty()) {
            slug = "mesero";
        }
        if (slug.length() > 40) {
            slug = slug.substring(0, 40);
        }
        String base = PREFIJO_USERNAME + turno.getId() + "-" + slug;
        String username = base;
        for (int i = 2; usuarioRepository.existsByUsername(username); i++) {
            username = base + "-" + i;
        }
        return username;
    }
}
