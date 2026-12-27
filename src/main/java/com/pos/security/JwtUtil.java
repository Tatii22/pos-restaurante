package com.pos.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

@Component
public class JwtUtil {

    private static final String CLAIM_VERSION = "ver";

    private final SecretKey key;
    private final long expirationTimeMs;

    public JwtUtil(
            @Value("${app.jwt.secret}") String secretKeyBase64,
            @Value("${app.jwt.expiration-ms:36000000}") long expirationTimeMs
    ) {
        this.key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secretKeyBase64));
        this.expirationTimeMs = expirationTimeMs;
    }

    public String generateToken(String username) {
        return generateToken(username, 0);
    }

    /** {@code version}: la de Usuario al iniciar sesión; si cambia, el token deja de valer. */
    public String generateToken(String username, int version) {
        return Jwts.builder()
                .subject(username)
                .claim(CLAIM_VERSION, version)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + expirationTimeMs))
                .signWith(key)
                .compact();
    }

    public String extractUsername(String token) {
        return leer(token).getSubject();
    }

    /** Versión con la que se emitió el token (0 en los anteriores a este control). */
    public int extractVersion(String token) {
        Integer version = leer(token).get(CLAIM_VERSION, Integer.class);
        return version != null ? version : 0;
    }

    private Claims leer(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isTokenValid(String token) {
        try {
            Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
