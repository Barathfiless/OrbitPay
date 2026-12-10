package com.genpay.admin;

import com.genpay.account.Account;
import com.genpay.account.AccountRepository;
import com.genpay.account.AccountStatus;
import com.genpay.account.AccountType;
import com.genpay.admin.dto.LedgerVerificationReport;
import com.genpay.common.exception.AccountFrozenException;
import com.genpay.ledger.EntryDirection;
import com.genpay.ledger.LedgerService;
import com.genpay.ledger.LedgerTransactionType;
import com.genpay.ledger.dto.LedgerEntryInstruction;
import com.genpay.transfer.Transfer;
import com.genpay.transfer.TransferRepository;
import com.genpay.transfer.TransferStatus;
import com.genpay.user.User;
import com.genpay.user.UserRepository;
import com.genpay.user.UserRole;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Admin Invariants & Operations Test")
class AdminVerificationTest {

    @Autowired
    private AdminService adminService;

    @Autowired
    private LedgerService ledgerService;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TransferRepository transferRepository;

    private Account createAccount(String name, long balanceMinor) {
        User u = userRepository.save(new User(
                name.toLowerCase() + "_" + UUID.randomUUID() + "@test.local",
                "hash",
                name,
                name.toLowerCase() + "_" + UUID.randomUUID().toString().substring(0, 5) + "@genpay",
                UserRole.CUSTOMER
        ));
        Account acc = accountRepository.save(new Account(u.getId(), AccountType.USER_WALLET, "INR"));

        if (balanceMinor > 0) {
            Account funding = accountRepository.findById(1L).orElseThrow();
            ledgerService.post(
                    LedgerTransactionType.FUNDING,
                    "SEED",
                    acc.getId().toString(),
                    "Seed funds",
                    List.of(
                            new LedgerEntryInstruction(funding, EntryDirection.DEBIT, balanceMinor),
                            new LedgerEntryInstruction(acc, EntryDirection.CREDIT, balanceMinor)
                    )
            );
            acc = accountRepository.findById(acc.getId()).orElseThrow();
        }
        return acc;
    }

    @Test
    @DisplayName("Verify report should return GREEN and pass all 5 invariants")
    void testVerifyEndpointReturnsGreen() {
        LedgerVerificationReport report = adminService.verifyAllInvariants();
        assertNotNull(report);
        assertTrue(report.allPassed(), "All invariants must pass");
        assertEquals("GREEN", report.overallStatus());
        assertEquals(5, report.checks().size());
    }

    @Test
    @DisplayName("Reversal test: Reversal restores balances and leaves original entries untouched")
    void testTransferReversalRestoresBalances() {
        Account sender = createAccount("RevSender", 100000L); // ₹1,000
        Account receiver = createAccount("RevReceiver", 50000L); // ₹500

        long senderInitial = sender.getBalanceMinor();
        long receiverInitial = receiver.getBalanceMinor();
        long transferAmount = 30000L; // ₹300

        // Create completed transfer
        Transfer transfer = new Transfer(sender.getId(), receiver.getId(), transferAmount, "Reversible", UUID.randomUUID().toString());
        transfer = transferRepository.save(transfer);

        var tx = ledgerService.post(
                LedgerTransactionType.TRANSFER,
                "TRANSFER",
                transfer.getId().toString(),
                "Initial transfer",
                List.of(
                        new LedgerEntryInstruction(sender, EntryDirection.DEBIT, transferAmount),
                        new LedgerEntryInstruction(receiver, EntryDirection.CREDIT, transferAmount)
                )
        );
        transfer.setLedgerTransactionId(tx.getId());
        transfer.transitionTo(TransferStatus.COMPLETED);
        transfer = transferRepository.save(transfer);

        // Verify balances after transfer
        Account senderMid = accountRepository.findById(sender.getId()).orElseThrow();
        Account receiverMid = accountRepository.findById(receiver.getId()).orElseThrow();
        assertEquals(senderInitial - transferAmount, senderMid.getBalanceMinor());
        assertEquals(receiverInitial + transferAmount, receiverMid.getBalanceMinor());

        // Perform Admin Reversal
        adminService.reverseTransfer(transfer.getId(), 1L, "Fraudulent transfer reversal");

        // Verify status is REVERSED
        Transfer reversed = transferRepository.findById(transfer.getId()).orElseThrow();
        assertEquals(TransferStatus.REVERSED, reversed.getStatus());

        // Verify balances are perfectly restored to initial values!
        Account senderFinal = accountRepository.findById(sender.getId()).orElseThrow();
        Account receiverFinal = accountRepository.findById(receiver.getId()).orElseThrow();
        assertEquals(senderInitial, senderFinal.getBalanceMinor());
        assertEquals(receiverInitial, receiverFinal.getBalanceMinor());

        // Verify invariants still hold
        LedgerVerificationReport report = adminService.verifyAllInvariants();
        assertTrue(report.allPassed());
    }

    @Test
    @DisplayName("Freeze test: Frozen account cannot send or receive money")
    void testAccountFreezingPreventsTransactions() {
        Account acc = createAccount("FreezeTarget", 100000L);
        Account other = createAccount("OtherParty", 100000L);

        // Admin freezes account
        adminService.setAccountFreezeStatus(acc.getId(), true, 1L, "Suspicious activity");

        Account frozenAcc = accountRepository.findById(acc.getId()).orElseThrow();
        assertEquals(AccountStatus.FROZEN, frozenAcc.getStatus());

        // Attempting to debit frozen account must throw AccountFrozenException
        assertThrows(AccountFrozenException.class, () -> {
            ledgerService.post(
                    LedgerTransactionType.TRANSFER,
                    "TEST",
                    "freeze-debit",
                    "Try sending",
                    List.of(
                            new LedgerEntryInstruction(frozenAcc, EntryDirection.DEBIT, 1000L),
                            new LedgerEntryInstruction(other, EntryDirection.CREDIT, 1000L)
                    )
            );
        });

        // Attempting to credit frozen account must also throw AccountFrozenException
        assertThrows(AccountFrozenException.class, () -> {
            ledgerService.post(
                    LedgerTransactionType.TRANSFER,
                    "TEST",
                    "freeze-credit",
                    "Try receiving",
                    List.of(
                            new LedgerEntryInstruction(other, EntryDirection.DEBIT, 1000L),
                            new LedgerEntryInstruction(frozenAcc, EntryDirection.CREDIT, 1000L)
                    )
            );
        });
    }
}

