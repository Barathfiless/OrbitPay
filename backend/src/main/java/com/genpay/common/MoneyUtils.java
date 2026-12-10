package com.genpay.common;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.util.Locale;

/**
 * Money utilities enforcing integer money representation (long paise).
 * All money values in GenPay are stored as 64-bit integer paise.
 * Floating point arithmetic is strictly forbidden in financial calculations.
 */
public final class MoneyUtils {

    private static final BigDecimal PAISE_IN_RUPEE = BigDecimal.valueOf(100);
    private static final Locale INDIA_LOCALE = Locale.of("en", "IN");

    private MoneyUtils() {
        // Utility class
    }

    /**
     * Converts integer paise to a scaled BigDecimal in Rupees with scale=2.
     * e.g., 10050 paise -> BigDecimal("100.50")
     */
    public static BigDecimal toRupees(long paise) {
        return BigDecimal.valueOf(paise)
                .divide(PAISE_IN_RUPEE, 2, RoundingMode.UNNECESSARY);
    }

    /**
     * Converts a BigDecimal rupee amount to integer paise.
     * Rejects any precision finer than paise (scale > 2 with non-zero fractional paise).
     */
    public static long toPaise(BigDecimal rupees) {
        if (rupees == null) {
            return 0L;
        }
        return rupees.setScale(2, RoundingMode.UNNECESSARY)
                .multiply(PAISE_IN_RUPEE)
                .longValueExact();
    }

    /**
     * Formats integer paise into a human-readable INR string.
     * e.g., 125000 paise -> "₹1,250.00"
     */
    public static String formatInr(long paise) {
        BigDecimal rupees = toRupees(paise);
        NumberFormat format = NumberFormat.getCurrencyInstance(INDIA_LOCALE);
        return format.format(rupees);
    }

    /**
     * Verifies that the amount is strictly positive and non-zero.
     */
    public static boolean isPositive(long amountMinor) {
        return amountMinor > 0;
    }
}

