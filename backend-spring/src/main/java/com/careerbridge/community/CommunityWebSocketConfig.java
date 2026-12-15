package com.careerbridge.community;

import com.careerbridge.config.ApiException;
import com.careerbridge.config.AppProperties;
import com.careerbridge.mentorship.MentorshipRequest;
import com.careerbridge.mentorship.MentorshipRequestRepository;
import com.careerbridge.security.AuthenticatedUser;
import com.careerbridge.security.JwtService;
import com.careerbridge.users.User;
import com.careerbridge.users.UserRepository;
import io.jsonwebtoken.Claims;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Configuration
@EnableWebSocketMessageBroker
public class CommunityWebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final CommunityAccessAndMediaService accessAndMediaService;
    private final MentorshipRequestRepository mentorshipRequestRepository;
    private final AppProperties appProperties;

    public CommunityWebSocketConfig(
            JwtService jwtService,
            UserRepository userRepository,
            CommunityAccessAndMediaService accessAndMediaService,
            MentorshipRequestRepository mentorshipRequestRepository,
            AppProperties appProperties
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.accessAndMediaService = accessAndMediaService;
        this.mentorshipRequestRepository = mentorshipRequestRepository;
        this.appProperties = appProperties;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic");
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        Set<String> originPatterns = new LinkedHashSet<>();
        Arrays.stream(appProperties.getCors().getAllowedOrigins().split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .forEach(originPatterns::add);
        originPatterns.add("http://localhost:*");
        originPatterns.add("http://127.0.0.1:*");
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(originPatterns.toArray(String[]::new));
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor == null) return message;

                if (StompCommand.CONNECT.equals(accessor.getCommand())) {
                    String authHeader = accessor.getFirstNativeHeader("Authorization");
                    if (authHeader == null || authHeader.isBlank()) {
                        authHeader = accessor.getFirstNativeHeader("authorization");
                    }
                    String token = null;
                    if (authHeader != null && authHeader.startsWith("Bearer ")) {
                        token = authHeader.substring(7).trim();
                    }
                    if (token == null || token.isBlank()) {
                        throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required for live chat connection.");
                    }
                    Claims claims = jwtService.parseClaims(token);
                    String userId = claims.get("id", String.class);
                    User user = userId != null ? userRepository.findById(userId).orElse(null) : null;
                    if (user == null || !"ACTIVE".equalsIgnoreCase(user.getStatus())) {
                        throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid or inactive user session.");
                    }
                    AuthenticatedUser principal = new AuthenticatedUser(user.getId(), user.getEmail(), user.getRole(), user.getStatus());
                    UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                            principal,
                            null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().toUpperCase()))
                    );
                    accessor.setUser(auth);
                } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
                    if (!(accessor.getUser() instanceof UsernamePasswordAuthenticationToken auth)
                            || !(auth.getPrincipal() instanceof AuthenticatedUser current)) {
                        throw new ApiException(HttpStatus.UNAUTHORIZED, "Authenticated STOMP session required.");
                    }
                    String destination = accessor.getDestination();
                    if (destination != null && destination.startsWith("/topic/communities.")) {
                        String communityId = destination.substring("/topic/communities.".length());
                        accessAndMediaService.requireActiveMember(communityId, current, true);
                    } else if (destination != null && destination.startsWith("/topic/mentorship.")) {
                        String requestId = destination.substring("/topic/mentorship.".length());
                        MentorshipRequest req = mentorshipRequestRepository.findById(requestId).orElse(null);
                        boolean isParticipant = req != null && ("ADMIN".equalsIgnoreCase(current.getRole())
                                || current.getId().equals(req.getMenteeId())
                                || current.getId().equals(req.getMentorUserId()));
                        if (!isParticipant) {
                            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to subscribe to this mentorship channel.");
                        }
                    }
                } else if (StompCommand.SEND.equals(accessor.getCommand())) {
                    if (!(accessor.getUser() instanceof UsernamePasswordAuthenticationToken auth)
                            || !(auth.getPrincipal() instanceof AuthenticatedUser current)) {
                        throw new ApiException(HttpStatus.UNAUTHORIZED, "Authenticated STOMP session required.");
                    }
                    String destination = accessor.getDestination();
                    if (destination != null && (destination.contains("communities") || destination.contains("mentorship"))) {
                        accessAndMediaService.requireActiveVerifiedMentor(current);
                    }
                    throw new ApiException(HttpStatus.FORBIDDEN, "Direct STOMP client broadcasting is disabled; verified mentors send via authenticated API.");
                }
                return message;
            }
        });
    }
}
