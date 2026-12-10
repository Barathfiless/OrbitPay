package com.genpay.bank;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BankAccountRequestRepository extends JpaRepository<BankAccountRequest, Long> {
    List<BankAccountRequest> findByBankIdOrderByCreatedAtDesc(Long bankId);
    List<BankAccountRequest> findByBankIdAndStatusOrderByCreatedAtDesc(Long bankId, BankAccountRequestStatus status);
    List<BankAccountRequest> findByCustomerUserIdOrderByCreatedAtDesc(Long customerUserId);
    List<BankAccountRequest> findByCustomerUserIdAndStatusOrderByCreatedAtDesc(Long customerUserId, BankAccountRequestStatus status);
    List<BankAccountRequest> findByBankIdAndCustomerUserIdAndStatusOrderByCreatedAtDesc(Long bankId, Long customerUserId, BankAccountRequestStatus status);
    boolean existsByBankIdAndCustomerUserIdAndStatusIn(Long bankId, Long customerUserId, List<BankAccountRequestStatus> statuses);
    boolean existsByCustomerUserIdAndStatus(Long customerUserId, BankAccountRequestStatus status);
}
