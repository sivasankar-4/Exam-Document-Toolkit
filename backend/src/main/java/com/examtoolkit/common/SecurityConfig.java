package com.examtoolkit.common;

import com.examtoolkit.admin.AdminTokenService;
import com.examtoolkit.admin.AdminUserDetailsService;
import com.examtoolkit.admin.BearerTokenAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Stateless bearer-token security for the admin API (SEC-01).
 * Public catalogue endpoints are open; POST /api/admin/auth/login exchanges
 * username + password once for an expiring, revocable token (see
 * AdminTokenService) and every other /api/admin/** endpoint requires that
 * token plus method-level RBAC via @PreAuthorize. HTTP Basic is disabled
 * entirely, so the password cannot be replayed per-request and login
 * throttling (SEC-02) cannot be bypassed. No cookies are used, hence CSRF
 * stays disabled (docs/TRADEOFFS.md T4).
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${app.cors.allowed-origins:http://localhost:5173}")
    private String allowedOrigins;

    private final org.springframework.core.env.Environment environment;
    private final BearerTokenAuthenticationFilter bearerTokenFilter;

    public SecurityConfig(org.springframework.core.env.Environment environment,
                          AdminTokenService tokenService,
                          AdminUserDetailsService userDetailsService) {
        this.environment = environment;
        this.bearerTokenFilter = new BearerTokenAuthenticationFilter(tokenService, userDetailsService);
    }

    public static List<String> validateOrigins(String raw, boolean production) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalStateException("app.cors.allowed-origins must be explicitly configured");
        }
        List<String> origins = java.util.Arrays.stream(raw.split(","))
                .map(String::trim).toList();
        if (origins.stream().anyMatch(String::isEmpty)) {
            throw new IllegalStateException(
                "app.cors.allowed-origins contains an empty entry");
        }
        if (origins.isEmpty()) {
            throw new IllegalStateException("app.cors.allowed-origins must not be empty");
        }
        for (String origin : origins) {
            java.net.URI uri;
            try { uri = java.net.URI.create(origin); }
            catch (IllegalArgumentException e) {
                throw new IllegalStateException("Invalid CORS origin: " + origin);
            }
            boolean schemeOk = "http".equals(uri.getScheme()) || "https".equals(uri.getScheme());
            boolean shapeOk = uri.getHost() != null && uri.getUserInfo() == null
                    && (uri.getPath() == null || uri.getPath().isEmpty())
                    && uri.getQuery() == null && uri.getFragment() == null
                    && !origin.contains("*");
            if (!schemeOk || !shapeOk) {
                throw new IllegalStateException("Invalid CORS origin: " + origin);
            }
            if (production && !"https".equals(uri.getScheme())) {
                throw new IllegalStateException(
                    "Production CORS origins must use HTTPS: " + origin);
            }
        }
        return origins;
    }

    private boolean isProduction() {
        return java.util.Arrays.stream(environment.getActiveProfiles())
                .anyMatch(p -> p.equals("prod") || p.equals("production"));
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/public/**", "/actuator/health", "/actuator/info").permitAll()
                .requestMatchers(org.springframework.http.HttpMethod.POST, "/api/admin/auth/login").permitAll()
                .requestMatchers("/api/admin/**").authenticated()
                .anyRequest().denyAll())
            .addFilterBefore(bearerTokenFilter, UsernamePasswordAuthenticationFilter.class)
            .exceptionHandling(exceptions -> exceptions
                .authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write(
                        "{\"message\":\"Authentication required or session expired\"}");
                })
                .accessDeniedHandler((request, response, accessDeniedException) -> {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write("{\"message\":\"Access denied\"}");
                }))
            .headers(headers -> headers
                .contentSecurityPolicy(csp -> csp.policyDirectives(
                    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"))
                .frameOptions(frame -> frame.deny())
                .referrerPolicy(referrer -> referrer.policy(
                    ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)));
        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(validateOrigins(allowedOrigins, isProduction()));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        config.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }
}
