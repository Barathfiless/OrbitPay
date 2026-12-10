package com.genpay.bank.dto;

import java.util.List;

public record BankFormField(
        String name,
        String label,
        String type,
        boolean required,
        String placeholder,
        List<String> options
) {
}
