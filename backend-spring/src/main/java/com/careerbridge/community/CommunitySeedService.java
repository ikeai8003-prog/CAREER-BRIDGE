package com.careerbridge.community;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class CommunitySeedService implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CommunitySeedService.class);

    private final CommunityRepository communityRepository;

    public CommunitySeedService(CommunityRepository communityRepository) {
        this.communityRepository = communityRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            seedInitialCommunities();
        } catch (Exception e) {
            log.warn("Community seeding skipped/deferred: {}", e.getMessage());
        }
    }

    public void seedInitialCommunities() {
        List<SeedSpec> initialCommunities = List.of(
                new SeedSpec(
                        "Pregnancy Community",
                        "pregnancy-community",
                        "Maternal Health",
                        "Supportive space for expectant mothers to share trimester milestones, prenatal wellness habits, and workplace accommodations.",
                        "Be respectful, avoid offering unverified medical prescriptions, and celebrate every journey."
                ),
                new SeedSpec(
                        "Maternity Leave Community",
                        "maternity-leave-community",
                        "Maternity & Care",
                        "Connect with peers navigating maternity benefits, postpartum recovery, childcare transition, and phased return planning.",
                        "Keep discussions supportive, confidential, and focused on constructive practical help."
                ),
                new SeedSpec(
                        "Career Comeback Community",
                        "career-comeback-community",
                        "Career Relaunch",
                        "Guidance, upskilling stories, resume framing tips, and encouragement for women returning from career breaks.",
                        "Encourage transparency, share actionable comeback lessons, and uphold zero judgment."
                ),
                new SeedSpec(
                        "Women in Technology",
                        "women-in-technology",
                        "Technology",
                        "Software engineering, data, cloud, architecture, and product discussions with tech leaders and returnship cohorts.",
                        "Welcome engineers at every stage, cite sources when sharing technical guides, and respect privacy."
                ),
                new SeedSpec(
                        "Women in Leadership",
                        "women-in-leadership",
                        "Leadership",
                        "Executive presence, negotiation strategies, team management, and sponsorship circles for emerging and senior leaders.",
                        "Maintain Chatham House confidence for sensitive leadership scenarios shared inside the circle."
                ),
                new SeedSpec(
                        "Women Entrepreneurs",
                        "women-entrepreneurs",
                        "Entrepreneurship",
                        "Founders, freelancers, and small-business owners exchanging growth playbooks, funding insights, and operational lessons.",
                        "Share genuine lessons and feedback; unsolicited spam or aggressive cold pitching is not permitted."
                ),
                new SeedSpec(
                        "General Women Professionals",
                        "general-women-professionals",
                        "Professional Growth",
                        "Cross-industry networking, workplace flexibility, continuous learning, and everyday career conversations.",
                        "Foster an inclusive, positive atmosphere across all backgrounds and industries."
                ),
                new SeedSpec(
                        "Parenting and Family Support",
                        "parenting-and-family-support",
                        "Family & Balance",
                        "Balancing caregiving responsibilities, childcare reliability, eldercare coordination, and sustainable work rhythms.",
                        "Lead with empathy and respect diverse family choices and work arrangements."
                )
        );

        for (SeedSpec spec : initialCommunities) {
            if (communityRepository.findBySlugIgnoreCase(spec.slug()).isEmpty()
                    && communityRepository.findByNameIgnoreCase(spec.name()).isEmpty()) {
                Community c = new Community();
                c.setName(spec.name());
                c.setSlug(spec.slug());
                c.setCategory(spec.category());
                c.setDescription(spec.description());
                c.setGuidelines(spec.guidelines());
                c.setStatus("ACTIVE");
                communityRepository.save(c);
            }
        }
    }

    private record SeedSpec(String name, String slug, String category, String description, String guidelines) {}
}
