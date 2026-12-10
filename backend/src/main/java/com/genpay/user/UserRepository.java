package com.genpay.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    List<User> findByRole(UserRole role);

    Optional<User> findByEmail(String email);

    Optional<User> findByPaymentId(String paymentId);

    Optional<User> findByPhoneNumber(String phoneNumber);

    boolean existsByEmail(String email);

    boolean existsByPaymentId(String paymentId);

    @Query("SELECT u FROM User u WHERE LOWER(u.paymentId) = LOWER(:query) OR LOWER(u.email) = LOWER(:query)")
    Optional<User> findByPaymentIdOrEmail(@Param("query") String query);
}

