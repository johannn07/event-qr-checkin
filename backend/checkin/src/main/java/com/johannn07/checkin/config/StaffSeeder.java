package com.johannn07.checkin.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.johannn07.checkin.entity.StaffUser;
import com.johannn07.checkin.repository.StaffUserRepository;

@Component 
public class StaffSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(StaffSeeder.class);

    private final StaffUserRepository staffUserRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${ORGANIZER_USERNAME:}") private String organizerUsername;
    @Value("${ORGANIZER_PASSWORD:}") private String organizerPassword;
    @Value("${STAFF_USERNAME:}") private String staffUsername;
    @Value("${STAFF_PASSWORD:}") private String staffPassword;
    @Value("${ORGANIZER_NAME:Demo Organizer}") private String organizerName;
    @Value("${STAFF_NAME:Demo Door Staff}") private String staffName;

    public StaffSeeder(StaffUserRepository staffUserRepository, PasswordEncoder passwordEncoder) {
        this.staffUserRepository = staffUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) throws Exception {
        seed(organizerUsername, organizerPassword, organizerName, "ORGANIZER");
        seed(staffUsername, staffPassword, staffName, "STAFF");
    }

    private void seed(String username, String password, String name, String role) {
        if (username.isBlank() || password.isBlank()) {
            return;
        }

        var existing = staffUserRepository.findByUsername(username);
        if (existing.isPresent()) {
            // The env is the source of truth for the demo accounts: if the password there changed,
            // update the stored hash instead of deleting the user (audit logs and check-ins point at its id).
            StaffUser user = existing.get();
            if (!passwordEncoder.matches(password, user.getPasswordHash())) {
                user.setPasswordHash(passwordEncoder.encode(password));
                staffUserRepository.save(user);
                log.info("Updated the password of demo user '{}' to match the environment", username);
            }
            return;
        }

        StaffUser user = new StaffUser();
        user.setUsername(username);
        user.setName(name);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(role);
        staffUserRepository.save(user);
    }

}
