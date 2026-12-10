package com.genpay.bank;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VirtualCardRepository extends JpaRepository<VirtualCard, Long> {

    List<VirtualCard> findByBankIdOrderByCreatedAtDesc(Long bankId);

    List<VirtualCard> findByCustomerUserIdOrderByCreatedAtDesc(Long customerUserId);

    Optional<VirtualCard> findByBankAccountRequestId(Long bankAccountRequestId);

    boolean existsByCardNumber(String cardNumber);

    void deleteByBankAccountRequestId(Long bankAccountRequestId);
}
