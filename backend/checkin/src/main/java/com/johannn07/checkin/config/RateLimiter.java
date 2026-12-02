package com.johannn07.checkin.config;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Fixed-window counter: at most `limit` requests per key (e.g. "ticket:203.0.113.5") per window.
 * In memory, so limits reset on restart and aren't shared between server instances
 * (fine for one Render instance).
 */
public class RateLimiter {
    private record Window(long startMillis, int count) {
    }

    private final int limit;
    private final long windowMillis;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public RateLimiter(int limit, Duration window) {
        this.limit = limit;
        this.windowMillis = window.toMillis();
    }

    /** 0 = allowed (and counted); otherwise how many seconds until this key may try again. */
    public long tryAcquire(String key, long nowMillis) {
        // compute() runs atomically per key, so parallel requests from one IP can't slip past the limit
        Window window = windows.compute(key, (k, current) ->
            current == null || nowMillis - current.startMillis() >= windowMillis
                ? new Window(nowMillis, 1)
                : new Window(current.startMillis(), current.count() + 1));

        if (windows.size() > 10_000) {
            // forget finished windows so the map can't grow forever
            windows.values().removeIf(w -> nowMillis - w.startMillis() >= windowMillis);
        }

        if (window.count() <= limit) {
            return 0;
        }
        long waitMillis = window.startMillis() + windowMillis - nowMillis;
        return Math.max(1, (waitMillis + 999) / 1000);
    }
}
