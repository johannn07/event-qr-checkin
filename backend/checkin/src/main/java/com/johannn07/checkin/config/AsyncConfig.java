package com.johannn07.checkin.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Lets @Async methods (the ticket emails) run on a background thread. */
@Configuration
@EnableAsync
public class AsyncConfig {
}
