package br.com.programa.anamnese.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class PublicRateLimitFilter extends OncePerRequestFilter {
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        if (request.getRequestURI().startsWith("/api/public/")) {
            String key = request.getRemoteAddr();
            Window window = windows.compute(key, (ip, current) -> current == null || current.expires.isBefore(Instant.now()) ? new Window() : current);
            if (window.hits.incrementAndGet() > 30) {
                response.sendError(429);
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private static final class Window {
        private final Instant expires = Instant.now().plusSeconds(60);
        private final java.util.concurrent.atomic.AtomicInteger hits = new java.util.concurrent.atomic.AtomicInteger();
    }
}
