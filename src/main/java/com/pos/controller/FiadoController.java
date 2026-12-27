package com.pos.controller;

import com.pos.dto.fiado.AbonoFiadoCreateDTO;
import com.pos.dto.fiado.AbonoFiadoResponseDTO;
import com.pos.dto.fiado.AnularAbonoDTO;
import com.pos.dto.fiado.ClienteSearchDTO;
import com.pos.dto.fiado.ClienteCreateDTO;
import com.pos.dto.fiado.ClienteDetalleDTO;
import com.pos.dto.fiado.ClienteResponseDTO;
import com.pos.entity.Usuario;
import com.pos.repository.UsuarioRepository;
import com.pos.service.FiadoService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/fiados")
@RequiredArgsConstructor
@Tag(name = "Fiados", description = "Gestion de clientes frecuentes, ventas fiadas y abonos")
public class FiadoController {

    private final FiadoService fiadoService;
    private final UsuarioRepository usuarioRepository;

    // ─────────────────────────────────────────────────────────────────
    // NUEVOS ENDPOINTS LIMPIOS (recomendados)
    // ─────────────────────────────────────────────────────────────────
    @PreAuthorize("hasAnyRole('CAJA','DOMI','ADMIN')")
    @GetMapping("/clientes")
    public ResponseEntity<List<ClienteResponseDTO>> listarClientes(
            @RequestParam(defaultValue = "false") boolean soloConDeuda) {
        return ResponseEntity.ok(fiadoService.listarClientes(soloConDeuda));
    }

    @PreAuthorize("hasAnyRole('CAJA','DOMI','ADMIN')")
    @GetMapping("/clientes/buscar")
    public ResponseEntity<List<ClienteResponseDTO>> buscarClientes(
            @RequestParam(name = "q", defaultValue = "") String query) {
        return ResponseEntity.ok(fiadoService.buscarClientes(query));
    }

    /**
     * Búsqueda optimizada para autocomplete en componentes de UI.
     * Devuelve DTO ligero con ordenamiento inteligente.
     * Pensado para búsqueda rápida en VentasPage, DomiciliosPage, etc.
     */
    @PreAuthorize("hasAnyRole('CAJA','DOMI','ADMIN')")
    @GetMapping("/clientes/buscar-ligero")
    public ResponseEntity<List<ClienteSearchDTO>> buscarClientesLigero(
            @RequestParam(name = "q", defaultValue = "") String query) {
        return ResponseEntity.ok(fiadoService.buscarClientesLigero(query));
    }

    @PreAuthorize("hasAnyRole('CAJA','DOMI','ADMIN')")
    @GetMapping("/clientes/{id}")
    public ResponseEntity<ClienteDetalleDTO> obtenerCliente(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(fiadoService.obtenerDetalle(id, usuarioActual(userDetails)));
    }

    @PreAuthorize("hasAnyRole('CAJA','DOMI','ADMIN')")
    @PostMapping("/clientes")
    public ResponseEntity<ClienteResponseDTO> crearCliente(@Valid @RequestBody ClienteCreateDTO dto) {
        return ResponseEntity.ok(fiadoService.crearCliente(dto));
    }

    @PreAuthorize("hasAnyRole('CAJA','DOMI','ADMIN')")
    @PostMapping("/abonos")
    public ResponseEntity<AbonoFiadoResponseDTO> registrarAbono(
            @Valid @RequestBody AbonoFiadoCreateDTO dto,
            @RequestHeader(name = "Idempotency-Key", required = false) String claveIdempotencia,
            @AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(fiadoService.registrarAbono(dto, usuarioActual(userDetails), claveIdempotencia));
    }

    /** CAJA: solo abonos del turno abierto. ADMIN: cualquiera. */
    @PreAuthorize("hasAnyRole('CAJA','ADMIN')")
    @PostMapping("/abonos/{id}/anular")
    public ResponseEntity<AbonoFiadoResponseDTO> anularAbono(
            @PathVariable Long id,
            @Valid @RequestBody AnularAbonoDTO dto,
            @AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(fiadoService.anularAbono(id, dto.motivo(), usuarioActual(userDetails)));
    }

    private Usuario usuarioActual(UserDetails userDetails) {
        return usuarioRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
    }
}
