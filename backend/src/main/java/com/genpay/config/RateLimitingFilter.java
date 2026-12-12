package com.genpay.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.genpay.common.CorrelationIdFilter;
import com.genpay.common.ErrorResponse;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory token bucket rate limiting using Bucket4j.
 * Guards authentication, user enumeration, test faucet, and transfer endpoints.
 */
@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private final ObjectMapper objectMapper;
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    @Value("${genpay.rate-limit.auth-capacity:20}")
    private long authCapacity;

    @Value("${genpay.rate-limit.auth-refill-tokens:20}")
    private long authRefillTokens;

    @Value("${genpay.rate-limit.auth-refill-seconds:60}")
    private long authRefillSeconds;

    @Value("${genpay.rate-limit.lookup-capacity:30}")
    private long lookupCapacity;

    @Value("${genpay.rate-limit.lookup-refill-tokens:30}")
    private long lookupRefillTokens;

    @Value("${genpay.rate-limit.lookup-refill-seconds:60}")
    private long lookupRefillSeconds;

    @Value("${genpay.rate-limit.transfer-capacity:50}")
    private long transferCapacity;

    @Value("${genpay.rate-limit.transfer-refill-tokens:50}")
    private long transferRefillTokens;

    @Value("${genpay.rate-limit.transfer-refill-seconds:60}")
    private long transferRefillSeconds;

    @Value("${genpay.rate-limit.faucet-capacity:10}")
    private long faucetCapacity;

    @Value("${genpay.rate-limit.faucet-refill-tokens:10}")
    private long faucetRefillTokens;

    @Value("${genpay.rate-limit.faucet-refill-seconds:60}")
    private long faucetRefillSeconds;

    public RateLimitingFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String path = request.getRequestURI();
        String method = request.getMethod();

        String limitKey = resolveRateLimitKey(path, method, request);
        if (limitKey != null) {
            Bucket bucket = buckets.computeIfAbsent(limitKey, this::createBucketFor);
            if (!bucket.tryConsume(1)) {
                writeRateLimitError(response, path);
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private String resolveRateLimitKey(String path, String method, HttpServletRequest request) {
        String clientIp = getClientIp(request);

        if (path.startsWith("/api/auth/login") && "POST".equalsIgnoreCase(method)) {
            return "auth:" + clientIp;
        }
        if (path.startsWith("/api/users/lookup") && "GET".equalsIgnoreCase(method)) {
            return "lookup:" + clientIp;
        }
        if (path.startsWith("/api/wallet/add-funds") && "POST".equalsIgnoreCase(method)) {
            return "faucet:" + clientIp;
        }
        if (path.startsWith("/api/transfers") && "POST".equalsIgnoreCase(method)) {
            return "transfers:" + clientIp;
        }
        if (path.startsWith("/api/orbit-payments/") && "POST".equalsIgnoreCase(method)) {
            return "orbit-sms:" + clientIp;
        }
        return null;
    }

    private Bucket createBucketFor(String key) {
        long capacity;
        long refillTokens;
        long refillSeconds;

        if (key.startsWith("auth:")) {
            capacity = authCapacity;
            refillTokens = authRefillTokens;
            refillSeconds = authRefillSeconds;
        } else if (key.startsWith("lookup:")) {
            capacity = lookupCapacity;
            refillTokens = lookupRefillTokens;
            refillSeconds = lookupRefillSeconds;
        } else if (key.startsWith("faucet:")) {
            capacity = faucetCapacity;
            refillTokens = faucetRefillTokens;
            refillSeconds = faucetRefillSeconds;
        } else {
            capacity = transferCapacity;
            refillTokens = transferRefillTokens;
            refillSeconds = transferRefillSeconds;
        }

        Bandwidth limit = Bandwidth.builder()
                .capacity(capacity)
                .refillGreedy(refillTokens, Duration.ofSeconds(refillSeconds))
                .build();

        return Bucket.builder().addLimit(limit).build();
    }

    private void writeRateLimitError(HttpServletResponse response, String path) throws IOException {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);

        String correlationId = CorrelationIdFilter.getCurrentCorrelationId();
        ErrorResponse err = ErrorResponse.of(
                "RATE_LIMIT_EXCEEDED",
                "Rate limit exceeded for endpoint. Please slow down and try again.",
                Map.of("endpoint", path),
                correlationId
        );

        response.getWriter().write(objectMapper.writeValueAsString(err));
    }

    private String getClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "127.0.0.1";
    }
}

