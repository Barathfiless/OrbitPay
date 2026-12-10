package com.genpay.mail.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public record SendMailRequest(
        Long recipientUserId,
        String recipientEmail,

        @NotBlank(message = "Subject is required")
        @Size(max = 255, message = "Subject cannot exceed 255 characters")
        String subject,

        @NotBlank(message = "Email message body is required")
        String body,

        Long parentEmailId,

        @Size(max = 500, message = "CC cannot exceed 500 characters")
        String ccEmails,

        List<MailAttachmentDto> attachments
) {
}
