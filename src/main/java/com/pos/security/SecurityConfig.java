package com.pos.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.security.authentication.*;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.*;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;

import java.util.Arrays;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final Environment environment;
    private final RestAuthenticationEntryPoint restAuthenticationEntryPoint;
    private final RestAccessDeniedHandler restAccessDeniedHandler;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        return http
                .csrf(csrf -> csrf.disable())
                // Usa los orígenes de WebApiConfig; sin esto el preflight OPTIONS (sin token) daba 401
                .cors(Customizer.withDefaults())
                .authorizeHttpRequests(auth -> {
                    auth.requestMatchers("/api/v1/auth/login").permitAll();
                    // Login de meseros temporales: lista de nombres del turno y PIN
                    auth.requestMatchers("/api/v1/auth/meseros-turno", "/api/v1/auth/login-mesero").permitAll();
                    if (isProdProfileActive()) {
                        auth.requestMatchers(
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html"
                        ).denyAll();
                    } else {
                        auth.requestMatchers(
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html"
                        ).permitAll();
                    }
                    auth.requestMatchers("/api/v1/turnos/activo").hasAnyRole("CAJA","DOMI","MESERO");
                    auth.requestMatchers("/api/v1/turnos/rango").hasRole("ADMIN");
                    auth.requestMatchers("/api/v1/turnos/*/imprimir-cierre").hasAnyRole("CAJA","ADMIN");
                    auth.requestMatchers("/api/v1/turnos/**").hasRole("CAJA");
                    auth.requestMatchers("/api/v1/fiados/**").hasAnyRole("CAJA","DOMI","ADMIN");
                    auth.requestMatchers("/api/v1/ventas/meseros/**").hasRole("CAJA");
                    auth.requestMatchers("/api/v1/ventas/mis-pedidos").hasRole("MESERO");
                    auth.requestMatchers("/api/v1/meseros-temporales/**").hasRole("CAJA");
                    auth.anyRequest().authenticated();
                })
                .exceptionHandling(ex -> ex
                        // 401 solo sin sesión válida; rol sin permiso -> 403
                        .authenticationEntryPoint(restAuthenticationEntryPoint)
                        .accessDeniedHandler(restAccessDeniedHandler))
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .addFilterBefore(jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    private boolean isProdProfileActive() {
        return Arrays.asList(environment.getActiveProfiles()).contains("prod");
    }
}
