package com.genpay.request;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface MoneyRequestRepository extends JpaRepository<MoneyRequest, Long> {

    Page<MoneyRequest> findByPayerAccountIdOrderByCreatedAtDesc(Long payerAccountId, Pageable pageable);

    Page<MoneyRequest> findByRequesterAccountIdOrderByCreatedAtDesc(Long requesterAccountId, Pageable pageable);

    @Query("""
        SELECT r FROM MoneyRequest r
        WHERE (r.requesterAccountId = :accountA AND r.payerAccountId = :accountB)
           OR (r.requesterAccountId = :accountB AND r.payerAccountId = :accountA)
        ORDER BY r.createdAt ASC
    """)
    List<MoneyRequest> findRequestsBetweenAccounts(
            @Param("accountA") Long accountA,
            @Param("accountB") Long accountB
    );

    List<MoneyRequest> findByStatusAndExpiresAtBefore(RequestStatus status, Instant cutoff);
}

