package com.genpay.bank.dto;

import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record UpdateFormSchemaRequest(
        @NotEmpty(message = "At least one form field is required")
        List<BankFormField> fields
) {
}
