package com.pos.service;
import com.pos.dto.usuario.UsuarioCreateDTO;
import com.pos.dto.usuario.UsuarioResponseDTO;
import com.pos.dto.usuario.UsuarioUpdateDTO;
import com.pos.entity.Rol;
import com.pos.entity.Usuario;
import com.pos.exception.BadRequestException;
import com.pos.repository.RolRepository;
import com.pos.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final RolRepository rolRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final ActorResolver actorResolver;

    public UsuarioResponseDTO crearUsuario(UsuarioCreateDTO dto) {
        String username = dto.getUsername().trim();
        validarUsernameNoReservado(username);

        if (usuarioRepository.findByUsername(username).isPresent()) {
            throw new BadRequestException("El usuario ya existe");
        }

        Rol rol = rolRepository.findByNombre(dto.getRol())
                .orElseThrow(() -> new BadRequestException("Rol inválido"));

        if (rol.getNombre().equals("ADMIN")) {
            throw new BadRequestException("No se puede crear ADMIN");
        }

        Usuario usuario = Usuario.builder()
                .username(username)
                .password(passwordEncoder.encode(dto.getPassword()))
                .rol(rol)
                .activo(true)
                .build();

        usuarioRepository.save(usuario);
        auditService.record(
                "USUARIO_CREADO",
                "Usuario",
                usuario.getId(),
                actorResolver.currentActorOrNull(),
                null,
                null,
                auditService.change("username", null, usuario.getUsername()),
                auditService.change("rol", null, rol.getNombre())
        );

        return UsuarioResponseDTO.de(usuario);
    }
    public Usuario obtenerPorUsername(String username) {
        return usuarioRepository.findByUsername(username)
                .orElseThrow(() -> new BadRequestException("Usuario no encontrado"));
    }

    @Transactional(readOnly = true)
    public List<UsuarioResponseDTO> listarUsuarios() {
        return usuarioRepository.findAll()
                .stream()
                .map(UsuarioResponseDTO::de)
                .toList();
    }

    public UsuarioResponseDTO actualizarUsuario(Long id, UsuarioUpdateDTO dto) {
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new BadRequestException("Usuario no encontrado"));
        validarNoTemporal(usuario);

        String nuevoUsername = dto.getUsername().trim();
        validarUsernameNoReservado(nuevoUsername);
        usuarioRepository.findByUsername(nuevoUsername)
                .filter(existente -> !existente.getId().equals(id))
                .ifPresent(existente -> {
                    throw new BadRequestException("El usuario ya existe");
                });

        Rol rol = rolRepository.findByNombre(dto.getRol())
                .orElseThrow(() -> new BadRequestException("Rol inválido"));
        boolean usuarioActualEsAdmin = usuario.getRol() != null && "ADMIN".equals(usuario.getRol().getNombre());
        if ("ADMIN".equals(rol.getNombre()) && !usuarioActualEsAdmin) {
            throw new BadRequestException("No se puede asignar rol ADMIN");
        }
        if (usuarioActualEsAdmin && !"ADMIN".equals(rol.getNombre())) {
            throw new BadRequestException("No se puede cambiar el rol de un usuario ADMIN");
        }
        if (usuarioActualEsAdmin && Boolean.FALSE.equals(dto.getActivo())) {
            throw new BadRequestException("No se puede desactivar un usuario ADMIN");
        }

        String usernameAnterior = usuario.getUsername();
        String rolAnterior = usuario.getRol() != null ? usuario.getRol().getNombre() : null;
        Boolean activoAnterior = usuario.getActivo();

        usuario.setUsername(nuevoUsername);
        usuario.setRol(rol);
        usuario.setActivo(dto.getActivo() == null || dto.getActivo());

        if (dto.getPassword() != null && !dto.getPassword().isBlank()) {
            usuario.setPassword(passwordEncoder.encode(dto.getPassword()));
            usuario.invalidarSesiones();
        }

        usuarioRepository.save(usuario);
        auditService.record(
                "USUARIO_ACTUALIZADO",
                "Usuario",
                usuario.getId(),
                actorResolver.currentActorOrNull(),
                null,
                null,
                auditService.change("username", usernameAnterior, usuario.getUsername()),
                auditService.change("rol", rolAnterior, usuario.getRol().getNombre()),
                auditService.change("activo", activoAnterior, usuario.getActivo()),
                auditService.change("password", null, dto.getPassword() != null && !dto.getPassword().isBlank() ? "UPDATED" : "UNCHANGED")
        );

        return UsuarioResponseDTO.de(usuario);
    }

    /** Quien ya tiene ventas o turnos no se borra: el historial lo necesita. */
    @Transactional
    public void eliminarUsuario(Long id) {
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new BadRequestException("Usuario no encontrado"));
        validarNoTemporal(usuario);
        if (usuario.getRol() != null && "ADMIN".equals(usuario.getRol().getNombre())) {
            throw new BadRequestException("No se puede eliminar un usuario ADMIN");
        }
        auditService.record(
                "USUARIO_ELIMINADO",
                "Usuario",
                usuario.getId(),
                actorResolver.currentActorOrNull(),
                null,
                null,
                auditService.change("username", usuario.getUsername(), null),
                auditService.change("rol", usuario.getRol() != null ? usuario.getRol().getNombre() : null, null)
        );
        try {
            usuarioRepository.delete(usuario);
            usuarioRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new BadRequestException(usuario.getUsername()
                    + " ya tiene registros a su nombre y no se puede eliminar. Desactívalo para que no pueda entrar.");
        }
    }

    /** Los meseros temporales los crea y gestiona la caja (MeseroTemporalService). */
    private void validarNoTemporal(Usuario usuario) {
        if (usuario.esTemporal()) {
            throw new BadRequestException("Los meseros temporales los gestiona la caja");
        }
    }

    private void validarUsernameNoReservado(String username) {
        if (username.toLowerCase().startsWith(MeseroTemporalService.PREFIJO_USERNAME)) {
            throw new BadRequestException("El prefijo \"" + MeseroTemporalService.PREFIJO_USERNAME
                    + "\" está reservado para los meseros temporales");
        }
    }
}
