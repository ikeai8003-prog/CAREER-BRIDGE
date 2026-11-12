package com.careerbridge;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class CareerbridgeCoreApplication {

	public static void main(String[] args) {
		SpringApplication.run(CareerbridgeCoreApplication.class, args);
	}

}
