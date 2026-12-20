package com.pos.service.venta;

import com.pos.entity.EstadoTurno;
import com.pos.entity.TipoVenta;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.repository.TurnoCajaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.util.Optional;

/**
 * Qué ventas puede consultar cada rol. El DOMI solo ve domicilios del turno
 * abierto (lo que usa DomiciliosPage); nunca ventas de caja, meseros ni historial.
 */
@Service
@RequiredArgsConstructor
public class VentaAccesoService {

    private static final String ROL_DOMI = "DOMI";

    private final TurnoCajaRepository turnoCajaRepository;

    public boolean esDomi(Usuario usuario) {
        return usuario != null && usuario.getRol() != null
                && ROL_DOMI.equals(usuario.getRol().getNombre());
    }

    /** Turno abierto cuyos domicilios puede ver el DOMI (vacío si no hay turno). */
    public Optional<Long> turnoVisibleParaDomi() {
        return turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO).map(TurnoCaja::getId);
    }

    /** El DOMI solo puede abrir ventas DOMICILIO; otra venta responde 403. */
    public void validarLectura(Venta venta, Usuario usuario) {
        if (esDomi(usuario) && venta.getTipoVenta() != TipoVenta.DOMICILIO) {
            throw new AccessDeniedException("El domiciliario solo puede ver ventas a domicilio");
        }
    }
}
