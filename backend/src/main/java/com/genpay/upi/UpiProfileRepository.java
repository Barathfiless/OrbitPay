package com.genpay.upi;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UpiProfileRepository extends JpaRepository<UpiProfile, Long> {
    Optional<UpiProfile> findByUserId(Long userId);
    Optional<UpiProfile> findByUpiIdIgnoreCase(String upiId);
    Optional<UpiProfile> findByPhoneNumber(String phoneNumber);
    boolean existsByUpiIdIgnoreCase(String upiId);
    List<UpiProfile> findAllByActiveTrueOrderByCreatedAtDesc();
}
