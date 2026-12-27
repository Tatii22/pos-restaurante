package com.pos.controller;


import com.pos.service.MenuDiarioService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import com.pos.entity.Usuario;
import com.pos.exception.BadRequestException;
import com.pos.mapper.MenuDiarioMapper;
import com.pos.repository.UsuarioRepository;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import com.pos.dto.menu.ArmarMenuDTO;
import com.pos.dto.menu.MenuDiarioResponseDTO;


@RestController
@RequestMapping("/menu-diario")
@RequiredArgsConstructor
public class MenuDiarioController {

    private final MenuDiarioService menuDiarioService;
    private final UsuarioRepository usuarioRepository;

    @PostMapping
    @PreAuthorize("hasRole('CAJA')")
    public ResponseEntity<MenuDiarioResponseDTO> crearMenu(
            @AuthenticationPrincipal UserDetails userDetails
    ) {

        Usuario usuario = usuarioRepository
                .findByUsername(userDetails.getUsername())
                .orElseThrow(() ->
                        new BadRequestException("Usuario no encontrado")
                );

        return ResponseEntity.ok(
                MenuDiarioMapper.toDTO(menuDiarioService.crearMenuHoy(usuario))
        );
    }

    /** Menú del turno; 204 si todavía no se creó (la caja no ha agregado platos). */
    @GetMapping("/activo")
    @PreAuthorize("hasRole('CAJA')")
    public ResponseEntity<MenuDiarioResponseDTO> obtenerActivo() {
        return menuDiarioService.buscarMenuActivo()
                .map(menu -> ResponseEntity.ok(MenuDiarioMapper.toDTO(menu)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    /** Guarda de una vez los platos elegidos y deja el menú listo para vender. */
    @PostMapping("/armar")
    @PreAuthorize("hasRole('CAJA')")
    public ResponseEntity<MenuDiarioResponseDTO> armar(
            @Valid @RequestBody ArmarMenuDTO dto,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        Usuario usuario = usuarioRepository
                .findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new BadRequestException("Usuario no encontrado"));
        return ResponseEntity.ok(MenuDiarioMapper.toDTO(menuDiarioService.armar(dto.platos(), usuario)));
    }

    /** "Empezar a vender": el menú queda listo y la caja sale del armado. */
    @PostMapping("/listo")
    @PreAuthorize("hasRole('CAJA')")
    public ResponseEntity<MenuDiarioResponseDTO> marcarListo(
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        Usuario usuario = usuarioRepository
                .findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new BadRequestException("Usuario no encontrado"));
        return ResponseEntity.ok(MenuDiarioMapper.toDTO(menuDiarioService.marcarListo(usuario)));
    }


}



