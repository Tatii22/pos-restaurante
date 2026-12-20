package com.pos.controller;

import com.pos.dto.mesero.LoginMeseroDTO;
import com.pos.dto.mesero.MeseroLoginOpcionDTO;
import com.pos.entity.Usuario;
import com.pos.repository.UsuarioRepository;
import com.pos.service.MeseroTemporalService;

import com.pos.dto.auth.LoginRequestDTO;
import com.pos.exception.BadRequestException;
import com.pos.security.JwtUtil;
import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.List;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtUtil jwtUtil;
    private final MeseroTemporalService meseroTemporalService;
    private final UsuarioRepository usuarioRepository;

    /** Público: nombres de los meseros temporales activos del turno abierto. */
    @GetMapping("/meseros-turno")
    public ResponseEntity<List<MeseroLoginOpcionDTO>> meserosTurno() {
        return ResponseEntity.ok(meseroTemporalService.opcionesLogin());
    }

    /** Público: login de mesero temporal con PIN; devuelve el mismo JWT que /login. */
    @PostMapping("/login-mesero")
    public ResponseEntity<?> loginMesero(@Valid @RequestBody LoginMeseroDTO request) {
        String username = meseroTemporalService.autenticar(request.usuarioId(), request.pin());
        return ResponseEntity.ok(Map.of("token", jwtUtil.generateToken(username)));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequestDTO request) {
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getUsername(),
                            request.getPassword()
                    )
            );
        } catch (BadCredentialsException | UsernameNotFoundException ex) {
            throw new BadRequestException("Usuario o contrasena incorrectos");
        } catch (DisabledException ex) {
            throw new BadRequestException("Tu usuario esta inactivo. Contacta al administrador");
        } catch (AuthenticationException ex) {
            throw new BadRequestException("No fue posible iniciar sesion. Verifica tus credenciales");
        }

        String token = jwtUtil.generateToken(authentication.getName());

        return ResponseEntity.ok(Map.of("token", token));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication authentication) {
        List<String> roles = authentication.getAuthorities()
                .stream()
                .map(GrantedAuthority::getAuthority)
                .toList();

        Usuario usuario = usuarioRepository.findByUsername(authentication.getName()).orElse(null);
        return ResponseEntity.ok(Map.of(
                "username", authentication.getName(),
                "roles", roles,
                "nombre", usuario != null ? usuario.nombreParaMostrar() : authentication.getName(),
                "temporal", usuario != null && usuario.esTemporal()
        ));
    }
}
