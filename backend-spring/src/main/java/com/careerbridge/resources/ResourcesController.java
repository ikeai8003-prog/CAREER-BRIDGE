package com.careerbridge.resources;

import com.careerbridge.config.ApiException;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.SecurityUtils;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/resources")
public class ResourcesController {

    private final SupportResourceRepository supportResourceRepository;

    public ResourcesController(SupportResourceRepository supportResourceRepository) {
        this.supportResourceRepository = supportResourceRepository;
    }

    @GetMapping
    public Map<String, Object> listResources(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String search
    ) {
        List<SupportResource> all = supportResourceRepository.findAllByOrderByIsVerifiedDescCreatedAtDesc();
        String q = search != null ? search.trim().toLowerCase() : "";
        String loc = location != null ? location.trim().toLowerCase() : "";

        List<SupportResource> filtered = all.stream().filter(r -> {
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)
                    && !category.equalsIgnoreCase(r.getCategory())) {
                return false;
            }
            if (!loc.isEmpty() && !"all".equals(loc) && !contains(r.getLocation(), loc)) {
                return false;
            }
            if (!q.isEmpty()) {
                boolean match = contains(r.getTitle(), q) || contains(r.getDescription(), q)
                        || contains(r.getProviderName(), q);
                if (!match) return false;
            }
            return true;
        }).toList();

        return Map.of("resources", filtered);
    }

    @GetMapping("/categories")
    public Map<String, Object> categories() {
        return Map.of("categories", List.of(
                Map.of("id", "CHILDCARE", "label", "Childcare & Daycare"),
                Map.of("id", "LEGAL_RIGHTS", "label", "Workplace & Maternity Rights"),
                Map.of("id", "MENTAL_HEALTH", "label", "Wellness & Counseling"),
                Map.of("id", "FINANCIAL_AID", "label", "Grants & Scholarships"),
                Map.of("id", "HEALTHCARE", "label", "Maternal & Family Care")
        ));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createResource(@RequestBody Map<String, Object> body) {
        AuthenticatedUser current = SecurityUtils.requireCurrentUser();
        if (!"ADMIN".equalsIgnoreCase(current.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only admins can create support resources.");
        }
        String title = str(body.get("title"));
        String category = str(body.get("category"));
        String description = str(body.get("description"));
        String providerName = str(body.get("providerName"));
        String location = str(body.get("location"));
        if (title == null || category == null || description == null || providerName == null || location == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Title, category, description, providerName, and location are required.");
        }

        SupportResource resource = new SupportResource();
        resource.setTitle(title);
        resource.setCategory(category);
        resource.setDescription(description);
        resource.setProviderName(providerName);
        resource.setLocation(location);
        resource.setContactInfo(str(body.get("contactInfo")));
        resource.setExternalUrl(str(body.get("externalUrl")));
        resource.setIsVerified(body.get("isVerified") == null || Boolean.TRUE.equals(body.get("isVerified")));
        supportResourceRepository.save(resource);
        return Map.of("message", "Resource created", "resource", resource);
    }

    private boolean contains(String field, String needle) {
        return field != null && field.toLowerCase().contains(needle);
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = o.toString().trim();
        return s.isEmpty() ? null : s;
    }
}

