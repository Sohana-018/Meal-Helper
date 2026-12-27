package com.amma.meal;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.time.ZoneId;

@SpringBootApplication
public class AmmaMealHelperApplication {

    public static final ZoneId INDIA_ZONE = ZoneId.of("Asia/Kolkata");

    public static void main(String[] args) {
        SpringApplication.run(AmmaMealHelperApplication.class, args);
    }
}
