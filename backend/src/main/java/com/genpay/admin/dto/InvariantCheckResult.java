package com.genpay.admin.dto;

public record InvariantCheckResult(
        String code,
        String name,
        String description,
        boolean passed,
        String status,
        Object details
) {
    public static InvariantCheckResult of(String code, String name, String description, boolean passed, Object details) {
        return new InvariantCheckResult(code, name, description, passed, passed ? "GREEN" : "RED", details);
    }
}

