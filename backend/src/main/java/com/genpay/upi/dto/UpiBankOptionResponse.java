package com.genpay.upi.dto;

public record UpiBankOptionResponse(
        Long bankId,
        String bankName,
        String organizationEmail,
        String address,
        boolean accountApproved,
        String accountNumber,
        boolean hasLinkedPhone,
        String linkedPhoneMasked
) {
}
