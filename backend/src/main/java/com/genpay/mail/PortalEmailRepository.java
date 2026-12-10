package com.genpay.mail;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PortalEmailRepository extends JpaRepository<PortalEmail, Long> {

    @Query("""
        SELECT e FROM PortalEmail e
        WHERE e.recipientUserId = :userId OR e.senderUserId = :userId
        ORDER BY e.createdAt DESC
    """)
    List<PortalEmail> findAllForUser(@Param("userId") Long userId);

    long countByRecipientUserIdAndReadByRecipientFalseAndDeletedByRecipientFalse(Long recipientUserId);
}
