package com.johannn07.checkin.entity;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity 
@Table(name = "registrations")
@Getter 
@Setter
public class Registration {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @JoinColumn (name = "event_id")
    @ManyToOne(fetch = FetchType.LAZY)
    private Event event;

    private String fullName;
    private String email;
    private String mobile;
    private String ticketCode;
    private OffsetDateTime checkedInAt;

    @JoinColumn (name = "checked_in_by")
    @ManyToOne(fetch = FetchType.LAZY)
    private StaffUser checkedInBy;

    @Column(insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}
