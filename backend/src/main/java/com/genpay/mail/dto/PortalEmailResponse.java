package com.genpay.mail.dto;

import com.genpay.user.UserRole;
import java.time.Instant;
import java.util.List;

public record PortalEmailResponse(
        Long id,
        Long senderUserId,
        String senderName,
        String senderEmail,
        UserRole senderRole,
        String senderBankName,
        Long recipientUserId,
        String recipientName,
        String recipientEmail,
        UserRole recipientRole,
        String recipientBankName,
        String subject,
        String body,
        Long parentEmailId,
        String ccEmails,
        List<MailAttachmentDto> attachments,
        boolean read,
        boolean starred,
        boolean inTrash,
        boolean fromMe,
        Instant createdAt
) {
}
