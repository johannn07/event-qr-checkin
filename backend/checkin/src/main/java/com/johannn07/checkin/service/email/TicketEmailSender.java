package com.johannn07.checkin.service.email;

import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.HtmlUtils;
import org.springframework.web.util.UriUtils;

import com.johannn07.checkin.dto.TicketResponse;
import com.johannn07.checkin.entity.RegistrationStatus;
import com.johannn07.checkin.service.EventTimes;

import jakarta.mail.internet.MimeMessage;

/**
 * Sends the registration and waitlist-promotion emails over SMTP (Mailtrap, Ethereal or Resend
 * in testing; see MAIL_* in .env.example).
 *
 * Runs AFTER_COMMIT and @Async: a rolled-back registration never gets an email, and a slow
 * mail server doesn't keep the event row locked or slow down the register button.
 * When MAIL_HOST is empty nothing is sent; the email is only logged (handy for local dev).
 */
@Component
public class TicketEmailSender {
    private static final Logger log = LoggerFactory.getLogger(TicketEmailSender.class);
    private static final DateTimeFormatter DATE_TIME =
        DateTimeFormatter.ofPattern("EEE, MMM d, yyyy, h:mm a").withZone(EventTimes.MANILA);
    private static final DateTimeFormatter TIME =
        DateTimeFormatter.ofPattern("h:mm a").withZone(EventTimes.MANILA);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final String host;
    private final String from;
    private final String publicUrl;

    public TicketEmailSender(ObjectProvider<JavaMailSender> mailSender,
            @Value("${spring.mail.host:}") String host,
            @Value("${app.mail.from}") String from,
            @Value("${app.public-url}") String publicUrl) {
        this.mailSender = mailSender;
        this.host = host;
        this.from = from;
        this.publicUrl = publicUrl.replaceAll("/+$", "");
    }

    /** Waits before each retry. Sandbox SMTP servers (Mailtrap free) refuse bursts of emails. */
    private static final long[] RETRY_DELAYS_MILLIS = {2_000, 5_000, 10_000};

    // "emailExecutor" has one thread, so emails go out one after another instead of in a burst
    @Async("emailExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void send(TicketEmailEvent email) {
        var ticket = email.ticket();
        String subject = subject(email);
        JavaMailSender sender = host.isBlank() ? null : mailSender.getIfAvailable();
        if (sender == null) {
            // no address in the log: the ticket code prefix is enough to find it in the attendee list
            log.info("MAIL_HOST not set, email not sent: \"{}\" (ticket {}…)", subject, shortCode(ticket));
            return;
        }

        MimeMessage message;
        try {
            message = sender.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(email.to());
            helper.setSubject(subject);
            boolean hasQr = ticket.status() == RegistrationStatus.CONFIRMED;
            helper.setText(plainText(email), html(email, hasQr));
            if (hasQr) {
                // inline image (cid:ticket-qr), so the QR shows in the email without loading anything
                helper.addInline("ticket-qr", new ByteArrayResource(QrCodes.png(ticket.ticketCode(), 300)), "image/png");
            }
        } catch (Exception e) {
            log.warn("Email not built: \"{}\" (ticket {}…): {}", subject, shortCode(ticket), e.getMessage());
            return;
        }

        // the registration is already saved; a failed email must never undo it, so failures are only logged
        for (int attempt = 0; ; attempt++) {
            try {
                sender.send(message);
                log.info("Email sent: \"{}\" (ticket {}…)", subject, shortCode(ticket));
                return;
            } catch (MailException e) {
                if (attempt >= RETRY_DELAYS_MILLIS.length) {
                    log.warn("Email failed: \"{}\" (ticket {}…): {}", subject, shortCode(ticket), e.getMessage());
                    return;
                }
                log.info("Email retry {} in {} ms: \"{}\" ({})", attempt + 1, RETRY_DELAYS_MILLIS[attempt], subject,
                    e.getMessage());
                try {
                    Thread.sleep(RETRY_DELAYS_MILLIS[attempt]);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
        }
    }

    private static String subject(TicketEmailEvent email) {
        var ticket = email.ticket();
        return switch (email.kind()) {
            case PROMOTED -> "You're confirmed for " + ticket.eventName() + " — your ticket";
            case REGISTERED -> ticket.status() == RegistrationStatus.WAITLISTED
                ? "You're on the waitlist for " + ticket.eventName()
                : "Your ticket for " + ticket.eventName();
        };
    }

    private String ticketLink(TicketResponse ticket) {
        return publicUrl + "/tickets/" + UriUtils.encodePathSegment(ticket.ticketCode(), StandardCharsets.UTF_8);
    }

    private static String when(TicketResponse ticket) {
        String start = DATE_TIME.format(ticket.startsAt());
        return ticket.endsAt() != null ? start + " – " + TIME.format(ticket.endsAt()) : start;
    }

    private String intro(TicketEmailEvent email) {
        var ticket = email.ticket();
        if (email.kind() == TicketEmailEvent.Kind.PROMOTED) {
            return "Good news: a spot opened up and you're now confirmed. Show the QR code below at the door.";
        }
        if (ticket.status() == RegistrationStatus.WAITLISTED) {
            return "The event is full, so you're #" + ticket.waitlistPosition() + " on the waitlist. "
                + "This is not a ticket yet. If a spot opens and staff confirm you, we'll email your QR code.";
        }
        return "You're registered. Show the QR code below at the door.";
    }

    private String plainText(TicketEmailEvent email) {
        var ticket = email.ticket();
        return "Hi " + ticket.fullName() + ",\n\n"
            + intro(email) + "\n\n"
            + ticket.eventName() + "\n"
            + when(ticket) + " (Cebu time)\n"
            + (ticket.venue() != null ? ticket.venue() + "\n" : "")
            + "\nTicket code: " + ticket.ticketCode() + "\n"
            + "View your ticket: " + ticketLink(ticket) + " (enter this email address to open it)\n";
    }

    private String html(TicketEmailEvent email, boolean hasQr) {
        var ticket = email.ticket();
        String link = HtmlUtils.htmlEscape(ticketLink(ticket));
        return """
            <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#111827">
              <p>Hi %s,</p>
              <p>%s</p>
              <h2 style="margin:16px 0 4px">%s</h2>
              <p style="margin:0;color:#6b7280">%s (Cebu time)</p>
              %s
              %s
              <p style="margin:16px 0 4px;color:#6b7280;font-size:12px">Ticket code</p>
              <p style="margin:0;font-family:monospace;font-size:14px">%s</p>
              <p style="margin:24px 0"><a href="%s" style="background:#0f766e;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">View your ticket</a></p>
              <p style="color:#6b7280;font-size:12px">To open the ticket page, enter this email address with your ticket code.</p>
            </div>
            """.formatted(
                HtmlUtils.htmlEscape(ticket.fullName()),
                HtmlUtils.htmlEscape(intro(email)),
                HtmlUtils.htmlEscape(ticket.eventName()),
                HtmlUtils.htmlEscape(when(ticket)),
                ticket.venue() != null
                    ? "<p style=\"margin:0;color:#6b7280\">" + HtmlUtils.htmlEscape(ticket.venue()) + "</p>"
                    : "",
                hasQr
                    ? "<p style=\"margin:24px 0;text-align:center\"><img src=\"cid:ticket-qr\" width=\"220\" height=\"220\" alt=\"Ticket QR code\"></p>"
                    : "",
                HtmlUtils.htmlEscape(ticket.ticketCode()),
                link);
    }

    private static String shortCode(TicketResponse ticket) {
        return ticket.ticketCode().substring(0, Math.min(8, ticket.ticketCode().length()));
    }
}
