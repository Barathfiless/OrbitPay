package com.genpay.orbit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface OrbitSmsSessionRepository extends JpaRepository<OrbitSmsSession, Long> {
    Optional<OrbitSmsSession> findBySessionKey(String sessionKey);
    Optional<OrbitSmsSession> findFirstByPhoneNumberOrderByUpdatedAtDesc(String phoneNumber);
}
