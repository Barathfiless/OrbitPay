package com.genpay.upi;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UpiChatMessageRepository extends JpaRepository<UpiChatMessage, Long> {

    @Query("""
        SELECT m FROM UpiChatMessage m
        WHERE (m.senderUserId = :userA AND m.recipientUserId = :userB)
           OR (m.senderUserId = :userB AND m.recipientUserId = :userA)
        ORDER BY m.createdAt ASC
    """)
    List<UpiChatMessage> findConversation(@Param("userA") Long userA, @Param("userB") Long userB);

    @Query("""
        SELECT m FROM UpiChatMessage m
        WHERE m.senderUserId = :userId OR m.recipientUserId = :userId
        ORDER BY m.createdAt DESC
    """)
    List<UpiChatMessage> findRecentForUser(@Param("userId") Long userId);
}
