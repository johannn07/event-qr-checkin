package com.johannn07.checkin.config;

import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Roles: ORGANIZER manages events, registrations (cancel, promote, CSV), staff accounts and
 * reads the audit log. STAFF (door staff) can only check people in (and undo), plus read the
 * counts and attendee list they need at the door.
 */
@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            // uses the corsConfigurationSource bean below (only matters when the frontend is on another origin)
            .cors(Customizer.withDefaults())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/error").permitAll()
                .requestMatchers("/api/health").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/events", "/api/events/*").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/events").hasRole("ORGANIZER")
                .requestMatchers(HttpMethod.PUT, "/api/events/*").hasRole("ORGANIZER")
                .requestMatchers(HttpMethod.POST, "/api/events/*/registrations").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/tickets/lookup", "/api/tickets/cancel").permitAll()
                .requestMatchers("/api/checkin", "/api/checkin/**").hasAnyRole("STAFF", "ORGANIZER")
                .requestMatchers("/api/dashboard", "/api/dashboard/**").hasAnyRole("STAFF", "ORGANIZER")
                // organizer-only registration actions (more specific rules first)
                .requestMatchers(HttpMethod.POST, "/api/events/*/registrations/*/cancel").hasRole("ORGANIZER")
                .requestMatchers(HttpMethod.GET, "/api/events/*/registrations/export").hasRole("ORGANIZER")
                .requestMatchers("/api/events/*/waitlist/**").hasRole("ORGANIZER")
                .requestMatchers(HttpMethod.GET, "/api/events/*/registrations").hasAnyRole("STAFF", "ORGANIZER")
                .requestMatchers("/api/audit-logs", "/api/audit-logs/**").hasRole("ORGANIZER")
                .requestMatchers("/api/staff-users", "/api/staff-users/**").hasRole("ORGANIZER")
                .anyRequest().authenticated())
            .formLogin(f -> f.loginProcessingUrl("/api/auth/login")
                .successHandler((request, response, authentication) ->
                    response.setStatus(200))
                .failureHandler((request, response, exception) ->
                    response.setStatus(401)))
                .logout(l -> l.logoutUrl("/api/auth/logout")
                    .logoutSuccessHandler((request, response, authentication) ->
                        response.setStatus(204)))
                .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)));
        return http.build();
    }

    /**
     * Lets the deployed frontend (e.g. https://your-app.vercel.app) call the API with the session
     * cookie. Set CORS_ALLOWED_ORIGINS (comma-separated). Not needed in dev: Vite proxies /api.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins}") List<String> allowedOrigins) {
        var config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins.stream().map(String::trim).filter(o -> !o.isEmpty()).toList());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Content-Type"));
        // the frontend reads these: CSV file name, and how long to wait after a 429
        config.setExposedHeaders(List.of("Content-Disposition", "Retry-After"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
