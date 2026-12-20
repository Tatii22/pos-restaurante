package com.pos.mapper;

import com.pos.entity.Venta;
import org.hibernate.Hibernate;

public final class VentaMapper {

    private VentaMapper() {
    }

    /**
     * Username de quien registró la venta. Las consultas que terminan en un DTO
     * cargan {@code usuario}; si llega un proxy sin inicializar (open-in-view está
     * apagado) se devuelve null en vez de fallar con LazyInitializationException.
     */
    public static String username(Venta venta) {
        if (venta == null || venta.getUsuario() == null || !Hibernate.isInitialized(venta.getUsuario())) {
            return null;
        }
        return venta.getUsuario().getUsername();
    }

    /** Nombre para mostrar de quien registró la venta (mismas reglas que {@link #username}). */
    public static String nombreUsuario(Venta venta) {
        if (venta == null || venta.getUsuario() == null || !Hibernate.isInitialized(venta.getUsuario())) {
            return null;
        }
        return venta.getUsuario().nombreParaMostrar();
    }

    public static Boolean usuarioTemporal(Venta venta) {
        if (venta == null || venta.getUsuario() == null || !Hibernate.isInitialized(venta.getUsuario())) {
            return null;
        }
        return venta.getUsuario().esTemporal();
    }
}
