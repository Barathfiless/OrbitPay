package com.genpay.orbit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OrbitSmsMessageRepository extends JpaRepository<OrbitSmsMessage, Long> {
    List<OrbitSmsMessage> findBySessionIdOrderByCreatedAtAscIdAsc(Long sessionId);
}
