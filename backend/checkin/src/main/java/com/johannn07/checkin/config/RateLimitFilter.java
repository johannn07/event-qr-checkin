package com.johannn07.checkin.config;

import java.io.IOException;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Per-IP rate limits on the endpoints someone could use to guess ticket codes:
 * - ticket lookup + attendee cancel (code + email): RATE_LIMIT_TICKET_PER_MINUTE, default 10/min
 * - check-in + undo (staff): RATE_LIMIT_CHECKIN_PER_MINUTE, default 120/min, since a busy door
 *   with several phones on the same Wi-Fi shares one IP
 * Over the limit: 429 with a Retry-After header and a message the frontend shows as is.
 * The client IP is request.getRemoteAddr(); behind Render's proxy, server.forward-headers-strategy
 * makes that the real client IP from X-Forwarded-For.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private final RateLimiter ticketLimiter;
    private final RateLimiter checkinLimiter;

    public RateLimitFilter(
            @Value("${app.rate-limit.ticket-per-minute:10}") int ticketPerMinute,
            @Value("${app.rate-limit.checkin-per-minute:120}") int checkinPerMinute) {
        this.ticketLimiter = new RateLimiter(ticketPerMinute, Duration.ofMinutes(1));
        this.checkinLimiter = new RateLimiter(checkinPerMinute, Duration.ofMinutes(1));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!"POST".equals(request.getMethod())) {
            chain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        RateLimiter limiter;
        String message;
        if (path.equals("/api/tickets/lookup") || path.equals("/api/tickets/cancel")) {
            limiter = ticketLimiter;
            message = "Too many ticket lookups from this device. Please wait %d seconds and try again.";
        } else if (path.equals("/api/checkin") || path.equals("/api/checkin/undo")) {
            limiter = checkinLimiter;
            message = "Too many check-ins from this device. Please wait %d seconds and try again.";
        } else {
            chain.doFilter(request, response);
            return;
        }

        String key = (limiter == ticketLimiter ? "ticket:" : "checkin:") + request.getRemoteAddr();
        long retryAfter = limiter.tryAcquire(key, System.currentTimeMillis());
        if (retryAfter == 0) {
            chain.doFilter(request, response);
            return;
        }

        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfter));
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        // same shape as Spring's error body, so the frontend reads `message` like any other error
        response.getWriter().write("{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\""
            + message.formatted(retryAfter) + "\",\"path\":\"" + path + "\"}");
    }
}
