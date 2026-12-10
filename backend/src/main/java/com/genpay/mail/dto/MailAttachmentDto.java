package com.genpay.mail.dto;

public record MailAttachmentDto(
        String fileName,
        String mimeType,
        long sizeBytes,
        String dataUrl
) {
}
