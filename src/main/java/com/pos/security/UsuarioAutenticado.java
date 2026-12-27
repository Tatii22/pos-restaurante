package com.pos.security;

import com.pos.entity.Usuario;
import lombok.Getter;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

import java.util.List;

/** Usuario de Spring Security con la versión de token vigente (ver Usuario.tokenVersion). */
@Getter
public class UsuarioAutenticado extends User {

    private final int tokenVersion;

    public UsuarioAutenticado(Usuario usuario) {
        super(usuario.getUsername(), usuario.getPassword(),
                List.of(new SimpleGrantedAuthority("ROLE_" + usuario.getRol().getNombre())));
        this.tokenVersion = usuario.versionDeToken();
    }
}
