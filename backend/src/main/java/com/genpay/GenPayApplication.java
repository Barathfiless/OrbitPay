package com.genpay;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class GenPayApplication {

    public static void main(String[] args) {
        SpringApplication.run(GenPayApplication.class, args);
    }
}

