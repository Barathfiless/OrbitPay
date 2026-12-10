package com.genpay.concurrency;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountType;
import com.genpay.admin.AdminService;
import com.genpay.admin.dto.LedgerVerificationReport;
import com.genpay.common.exception.InjectedFailureException;
import com.genpay.config.FailureInjectionConfig;
import com.genpay.ledger.EntryDirection;
import com.genpay.ledger.LedgerService;
import com.genpay.ledger.LedgerTransactionType;
import com.genpay.ledger.dto.LedgerEntryInstruction;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Concurrency, Deadlock Resistance & Failure Injection Suite")
class ConcurrencyAndDeadlockTest {

    @Autowired
    private LedgerService ledgerService;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AdminService adminService;

    @Autowired
    private FailureInjectionConfig failureInjectionConfig;

    private Account fundingAccount;

    @BeforeEach
    void setUp() {
        failureInjectionConfig.reset();
        fundingAccount = accountRepository.findById(1L).orElseThrow();
    }

    private Account createTestWallet(String prefix, long initialBalanceMinor) {
        String email = prefix + "_" + UUID.randomUUID() + "@test.local";
        String paymentId = prefix + "_" + UUID.randomUUID().toString().substring(0, 6) + "@genpay";
        User user = new User(email, "hashedPassword", prefix, paymentId, UserRole.CUSTOMER);
        user = userRepository.save(user);

        Account account = new Account(user.getId(), AccountType.USER_WALLET, "INR");
        account = accountRepository.save(account);

        if (initialBalanceMinor > 0) {
            // Seed via double-entry ledger from funding account
            ledgerService.post(
                    LedgerTransactionType.FUNDING,
                    "TEST_SEED",
                    account.getId().toString(),
                    "Seed test funds",
                    List.of(
                            new LedgerEntryInstruction(fundingAccount, EntryDirection.DEBIT, initialBalanceMinor),
                            new LedgerEntryInstruction(account, EntryDirection.CREDIT, initialBalanceMinor)
                    )
            );
            account = accountRepository.findById(account.getId()).orElseThrow();
        }

        return account;
    }

    @Test
    @DisplayName("Opposite-Direction Deadlock Test: A->B and B->A concurrently without deadlocks")
    void testOppositeDirectionTransfersNeverDeadlock() throws Exception {
        Account accA = createTestWallet("DeadlockA", 5000000L); // ₹50,000
        Account accB = createTestWallet("DeadlockB", 5000000L); // ₹50,000

        int iterations = 100;
        int threads = 10;
        ExecutorService executor = Executors.newFixedThreadPool(threads);
        CountDownLatch latch = new CountDownLatch(iterations * 2);

        AtomicInteger successfulAtoB = new AtomicInteger(0);
        AtomicInteger successfulBtoA = new AtomicInteger(0);
        AtomicInteger deadlocksOrExceptions = new AtomicInteger(0);

        for (int i = 0; i < iterations; i++) {
            // A -> B
            executor.submit(() -> {
                try {
                    ledgerService.post(
                            LedgerTransactionType.TRANSFER,
                            "P2P",
                            UUID.randomUUID().toString(),
                            "A to B",
                            List.of(
                                    new LedgerEntryInstruction(accA, EntryDirection.DEBIT, 100L),
                                    new LedgerEntryInstruction(accB, EntryDirection.CREDIT, 100L)
                            )
                    );
                    successfulAtoB.incrementAndGet();
                } catch (Exception e) {
                    deadlocksOrExceptions.incrementAndGet();
                } finally {
                    latch.countDown();
                }
            });

            // B -> A (Opposite direction)
            executor.submit(() -> {
                try {
                    ledgerService.post(
                            LedgerTransactionType.TRANSFER,
                            "P2P",
                            UUID.randomUUID().toString(),
                            "B to A",
                            List.of(
                                    new LedgerEntryInstruction(accB, EntryDirection.DEBIT, 100L),
                                    new LedgerEntryInstruction(accA, EntryDirection.CREDIT, 100L)
                            )
                    );
                    successfulBtoA.incrementAndGet();
                } catch (Exception e) {
                    deadlocksOrExceptions.incrementAndGet();
                } finally {
                    latch.countDown();
                }
            });
        }

        boolean finishedInTime = latch.await(20, TimeUnit.SECONDS);
        executor.shutdown();

        assertTrue(finishedInTime, "Transfers must complete without deadlocking");
        assertEquals(iterations, successfulAtoB.get());
        assertEquals(iterations, successfulBtoA.get());
        assertEquals(0, deadlocksOrExceptions.get(), "Zero exceptions or deadlocks expected under strict lock ordering");

        // Verify that invariants hold after opposite direction storm
        LedgerVerificationReport report = adminService.verifyAllInvariants();
        assertTrue(report.allPassed(), "All ledger invariants must hold after opposite-direction transfers");
    }

