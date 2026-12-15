package com.genpay.bank.dto;

import com.genpay.bank.BankStatus;
import java.time.Instant;
import java.util.List;

public record BankResponse(
                Long id,
                Long managerUserId,
                String managerName,
                String managerEmail,
                String bankName,
                String organizationEmail,
                String address,
                String locationImageProof,
                String bankLogo,
                BankStatus status,
                String rejectionReason,
                List<BankFormField> formSchema,
                Instant reviewedAt,
                Instant createdAt) {
}
