package com.johannn07.checkin.service.email;

import com.johannn07.checkin.dto.TicketResponse;

/**
 * Published inside the registration / promotion transaction. TicketEmailSender sends it only
 * after that transaction commits. Carries a copy of the ticket, so no database access is needed later.
 */
public record TicketEmailEvent(Kind kind, String to, TicketResponse ticket) {
    public enum Kind {
        /** Just registered: confirmed ticket with QR, or "you're #N on the waitlist". */
        REGISTERED,
        /** Moved from the waitlist to confirmed: now has a QR. */
        PROMOTED
    }
}
