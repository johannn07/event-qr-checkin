package com.johannn07.checkin.config;

import java.util.concurrent.Executor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/** Lets @Async methods (the ticket emails) run on a background thread. */
@Configuration
@EnableAsync
public class AsyncConfig {

    /**
     * One thread for emails: they're sent one at a time, in order, so a burst of registrations
     * doesn't trip the SMTP server's "too many emails per second" limit.
     */
    @Bean
    public Executor emailExecutor() {
        var executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(500);
        executor.setThreadNamePrefix("email-");
        executor.initialize();
        return executor;
    }
}
