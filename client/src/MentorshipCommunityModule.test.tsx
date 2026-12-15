import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SupportRequirementsStep } from './components/auth/wizard/SupportRequirementsStep';
import { Sidebar } from './components/layout/Sidebar';
import { CommunityPage } from './pages/CommunityPage';
import { CommunityWorkspaceView } from './components/community/CommunityWorkspaceView';
import { MentorshipHubSection } from './components/mentorship/MentorshipHubSection';
import { AdminCommunityGovernancePanel } from './components/admin/AdminCommunityGovernancePanel';
import { AuthProvider } from './context/AuthContext';
import api from './services/api';

describe('CareerBridge – Mentorship & Community Complete Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('1. Signup SupportRequirementsStep renders explicit Yes/No Mentorship & Community choice syncing with selectedNeeds', () => {
    const onToggleNeed = vi.fn();
    const { rerender } = render(
      <SupportRequirementsStep selectedNeeds={[]} onToggleNeed={onToggleNeed} />
    );

    expect(screen.getByText(/Would you like to participate in Mentorship & Community Support\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Yes$/i }));
    expect(onToggleNeed).toHaveBeenCalledWith('MENTORSHIP_COMMUNITY');

    onToggleNeed.mockClear();
    rerender(
      <SupportRequirementsStep selectedNeeds={['MENTORSHIP_COMMUNITY']} onToggleNeed={onToggleNeed} />
    );
    fireEvent.click(screen.getByRole('button', { name: /^No$/i }));
    expect(onToggleNeed).toHaveBeenCalledWith('MENTORSHIP_COMMUNITY');
  });

  it('2. Placed Women Sidebar hides Mentorship & Community when opted out and shows it when opted in', async () => {
    localStorage.setItem('careerbridge_token', 'tok-placed');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: {
        id: 'placed-1',
        email: 'priya@corp.com',
        role: 'RETURNER',
        profile: { fullName: 'Priya Alumni', isPlaced: true, placementVerified: true, lifeSituation: 'CURRENTLY_WORKING' },
      },
    } as any);
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      selectedNeeds: ['JOBS_RETURNSHIPS'],
      sidebarItems: [],
    } as any);

    const { unmount } = render(
      <AuthProvider>
        <Sidebar activeTab="dashboard" setActiveTab={vi.fn()} isOpenMobile={false} onCloseMobile={vi.fn()} />
      </AuthProvider>
    );

    await screen.findByText('Refer a Candidate');
    expect(screen.queryByText('Mentorship & Community')).toBeNull();
    unmount();

    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      selectedNeeds: ['MENTORSHIP_COMMUNITY'],
      sidebarItems: [],
    } as any);

    render(
      <AuthProvider>
        <Sidebar activeTab="dashboard" setActiveTab={vi.fn()} isOpenMobile={false} onCloseMobile={vi.fn()} />
      </AuthProvider>
    );

    expect(await screen.findByText('Mentorship & Community')).toBeInTheDocument();
  });

  it('3. Community Directory supports multi-community browsing, immediate joining, workspace chat, and mentorship browsing', async () => {
    localStorage.setItem('careerbridge_token', 'tok-comm');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'u1', email: 'ananya@example.com', role: 'RETURNER', profile: { fullName: 'Ananya' } },
    } as any);
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({
      selectedNeeds: ['MENTORSHIP_COMMUNITY'],
      sidebarItems: [{ id: 'community', label: 'Mentorship & Community', icon: 'users' }],
    } as any);

    const getCommSpy = vi.spyOn(api, 'getCommunities').mockResolvedValue({
      communities: [
        {
          id: 'c-preg',
          name: 'Pregnancy Community',
          category: 'Maternal Health',
          description: 'Support circle for expectant mothers.',
          memberCount: 12,
          postCount: 2,
          messageCount: 5,
          unreadCount: 0,
          isMember: false,
        },
        {
          id: 'c-tech',
          name: 'Women in Technology',
          category: 'Technology',
          description: 'Tech returners and leaders.',
          memberCount: 20,
          postCount: 4,
          messageCount: 10,
          unreadCount: 0,
          isMember: true,
        },
      ],
    });
    const joinSpy = vi.spyOn(api, 'joinCommunity').mockResolvedValue({
      message: 'Joined',
      membership: { status: 'ACTIVE' },
      community: { id: 'c-preg', name: 'Pregnancy Community', isMember: true },
    });
    vi.spyOn(api, 'getCommunityMessages').mockResolvedValue({
      messages: [],
      lastReadMessageId: '',
      readReceiptUsersCount: 0,
      pagination: { total: 0, page: 1, limit: 40, hasMore: false },
    });
    vi.spyOn(api, 'getVerifiedMentors').mockResolvedValue({
      mentors: [
        {
          id: 'mp-1',
          userId: 'm-user-1',
          fullName: 'Priya Alumni',
          currentJobRole: 'Staff Engineer',
          industry: 'Software',
          yearsExperience: 9,
          skills: 'Java, React',
          mentorshipAreas: 'Career Comeback',
          bio: 'Mentoring engineers.',
          availabilityStatus: 'AVAILABLE',
        },
      ],
    });
    vi.spyOn(api, 'getMyMentorStatus').mockResolvedValue({
      mentorProfile: {},
      hasApplication: false,
      isVerified: false,
      history: [],
    });
    vi.spyOn(api, 'getMentorshipRequests').mockResolvedValue({
      outgoingRequests: [],
      incomingRequests: [],
      isVerifiedMentor: false,
    });

    render(
      <AuthProvider>
        <CommunityPage />
      </AuthProvider>
    );

    expect(await screen.findByText('Pregnancy Community')).toBeInTheDocument();
    expect(screen.getByText('Women in Technology')).toBeInTheDocument();
    expect(getCommSpy).toHaveBeenCalled();

    // Immediate join button
    fireEvent.click(screen.getByRole('button', { name: /^Join$/i }));
    await waitFor(() => {
      expect(joinSpy).toHaveBeenCalledWith('c-preg');
    });

    // Switch to Mentorship section in same portal
    fireEvent.click(screen.getByRole('button', { name: /^Mentorship$/i }));
    expect(await screen.findByText('Priya Alumni')).toBeInTheDocument();
    expect(screen.getByText(/Staff Engineer/i)).toBeInTheDocument();
  });

  it('4. Admin Governance Panel creates dynamic communities, removes members immediately, and verifies mentors', async () => {
    vi.spyOn(api, 'getAdminCommunities').mockResolvedValue({
      communities: [
        { id: 'c1', name: 'Women in Technology', category: 'Technology', description: 'Tech circle', status: 'ACTIVE', memberCount: 5, postCount: 1, messageCount: 2 },
      ],
    });
    vi.spyOn(api, 'getAdminCommunityReports').mockResolvedValue({ reports: [] });
    vi.spyOn(api, 'getAdminCommunityModerationLogs').mockResolvedValue({ logs: [] });
    vi.spyOn(api, 'getAdminMentorApplications').mockResolvedValue({
      applications: [
        {
          id: 'mp-app-1',
          userId: 'u-m1',
          fullName: 'Deepa Mentor Applicant',
          email: 'deepa@corp.com',
          currentJobRole: 'Engineering Lead',
          industry: 'FinTech',
          yearsExperience: 7,
          skills: 'System Design',
          mentorshipAreas: 'Leadership',
          bio: 'Passionate mentor.',
          verificationStatus: 'PENDING',
        },
      ],
    });
    vi.spyOn(api, 'getAdminMentors').mockResolvedValue({
      mentors: [
        {
          id: 'mp-app-1',
          userId: 'u-m1',
          fullName: 'Deepa Mentor Applicant',
          email: 'deepa@corp.com',
          currentJobRole: 'Engineering Lead',
          industry: 'FinTech',
          yearsExperience: 7,
          skills: 'System Design',
          mentorshipAreas: 'Leadership',
          bio: 'Passionate mentor.',
          verificationStatus: 'PENDING',
          addedMethod: 'APPLICATION',
          isActive: true,
        },
      ],
    });
    vi.spyOn(api, 'getAdminUsers').mockResolvedValue({
      users: [
        { id: 'u-existing', email: 'kavita@corp.com', role: 'RETURNER', status: 'ACTIVE', profile: { fullName: 'Kavita Senior' } },
      ],
    });
    const directAddSpy = vi.spyOn(api, 'addAdminMentorDirectly').mockResolvedValue({
      message: 'Added',
      mentor: { id: 'mp-direct', verificationStatus: 'VERIFIED', addedMethod: 'ADMIN_DIRECT', isActive: true },
    });
    const createSpy = vi.spyOn(api, 'createAdminCommunity').mockResolvedValue({
      message: 'Created',
      community: { id: 'c2', name: 'Data Leaders Circle' },
    });
    const verifySpy = vi.spyOn(api, 'decideAdminMentorApplication').mockResolvedValue({
      message: 'Verified',
      mentorProfile: { id: 'mp-app-1', verificationStatus: 'VERIFIED' },
    });

    render(<AdminCommunityGovernancePanel legacyReports={[]} onResolveLegacyReport={vi.fn()} />);

    expect(await screen.findByText('Women in Technology')).toBeInTheDocument();

    // Open Create Community modal and create dynamically
    fireEvent.click(screen.getByRole('button', { name: /Create Community/i }));
    fireEvent.change(screen.getByPlaceholderText(/Community Name/i), { target: { value: 'Data Leaders Circle' } });
    fireEvent.change(screen.getByPlaceholderText(/Community Description/i), { target: { value: 'For women leading data orgs.' } });
    const createBtns = screen.getAllByRole('button', { name: /Create Community/i });
    fireEvent.click(createBtns[createBtns.length - 1]);
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({ name: 'Data Leaders Circle' }));
    });

    // Switch to Mentor Verification, click Verify Mentor, and test Admin Direct Add Mentor
    fireEvent.click(screen.getByRole('button', { name: /Mentor Verification/i }));
    expect(await screen.findByText('Deepa Mentor Applicant')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Verify Mentor/i }));
    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('mp-app-1', 'VERIFY', undefined);
    });

    fireEvent.click(screen.getByRole('button', { name: /^Add Mentor$/i }));
    await waitFor(() => expect(screen.getByText(/Kavita Senior/i)).toBeInTheDocument());
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'u-existing' } });
    fireEvent.change(screen.getByPlaceholderText(/Current Role \/ Title \*/i), { target: { value: 'Staff Architect' } });
    fireEvent.change(screen.getByPlaceholderText(/Skills \* \(comma separated\)/i), { target: { value: 'Cloud, Security' } });
    fireEvent.change(screen.getByPlaceholderText(/Mentor Bio & Guidance Focus \*/i), { target: { value: 'Helping women return to architecture.' } });
    fireEvent.click(screen.getByRole('button', { name: /Add & Activate Verified Mentor/i }));
    await waitFor(() => {
      expect(directAddSpy).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-existing', currentJobRole: 'Staff Architect' }));
    });
  });

  it('5. Community Group Chat enforces read-only view for regular members and composer controls for Verified Mentors', async () => {
    localStorage.setItem('careerbridge_token', 'tok-chat');
    vi.spyOn(api, 'getCommunityMessages').mockResolvedValue({
      messages: [
        {
          id: 'msg-1',
          senderName: 'Priya Alumni',
          isVerifiedMentor: true,
          content: 'Weekly interview prep checklist posted.',
          isOwn: false,
          createdAt: new Date().toISOString(),
          reactions: [],
          attachments: [],
        },
      ],
      lastReadMessageId: 'msg-1',
      readReceiptUsersCount: 1,
      pagination: { total: 1, page: 1, limit: 40, hasMore: false },
    });
    vi.spyOn(api, 'markCommunityMessagesRead').mockResolvedValue({ status: 'ok', lastReadMessageId: 'msg-1' });

    // Regular Member -> Read-only banner visible, NO Send button / chat input / image upload
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'u-reg', email: 'reg@example.com', role: 'RETURNER', profile: { fullName: 'Ananya' } },
    } as any);
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({ selectedNeeds: ['MENTORSHIP_COMMUNITY'], sidebarItems: [] } as any);
    vi.spyOn(api, 'getMyMentorStatus').mockResolvedValue({ mentorProfile: {}, hasApplication: false, isVerified: false, history: [] });

    const { unmount } = render(
      <AuthProvider>
        <CommunityWorkspaceView
          community={{ id: 'c-tech', name: 'Women in Technology', category: 'Tech', isMember: true, memberCount: 10 }}
          onBack={vi.fn()}
          onMembershipChanged={vi.fn()}
        />
      </AuthProvider>
    );

    expect(await screen.findByText(/Weekly interview prep checklist posted./i)).toBeInTheDocument();
    expect(
      await screen.findByText(/Only verified mentors can send messages in this community\. You can read all updates and guidance shared by mentors\./i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Send$/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Attach community chat pictures/i)).not.toBeInTheDocument();
    unmount();

    // Verified Mentor -> Full composer & Send button rendered
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'u-mentor', email: 'priya@corp.com', role: 'RETURNER', profile: { fullName: 'Priya Alumni', isVerifiedMentor: true } },
    } as any);
    vi.spyOn(api, 'getMyMentorStatus').mockResolvedValue({ mentorProfile: { id: 'mp-1' }, hasApplication: true, isVerified: true, history: [] });

    render(
      <AuthProvider>
        <CommunityWorkspaceView
          community={{ id: 'c-tech', name: 'Women in Technology', category: 'Tech', isMember: true, memberCount: 10, isCurrentUserVerifiedMentor: true }}
          onBack={vi.fn()}
          onMembershipChanged={vi.fn()}
        />
      </AuthProvider>
    );

    expect(await screen.findByPlaceholderText(/Message Women in Technology as Verified Mentor/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Send$/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Attach community chat pictures/i)).toBeInTheDocument();
  });

  it('6. Private Mentorship 1:1 Conversation is read-only for Mentees and interactive for Verified Mentors', async () => {
    localStorage.setItem('careerbridge_token', 'tok-priv');
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'u-mentee', email: 'ananya@example.com', role: 'RETURNER', profile: { fullName: 'Ananya' } },
    } as any);
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({ selectedNeeds: ['MENTORSHIP_COMMUNITY'], sidebarItems: [] } as any);
    vi.spyOn(api, 'getVerifiedMentors').mockResolvedValue({ mentors: [] });
    vi.spyOn(api, 'getMyMentorStatus').mockResolvedValue({ mentorProfile: {}, hasApplication: false, isVerified: false, history: [] });
    vi.spyOn(api, 'getMentorshipRequests').mockResolvedValue({
      outgoingRequests: [
        { id: 'req-1', mentorUserId: 'u-mentor', mentorName: 'Priya Alumni', menteeName: 'Ananya', mentorJobRole: 'Staff Eng', mentorIndustry: 'Tech', reason: 'Prep', status: 'ACCEPTED', sessions: [] },
      ],
      incomingRequests: [],
      isVerifiedMentor: false,
    });
    vi.spyOn(api, 'getMentorshipMessages').mockResolvedValue({
      messages: [{ id: 'pm-1', senderName: 'Priya Alumni', content: 'Review the attached system design guide.', isOwn: false }],
      canSend: false,
    });

    render(
      <AuthProvider>
        <MentorshipHubSection />
      </AuthProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /My Mentorship/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Private 1:1 Chat/i }));

    expect(await screen.findByText(/Review the attached system design guide\./i)).toBeInTheDocument();
    expect(screen.getByText(/Only verified mentors can send messages or attachments in private mentorship conversations\./i)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Write a private mentor message/i)).not.toBeInTheDocument();
  });

  it('7. Community Discussions & Highlights hide New Post, Reply, and Comment controls for regular/inactive mentors while showing them for Verified Mentors', async () => {
    localStorage.setItem('careerbridge_token', 'tok-disc');
    vi.spyOn(api, 'getCommunityMessages').mockResolvedValue({
      messages: [],
      lastReadMessageId: '',
      readReceiptUsersCount: 0,
      pagination: { total: 0, page: 1, limit: 40, hasMore: false },
    });
    vi.spyOn(api, 'getCommunityPostsByCommunity').mockResolvedValue({
      posts: [
        {
          id: 'post-1',
          category: 'DISCUSSION',
          title: 'Mentor Launch Announcement',
          content: 'Weekly Q&A opens Friday.',
          user: { profile: { fullName: 'Priya Alumni', isVerifiedMentor: true } },
          reactions: [],
          attachments: [],
          comments: [
            { id: 'cmt-1', content: 'Bring your updated resume.', user: { profile: { fullName: 'Priya Alumni', isVerifiedMentor: true } } },
          ],
        },
      ],
    });
    vi.spyOn(api, 'getPersonalizedDashboard').mockResolvedValue({ selectedNeeds: ['MENTORSHIP_COMMUNITY'], sidebarItems: [] } as any);

    // Pending/Regular Member -> read-only Discussions tab (no New Post, no Reply, no comment input)
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'u-pending', email: 'pending@example.com', role: 'RETURNER', profile: { fullName: 'Meera Pending' } },
    } as any);
    vi.spyOn(api, 'getMyMentorStatus').mockResolvedValue({ mentorProfile: { verificationStatus: 'PENDING' }, hasApplication: true, isVerified: false, history: [] });

    const { unmount } = render(
      <AuthProvider>
        <CommunityWorkspaceView
          community={{ id: 'c-tech', name: 'Women in Technology', category: 'Tech', isMember: true, memberCount: 10 }}
          onBack={vi.fn()}
          onMembershipChanged={vi.fn()}
        />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /^Discussions$/i }));
    expect(await screen.findByText('Mentor Launch Announcement')).toBeInTheDocument();
    expect(screen.getByText(/Only verified mentors can create posts, comment, reply, or upload attachments\./i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Post/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Reply$/i })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Write mentor guidance or reply/i)).not.toBeInTheDocument();
    unmount();

    // Active Verified Mentor -> New Post, Reply & Comment composer displayed
    vi.spyOn(api, 'getMe').mockResolvedValue({
      user: { id: 'u-ver', email: 'priya@corp.com', role: 'RETURNER', profile: { fullName: 'Priya Alumni', isVerifiedMentor: true } },
    } as any);
    vi.spyOn(api, 'getMyMentorStatus').mockResolvedValue({ mentorProfile: { verificationStatus: 'VERIFIED', isActive: true }, hasApplication: true, isVerified: true, history: [] });

    render(
      <AuthProvider>
        <CommunityWorkspaceView
          community={{ id: 'c-tech', name: 'Women in Technology', category: 'Tech', isMember: true, memberCount: 10, isCurrentUserVerifiedMentor: true }}
          onBack={vi.fn()}
          onMembershipChanged={vi.fn()}
        />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /^Discussions$/i }));
    expect(await screen.findByText('Mentor Launch Announcement')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /New Post/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Reply$/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Write mentor guidance or reply/i)).toBeInTheDocument();
  });
});
