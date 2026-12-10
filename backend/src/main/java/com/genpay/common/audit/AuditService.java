package com.genpay.common.audit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private static final Logger log = LoggerFactory.getLogger(AuditService.class);
    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(Long actorUserId, AuditAction action, String targetType, String targetId, String details) {
        try {
            AuditEntry entry = new AuditEntry(actorUserId, action, targetType, targetId, details);
            auditLogRepository.save(entry);
            log.info("Audit: actor={} action={} target={}:{} details={}", actorUserId, action, targetType, targetId, details);
        } catch (Exception e) {
            log.error("Failed to write audit entry for action={}", action, e);
        }
    }

    @Transactional(readOnly = true)
    public Page<AuditEntry> getAuditTrail(Pageable pageable) {
        return auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);
    }
}

