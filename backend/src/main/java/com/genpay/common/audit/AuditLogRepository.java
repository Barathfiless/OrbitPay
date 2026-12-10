package com.genpay.common.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditEntry, Long> {
    Page<AuditEntry> findAllByOrderByCreatedAtDesc(Pageable pageable);
}