    @Test
    @DisplayName("Failure Injection: Sudden failure after debit rolls back completely with zero lost or created funds")
    void testFailureInjectionMidTransactionRollback() {
        Account sender = createTestWallet("FailSender", 100000L); // ₹1,000
        Account receiver = createTestWallet("FailReceiver", 50000L); // ₹500

        long senderInitial = sender.getBalanceMinor();
        long receiverInitial = receiver.getBalanceMinor();

        // Arm failure injection: throws InjectedFailureException after debiting sender
        failureInjectionConfig.setFailAfterDebit(true);

        assertThrows(InjectedFailureException.class, () -> {
            ledgerService.post(
                    LedgerTransactionType.TRANSFER,
                    "P2P_FAIL_TEST",
                    "fail-1",
                    "Simulated crashing transfer",
                    List.of(
                            new LedgerEntryInstruction(sender, EntryDirection.DEBIT, 20000L),
                            new LedgerEntryInstruction(receiver, EntryDirection.CREDIT, 20000L)
                    )
            );
        });

        // Disarm failure injection
        failureInjectionConfig.reset();

        // Refresh accounts from database
        Account senderAfter = accountRepository.findById(sender.getId()).orElseThrow();
        Account receiverAfter = accountRepository.findById(receiver.getId()).orElseThrow();

        // Balances MUST be completely untouched!
        assertEquals(senderInitial, senderAfter.getBalanceMinor(), "Sender balance must rollback completely");
        assertEquals(receiverInitial, receiverAfter.getBalanceMinor(), "Receiver balance must rollback completely");

        // Verify that invariants still hold perfectly
        LedgerVerificationReport report = adminService.verifyAllInvariants();
        assertTrue(report.allPassed(), "Books must remain balanced following mid-transaction failure");
    }

    @Test
    @DisplayName("Concurrency Storm: 50 concurrent threads executing hundreds of transfers leaves ledger 100% GREEN")
    void testConcurrencyStorm() throws Exception {
        int accountCount = 8;
        List<Account> accounts = new ArrayList<>();
        for (int i = 0; i < accountCount; i++) {
            accounts.add(createTestWallet("StormUser" + i, 5000000L)); // ₹50,000 each
        }

        int totalTransfers = 400;
        int threads = 50;
        ExecutorService executor = Executors.newFixedThreadPool(threads);
        CountDownLatch latch = new CountDownLatch(totalTransfers);
        AtomicInteger completed = new AtomicInteger(0);

        ThreadLocalRandom random = ThreadLocalRandom.current();

        for (int i = 0; i < totalTransfers; i++) {
            executor.submit(() -> {
                try {
                    int idx1 = ThreadLocalRandom.current().nextInt(accountCount);
                    int idx2 = ThreadLocalRandom.current().nextInt(accountCount);
                    while (idx1 == idx2) {
                        idx2 = ThreadLocalRandom.current().nextInt(accountCount);
                    }

                    Account from = accounts.get(idx1);
                    Account to = accounts.get(idx2);
                    long amount = ThreadLocalRandom.current().nextLong(10L, 500L);

                    ledgerService.post(
                            LedgerTransactionType.TRANSFER,
                            "STORM",
                            UUID.randomUUID().toString(),
                            "Storm transfer",
                            List.of(
                                    new LedgerEntryInstruction(from, EntryDirection.DEBIT, amount),
                                    new LedgerEntryInstruction(to, EntryDirection.CREDIT, amount)
                            )
                    );
                    completed.incrementAndGet();
                } catch (Exception ignored) {
                } finally {
                    latch.countDown();
                }
            });
        }

        assertTrue(latch.await(30, TimeUnit.SECONDS), "Concurrency storm must complete within timeout");
        executor.shutdown();

        // Run full mathematical verification
        LedgerVerificationReport report = adminService.verifyAllInvariants();

        assertTrue(report.allPassed(), "All 5 Verify invariants must pass after the concurrency storm");
        assertEquals("GREEN", report.overallStatus());
        assertEquals(0L, (Long) report.platformTotals().get("conservationSumMinor"), "Conservation of money sum must be 0");
    }
}

