import {
  CareerAiReportRecord,
  DoctorSummary,
  HospitalPatientMessage,
  HospitalMessageAcknowledgement,
  LearningResource,
  UserRole,
} from '../types';

const API_BASE = '/api';

class ApiClient {
  public getToken(): string | null {
    return localStorage.getItem('careerbridge_token');
  }

  private getHeaders(): HeadersInit {
    const token = this.getToken();
    const userEmail = localStorage.getItem('careerbridge_user_email');
    const userName = localStorage.getItem('careerbridge_user_name');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (userEmail) {
      headers['x-user-email'] = userEmail;
    }
    if (userName) {
      headers['x-user-name'] = userName;
    }
    return headers;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}${endpoint}`
        : `${API_BASE}${endpoint}`;
    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        headers: {
          ...this.getHeaders(),
          ...options.headers,
        },
      });
    } catch (networkErr: any) {
      throw new Error(networkErr.message || 'Network request failed. Please check your connection.');
    }

    const text = await response.text();
    let data: any = null;
    if (text && text.trim().length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      const errorMsg =
        data?.error ||
        data?.message ||
        (typeof data === 'string' ? data : null) ||
        (text && text.length < 250 && !text.includes('<!DOCTYPE') ? text.trim() : null) ||
        `HTTP ${response.status}: ${response.statusText || 'Request failed'}`;

      const isRecruiterRejected =
        data?.code === 'RECRUITER_REJECTED' ||
        data?.verificationStatus === 'REJECTED' ||
        (typeof errorMsg === 'string' && errorMsg.includes('rejected by the CareerBridge administration team'));

      if (isRecruiterRejected) {
        this.clearSession();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('careerbridge:recruiter-rejected', {
              detail: {
                message: errorMsg,
                code: 'RECRUITER_REJECTED',
                rejectionReason: data?.rejectionReason || '',
                rejectionTimestamp: data?.rejectionTimestamp || '',
              },
            })
          );
        }
      }

      const err: any = new Error(errorMsg);
      err.status = response.status;
      err.code = data?.code || data?.errorCode;
      err.errorCode = data?.errorCode || data?.code;
      err.rejectionReason = data?.rejectionReason;
      err.verificationStatus = data?.verificationStatus;
      throw err;
    }

    if (data === null) {
      return {} as T;
    }

    return data as T;
  }

  private persistSession(token?: string, user?: any) {
    if (token) {
      localStorage.setItem('careerbridge_token', token);
    }
    if (user?.id) {
      localStorage.setItem('careerbridge_user_id', user.id);
    }
    if (user?.email) {
      localStorage.setItem('careerbridge_user_email', user.email);
    }
    const displayName = user?.profile?.fullName || user?.fullName || '';
    if (displayName) {
      localStorage.setItem('careerbridge_user_name', displayName);
    }
  }

  private clearSession() {
    localStorage.removeItem('careerbridge_token');
    localStorage.removeItem('careerbridge_user_id');
    localStorage.removeItem('careerbridge_user_email');
    localStorage.removeItem('careerbridge_user_name');
  }

  // ============================================================================
  // 1. AUTHENTICATION & PROFILE
  // ============================================================================

  async register(body: any) {
    const res = await this.request<{ message: string; token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    this.persistSession(res.token, res.user);
    return res;
  }

  async sendOtp(
    phone: string,
    purpose: 'SIGNUP' | 'LOGIN' = 'SIGNUP',
    extra?: { countryIso?: string; phoneCountryCode?: string; phoneNationalNumber?: string }
  ) {
    return this.request<{
      message: string;
      phone: string;
      maskedPhone: string;
      purpose: string;
      expiresInSeconds: number;
      resendCooldownSeconds?: number;
      provider: string;
      otpMode?: 'DEMO' | 'SMS';
      demoOtp?: string;
    }>('/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify({ phone, purpose, ...(extra || {}) }),
    });
  }

  async verifyOtp(
    phone: string,
    otp: string,
    purpose: 'SIGNUP' | 'LOGIN' = 'SIGNUP',
    extra?: { countryIso?: string; phoneCountryCode?: string; phoneNationalNumber?: string }
  ) {
    const res = await this.request<{
      message: string;
      verified: boolean;
      phone?: string;
      otpVerificationToken?: string;
      token?: string;
      user?: any;
    }>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, otp, purpose, ...(extra || {}) }),
    });
    if (purpose === 'LOGIN' && res.token && res.user) {
      this.persistSession(res.token, res.user);
    }
    return res;
  }

  async registerWithMobile(payload: {
    fullName: string;
    phone: string;
    otpVerificationToken: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    countryIso?: string;
    phoneCountryCode?: string;
    phoneNationalNumber?: string;
  }) {
    const res = await this.request<{ message: string; token: string; user: any }>('/auth/register-mobile', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    this.persistSession(res.token, res.user);
    return res;
  }

  async completeOnboarding(payload: {
    lifeSituation: string;
    selectedNeeds: string[];
    location: string;
    locationCountry?: string;
    locationState?: string;
    locationCity?: string;
    education: string;
    preferredLanguage?: string;
    workPreference: string;
    mainGoal?: string;
    privacyAccepted: boolean;
    termsAccepted: boolean;
    pregnancyStage?: string;
    expectedDeliveryDate?: string;
    leaveStartDate?: string;
    expectedReturnDate?: string;
  }) {
    return this.request<any>('/onboarding/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async login(body: any) {
    const res = await this.request<{ message: string; token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (res?.user?.status && res.user.status !== 'ACTIVE') {
      this.clearSession();
      throw new Error(`Account is ${res.user.status.toLowerCase()}. Please contact support.`);
    }
    this.persistSession(res.token, res.user);
    return res;
  }

  async adminLogin(body: { username: string; password: string }) {
    const res = await this.request<{ message: string; token: string; user: any }>('/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    this.persistSession(res.token, res.user);
    return res;
  }

  async forgotPassword(email: string) {
    return this.request<{ message: string; resetTokenHint?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(data: { email: string; token?: string; newPassword: string }) {
    return this.request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async changePassword(data: {
    currentPassword?: string;
    newPassword: string;
    confirmPassword?: string;
  }) {
    return this.request<{ message: string; user?: any }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async demoLogin(
    role: UserRole,
    journey?: string
  ) {
    const res = await this.request<{ message: string; token: string; user: any }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role, journey }),
    });
    this.persistSession(res.token, res.user);
    return res;
  }

  async getMe() {
    try {
      const res = await this.request<{ user: any }>('/auth/me');
      if (res?.user?.status && res.user.status !== 'ACTIVE') {
        this.clearSession();
        throw new Error(`Account is ${res.user.status.toLowerCase()}.`);
      }
      return res;
    } catch (err: any) {
      const msg = (err?.message || '').toLowerCase();
      if (
        msg.includes('401') ||
        msg.includes('403') ||
        msg.includes('unauthorized') ||
        msg.includes('invalid') ||
        msg.includes('expired') ||
        msg.includes('token') ||
        msg.includes('authentication') ||
        msg.includes('deleted') ||
        msg.includes('inactive') ||
        msg.includes('suspended')
      ) {
        this.clearSession();
      }
      throw err;
    }
  }

  async adminDeleteUser(userId: string) {
    return this.request<{ message: string }>(`/admin/users/${userId}`, {
      method: 'DELETE',
    });
  }

  async adminUpdateUserStatus(userId: string, status: string) {
    return this.request<{ message: string; user: any }>(`/admin/users/${userId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  async getProfile() {
    return this.request<{ profile: any }>('/profile');
  }

  async getPersonalizedDashboard() {
    return this.request<any>('/dashboard/personalized');
  }

  async getDashboardConfiguration() {
    return this.request<any>('/dashboard/configuration');
  }

  async updateDashboardPreferences(payload: {
    lifeSituation?: string;
    selectedNeeds?: string[];
    supportRequirements?: string[];
    location?: string;
    education?: string;
    language?: string;
    workPreference?: string;
    mainGoal?: string;
  }) {
    return this.request<any>('/dashboard/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async getOnboardingProfile() {
    return this.request<any>('/onboarding/profile');
  }

  async updateOnboardingProfile(payload: {
    lifeSituation?: string;
    selectedNeeds?: string[];
    supportRequirements?: string[];
    location?: string;
    education?: string;
    language?: string;
    workPreference?: string;
    mainGoal?: string;
  }) {
    return this.request<any>('/onboarding/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async updateProfile(profileData: any) {
    return this.request<{ profile: any }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  async submitPlacementRequest(data: { employer: string; jobTitle: string; placementDate?: string; notes?: string }) {
    return this.request<{ message: string; profile: any }>('/profile/placement-request', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // ============================================================================
  // 2. CAREER GAP PASSPORT
  // ============================================================================

  async getPassport() {
    return this.request<{ entries: any[] }>('/passport');
  }

  async addPassportEntry(entry: any) {
    return this.request<{ entry: any }>('/passport', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  }

  async updatePassportEntry(id: string, entry: any) {
    return this.request<{ entry: any }>(`/passport/${id}`, {
      method: 'PUT',
      body: JSON.stringify(entry),
    });
  }

  async deletePassportEntry(id: string) {
    return this.request<{ message: string }>(`/passport/${id}`, {
      method: 'DELETE',
    });
  }

  async generatePassportSummary() {
    return this.request<{ summary: string; entryCount: number }>('/passport/generate-summary', {
      method: 'POST',
    });
  }

  // ============================================================================
  // 3. RETURNSHIP JOBS & APPLICATIONS
  // ============================================================================

  async getJobs(params?: {
    q?: string;
    search?: string;
    workMode?: string;
    isReturnship?: boolean;
    careerBreakFriendly?: boolean;
    partTimeAvailable?: boolean;
    flexibleWorkingHours?: boolean;
    employmentType?: string;
    experienceLevel?: string;
    department?: string;
    location?: string;
    salaryRange?: string;
    page?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    const searchVal = params?.search ?? params?.q;
    if (searchVal) {
      query.set('search', searchVal);
      query.set('q', searchVal);
    }
    if (params?.workMode && params.workMode !== 'ALL') query.set('workMode', params.workMode);
    if (params?.isReturnship === true) query.set('isReturnship', 'true');
    if (params?.careerBreakFriendly === true) query.set('careerBreakFriendly', 'true');
    if (params?.partTimeAvailable === true) query.set('partTimeAvailable', 'true');
    if (params?.flexibleWorkingHours === true) query.set('flexibleWorkingHours', 'true');
    if (params?.employmentType && params.employmentType !== 'ALL') query.set('employmentType', params.employmentType);
    if (params?.experienceLevel && params.experienceLevel !== 'ALL') query.set('experienceLevel', params.experienceLevel);
    if (params?.department && params.department !== 'ALL') query.set('department', params.department);
    if (params?.location) query.set('location', params.location);
    if (params?.salaryRange) query.set('salaryRange', params.salaryRange);
    if (params?.page) query.set('page', String(params.page));
    query.set('limit', String(params?.limit ?? 100));
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ jobs: any[] }>(`/jobs${qs}`);
  }

  async getJob(id: string) {
    return this.request<{ job: any }>(`/jobs/${id}`);
  }

  async applyToJob(id: string, coverLetter?: string, includePassport: boolean = true, resumeUrl?: string) {
    return this.request<{ message: string; application: any }>(`/jobs/${id}/apply`, {
      method: 'POST',
      body: JSON.stringify({ coverLetter, includePassport, resumeUrl }),
    });
  }

  async toggleSaveJob(id: string) {
    return this.request<{ saved: boolean; message: string }>(`/jobs/${id}/save`, {
      method: 'POST',
    });
  }

  async getMyApplications() {
    return this.request<{ applications: any[] }>('/jobs/my/applications');
  }

  async getMySavedJobs() {
    return this.request<{ savedJobs: any[] }>('/jobs/my/saved');
  }

  // ============================================================================
  // 4. SKILL REBUILD & LEARNING HUB
  // ============================================================================

  async getLearningResources(filters?: {
    category?: string;
    platform?: string;
    difficulty?: string;
    resourceType?: string;
    isFreeOnly?: boolean;
    searchQuery?: string;
  }): Promise<{ resources: LearningResource[]; error?: string }> {
    const queryParams = new URLSearchParams();
    if (filters?.category && filters.category !== 'ALL') queryParams.append('category', filters.category);
    if (filters?.platform && filters.platform !== 'ALL') queryParams.append('platform', filters.platform);
    if (filters?.difficulty && filters.difficulty !== 'ALL') queryParams.append('difficulty', filters.difficulty);
    if (filters?.resourceType && filters.resourceType !== 'ALL') queryParams.append('resourceType', filters.resourceType);
    if (filters?.isFreeOnly) queryParams.append('isFreeOnly', 'true');
    if (filters?.searchQuery) queryParams.append('q', filters.searchQuery);
    const qs = queryParams.toString() ? `?${queryParams.toString()}` : '';
    return this.request<{ resources: LearningResource[] }>(`/learning/resources${qs}`);
  }

  async getCourses(category?: string, difficulty?: string, q?: string) {
    const query = new URLSearchParams();
    if (category) query.set('category', category);
    if (difficulty) query.set('difficulty', difficulty);
    if (q) query.set('q', q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ courses: any[] }>(`/learning/courses${qs}`);
  }

  async getMyLearningProgress() {
    return this.request<{ enrollments: any[] }>('/learning/my-progress');
  }

  async enrollCourse(courseId: string) {
    return this.request<{ message: string; progress: any }>(`/learning/enroll/${courseId}`, {
      method: 'POST',
    });
  }

  async updateLearningProgress(courseId: string, completedLessons: number, notes?: string) {
    return this.request<{ progress: any }>(`/learning/progress/${courseId}`, {
      method: 'PUT',
      body: JSON.stringify({ completedLessons, notes }),
    });
  }

  async getRecommendedCourses() {
    return this.request<{ courses: any[] }>('/learning/recommendations');
  }

  // ============================================================================
  // 5. SUPPORT & LEGAL RESOURCES
  // ============================================================================

  async getResources(category?: string, q?: string) {
    const query = new URLSearchParams();
    if (category) query.set('category', category);
    if (q) query.set('q', q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ resources: any[] }>(`/resources${qs}`);
  }

  // ============================================================================
  // 6. FINANCIAL & INDEPENDENCE PLANNING
  // ============================================================================

  async getBudget() {
    return this.request<{ budget: any }>('/finance/budget');
  }

  async saveBudget(budgetData: any) {
    return this.request<{ budget: any }>('/finance/budget', {
      method: 'POST',
      body: JSON.stringify(budgetData),
    });
  }

  async getSavingsGoals() {
    return this.request<{ goals: any[] }>('/finance/savings');
  }

  async addSavingsGoal(goalData: any) {
    return this.request<{ goal: any }>('/finance/savings', {
      method: 'POST',
      body: JSON.stringify(goalData),
    });
  }

  async updateSavingsGoal(id: string, currentAmount: number) {
    return this.request<{ goal: any }>(`/finance/savings/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ currentAmount }),
    });
  }

  async deleteSavingsGoal(id: string) {
    return this.request<{ message: string }>(`/finance/savings/${id}`, {
      method: 'DELETE',
    });
  }

  async calculateReturnProjection(data: { annualSalary: number; monthlyChildcare: number; monthlyCommute: number }) {
    try {
      const res = await this.request<{ projection: any }>('/finance/calculate-return', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (res?.projection) return res;
    } catch {
      // Fallback to local pure-math calculation when server is unreachable in tests
    }

    const monthlyGross = Math.round(data.annualSalary / 12);
    const estimatedTaxes = Math.round(monthlyGross * 0.2);
    const netAfterTax = monthlyGross - estimatedTaxes;
    const workExpenses = data.monthlyChildcare + data.monthlyCommute;
    const netTakeHome = Math.max(0, netAfterTax - workExpenses);

    return {
      projection: {
        monthlyGross,
        estimatedTaxes,
        netAfterTax,
        workExpenses,
        netTakeHome,
        annualNetAdvantage: netTakeHome * 12,
      },
    };
  }

  // ============================================================================
  // 7. PEER COMMUNITY
  // ============================================================================

  async getCommunityPosts(category?: string, q?: string) {
    const query = new URLSearchParams();
    if (category) query.set('category', category);
    if (q) query.set('q', q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ posts: any[] }>(`/community/posts${qs}`);
  }

  async createPost(title: string, content: string, category: string) {
    return this.request<{ post: any }>('/community/posts', {
      method: 'POST',
      body: JSON.stringify({ title, content, category }),
    });
  }

  async likePost(id: string) {
    return this.request<{ likesCount: number }>(`/community/posts/${id}/like`, {
      method: 'POST',
    });
  }

  async addComment(id: string, content: string) {
    return this.request<{ comment: any }>(`/community/posts/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  async reportPost(id: string, reason: string) {
    return this.request<{ message: string }>(`/community/posts/${id}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  // ============================================================================
  // 8. AI CAREER COACH
  // ============================================================================

  async sendChatMessage(message: string, history: Array<{ role: 'user' | 'assistant'; content: string }>) {
    return this.request<{
      response: string;
      suggestions?: string[];
      provider?: string;
      disclaimer?: string;
    }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    });
  }

  async getSkillGapAnalysis(targetRole?: string, assessmentResponses?: Array<{ id?: string; skill: string; confidence: string }>) {
    return this.request<any>('/ai/skill-gap', {
      method: 'POST',
      body: JSON.stringify({ targetRole, assessmentResponses }),
    });
  }

  async getInterviewPrep() {
    return this.request<{ questions: any[] }>('/ai/interview-prep', {
      method: 'POST',
    });
  }

  // ============================================================================
  // 8b. LANGGRAPH + GROQ CAREER AI & COACH (SPRING BOOT GATEWAY)
  // ============================================================================

  async analyzeCareerResume(
    file: File,
    options?: { targetRole?: string; lifeSituation?: string; breakReason?: string },
    onProgress?: (percent: number) => void
  ): Promise<CareerAiReportRecord> {
    const formData = new FormData();
    formData.append('file', file);
    if (options?.targetRole) formData.append('targetRole', options.targetRole);
    if (options?.lifeSituation) formData.append('lifeSituation', options.lifeSituation);
    if (options?.breakReason) formData.append('breakReason', options.breakReason);

    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}/ai/career-analysis`
        : `${API_BASE}/ai/career-analysis`;

    const isMockedFetch = typeof globalThis !== 'undefined' && Boolean((globalThis.fetch as any)?.mock);
    const isTestEnv = typeof import.meta !== 'undefined' && (import.meta as any).env?.MODE === 'test';
    if (onProgress && typeof XMLHttpRequest !== 'undefined' && !isMockedFetch && !isTestEnv) {
      return new Promise<CareerAiReportRecord>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);
        const token = this.getToken();
        const userEmail = localStorage.getItem('careerbridge_user_email');
        const userName = localStorage.getItem('careerbridge_user_name');
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        if (userEmail) xhr.setRequestHeader('x-user-email', userEmail);
        if (userName) xhr.setRequestHeader('x-user-name', userName);

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            onProgress(Math.min(90, Math.max(10, Math.round((evt.loaded / evt.total) * 90))));
          }
        };
        xhr.onload = () => {
          let parsed: any = null;
          try {
            parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          } catch {
            parsed = null;
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(100);
            resolve((parsed || {}) as CareerAiReportRecord);
          } else {
            const msg = parsed?.error || parsed?.message || `HTTP ${xhr.status}: Career AI request failed`;
            const err: any = new Error(msg);
            err.status = xhr.status;
            err.errorCode = parsed?.errorCode || parsed?.code;
            reject(err);
          }
        };
        xhr.onerror = () => {
          const err: any = new Error('Network connection interrupted while analyzing resume.');
          err.status = 503;
          err.errorCode = 'AI_NETWORK_ERROR';
          reject(err);
        };
        xhr.send(formData);
      });
    }

    if (onProgress) onProgress(30);
    const token = this.getToken();
    const userEmail = localStorage.getItem('careerbridge_user_email');
    const userName = localStorage.getItem('careerbridge_user_name');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (userEmail) headers['x-user-email'] = userEmail;
    if (userName) headers['x-user-name'] = userName;

    let response: Response;
    try {
      response = await fetch(url, { method: 'POST', headers, body: formData });
    } catch (networkErr: any) {
      const err: any = new Error(networkErr?.message || 'Unable to reach CareerBridge server.');
      err.status = 503;
      err.errorCode = 'AI_SERVICE_UNAVAILABLE';
      throw err;
    }

    if (onProgress) onProgress(95);
    const text = await response.text();
    let data: any = null;
    if (text && text.trim().length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      const msg = data?.error || data?.message || `HTTP ${response.status}: Career AI analysis failed`;
      const err: any = new Error(msg);
      err.status = response.status;
      err.errorCode = data?.errorCode || data?.code;
      throw err;
    }
    if (onProgress) onProgress(100);
    return (data || {}) as CareerAiReportRecord;
  }

  async analyzeCareerResumeFromDocument(
    resumeDocumentId: string,
    body?: { targetRole?: string; lifeSituation?: string; breakReason?: string }
  ): Promise<CareerAiReportRecord> {
    return this.request<CareerAiReportRecord>(
      `/ai/career-analysis/from-resume/${encodeURIComponent(resumeDocumentId)}`,
      {
        method: 'POST',
        body: JSON.stringify(body || {}),
      }
    );
  }

  async getLatestCareerAiReport(): Promise<CareerAiReportRecord> {
    return this.request<CareerAiReportRecord>('/ai/career-analysis/latest');
  }

  async getCareerAiReportById(reportId: string): Promise<CareerAiReportRecord> {
    return this.request<CareerAiReportRecord>(`/ai/career-analysis/${encodeURIComponent(reportId)}`);
  }

  async deleteCareerAiReport(reportId: string): Promise<{ message: string; reportId: string }> {
    return this.request<{ message: string; reportId: string }>(
      `/ai/career-analysis/${encodeURIComponent(reportId)}`,
      { method: 'DELETE' }
    );
  }

  async applyCareerAiReportSkills(
    reportId: string,
    skills: string[]
  ): Promise<{ message: string; reportId: string; addedSkills: string[]; profile: any }> {
    return this.request<{ message: string; reportId: string; addedSkills: string[]; profile: any }>(
      `/ai/career-analysis/${encodeURIComponent(reportId)}/apply-skills`,
      {
        method: 'POST',
        body: JSON.stringify({ skills }),
      }
    );
  }

  async sendGroqCoachAdvice(payload: {
    message: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
  }): Promise<{
    advice: string;
    response: string;
    provider: string;
    model?: string;
    suggestions?: string[];
    focusArea?: string;
    disclaimer?: string;
  }> {
    return this.request('/ai/coach/advice', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getGroqInterviewPrep(payload?: {
    targetRole?: string;
    breakDuration?: string;
    breakReason?: string;
  }): Promise<{
    targetRole: string;
    provider: string;
    model?: string;
    questions: Array<{ question: string; tip?: string; focusArea?: string; recommendedAnswer?: string; proTips?: string[] }>;
    disclaimer?: string;
  }> {
    return this.request('/ai/coach/interview-prep', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  }

  async listMockInterviewSessions() {
    return this.request<{ sessions: any[] }>('/ai/interview/sessions');
  }

  async startMockInterviewSession(payload?: { targetRole?: string; maxQuestions?: number }) {
    return this.request<{ session: any; currentQuestion: any; completed: boolean }>('/ai/interview/sessions/start', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  }

  async submitMockInterviewAnswer(sessionId: string, answer: string, finishNow = false) {
    return this.request<{ session: any; currentQuestion?: any; evaluation?: any; completed: boolean }>(
      `/ai/interview/sessions/${sessionId}/answer`,
      {
        method: 'POST',
        body: JSON.stringify({ answer, finishNow }),
      }
    );
  }

  async updateMockInterviewConsent(sessionId: string, shareWithHrConsent: boolean) {
    return this.request<{ message: string; session: any }>(`/ai/interview/sessions/${sessionId}/consent`, {
      method: 'PUT',
      body: JSON.stringify({ shareWithHrConsent }),
    });
  }

  // ============================================================================
  // 9. EMPLOYER PORTAL
  // ============================================================================

  async getEmployerJobs() {
    return this.request<{ jobs: any[] }>('/employer/jobs');
  }

  async getEmployerJobConfigs(params?: { type?: 'JOB_ROLE' | 'JOB_TITLE'; activeOnly?: boolean }) {
    const query = new URLSearchParams();
    if (params?.type) query.set('type', params.type);
    if (params?.activeOnly) query.set('activeOnly', 'true');
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{
      company?: { id: string; name: string; verificationStatus?: string; profileApprovalStatus?: string } | null;
      companyId?: string | null;
      companyName?: string | null;
      hasApprovedCompany: boolean;
      approvalRequiredMessage?: string | null;
      roles: any[];
      titles: any[];
      activeRolesCount: number;
      activeTitlesCount: number;
    }>(`/employer/job-configs${qs}`);
  }

  async addEmployerJobConfig(configType: 'JOB_ROLE' | 'JOB_TITLE', name: string) {
    return this.request<{ message: string; item: any }>('/employer/job-configs', {
      method: 'POST',
      body: JSON.stringify({ configType, name }),
    });
  }

  async extractEmployerJobConfigsFromDocument(file: File, configType: 'JOB_ROLE' | 'JOB_TITLE') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('configType', configType);

    const token = this.getToken();
    const userEmail = localStorage.getItem('careerbridge_user_email');
    const userName = localStorage.getItem('careerbridge_user_name');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (userEmail) headers['x-user-email'] = userEmail;
    if (userName) headers['x-user-name'] = userName;

    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}/employer/job-configs/extract`
        : `${API_BASE}/employer/job-configs/extract`;

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });
    const text = await response.text();
    let data: any = null;
    if (text && text.trim().length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      throw new Error(data?.error || data?.message || `Document extraction failed (${response.status})`);
    }
    return data as {
      configType: 'JOB_ROLE' | 'JOB_TITLE';
      sourceDocumentName: string;
      extractedCount: number;
      extractedItems: Array<{ name: string; alreadyExists: boolean }>;
    };
  }

  async confirmEmployerJobConfigsBulk(
    configType: 'JOB_ROLE' | 'JOB_TITLE',
    items: string[],
    sourceDocumentName?: string
  ) {
    return this.request<{
      message: string;
      savedCount: number;
      skippedDuplicates: number;
      items: any[];
    }>('/employer/job-configs/bulk', {
      method: 'POST',
      body: JSON.stringify({ configType, items, sourceDocumentName }),
    });
  }

  async updateEmployerJobConfig(id: string, payload: { name?: string; isActive?: boolean }) {
    return this.request<{ message: string; item: any }>(`/employer/job-configs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async deleteEmployerJobConfig(id: string) {
    return this.request<{ message: string }>(`/employer/job-configs/${id}`, {
      method: 'DELETE',
    });
  }

  async createEmployerJob(rawJobData: any) {
    return this.request<{ message: string; job: any }>('/employer/jobs', {
      method: 'POST',
      body: JSON.stringify(rawJobData),
    });
  }

  async updateEmployerJob(jobId: string, rawJobData: any) {
    return this.request<{ message: string; job: any }>(`/employer/jobs/${jobId}`, {
      method: 'PUT',
      body: JSON.stringify(rawJobData),
    });
  }

  async uploadJobDocument(file: File, jobId?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (jobId) formData.append('jobId', jobId);

    const token = this.getToken();
    const userEmail = localStorage.getItem('careerbridge_user_email');
    const userName = localStorage.getItem('careerbridge_user_name');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (userEmail) headers['x-user-email'] = userEmail;
    if (userName) headers['x-user-name'] = userName;

    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}/employer/jobs/documents`
        : `${API_BASE}/employer/jobs/documents`;

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });
    const text = await response.text();
    let data: any = null;
    if (text && text.trim().length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      throw new Error(data?.error || data?.message || `Document upload failed (${response.status})`);
    }
    return data as { message: string; document: any };
  }

  async deleteEmployerJobDocument(docId: string) {
    return this.request<{ message: string }>(`/employer/jobs/documents/${docId}`, {
      method: 'DELETE',
    });
  }

  async fetchJobDocumentBlob(
    target: { docId?: string; jobId?: string },
    disposition: 'inline' | 'attachment' = 'attachment'
  ): Promise<{ blob: Blob; filename: string; mimeType: string }> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const endpoint = target.docId
      ? `/employer/jobs/documents/${target.docId}?disposition=${disposition}`
      : `/jobs/${target.jobId}/document?disposition=${disposition}`;
    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}${endpoint}`
        : `${API_BASE}${endpoint}`;

    const response = await fetch(url, { headers });
    if (!response.ok) {
      const txt = await response.text().catch(() => '');
      let errMsg = `Failed to load document (${response.status})`;
      try {
        const parsed = JSON.parse(txt);
        if (parsed?.error || parsed?.message) errMsg = parsed.error || parsed.message;
      } catch {
        // ignore
      }
      throw new Error(errMsg);
    }
    const blob = await response.blob();
    const disp = response.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : 'job-description';
    const mimeType = response.headers.get('Content-Type') || blob.type || 'application/octet-stream';
    return { blob, filename, mimeType };
  }

  async updateEmployerJobStatus(jobId: string, status: 'ACTIVE' | 'PAUSED' | 'DRAFT' | 'CLOSED') {
    return this.request<{ message: string; job: any }>(`/employer/jobs/${jobId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  async getJobApplicants(jobId: string) {
    return this.request<{ job: any; applicants: any[] }>(`/employer/jobs/${jobId}/applicants`);
  }

  async updateApplicantStatus(applicationId: string, status: string, employerNotes?: string) {
    return this.request<{ application: any }>(`/employer/applications/${applicationId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, employerNotes }),
    });
  }

  async getEmployerVerificationStatus() {
    return this.request<{
      verificationStatus: string;
      verificationRemarks?: string;
      verifiedAt?: string;
    }>('/employer/verification-status');
  }

  async refreshToken(token?: string) {
    return this.request<{
      token: string;
      user: any;
    }>('/auth/refresh-token', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: token || this.getToken() }),
    });
  }

  async getEmployerMetrics() {
    return this.request<{ metrics: any }>('/employer/metrics');
  }

  async getAuthorizedCandidates(filters?: { skill?: string; role?: string; location?: string; workMode?: string }) {
    const query = new URLSearchParams();
    if (filters?.skill) query.set('skill', filters.skill);
    if (filters?.role) query.set('role', filters.role);
    if (filters?.location) query.set('location', filters.location);
    if (filters?.workMode) query.set('workMode', filters.workMode);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ candidates: any[] }>(`/employer/candidates${qs}`);
  }

  async getCandidatePassport(userId: string) {
    return this.request<{ candidate: any }>(`/employer/candidates/${userId}/passport`);
  }

  async scheduleInterview(interviewData: any) {
    return this.request<{ message: string; interview: any }>('/employer/interviews', {
      method: 'POST',
      body: JSON.stringify(interviewData),
    });
  }

  async uploadFile(file: File, bucket = 'documents') {
    const formData = new FormData();
    formData.append('file', file);
    const token = this.getToken();
    const userEmail = localStorage.getItem('careerbridge_user_email');
    const userName = localStorage.getItem('careerbridge_user_name');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (userEmail) headers['x-user-email'] = userEmail;
    if (userName) headers['x-user-name'] = userName;

    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}/uploads/${encodeURIComponent(bucket)}`
        : `${API_BASE}/uploads/${encodeURIComponent(bucket)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });
    const text = await response.text();
    let data: any = null;
    if (text && text.trim().length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      throw new Error(data?.error || data?.message || `Upload failed (${response.status})`);
    }
    return data as { url: string; publicUrl: string; path: string; fileName: string; message?: string };
  }

  async getCompanyProfile() {
    return this.request<{
      company?: any;
      profile?: any;
      approvedProfile?: any;
      profileStatus?: string;
      profileApprovalStatus?: string;
      pendingRevision?: any;
      latestRevision?: any;
      history?: any[];
    }>('/employer/company');
  }

  async submitCompanyProfileRevision(payload: any) {
    return this.request<{
      message: string;
      profileStatus?: string;
      profileApprovalStatus?: string;
      company?: any;
      approvedProfile?: any;
      revision?: any;
    }>('/employer/company', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  // ============================================================================
  // 10. ADMIN DASHBOARD
  // ============================================================================

  async getAdminProfileRevisions(params?: { organizationType?: string; status?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.organizationType && params.organizationType !== 'ALL') {
      query.set('organizationType', params.organizationType);
    }
    if (params?.status && params.status !== 'ALL') {
      query.set('status', params.status);
    }
    if (params?.search) {
      query.set('search', params.search);
    }
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ revisions: any[]; counts?: any }>(`/admin/profile-revisions${suffix}`);
  }

  async getAdminProfileRevision(revisionId: string) {
    return this.request<{ revision: any; comparison: any[] }>(`/admin/profile-revisions/${revisionId}`);
  }

  async approveAdminProfileRevision(revisionId: string, adminNotes?: string) {
    return this.request<{ message: string; revision: any }>(`/admin/profile-revisions/${revisionId}/approve`, {
      method: 'POST',
      body: JSON.stringify(adminNotes ? { adminNotes } : {}),
    });
  }

  async rejectAdminProfileRevision(revisionId: string, reason: string, adminNotes?: string) {
    return this.request<{ message: string; revision: any }>(`/admin/profile-revisions/${revisionId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason, adminNotes }),
    });
  }

  async getAdminHospitalRegistrations(params?: { status?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') {
      query.set('status', params.status);
    }
    if (params?.search) {
      query.set('search', params.search);
    }
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<{
      registrations: any[];
      summary?: { total: number; pending: number; approved: number; rejected: number };
    }>(`/admin/hospital-registrations${suffix}`);
  }

  async decideAdminHospitalRegistration(
    id: string,
    data: { verificationStatus: 'APPROVED' | 'REJECTED' | 'VERIFIED' | 'PENDING_APPROVAL'; isVerified?: boolean; rejectionReason?: string }
  ) {
    return this.request<{ message: string; facility: any }>(`/admin/hospital-registrations/${encodeURIComponent(id)}/decision`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async getAdminMetrics() {
    return this.request<{ metrics: any }>('/admin/metrics');
  }

  async getAdminRecruiters() {
    return this.request<{ recruiters: any[] }>('/admin/recruiters');
  }

  async verifyRecruiter(recruiterId: string, status: 'VERIFIED' | 'REJECTED' | 'SUSPENDED', reason?: string) {
    return this.request<{ message: string; recruiter: any }>(`/admin/recruiters/${recruiterId}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ status, reason }),
    });
  }

  async getAdminJobs() {
    return this.request<{ jobs: any[] }>('/admin/jobs');
  }

  async updateAdminJobStatus(jobId: string, status: string, remarks?: string) {
    return this.request<{ message: string; job: any }>(`/admin/jobs/${jobId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, remarks }),
    });
  }

  async deleteAdminJob(jobId: string) {
    return this.request<{ message: string }>(`/admin/jobs/${jobId}`, {
      method: 'DELETE',
    });
  }

  async createLearningResource(resourceData: any) {
    return this.request<{ message: string; resource: any }>('/admin/learning/resources', {
      method: 'POST',
      body: JSON.stringify(resourceData),
    });
  }

  async updateLearningResource(id: number | string, resourceData: any) {
    return this.request<{ message: string; resource: any }>(`/admin/learning/resources/${id}`, {
      method: 'PUT',
      body: JSON.stringify(resourceData),
    });
  }

  async deleteLearningResource(id: number | string) {
    return this.request<{ message: string }>(`/admin/learning/resources/${id}`, {
      method: 'DELETE',
    });
  }

  async getAdminUsers(params?: { category?: string; role?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params?.category) query.set('category', params.category);
    if (params?.role) query.set('role', params.role);
    if (params?.q) query.set('q', params.q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ users: any[] }>(`/admin/users${qs}`);
  }

  async updateUserPlacement(
    userId: string,
    data: {
      isPlaced: boolean;
      placementEmployer?: string;
      placementJobTitle?: string;
      placementDate?: string;
      placementStatus?: 'PENDING' | 'VERIFIED';
    }
  ) {
    return this.request<any>(`/admin/users/${userId}/placement`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitReferral(data: {
    candidateName: string;
    candidateEmail: string;
    candidatePhone?: string;
    companyName: string;
    jobTitle: string;
    jobLocation?: string;
    jobDescription: string;
    referralLink?: string;
    additionalNotes?: string;
  }) {
    return this.request<any>('/referrals', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getMyReferrals() {
    return this.request<any>('/referrals/my-referrals');
  }

  async getAdminReferrals(params?: { status?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.q) query.set('q', params.q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<any>(`/admin/referrals${qs}`);
  }

  async verifyReferral(
    referralId: string,
    data: { status: 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED'; adminRemarks?: string }
  ) {
    return this.request<any>(`/admin/referrals/${referralId}/verify`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async updateAdminUserRole(userId: string, role: string) {
    return this.request<{ message: string; user: any }>(`/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
  }

  async getAdminReports() {
    return this.request<{ reports: any[] }>('/admin/reports');
  }

  async resolveAdminReport(reportId: string, action: 'DELETE_POST' | 'DISMISS') {
    return this.request<{ message: string }>(`/admin/reports/${reportId}/resolve`, {
      method: 'PUT',
      body: JSON.stringify({ action }),
    });
  }

  // ============================================================================
  // 11. GOVERNMENT SCHEMES & RETURNSHIP ASSISTANCE
  // ============================================================================

  async getSchemes(params?: { category?: string; level?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params?.category) query.set('category', params.category);
    if (params?.level) query.set('level', params.level);
    if (params?.q) query.set('q', params.q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ schemes: any[]; categories: string[]; total: number }>(`/schemes${qs}`);
  }

  async getSchemeById(id: string) {
    return this.request<{ scheme: any }>(`/schemes/${id}`);
  }

  async recordSchemeApplyClick(id: string) {
    return this.request<{
      success: boolean;
      schemeId: string;
      schemeName: string;
      applicationUrl: string;
      status: string;
      recorded: boolean;
      message: string;
    }>(`/schemes/${id}/apply-click`, {
      method: 'POST',
    });
  }

  async updateSchemeApplicationStatus(
    id: string,
    status: 'NOT_APPLIED' | 'APPLIED' | 'APPROVED' | 'REJECTED' | string,
    notes?: string,
    appliedDate?: string
  ) {
    return this.request<{
      message: string;
      schemeId: string;
      application: any;
    }>(`/schemes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes, appliedDate }),
    });
  }

  async getMySchemeApplications() {
    return this.request<{
      applications: any[];
      total: number;
    }>('/schemes/my-applications');
  }

  async getSchemeCategories() {
    return this.request<{ categories: string[] }>('/schemes/categories');
  }

  async checkSchemeEligibility(data: Record<string, any>) {
    return this.request<{
      matches: any[];
      allScored?: any[];
      missingFields?: Array<{ key: string; label: string; type: string; required?: boolean; options?: string[] }>;
      knownProfileValues?: Record<string, any>;
    }>('/schemes/check-eligibility', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async checkSingleSchemeEligibility(schemeId: string, answers: Record<string, any>) {
    return this.request<{
      schemeId: string;
      schemeName: string;
      eligibilityStatus: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'ADDITIONAL_INFORMATION_REQUIRED' | 'SCHEME_INACTIVE' | 'SCHEME_EXPIRED';
      matchPercent: number;
      missingFields: Array<{ key: string; label: string; type: string; required?: boolean; options?: string[] }>;
      matchedCriteria: string[];
      failedCriteria: string[];
      reason: string;
    }>(`/schemes/${schemeId}/check-eligibility`, {
      method: 'POST',
      body: JSON.stringify(answers),
    });
  }

  async getAdminSchemes() {
    return this.request<{ schemes: any[]; total: number }>('/admin/schemes');
  }

  async createAdminScheme(payload: any) {
    return this.request<{ message: string; scheme: any }>('/admin/schemes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateAdminScheme(id: string, payload: any) {
    return this.request<{ message: string; scheme: any }>(`/admin/schemes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async updateAdminSchemeStatus(id: string, status: 'ACTIVE' | 'INACTIVE' | 'DRAFT') {
    return this.request<{ message: string; scheme: any }>(`/admin/schemes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async deleteAdminScheme(id: string) {
    return this.request<{ message: string; schemeId: string }>(`/admin/schemes/${id}`, {
      method: 'DELETE',
    });
  }

  async getAdminSchemeAudit(id: string) {
    return this.request<{ auditLogs: any[] }>(`/admin/schemes/${id}/audit`);
  }

  // ============================================================================
  // 12. MATERNAL HEALTHCARE & CLINICAL TIMELINE
  // ============================================================================

  private normalizeMaternalPatient(patient: any) {
    if (!patient) return null;
    return {
      ...patient,
      gestationalWeeks: patient.gestationalWeeks ?? 0,
      trimester: patient.trimester || 'First Trimester',
      expectedDueDate: patient.expectedDueDate || '',
      bloodGroup: patient.bloodGroup || '',
      adherenceScore: patient.adherenceScore ?? 0,
      medicationSchedule: Array.isArray(patient.medicationSchedule) ? patient.medicationSchedule : [],
      scanReports: Array.isArray(patient.scanReports) ? patient.scanReports : [],
      dietPlan:
        patient.dietPlan && typeof patient.dietPlan === 'object'
          ? {
            ...patient.dietPlan,
            meals: Array.isArray(patient.dietPlan.meals) ? patient.dietPlan.meals : [],
            restrictedFoods: Array.isArray(patient.dietPlan.restrictedFoods)
              ? patient.dietPlan.restrictedFoods
              : [],
            dietaryTips: Array.isArray(patient.dietPlan.dietaryTips) ? patient.dietPlan.dietaryTips : [],
            caloricTarget: patient.dietPlan.caloricTarget || 'Pending assessment',
            proteinTarget: patient.dietPlan.proteinTarget || 'Pending assessment',
            ironTarget: patient.dietPlan.ironTarget || 'Pending assessment',
            calciumTarget: patient.dietPlan.calciumTarget || 'Pending assessment',
            hydrationTarget: patient.dietPlan.hydrationTarget || '3.0 Liters daily',
            hydrationLogged: patient.dietPlan.hydrationLogged ?? 0,
            trimesterTarget: patient.dietPlan.trimesterTarget || patient.trimester || 'First Trimester',
          }
          : {
            trimesterTarget: patient.trimester || 'First Trimester',
            caloricTarget: 'Pending assessment',
            proteinTarget: 'Pending assessment',
            ironTarget: 'Pending assessment',
            calciumTarget: 'Pending assessment',
            hydrationTarget: '3.0 Liters daily',
            hydrationLogged: 0,
            meals: [],
            restrictedFoods: [],
            dietaryTips: [],
          },
      clinicalVitals: patient.clinicalVitals || {
        bloodPressure: '--/--',
        hemoglobin: '--',
        fetalHeartRate: '--',
        maternalWeight: '--',
        fundalHeight: '--',
        glucoseScreening: '--',
        ultrasoundSummary: 'Awaiting clinical examination.',
        lastChecked: 'Pending',
      },
      hospitalRegistration: patient.hospitalRegistration || { isRegistered: false },
    };
  }

  async getHealthcareStatus() {
    const res = await this.request<{
      email?: string;
      patient: any;
      notifications: any[];
      hospitalsCount: number;
    }>('/healthcare/status');
    return {
      ...res,
      patient: this.normalizeMaternalPatient(res.patient),
      notifications: Array.isArray(res.notifications) ? res.notifications : [],
    };
  }

  async getMaternityHospitals(q?: string) {
    const qs = q ? `?q=${encodeURIComponent(q)}` : '';
    return this.request<{ hospitals: any[]; total: number }>(`/healthcare/hospitals${qs}`);
  }

  async getMaternityHospitalById(id: string) {
    return this.request<{ hospital: any }>(`/healthcare/hospitals/${id}`);
  }

  async enrollMaternalPatient(data: {
    patientName: string;
    gestationalWeeks: number;
    trimester?: string;
    expectedDueDate?: string;
    bloodGroup?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    allergies?: string;
    medicalHistory?: string;
  }) {
    const res = await this.request<{
      message: string;
      patient: any;
      notification: any;
    }>('/healthcare/enroll', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return {
      ...res,
      patient: this.normalizeMaternalPatient(res.patient),
    };
  }

  async registerHospital(hospitalId: string, assignedDoctor?: string, notes?: string) {
    const res = await this.request<{
      message: string;
      status?: string;
      patient: any;
      hospital?: any;
      alreadyRegistered?: boolean;
      pendingApproval?: boolean;
    }>('/healthcare/register-hospital', {
      method: 'POST',
      body: JSON.stringify({ hospitalId, assignedDoctor, notes }),
    });
    return {
      ...res,
      patient: this.normalizeMaternalPatient(res.patient),
    };
  }

  async transferHospital(data: {
    targetHospitalId: string;
    transferReason?: string;
    confirmTransfer: boolean;
    targetDoctorName?: string;
  }) {
    const res = await this.request<{
      message: string;
      status?: string;
      transferRequest?: any;
      transferLog?: any;
      patient?: any;
    }>('/healthcare/hospital-transfer', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return {
      ...res,
      patient: res.patient ? this.normalizeMaternalPatient(res.patient) : undefined,
    };
  }

  async getHospitalTransferHistory() {
    return this.request<{ history: any[]; total: number }>('/healthcare/hospital-transfer-history');
  }

  async logHydration(glasses?: number) {
    return this.request<{
      message: string;
      hydrationLogged: number;
      hydrationTarget: string;
    }>('/healthcare/log-hydration', {
      method: 'POST',
      body: JSON.stringify({ glasses }),
    });
  }

  async markMealEaten(mealTime: string) {
    return this.request<{ message: string; dietPlan: any }>('/healthcare/mark-meal-eaten', {
      method: 'POST',
      body: JSON.stringify({ mealTime }),
    });
  }

  async markMedicationTaken(medicineId: string) {
    return this.request<{
      message: string;
      medication: any;
      adherenceScore: number;
    }>('/healthcare/mark-medication-taken', {
      method: 'POST',
      body: JSON.stringify({ medicineId }),
    });
  }

  async getHealthNotifications() {
    return this.request<{
      notifications: any[];
      unreadCount: number;
    }>('/healthcare/notifications');
  }

  async sendHealthNotification(data: {
    type: 'MEDICATION' | 'DIET' | 'APPOINTMENT';
    customTitle?: string;
    customMessage?: string;
    scheduledTime?: string;
    medicineId?: string;
  }) {
    return this.request<{
      message: string;
      notification: any;
    }>('/healthcare/notifications/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async markNotificationRead(id: string) {
    return this.request<{ success: boolean; message?: string }>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  }

  async getNotifications(params?: {
    filter?: 'ALL' | 'READ' | 'UNREAD';
    platform?: string;
    category?: string;
  } | 'ALL' | 'READ' | 'UNREAD') {
    let filterStr = '';
    let platformStr = '';
    let categoryStr = '';

    if (typeof params === 'string') {
      filterStr = params;
    } else if (params) {
      if (params.filter) filterStr = params.filter;
      if (params.platform) platformStr = params.platform;
      if (params.category) categoryStr = params.category;
    }

    const query = new URLSearchParams();
    if (filterStr && filterStr !== 'ALL') query.set('filter', filterStr);
    if (platformStr) query.set('platform', platformStr);
    if (categoryStr && categoryStr !== 'ALL') query.set('category', categoryStr);
    const q = query.toString() ? `?${query.toString()}` : '';

    return this.request<{
      notifications: any[];
      unreadCount: number;
      total: number;
      allPlatformTotal?: number;
      platform?: string;
      categories?: Array<{
        id: string;
        name: string;
        count: number;
        unreadCount: number;
        targetTab?: string;
      }>;
    }>(`/notifications${q}`);
  }

  async getNotificationCategories(platform?: string) {
    const q = platform ? `?platform=${encodeURIComponent(platform)}` : '';
    return this.request<{
      platform: string;
      categories: Array<{
        id: string;
        name: string;
        count: number;
        unreadCount: number;
        targetTab?: string;
      }>;
      unreadCount: number;
      total: number;
    }>(`/notifications/categories${q}`);
  }

  async markAllNotificationsRead() {
    return this.request<{ success: boolean; message: string }>('/notifications/read-all', {
      method: 'PATCH',
    });
  }

  async deleteNotification(id: string) {
    return this.request<{ success: boolean; message: string }>(
      `/notifications/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  }

  async deleteSelectedNotifications(notificationIds: string[]) {
    return this.request<{ success: boolean; message: string; deletedCount: number }>(
      '/notifications/selected',
      {
        method: 'DELETE',
        body: JSON.stringify({ notificationIds }),
      }
    );
  }

  async clearAllNotifications() {
    return this.request<{ success: boolean; message: string; clearedCount: number }>(
      '/notifications/clear-all',
      { method: 'DELETE' }
    );
  }

  async resetHealthcareDemo() {
    const res = await this.request<{ message: string; patient: any }>('/healthcare/reset-demo', {
      method: 'POST',
    });
    return {
      ...res,
      patient: this.normalizeMaternalPatient(res.patient),
    };
  }

  async getScanReports() {
    return this.request<{
      patientName: string;
      totalScans: number;
      scanReports: any[];
    }>('/healthcare/scan-reports');
  }

  async getScanReportById(id: string) {
    return this.request<{ scanReport: any }>(`/healthcare/scan-reports/${id}`);
  }

  async addScanReport(data: any) {
    return this.request<{
      message: string;
      scanReport: any;
      notification: any;
    }>('/healthcare/scan-reports', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // =========================================================================
  // PREGNANCY JOURNAL (USER-FACING)
  // =========================================================================

  async getPregnancyJournal(week?: number) {
    const qs = week ? `?week=${encodeURIComponent(week)}` : '';
    return this.request<{
      entries: Array<{
        id: string;
        userId: string;
        pregnancyWeek: number;
        entryDate: string;
        title: string;
        content: string;
        createdAt: string;
        updatedAt: string;
      }>;
      total: number;
    }>(`/pregnancy/journal${qs}`);
  }

  async getPregnancyJournalEntry(id: string) {
    return this.request<{
      entry: {
        id: string;
        userId: string;
        pregnancyWeek: number;
        entryDate: string;
        title: string;
        content: string;
        createdAt: string;
        updatedAt: string;
      };
    }>(`/pregnancy/journal/${encodeURIComponent(id)}`);
  }

  async createPregnancyJournalEntry(payload: {
    pregnancyWeek: number;
    title: string;
    content: string;
    entryDate?: string;
  }) {
    return this.request<{
      message: string;
      entry: any;
    }>('/pregnancy/journal', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updatePregnancyJournalEntry(
    id: string,
    payload: {
      pregnancyWeek?: number;
      title?: string;
      content?: string;
      entryDate?: string;
    }
  ) {
    return this.request<{
      message: string;
      entry: any;
    }>(`/pregnancy/journal/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async deletePregnancyJournalEntry(id: string) {
    return this.request<{
      message: string;
      id: string;
    }>(`/pregnancy/journal/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // =========================================================================
  // SUPPORT TICKETS (USER-FACING)
  // =========================================================================

  async createSupportTicket(data: {
    category: string;
    currentValue?: string;
    requestedValue: string;
    reason: string;
    attachmentUrl?: string;
    attachmentName?: string;
    employerName?: string;
    jobTitle?: string;
    joiningDate?: string;
    referenceDetails?: string;
  }) {
    return this.request<{ message: string; ticket: any }>('/tickets', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getMyTickets() {
    return this.request<{ tickets: any[] }>('/tickets/my-tickets');
  }

  async getTicketById(id: string) {
    return this.request<{ ticket: any }>(`/tickets/${id}`);
  }

  // =========================================================================
  // ADMIN JOURNEY & TICKET CONTROLS
  // =========================================================================

  async adminUpdateUserJourney(userId: string, data: { newJourney: string; reason: string; ticketId?: string }) {
    return this.request<{ message: string; profile: any; audit: any }>(`/admin/users/${userId}/journey`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async adminGetJourneyAudit(userId?: string) {
    const q = userId ? `?userId=${userId}` : '';
    return this.request<{ history: any[] }>(`/admin/journey-audit${q}`);
  }

  async adminGetTickets(params?: { status?: string; category?: string; q?: string }) {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.category) query.set('category', params.category);
    if (params?.q) query.set('q', params.q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ tickets: any[] }>(`/admin/tickets${qs}`);
  }

  async adminGetTicketById(id: string) {
    return this.request<{ ticket: any }>(`/admin/tickets/${id}`);
  }

  async adminUpdateTicketStatus(
    id: string,
    data: { status: string; adminNote?: string; adminResponse?: string }
  ) {
    return this.request<{ message: string; ticket: any }>(`/admin/tickets/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // =========================================================================
  // HEALTHCARE FACILITIES DIRECTORY & PREFERENCES
  // =========================================================================

  async getHealthcareFacilities(params?: { q?: string; city?: string; facilityType?: string }) {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.city) query.set('city', params.city);
    if (params?.facilityType) query.set('facilityType', params.facilityType);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ facilities: any[]; total: number }>(`/healthcare/facilities${qs}`);
  }

  async setPreferredHospital(facilityId: string | null, facilityName: string | null) {
    return this.request<{ message: string; preference: any }>('/healthcare/preferred-facility', {
      method: 'POST',
      body: JSON.stringify({ facilityId, facilityName }),
    });
  }

  async adminGetHealthcareFacilities() {
    return this.request<{ facilities: any[] }>('/admin/healthcare/facilities');
  }

  async adminAddHealthcareFacility(data: any) {
    return this.request<{ message: string; facility: any; credentials?: any }>('/admin/healthcare/facilities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async adminResetHospitalCredentials(id: string, temporaryPassword?: string) {
    return this.request<{ message: string; facility: any; credentials: any }>(`/admin/healthcare/facilities/${id}/reset-credentials`, {
      method: 'POST',
      body: JSON.stringify(temporaryPassword ? { temporaryPassword } : {}),
    });
  }

  async adminUpdateHealthcareFacility(id: string, data: any) {
    return this.request<{ message: string; facility: any }>(`/admin/healthcare/facilities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async adminDeleteHealthcareFacility(id: string) {
    return this.request<{ message: string }>(`/admin/healthcare/facilities/${id}`, {
      method: 'DELETE',
    });
  }

  async adminVerifyHealthcareFacility(
    id: string,
    data: { verificationStatus: 'VERIFIED' | 'REJECTED' | 'PENDING'; isVerified?: boolean; rejectionReason?: string }
  ) {
    return this.request<{ message: string; facility: any }>(`/admin/healthcare/facilities/${id}/verify`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async adminCreateHospitalAccount(data: {
    hospitalId: string;
    username: string;
    temporaryPassword: string;
    confirmPassword: string;
  }) {
    return this.request<{
      message: string;
      hospitalId: string;
      hospitalName: string;
      username: string;
      mustChangePassword: boolean;
      userId: string;
    }>('/admin/facilities/account', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // =========================================================================
  // HYBRID AI & RESUME INTELLIGENCE (Spring Boot -> FastAPI AI Engine)
  // =========================================================================

  async getMyResumes() {
    return this.request<{ resumes: any[] }>('/resumes/my');
  }

  async deleteResume(id: string) {
    return this.request<{ message: string }>(`/resumes/${id}`, {
      method: 'DELETE',
    });
  }

  async parseResume(payload: { resumeDocumentId?: string; resumeText?: string; mergeSkills?: boolean }) {
    return this.request<{
      message: string;
      analysis?: any;
      extractedSkills: string[];
      parsed?: any;
      document?: any;
    }>('/ai/parse-resume', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getAiRecommendedJobs() {
    return this.request<{
      recommendations: Array<{
        jobId: string;
        title?: string;
        companyName?: string;
        matchScore: number;
        semanticSimilarity?: number;
        skillOverlapScore?: number;
        matchedSkills: string[];
        missingSkills: string[];
        reasons?: string[];
      }>;
      engine?: string;
    }>('/ai/recommended-jobs');
  }

  async rankJobCandidates(jobId: string) {
    return this.request<{
      jobId: string;
      jobTitle?: string;
      rankedCandidates: Array<{
        userId: string;
        applicationId?: string;
        fullName?: string;
        rank: number;
        matchScore: number;
        overallScore?: number;
        skillScore?: number;
        semanticScore?: number;
        experienceScore?: number;
        readinessScore?: number;
        matchedSkills: string[];
        missingSkills: string[];
        explanation?: string;
      }>;
    }>(`/ai/jobs/${jobId}/rank-candidates`);
  }

  // HOSPITAL PORTAL API
  async loginHospitalAccount(payload: { email: string; password: string }) {
    const res = await this.request<{
      message: string;
      token: string;
      user: any;
      hospital: any;
      staff?: any;
      mustChangePassword?: boolean;
    }>('/hospital/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) {
      this.persistSession(res.token, res.user);
    }
    return res;
  }

  async hospitalChangePassword(payload: { currentPassword: string; newPassword: string }) {
    return this.request<{ message: string; mustChangePassword: boolean }>('/hospital/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async registerHospitalAccount(payload: {
    hospitalName: string;
    registrationNumber: string;
    contactPersonName?: string;
    email: string;
    phone?: string;
    countryIso?: string;
    phoneCountryCode?: string;
    phoneNationalNumber?: string;
    location?: string;
    city?: string;
    state?: string;
    username?: string;
    password: string;
    confirmPassword?: string;
    registrationCertificateUrl?: string;
    verificationDocumentsUrl?: string;
    fullName?: string;
    emergencyPhone?: string;
    specialties?: string;
    facilityType?: string;
  }) {
    const res = await this.request<{
      message: string;
      token?: string;
      user?: any;
      hospital: any;
      staff?: any;
    }>('/hospital/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token && res.user) {
      this.persistSession(res.token, res.user);
    }
    return res;
  }

  async getHospitalProfile() {
    return this.request<{
      hospital: any;
      staff: any;
      doctors?: any[];
      approvedProfile?: any;
      profileStatus?: string;
      profileApprovalStatus?: string;
      pendingRevision?: any;
      latestRevision?: any;
      history?: any[];
    }>('/hospital/profile');
  }

  async updateHospitalProfile(payload: any) {
    return this.request<{
      message: string;
      profileStatus?: string;
      profileApprovalStatus?: string;
      hospital: any;
      approvedProfile?: any;
      revision?: any;
    }>('/hospital/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async getHospitalDashboard() {
    return this.request<{
      hospital: any;
      staff: any;
      stats: {
        authorizedPatients: number;
        todaysAppointments: number;
        pendingAppointments: number;
        confirmedAppointments: number;
        activeMedicationPlans: number;
        activeDietPlans: number;
        unreadMessages: number;
        staffCount: number;
      };
    }>('/hospital/dashboard');
  }

  async getHospitalPatients(params?: { search?: string; trimester?: string }) {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.trimester && params.trimester !== 'ALL') query.set('trimester', params.trimester);
    const qs = query.toString();
    return this.request<{
      hospitalId: string;
      totalAuthorized: number;
      patients: any[];
    }>(`/hospital/patients${qs ? `?${qs}` : ''}`);
  }

  async getHospitalRegistrationRequests(search?: string) {
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    const qs = query.toString();
    return this.request<{
      hospitalId: string;
      hospitalName: string;
      totalRequests: number;
      requests: any[];
    }>(`/hospital/registration-requests${qs ? `?${qs}` : ''}`);
  }

  async approveHospitalRegistration(patientUserId: string, payload?: { doctorStaffId?: string; doctorName?: string }) {
    return this.request<{
      message: string;
      status: string;
      hospitalUhid: string;
      assignedDoctorName: string;
      patientUserId: string;
    }>(`/hospital/registration-requests/${encodeURIComponent(patientUserId)}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  }

  async rejectHospitalRegistration(patientUserId: string, reason?: string) {
    return this.request<{
      message: string;
      status: string;
      reason: string;
      patientUserId: string;
    }>(`/hospital/registration-requests/${encodeURIComponent(patientUserId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  async getHospitalPatientDetail(patientUserId: string) {
    return this.request<{
      access: any;
      patient: any;
      appointmentHistory: any[];
      medicalDocuments: any[];
      documentsRestricted: boolean;
    }>(`/hospital/patients/${encodeURIComponent(patientUserId)}`);
  }

  async getPatientHospitalAccess() {
    return this.request<{ accessGrants: any[] }>('/healthcare/patient/hospital-access');
  }

  async updatePatientHospitalAccess(payload: {
    hospitalId: string;
    consentStatus: 'GRANTED' | 'REVOKED';
    shareMedicalRecords?: boolean;
    sharePregnancyTimeline?: boolean;
  }) {
    return this.request<{ message: string; access: any }>('/healthcare/patient/hospital-access', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getHospitalAppointments(params?: { status?: string; date?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.date) query.set('date', params.date);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return this.request<{ appointments: any[]; total: number }>(`/hospital/appointments${qs ? `?${qs}` : ''}`);
  }

  async createHospitalAppointment(payload: {
    patientUserId: string;
    appointmentDate: string;
    appointmentTime: string;
    visitType?: string;
    purpose?: string;
    doctorName?: string;
    roomNumber?: string;
    notes?: string;
  }) {
    return this.request<{ message: string; appointment: any }>('/hospital/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateHospitalAppointmentStatus(
    id: string,
    payload: {
      status?: string;
      appointmentDate?: string;
      appointmentTime?: string;
      doctorStaffId?: string;
      doctorName?: string;
      roomNumber?: string;
      notes?: string;
    }
  ) {
    return this.request<{ message: string; appointment: any }>(`/hospital/appointments/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async getHospitalPendingAppointments() {
    return this.request<{ appointments: any[]; total: number }>('/hospital/appointments/pending');
  }

  async getHospitalTodayAppointments() {
    return this.request<{ appointments: any[]; total: number }>('/hospital/appointments/today');
  }

  async rescheduleHospitalAppointment(
    id: string,
    payload: {
      appointmentDate: string;
      appointmentTime: string;
      doctorStaffId?: string;
      doctorName?: string;
      roomNumber?: string;
      notes?: string;
    }
  ) {
    return this.request<{ message: string; appointment: any }>(`/hospital/appointments/${encodeURIComponent(id)}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async reviewHospitalRescheduleDecision(
    id: string,
    payload: {
      action: 'APPROVE' | 'REJECT';
      rejectionReason?: string;
      notes?: string;
    }
  ) {
    return this.request<{ message: string; appointment: any }>(`/hospital/appointments/${encodeURIComponent(id)}/reschedule-decision`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getFacilityDoctors(hospitalId: string) {
    return this.request<{ doctors: DoctorSummary[]; total: number }>(`/healthcare/facilities/${encodeURIComponent(hospitalId)}/doctors`);
  }

  async getFacilitySlots(hospitalId: string, date: string, doctorStaffId?: string) {
    const query = new URLSearchParams({ date });
    if (doctorStaffId) query.set('doctorStaffId', doctorStaffId);
    return this.request<{ hospitalId: string; hospitalName: string; date: string; doctorStaffId?: string; slots: any[] }>(
      `/healthcare/facilities/${encodeURIComponent(hospitalId)}/slots?${query.toString()}`
    );
  }

  async getPatientAppointments() {
    return this.request<{ appointments: any[]; total?: number }>('/appointments/my');
  }

  async bookPatientAppointment(payload: {
    hospitalId: string;
    doctorStaffId?: string;
    doctorName?: string;
    appointmentDate: string;
    appointmentTime: string;
    visitType?: string;
    purpose?: string;
    notes?: string;
  }) {
    return this.request<{ message: string; appointmentId?: string; appointment: any }>('/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async cancelPatientAppointment(appointmentId: string, reason?: string) {
    return this.request<{ message: string; appointment: any }>(`/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  }

  async requestReschedulePatientAppointment(
    appointmentId: string,
    payload: { appointmentDate: string; appointmentTime: string; notes?: string }
  ) {
    return this.request<{ message: string; appointment: any }>(`/appointments/${encodeURIComponent(appointmentId)}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async getHospitalStaff(role?: string) {
    const qs = role && role !== 'ALL' ? `?role=${encodeURIComponent(role)}` : '';
    return this.request<{ staff: any[]; total: number }>(`/hospital/staff${qs}`);
  }

  async createHospitalStaff(payload: {
    fullName: string;
    email?: string;
    password?: string;
    staffRole: string;
    department?: string;
    specialization?: string;
    qualifications?: string;
    experienceYears?: number;
    licenseNumber?: string;
    phone?: string;
    availability?: string;
    consultationDays?: string;
    consultationTimings?: string;
    consultationFee?: string;
    languages?: string;
    photoUrl?: string;
  }) {
    return this.request<{ message: string; staff: any }>('/hospital/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateHospitalStaff(
    id: string,
    payload: {
      fullName?: string;
      staffRole?: string;
      department?: string;
      specialization?: string;
      qualifications?: string;
      experienceYears?: number;
      licenseNumber?: string;
      phone?: string;
      availability?: string;
      consultationDays?: string;
      consultationTimings?: string;
      consultationFee?: string;
      languages?: string;
      photoUrl?: string;
      isActive?: boolean;
    }
  ) {
    return this.request<{ message: string; staff: any }>(`/hospital/staff/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async getHospitalMedications(params?: { patientUserId?: string; status?: string }) {
    const query = new URLSearchParams();
    if (params?.patientUserId) query.set('patientUserId', params.patientUserId);
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    const qs = query.toString();
    return this.request<{ medications: any[]; total: number }>(`/hospital/medications${qs ? `?${qs}` : ''}`);
  }

  async createHospitalMedication(payload: {
    patientUserId: string;
    medicationName: string;
    dosage: string;
    frequency: string;
    timingSlot?: string;
    startDate: string;
    endDate?: string;
    instructions?: string;
  }) {
    return this.request<{ message: string; medication: any }>('/hospital/medications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateHospitalMedication(
    id: string,
    payload: {
      dosage?: string;
      frequency?: string;
      timingSlot?: string;
      endDate?: string;
      instructions?: string;
      status?: string;
    }
  ) {
    return this.request<{ message: string; medication: any }>(`/hospital/medications/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async getPatientHospitalMedications(arg?: string | { status?: string }) {
    const status = typeof arg === 'string' ? arg : arg?.status;
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ medications: any[] }>(`/healthcare/patient/hospital-medications${qs}`);
  }

  async getHospitalDietPlans(params?: { patientUserId?: string; status?: string }) {
    const query = new URLSearchParams();
    if (params?.patientUserId) query.set('patientUserId', params.patientUserId);
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    const qs = query.toString();
    return this.request<{ dietPlans: any[]; total: number }>(`/hospital/diet-plans${qs ? `?${qs}` : ''}`);
  }

  async getHospitalDietPlanById(id: string) {
    return this.request<{ dietPlan: any }>(`/hospital/diet-plans/${encodeURIComponent(id)}`);
  }

  async createHospitalDietPlan(payload: {
    patientUserId: string;
    planTitle: string;
    trimesterFocus?: string;
    dailyCaloriesTarget?: number;
    hydrationGoalMl?: number;
    restrictions?: string;
    recommendations?: string;
    effectiveDate?: string;
    meals?: Array<{ slot: string; items: string; time?: string }>;
    notes?: string;
  }) {
    return this.request<{ message: string; dietPlan: any }>('/hospital/diet-plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateHospitalDietPlan(
    id: string,
    payload: {
      planTitle?: string;
      trimesterFocus?: string;
      dailyCaloriesTarget?: number;
      hydrationGoalMl?: number;
      restrictions?: string;
      recommendations?: string;
      effectiveDate?: string;
      notes?: string;
      meals?: Array<{ slot: string; items: string; time?: string }>;
      status?: string;
    }
  ) {
    return this.request<{ message: string; dietPlan: any }>(`/hospital/diet-plans/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async getPatientHospitalDietPlans(params?: { status?: string }) {
    const qs = params?.status ? `?status=${encodeURIComponent(params.status)}` : '';
    return this.request<{
      dietPlans: any[];
      activeDietPlan?: any;
      hasPrescription?: boolean;
      assignedHospitalName?: string;
      assignedHospitalId?: string;
      hospitalRegistrationStatus?: string;
    }>(`/healthcare/patient/hospital-diet-plans${qs}`);
  }

  async getPatientDietPlan() {
    return this.request<{
      dietPlans: any[];
      activeDietPlan?: any;
      hasPrescription?: boolean;
      assignedHospitalName?: string;
      assignedHospitalId?: string;
      hospitalRegistrationStatus?: string;
    }>('/healthcare/patient/diet-plan');
  }

  async getPatientConversations() {
    return this.request<{
      conversations: Array<{
        id: string;
        title: string;
        type: 'HOSPITAL' | 'DOCTOR';
        hospitalId: string;
        hospitalName: string;
        recipientUserId?: string;
        recipientName?: string;
        unreadCount: number;
        lastMessage?: any;
      }>;
    }>('/healthcare/patient/conversations');
  }

  async getPatientMessages(params?: { hospitalId?: string; recipientUserId?: string; recipientType?: string }) {
    const query = new URLSearchParams();
    if (params?.hospitalId) query.set('hospitalId', params.hospitalId);
    if (params?.recipientUserId) query.set('recipientUserId', params.recipientUserId);
    if (params?.recipientType) query.set('recipientType', params.recipientType);
    const qs = query.toString();
    return this.request<{ messages: any[] }>(`/healthcare/patient/messages${qs ? `?${qs}` : ''}`);
  }

  async sendPatientMessage(payload: {
    hospitalId?: string;
    recipientUserId?: string;
    recipientName?: string;
    recipientType?: string;
    messageText: string;
    attachmentUrl?: string;
    attachmentName?: string;
  }) {
    return this.request<{ message: string; item: any }>('/healthcare/patient/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getPatientRegisteredHospital() {
    return this.request<{
      registered: boolean;
      hospitalId?: string;
      hospitalName?: string;
      registrationStatus?: string;
      hospital?: any;
      assignedDoctors: any[];
      upcomingAppointments: any[];
      activeMedications: any[];
      discontinuedMedications: any[];
      dietPlans: any[];
      clinicalNotes: any[];
      scanReports: any[];
      unreadMessagesCount: number;
      activeTransferRequest?: any;
    }>('/healthcare/patient/registered-hospital');
  }

  async createHospitalTransferRequest(payload: {
    toHospitalId: string;
    transferReason: string;
    medicalRecordConsent?: boolean;
  }) {
    return this.request<{ message: string; transferRequest: any }>('/healthcare/patient/transfer-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getPatientTransferRequests() {
    return this.request<{ transferRequests: any[] }>('/healthcare/patient/transfer-requests');
  }

  async cancelPatientTransferRequest(id: string) {
    return this.request<{ message: string; id: string }>(`/healthcare/patient/transfer-requests/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async getHospitalTransferRequests(params?: { status?: string }) {
    const qs = params?.status ? `?status=${encodeURIComponent(params.status)}` : '';
    return this.request<{ transferRequests: any[]; total: number }>(`/hospital/transfer-requests${qs}`);
  }

  async approveHospitalTransferRequest(id: string) {
    return this.request<{ message: string; transferRequest: any }>(`/hospital/transfer-requests/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
    });
  }

  async rejectHospitalTransferRequest(id: string, rejectionReason?: string) {
    return this.request<{ message: string; transferRequest: any }>(`/hospital/transfer-requests/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason }),
    });
  }

  async getHospitalMessageThreads() {
    return this.request<{ threads: any[] }>('/hospital/messages/threads');
  }

  async getHospitalPatientMessages(patientUserId: string) {
    return this.request<{ messages: HospitalPatientMessage[]; acknowledgements?: HospitalMessageAcknowledgement[] }>(
      `/hospital/messages/${encodeURIComponent(patientUserId)}`
    );
  }

  async sendHospitalPatientMessage(patientUserId: string, messageText: string, replyToMessageId?: string) {
    return this.request<{ message: string; item: HospitalPatientMessage }>(
      `/hospital/messages/${encodeURIComponent(patientUserId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ messageText, replyToMessageId }),
      }
    );
  }

  async acknowledgePatientMessage(messageId: string, note?: string) {
    return this.request<{ message: string; item: HospitalPatientMessage; acknowledgement: HospitalMessageAcknowledgement }>(
      `/hospital/messages/${encodeURIComponent(messageId)}/acknowledge`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    );
  }

  async markHospitalPatientMessageRead(messageId: string) {
    return this.request<{ message: string; item: HospitalPatientMessage }>(
      `/hospital/messages/${encodeURIComponent(messageId)}/read`,
      { method: 'PATCH' }
    );
  }

  async markAllHospitalPatientMessagesRead(patientUserId: string) {
    return this.request<{ message: string; markedCount: number }>(
      `/hospital/messages/patient/${encodeURIComponent(patientUserId)}/read-all`,
      { method: 'PATCH' }
    );
  }

  async getHospitalMessageAcknowledgements() {
    return this.request<{ acknowledgements: HospitalMessageAcknowledgement[]; total: number }>(
      '/hospital/messages/acknowledgements'
    );
  }

  async getPatientHospitalMessages(hospitalId: string) {
    return this.request<{ messages: HospitalPatientMessage[]; acknowledgements?: HospitalMessageAcknowledgement[] }>(
      `/healthcare/patient/messages/${encodeURIComponent(hospitalId)}`
    );
  }

  async markPatientHospitalMessageRead(messageId: string) {
    return this.request<{ message: string; item: HospitalPatientMessage }>(
      `/healthcare/patient/messages/${encodeURIComponent(messageId)}/read`,
      { method: 'PATCH' }
    );
  }

  async markAllPatientHospitalMessagesRead(hospitalId: string) {
    return this.request<{ message: string; markedCount: number }>(
      `/healthcare/patient/messages/${encodeURIComponent(hospitalId)}/read-all`,
      { method: 'PATCH' }
    );
  }

  async sendPatientHospitalMessage(hospitalId: string, messageText: string, replyToMessageId?: string) {
    return this.request<{ message: string; item: HospitalPatientMessage }>(
      `/healthcare/patient/messages/${encodeURIComponent(hospitalId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ messageText, replyToMessageId }),
      }
    );
  }

  async acknowledgeHospitalMessage(messageId: string, note?: string) {
    return this.request<{ message: string; item: HospitalPatientMessage; acknowledgement: HospitalMessageAcknowledgement }>(
      `/healthcare/patient/messages/${encodeURIComponent(messageId)}/acknowledge`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    );
  }

  async getHospitalMedicalRecords(params?: { patientUserId?: string; recordType?: string }) {
    const query = new URLSearchParams();
    if (params?.patientUserId) query.set('patientUserId', params.patientUserId);
    if (params?.recordType && params.recordType !== 'ALL') query.set('recordType', params.recordType);
    const qs = query.toString();
    return this.request<{ clinicalNotes: any[]; scanReports: any[]; restricted: boolean }>(
      `/hospital/records${qs ? `?${qs}` : ''}`
    );
  }

  async createHospitalClinicalNote(payload: {
    patientUserId: string;
    recordType?: string;
    title: string;
    gestationalWeek?: number;
    summary: string;
    observations?: string;
    recommendations?: string;
    recordedDate?: string;
  }) {
    return this.request<{ message: string; note: any }>('/hospital/records', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getPatientClinicalNotes() {
    return this.request<{ clinicalNotes: any[] }>('/healthcare/patient/clinical-notes');
  }

  async getHospitalServices() {
    return this.request<{
      hospitalName: string;
      emergencySupport: boolean;
      ambulanceSupport: boolean;
      specialties: string;
      services: any[];
    }>('/hospital/services');
  }

  async updateHospitalServices(payload: {
    services: any[];
    emergencySupport: boolean;
    ambulanceSupport: boolean;
    specialties: string;
  }) {
    return this.request<{ message: string }>('/hospital/services', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async getHospitalUnreadCount() {
    return this.request<{ unreadCount: number }>('/notifications/hospital/unread-count');
  }

  async getHospitalNotifications(params?: { category?: string }) {
    const q = params?.category && params.category !== 'All' ? `?category=${encodeURIComponent(params.category)}` : '';
    return this.request<{
      notifications: any[];
      unreadCount: number;
      total: number;
      categories: string[];
      hospitalId?: string;
      hospitalName?: string;
      staffRole?: string;
    }>(`/hospital/notifications${q}`);
  }

  async markHospitalNotificationRead(id: string) {
    return this.request<{ message: string; id: string }>(`/hospital/notifications/${id}/read`, {
      method: 'PATCH',
    });
  }

  async markAllHospitalNotificationsRead() {
    return this.request<{ message: string }>('/hospital/notifications/read-all', {
      method: 'PATCH',
    });
  }

  async clearHospitalNotifications() {
    return this.request<{ message: string }>('/hospital/notifications/clear', {
      method: 'DELETE',
    });
  }

  async sendAppointmentReminder(appointmentId: string) {
    return this.request<{ message: string; appointmentId: string }>(`/hospital/appointments/${appointmentId}/remind`, {
      method: 'POST',
    });
  }

  async registerHospitalPatient(data: { email: string; fullName: string; doctorStaffId?: string }) {
    return this.request<{ message: string; patientUserId: string }>('/hospital/patients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteHospitalNotification(id: string) {
    return this.request<{ success: boolean; message: string }>(
      `/hospital/notifications/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  }

  async deleteSelectedHospitalNotifications(notificationIds: string[]) {
    return this.request<{ success: boolean; message: string; deletedCount: number }>(
      '/hospital/notifications/selected',
      {
        method: 'DELETE',
        body: JSON.stringify({ notificationIds }),
      }
    );
  }

  async clearAllHospitalNotifications() {
    return this.request<{ success: boolean; message: string; clearedCount: number }>(
      '/hospital/notifications/clear-all',
      { method: 'DELETE' }
    );
  }

  async getHospitalAnalytics() {
    return this.request<{
      authorizedPatients: number;
      activeStaff: number;
      activeMedicationPlans: number;
      activeDietPlans: number;
      clinicalNotesCount: number;
      trimesterBreakdown: Record<string, number>;
      appointmentBreakdown: Record<string, number>;
    }>('/hospital/analytics');
  }

  async getHospitalSettings() {
    return this.request<{ settings: any; hospitalName: string }>('/hospital/settings');
  }

  async updateHospitalSettings(settings: any) {
    return this.request<{ message: string; settings: any }>('/hospital/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  // ============================================================================
  // DOCTOR AVAILABILITY & AUTO-APPROVAL APIS
  // ============================================================================

  async getDoctorSchedule(doctorId: string) {
    return this.request<any>(`/hospital/doctors/${encodeURIComponent(doctorId)}/schedule`);
  }

  async updateDoctorSchedule(doctorId: string, payload: any) {
    return this.request<{ message: string; schedule: any }>(`/hospital/doctors/${encodeURIComponent(doctorId)}/schedule`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async addDoctorLeave(doctorId: string, payload: { date: string; isEmergency?: boolean; reason?: string }) {
    return this.request<{ message: string; schedule: any }>(`/hospital/doctors/${encodeURIComponent(doctorId)}/leave`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async blockDoctorSlot(doctorId: string, payload: { date: string; startTime: string; endTime: string; reason?: string }) {
    return this.request<{ message: string; schedule: any }>(`/hospital/doctors/${encodeURIComponent(doctorId)}/block-slot`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getHospitalAppointmentAudit(appointmentId: string) {
    return this.request<{ appointmentId: string; audits: any[]; total: number }>(`/hospital/appointments/${encodeURIComponent(appointmentId)}/audit`);
  }

  async getPatientAppointmentAudit(appointmentId: string) {
    return this.request<{ appointmentId: string; audits: any[]; total: number }>(`/appointments/${encodeURIComponent(appointmentId)}/audit`);
  }

  async getAppointmentAlternatives(params: { hospitalId: string; doctorStaffId?: string; date: string; visitType?: string }) {
    const qs = new URLSearchParams({
      hospitalId: params.hospitalId,
      date: params.date,
      ...(params.doctorStaffId ? { doctorStaffId: params.doctorStaffId } : {}),
      ...(params.visitType ? { visitType: params.visitType } : {}),
    }).toString();
    return this.request<any>(`/appointments/alternatives?${qs}`);
  }

  async getPatientDoctorSchedule(hospitalId: string, doctorStaffId: string) {
    const qs = new URLSearchParams({ hospitalId, doctorStaffId }).toString();
    return this.request<any>(`/appointments/doctor-schedule?${qs}`);
  }

  // ============================================================================
  // MENTORSHIP & MULTI-COMMUNITY HUB APIS
  // ============================================================================

  async getCommunities(params?: { search?: string; category?: string }) {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.category && params.category !== 'ALL') query.set('category', params.category);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ communities: any[] }>(`/communities${qs}`);
  }

  async getCommunity(communityId: string) {
    return this.request<{ community: any }>(`/communities/${communityId}`);
  }

  async joinCommunity(communityId: string) {
    return this.request<{ message: string; membership: any; community: any }>(`/communities/${communityId}/join`, {
      method: 'POST',
    });
  }

  async leaveCommunity(communityId: string) {
    return this.request<{ message: string; community: any }>(`/communities/${communityId}/leave`, {
      method: 'DELETE',
    });
  }

  async getCommunityMembers(communityId: string, params?: { search?: string; mentorOnly?: boolean }) {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.mentorOnly) query.set('mentorOnly', 'true');
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ members: any[] }>(`/communities/${communityId}/members${qs}`);
  }

  async getCommunityPostsByCommunity(communityId: string, params?: { category?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') query.set('category', params.category);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ posts: any[] }>(`/communities/${communityId}/posts${qs}`);
  }

  async createCommunityPost(communityId: string, payload: { title: string; content: string; category?: string; attachmentIds?: string[] }) {
    return this.request<{ message: string; post: any }>(`/communities/${communityId}/posts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async addCommunityComment(communityId: string, postId: string, content: string, parentCommentId?: string) {
    return this.request<{ message: string; comment: any }>(`/communities/${communityId}/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content, ...(parentCommentId ? { parentCommentId } : {}) }),
    });
  }

  async toggleCommunityPostReaction(communityId: string, postId: string, emoji = 'HEART') {
    return this.request<{ likesCount: number; reactions: any[] }>(`/communities/${communityId}/posts/${postId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  }

  async reportCommunityContent(communityId: string, payload: { targetType: 'POST' | 'COMMENT' | 'MESSAGE' | 'ATTACHMENT'; targetId: string; reason: string }) {
    return this.request<{ message: string; report: any }>(`/communities/${communityId}/reports`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getCommunityMessages(communityId: string, params?: { search?: string; page?: number; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{
      messages: any[];
      lastReadMessageId: string;
      readReceiptUsersCount: number;
      pagination: { total: number; page: number; limit: number; hasMore: boolean };
    }>(`/communities/${communityId}/messages${qs}`);
  }

  async sendCommunityMessage(communityId: string, payload: { content?: string; replyToMessageId?: string; attachmentIds?: string[] }) {
    return this.request<{ message: any }>(`/communities/${communityId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async editCommunityMessage(communityId: string, messageId: string, content: string) {
    return this.request<{ message: any }>(`/communities/${communityId}/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  async deleteCommunityMessage(communityId: string, messageId: string) {
    return this.request<{ message: string; deletedMessage: any }>(`/communities/${communityId}/messages/${messageId}`, {
      method: 'DELETE',
    });
  }

  async toggleCommunityMessageReaction(communityId: string, messageId: string, emoji: string) {
    return this.request<{ message: any }>(`/communities/${communityId}/messages/${messageId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  }

  async markCommunityMessagesRead(communityId: string, lastReadMessageId?: string) {
    return this.request<{ status: string; lastReadMessageId: string }>(`/communities/${communityId}/messages/read`, {
      method: 'POST',
      body: JSON.stringify(lastReadMessageId ? { lastReadMessageId } : {}),
    });
  }

  async uploadCommunityImages(communityId: string, files: File[], onProgress?: (pct: number) => void, target: 'CHAT' | 'POST' = 'CHAT') {
    const formData = new FormData();
    formData.append('target', target);
    for (const file of files) {
      formData.append('files', file);
    }
    const token = this.getToken();
    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}/communities/${communityId}/attachments`
        : `${API_BASE}/communities/${communityId}/attachments`;

    if (typeof XMLHttpRequest !== 'undefined') {
      return new Promise<{ attachments: any[] }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable && onProgress) {
            onProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };
        xhr.onload = () => {
          try {
            const parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
            if (xhr.status >= 200 && xhr.status < 300) {
              onProgress?.(100);
              resolve(parsed);
            } else {
              reject(new Error(parsed.error || parsed.message || 'Image upload failed.'));
            }
          } catch {
            reject(new Error('Image upload failed.'));
          }
        };
        xhr.onerror = () => reject(new Error('Network error while uploading image.'));
        xhr.send(formData);
      });
    }

    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method: 'POST', headers, body: formData });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Image upload failed.');
    return data as { attachments: any[] };
  }

  async fetchCommunityAttachmentBlob(communityId: string, attachmentId: string, download = false): Promise<Blob> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const qs = download ? '?download=true' : '';
    const res = await fetch(`${API_BASE}/communities/${communityId}/attachments/${attachmentId}${qs}`, { headers });
    if (!res.ok) {
      throw new Error('Unable to load private community image.');
    }
    return await res.blob();
  }

  async getCommunityEvents(communityId: string) {
    return this.request<{ events: any[] }>(`/communities/${communityId}/events`);
  }

  async createCommunityEvent(communityId: string, payload: { title: string; description?: string; eventDate: string; locationOrLink?: string }) {
    return this.request<{ message: string; event: any }>(`/communities/${communityId}/events`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async cancelCommunityEvent(communityId: string, eventId: string) {
    return this.request<{ message: string; event: any }>(`/communities/${communityId}/events/${eventId}/cancel`, {
      method: 'PATCH',
    });
  }

  async registerForCommunityEvent(communityId: string, eventId: string) {
    return this.request<{ message: string; event: any }>(`/communities/${communityId}/events/${eventId}/register`, {
      method: 'POST',
    });
  }

  async cancelCommunityEventRegistration(communityId: string, eventId: string) {
    return this.request<{ message: string; event: any }>(`/communities/${communityId}/events/${eventId}/register`, {
      method: 'DELETE',
    });
  }

  async getCommunityResources(communityId: string) {
    return this.request<{ resources: any[] }>(`/communities/${communityId}/resources`);
  }

  async createCommunityLinkResource(communityId: string, payload: { title: string; description?: string; resourceType?: string; url?: string }) {
    return this.request<{ message: string; resource: any }>(`/communities/${communityId}/resources`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async uploadCommunityResourceFile(communityId: string, file: File, title: string, description?: string) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    if (description) formData.append('description', description);
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/communities/${communityId}/resources/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Resource upload failed.');
    return data as { message: string; resource: any };
  }

  async downloadCommunityResourceBlob(communityId: string, resourceId: string): Promise<Blob> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/communities/${communityId}/resources/${resourceId}/download`, { headers });
    if (!res.ok) throw new Error('Unable to download community resource.');
    return await res.blob();
  }

  // Mentorship APIs
  async getVerifiedMentors(params?: { search?: string; skill?: string; industry?: string; minExperience?: number }) {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.skill) query.set('skill', params.skill);
    if (params?.industry && params.industry !== 'ALL') query.set('industry', params.industry);
    if (params?.minExperience !== undefined) query.set('minExperience', String(params.minExperience));
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.request<{ mentors: any[] }>(`/mentors${qs}`);
  }

  async getMyMentorStatus() {
    return this.request<{ mentorProfile: any; hasApplication: boolean; isVerified: boolean; history: any[]; assignedCommunityIds?: string[] }>('/mentors/me');
  }

  async uploadMentorResume(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/mentors/applications/resume`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Resume upload failed.');
    return data as { resumeDocumentKey: string; resumeFilename: string };
  }

  async applyToBecomeMentor(payload: {
    companyName?: string;
    currentJobRole: string;
    industry: string;
    yearsExperience: number;
    skills: string;
    mentorshipAreas: string;
    languages?: string;
    bio: string;
    linkedinUrl?: string;
    supportingInfo?: string;
    resumeDocumentKey?: string;
    resumeFilename?: string;
  }) {
    return this.request<{ message: string; mentorProfile: any }>('/mentors/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateMentorAvailability(payload: { availabilityStatus: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE'; availabilityNotes?: string }) {
    return this.request<{ message: string; mentorProfile: any }>('/mentors/me/availability', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async getMentorshipRequests() {
    return this.request<{ outgoingRequests: any[]; incomingRequests: any[]; isVerifiedMentor: boolean }>('/mentorship/requests');
  }

  async createMentorshipRequest(payload: { mentorUserId: string; reason: string; preferredTopics?: string }) {
    return this.request<{ message: string; request: any }>('/mentorship/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async respondToMentorshipRequest(requestId: string, status: 'ACCEPTED' | 'DECLINED' | 'COMPLETED', responseNote?: string) {
    return this.request<{ message: string; request: any }>(`/mentorship/requests/${requestId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, responseNote }),
    });
  }

  async scheduleMentorshipSession(requestId: string, payload: { title: string; scheduledAt: string; durationMinutes?: number; meetingLink?: string; notes?: string }) {
    return this.request<{ message: string; session: any }>(`/mentorship/requests/${requestId}/sessions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async initiateMentorshipConversation(payload: { menteeId: string; topic?: string; preferredTopics?: string; content?: string }) {
    return this.request<{ request: any; message: any }>('/mentorship/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMentorshipMessages(requestId: string) {
    return this.request<{ messages: any[]; canSend?: boolean }>(`/mentorship/requests/${requestId}/messages`);
  }

  async uploadMentorshipAttachment(requestId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/mentorship/requests/${requestId}/attachments`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Attachment upload failed.');
    return data as { attachmentKey: string; attachmentFilename: string; attachmentMimeType: string; attachmentSize: number };
  }

  async fetchMentorshipAttachmentBlob(requestId: string, messageId: string): Promise<Blob> {
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/mentorship/requests/${requestId}/attachments/${messageId}`, { headers });
    if (!res.ok) throw new Error('Unable to load private mentorship attachment.');
    return await res.blob();
  }

  async sendMentorshipMessage(
    requestId: string,
    content: string,
    attachment?: { attachmentKey: string; attachmentFilename: string; attachmentMimeType: string; attachmentSize: number }
  ) {
    return this.request<{ message: any }>(`/mentorship/requests/${requestId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, ...(attachment || {}) }),
    });
  }

  // Admin Community & Mentor Governance APIs
  async getAdminCommunities(search?: string) {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request<{ communities: any[] }>(`/admin/communities${qs}`);
  }

  async createAdminCommunity(payload: { name: string; description: string; category: string; coverImageUrl?: string; guidelines?: string; status?: 'ACTIVE' | 'INACTIVE' }) {
    return this.request<{ message: string; community: any }>('/admin/communities', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateAdminCommunity(communityId: string, payload: any) {
    return this.request<{ message: string; community: any }>(`/admin/communities/${communityId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async uploadAdminCommunityCover(communityId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/admin/communities/${communityId}/cover`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Cover upload failed.');
    return data as { message: string; coverImageUrl: string; community: any };
  }

  async updateAdminCommunityStatus(communityId: string, status: 'ACTIVE' | 'INACTIVE') {
    return this.request<{ message: string; community: any }>(`/admin/communities/${communityId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async getAdminCommunityMembers(communityId: string, search?: string) {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request<{ members: any[]; community: any }>(`/admin/communities/${communityId}/members${qs}`);
  }

  async removeAdminCommunityMember(communityId: string, userId: string, reason?: string) {
    const qs = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    return this.request<{ message: string; membership: any }>(`/admin/communities/${communityId}/members/${userId}${qs}`, {
      method: 'DELETE',
    });
  }

  async updateAdminCommunityMemberStatus(communityId: string, userId: string, action: 'SUSPEND' | 'RESTORE', reason?: string) {
    return this.request<{ message: string; membership: any }>(`/admin/communities/${communityId}/members/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ action, reason }),
    });
  }

  async getAdminCommunityReports(status?: string) {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ reports: any[] }>(`/admin/communities/reports${qs}`);
  }

  async resolveAdminCommunityReport(reportId: string, action: 'REMOVE_CONTENT' | 'DISMISS', notes?: string) {
    return this.request<{ message: string; report: any }>(`/admin/communities/reports/${reportId}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ action, notes }),
    });
  }

  async getAdminCommunityModerationLogs(communityId?: string) {
    const qs = communityId ? `?communityId=${encodeURIComponent(communityId)}` : '';
    return this.request<{ logs: any[] }>(`/admin/communities/moderation-logs${qs}`);
  }

  async getAdminMentorApplications(status?: string) {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ applications: any[] }>(`/admin/mentors/applications${qs}`);
  }

  async getAdminMentors(status?: string) {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ mentors: any[] }>(`/admin/mentors${qs}`);
  }

  async addAdminMentorDirectly(payload: {
    userId?: string;
    email?: string;
    companyName?: string;
    currentJobRole: string;
    industry: string;
    yearsExperience: number;
    skills: string;
    mentorshipAreas: string;
    languages?: string;
    bio: string;
    availabilityStatus?: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
    linkedinUrl?: string;
  }) {
    return this.request<{ message: string; mentor: any }>('/admin/mentors', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateAdminMentor(mentorProfileId: string, payload: any) {
    return this.request<{ message: string; mentor: any }>(`/admin/mentors/${mentorProfileId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async updateAdminMentorStatus(mentorProfileId: string, status: string, reason?: string) {
    return this.request<{ message: string; mentor: any }>(`/admin/mentors/${mentorProfileId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  }

  async decideAdminMentorApplication(mentorProfileId: string, decision: 'VERIFY' | 'REJECT' | 'SUSPEND' | 'REVOKE' | 'RESTORE', reason?: string) {
    return this.request<{ message: string; mentorProfile: any }>(`/admin/mentors/${mentorProfileId}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, reason }),
    });
  }

  async getAdminCommunityMentors(communityId: string) {
    return this.request<{ community: any; assignedMentors: any[] }>(
      `/admin/communities/${encodeURIComponent(communityId)}/mentors`
    );
  }

  async assignAdminCommunityMentor(communityId: string, userId: string) {
    return this.request<{ message: string; mentor: any; assignment: any }>(
      `/admin/communities/${encodeURIComponent(communityId)}/mentors`,
      {
        method: 'POST',
        body: JSON.stringify({ userId }),
      }
    );
  }

  async removeAdminCommunityMentor(communityId: string, userId: string, reason?: string) {
    const qs = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    return this.request<{ message: string; assignment: any }>(
      `/admin/communities/${encodeURIComponent(communityId)}/mentors/${encodeURIComponent(userId)}${qs}`,
      {
        method: 'DELETE',
      }
    );
  }

  // =========================================================================
  // SKILL DEVELOPMENT VIDEO MANAGEMENT, HLS STREAMING, YOUTUBE & ANALYTICS
  // =========================================================================

  private async requestMultipart<T>(endpoint: string, formData: FormData, method: 'POST' | 'PUT' = 'POST'): Promise<T> {
    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}${endpoint}`
        : `${API_BASE}${endpoint}`;
    const token = this.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(url, { method, headers, body: formData });
    const text = await res.text();
    let data: any = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = null; }
    }
    if (!res.ok) {
      throw new Error(data?.error || data?.message || `HTTP ${res.status}: Upload failed`);
    }
    return (data || {}) as T;
  }

  async getAdminLearningHierarchy() {
    return this.request<{ skills: any[]; courses: any[]; youtubeQuota: any; storageLimits: any }>('/admin/learning/hierarchy');
  }

  async listAdminLearningSkills() {
    return this.request<{ skills: any[] }>('/admin/learning/skills');
  }

  async createAdminLearningSkill(payload: { name: string; description?: string; category?: string; isActive?: boolean }) {
    return this.request<{ skill: any }>('/admin/learning/skills', { method: 'POST', body: JSON.stringify(payload) });
  }

  async deleteAdminLearningSkill(skillId: string) {
    return this.request<{ message: string }>(`/admin/learning/skills/${skillId}`, { method: 'DELETE' });
  }

  async createAdminLearningCourse(payload: any) {
    return this.request<{ course: any }>('/admin/learning/courses', { method: 'POST', body: JSON.stringify(payload) });
  }

  async updateAdminLearningCourse(courseId: string, payload: any) {
    return this.request<{ course: any }>(`/admin/learning/courses/${courseId}`, { method: 'PUT', body: JSON.stringify(payload) });
  }

  async deleteAdminLearningCourse(courseId: string) {
    return this.request<{ message: string; courseId?: string; title?: string }>(`/admin/learning/courses/${courseId}`, { method: 'DELETE' });
  }

  async createAdminLearningModule(courseId: string, payload: { title: string; description?: string; sortOrder?: number; isRequired?: boolean; passingQuizScore?: number }) {
    return this.request<{ module: any }>(`/admin/learning/courses/${courseId}/modules`, { method: 'POST', body: JSON.stringify(payload) });
  }

  async updateAdminLearningModule(moduleId: string, payload: any) {
    return this.request<{ module: any }>(`/admin/learning/modules/${moduleId}`, { method: 'PUT', body: JSON.stringify(payload) });
  }

  async deleteAdminLearningModule(moduleId: string) {
    return this.request<{ message: string }>(`/admin/learning/modules/${moduleId}`, { method: 'DELETE' });
  }

  async updateAdminModuleAssignment(
    moduleId: string,
    payload: {
      assignmentTitle?: string;
      assignmentInstructions?: string;
      assignmentRequired?: boolean;
      assignmentType?: string;
      passingQuizScore?: number;
    }
  ) {
    return this.request<{ module: any }>(`/admin/learning/modules/${moduleId}/assignment`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async createAdminLearningLesson(moduleId: string, payload: { title: string; description?: string; sortOrder?: number; isRequired?: boolean; lessonType?: string; resourceUrl?: string; supplementaryNotes?: string; durationSeconds?: number }) {
    return this.request<{ lesson: any }>(`/admin/learning/modules/${moduleId}/lessons`, { method: 'POST', body: JSON.stringify(payload) });
  }

  async updateAdminLearningLesson(lessonId: string, payload: any) {
    return this.request<{ lesson: any }>(`/admin/learning/lessons/${lessonId}`, { method: 'PUT', body: JSON.stringify(payload) });
  }

  async deleteAdminLearningLesson(lessonId: string) {
    return this.request<{ message: string; lessonId?: string; title?: string; courseId?: string }>(`/admin/learning/lessons/${lessonId}`, { method: 'DELETE' });
  }

  async listAdminLessonResourceLinks(lessonId: string) {
    return this.request<{ resourceLinks: any[] }>(`/admin/learning/lessons/${lessonId}/resource-links`);
  }

  async addAdminLessonResourceLink(lessonId: string, payload: { title: string; url: string; resourceType: string; sortOrder?: number }) {
    return this.request<{ resourceLink: any }>(`/admin/learning/lessons/${lessonId}/resource-links`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateAdminLessonResourceLink(linkId: string, payload: { title?: string; url?: string; resourceType?: string; sortOrder?: number }) {
    return this.request<{ resourceLink: any }>(`/admin/learning/resource-links/${linkId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async deleteAdminLessonResourceLink(linkId: string) {
    return this.request<{ message: string; linkId?: string }>(`/admin/learning/resource-links/${linkId}`, {
      method: 'DELETE',
    });
  }

  uploadAdminLessonVideoWithProgress(
    lessonId: string,
    file: File,
    meta: { title?: string; description?: string; defaultAudioLanguage?: string; durationSeconds?: number },
    onProgress?: (percent: number) => void
  ): Promise<{ video: any; job: any }> {
    const formData = new FormData();
    formData.append('file', file);
    if (meta.title) formData.append('title', meta.title);
    if (meta.description) formData.append('description', meta.description);
    if (meta.defaultAudioLanguage) formData.append('defaultAudioLanguage', meta.defaultAudioLanguage);
    if (meta.durationSeconds && meta.durationSeconds > 0) formData.append('durationSeconds', String(meta.durationSeconds));

    const url =
      typeof window !== 'undefined' && window.location?.origin && !API_BASE.startsWith('http')
        ? `${window.location.origin}${API_BASE}/admin/learning/lessons/${lessonId}/videos/upload`
        : `${API_BASE}/admin/learning/lessons/${lessonId}/videos/upload`;

    if (typeof XMLHttpRequest === 'undefined') {
      return this.requestMultipart(`/admin/learning/lessons/${lessonId}/videos/upload`, formData);
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      const token = this.getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };
      xhr.onload = () => {
        try {
          const parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed?.error || parsed?.message || `Upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading video file.'));
      xhr.send(formData);
    });
  }

  async validateAdminYouTubeUrl(url: string) {
    return this.request<{ validation: any; video?: any }>('/admin/youtube/preview', { method: 'POST', body: JSON.stringify({ url }) });
  }

  async attachAdminYouTubeVideo(lessonId: string, payload: { url: string; title?: string; description?: string; durationSeconds?: number; iframeVerified?: boolean; isRequiredForCompletion?: boolean }) {
    return this.request<{ video: any; validation: any }>(`/admin/youtube/lessons/${lessonId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async retryAdminVideoProcessing(videoId: string, sync = false) {
    return this.request<{ video: any; job: any }>(`/admin/learning/videos/${videoId}/retry?sync=${sync}`, { method: 'POST' });
  }

  async getAdminVideoStatus(videoId: string) {
    return this.request<{ video: any }>(`/admin/learning/videos/${videoId}/status`);
  }

  async uploadAdminVideoAudioTrack(videoId: string, file: File, languageCode: string, languageLabel: string, isDefault = false) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('languageCode', languageCode);
    fd.append('languageLabel', languageLabel);
    fd.append('isDefault', String(isDefault));
    return this.requestMultipart<{ audioTrack: any }>(`/admin/learning/videos/${videoId}/audio-tracks`, fd);
  }

  async deleteAdminVideoAudioTrack(trackId: string) {
    return this.request<{ message: string }>(`/admin/learning/audio-tracks/${trackId}`, { method: 'DELETE' });
  }

  async uploadAdminVideoSubtitleTrack(videoId: string, payload: { file?: File; rawContent?: string; languageCode: string; languageLabel: string; isDefault?: boolean }) {
    const fd = new FormData();
    if (payload.file) fd.append('file', payload.file);
    if (payload.rawContent) fd.append('rawContent', payload.rawContent);
    fd.append('languageCode', payload.languageCode);
    fd.append('languageLabel', payload.languageLabel);
    fd.append('isDefault', String(Boolean(payload.isDefault)));
    return this.requestMultipart<{ subtitleTrack: any }>(`/admin/learning/videos/${videoId}/subtitle-tracks`, fd);
  }

  async deleteAdminVideoSubtitleTrack(trackId: string) {
    return this.request<{ message: string }>(`/admin/learning/subtitle-tracks/${trackId}`, { method: 'DELETE' });
  }

  async publishAdminLearningVideo(videoId: string) {
    return this.request<{ video: any }>(`/admin/learning/videos/${videoId}/publish`, { method: 'POST' });
  }

  async unpublishAdminLearningVideo(videoId: string) {
    return this.request<{ video: any }>(`/admin/learning/videos/${videoId}/unpublish`, { method: 'POST' });
  }

  async archiveAdminLearningVideo(videoId: string) {
    return this.request<{ video: any }>(`/admin/learning/videos/${videoId}/archive`, { method: 'POST' });
  }

  async listAdminModulePracticeQuestions(moduleId: string) {
    return this.request<{ questions: any[] }>(`/admin/learning/modules/${moduleId}/practice-questions`);
  }

  async createAdminModulePracticeQuestion(moduleId: string, payload: { questionText: string; options: string[]; correctOptionIndex: number; explanation?: string }) {
    return this.request<{ question: any }>(`/admin/learning/modules/${moduleId}/practice-questions`, { method: 'POST', body: JSON.stringify(payload) });
  }

  async deleteAdminModulePracticeQuestion(questionId: string) {
    return this.request<{ message: string }>(`/admin/learning/practice-questions/${questionId}`, { method: 'DELETE' });
  }

  async getAdminLearningAnalytics() {
    return this.request<{ summary: any; strictHlsVideoMetrics: any[]; providerObservedYoutubeMetrics: any[]; courseCompletionMetrics: any[]; moduleCompletionMetrics: any[]; youtubeQuota: any }>('/admin/learning/analytics');
  }

  // Learner Video Curriculum, Playback, Progress & Engagement
  async getLearningCurriculum(skillId?: string, search?: string, difficulty?: string) {
    const params = new URLSearchParams();
    if (skillId) params.set('skillId', skillId);
    if (search) params.set('search', search);
    if (difficulty && difficulty !== 'ALL') params.set('difficulty', difficulty);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ skills: any[]; courses: any[]; dashboard: any }>(`/learning/curriculum${qs}`);
  }

  async getLearningCourseTree(courseId: string) {
    return this.request<{ courseTree: any; languagePreferences: any }>(`/learning/curriculum/courses/${courseId}`);
  }

  async getLessonPlayback(lessonId: string) {
    return this.request<{ playback: any }>(`/learning/lessons/${lessonId}/playback`);
  }

  async sendVideoPlaybackHeartbeat(videoId: string, deviceId: string, deviceLabel?: string) {
    return this.request<{ session: any; activeDeviceCount: number; multiDeviceActive: boolean }>(`/learning/videos/${videoId}/session`, {
      method: 'POST',
      body: JSON.stringify({ deviceId, deviceLabel }),
    });
  }

  async saveVideoProgress(videoId: string, payload: {
    currentPositionSeconds: number;
    watchedDeltas: Array<{ startSecond: number; endSecond: number }>;
    playbackSpeed?: number;
    syncVersion?: number;
    deviceId?: string;
    durationSeconds?: number;
    forcePositionUpdate?: boolean;
  }) {
    return this.request<{ videoProgress: any; courseProgress: any; conflictResolved: boolean; trackingCapability: string }>(`/learning/videos/${videoId}/progress`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getVideoTranscript(videoId: string, languageCode?: string, q?: string) {
    const params = new URLSearchParams();
    if (languageCode) params.set('languageCode', languageCode);
    if (q) params.set('q', q);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ languageCode: string; languageLabel: string; cues: any[] }>(`/learning/videos/${videoId}/transcript${qs}`);
  }

  async getLearnerLanguagePreferences() {
    return this.request<{ preferences: any }>('/learning/preferences');
  }

  async updateLearnerLanguagePreferences(payload: { preferredAudioLanguage?: string; preferredSubtitleLanguage?: string | null; preferredPlaybackSpeed?: number; preferredQuality?: string; weeklyGoalMinutes?: number }) {
    return this.request<{ preferences: any }>('/learning/preferences', { method: 'PUT', body: JSON.stringify(payload) });
  }

  async listVideoBookmarks(videoId?: string) {
    const qs = videoId ? `?videoId=${encodeURIComponent(videoId)}` : '';
    return this.request<{ bookmarks: any[] }>(`/learning/bookmarks${qs}`);
  }

  async createVideoBookmark(payload: { videoId: string; timestampSeconds: number; title: string }) {
    return this.request<{ bookmark: any }>('/learning/bookmarks', { method: 'POST', body: JSON.stringify(payload) });
  }

  async deleteVideoBookmark(id: string) {
    return this.request<{ message: string }>(`/learning/bookmarks/${id}`, { method: 'DELETE' });
  }

  async listVideoNotes(videoId?: string, q?: string) {
    const params = new URLSearchParams();
    if (videoId) params.set('videoId', videoId);
    if (q) params.set('q', q);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ notes: any[] }>(`/learning/notes${qs}`);
  }

  async createVideoNote(payload: { videoId: string; timestampSeconds: number; topic: string; content: string }) {
    return this.request<{ note: any }>('/learning/notes', { method: 'POST', body: JSON.stringify(payload) });
  }

  async deleteVideoNote(id: string) {
    return this.request<{ message: string }>(`/learning/notes/${id}`, { method: 'DELETE' });
  }

  async getLearningDashboardSummary() {
    return this.request<{ dashboard: any }>('/learning/dashboard');
  }

  async getModulePractice(moduleId: string) {
    return this.request<any>(`/learning/modules/${moduleId}/practice`);
  }

  async submitModulePractice(moduleId: string, selectedOptionIndices: number[]) {
    return this.request<{ attempt: any; feedback: any[] }>(`/learning/modules/${moduleId}/practice`, {
      method: 'POST',
      body: JSON.stringify({ selectedOptionIndices }),
    });
  }

  async markLessonCompleted(lessonId: string, completionType: 'DOCUMENT_READ' | 'ARTICLE_READ' | 'EXTERNAL_COMPLETED' = 'DOCUMENT_READ') {
    return this.request<{ message: string; lessonCompletion: any; courseProgress: any }>(`/learning/lessons/${lessonId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ completionType }),
    });
  }

  async submitModuleAssignment(
    moduleId: string,
    payload: { selectedOptionIndices?: number[]; submissionText?: string }
  ) {
    return this.request<{
      submission: any;
      passportGenerated: boolean;
      passportEntry?: any;
      courseProgress: any;
    }>(`/learning/modules/${moduleId}/assignment/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getSavedLearningItems() {
    return this.request<{ savedItems: any[]; courseIds: string[]; resourceIds: number[] }>('/learning/saved');
  }

  async saveLearningItem(itemType: 'COURSE' | 'RESOURCE', itemId: string | number) {
    return this.request<{ savedItem: any; savedItems: any[] }>('/learning/saved', {
      method: 'POST',
      body: JSON.stringify({ itemType, itemId: String(itemId) }),
    });
  }

  async removeSavedLearningItem(itemType: 'COURSE' | 'RESOURCE', itemId: string | number) {
    return this.request<{ message: string; savedItems: any[] }>(`/learning/saved/${itemType}/${encodeURIComponent(String(itemId))}`, {
      method: 'DELETE',
    });
  }
}

export interface CareerAiFormattedError {
  message: string;
  retryable: boolean;
  status?: number;
  errorCode?: string;
}

export function formatCareerAiError(err: any): CareerAiFormattedError {
  const status: number | undefined = typeof err?.status === 'number' ? err.status : undefined;
  const errorCode: string | undefined = err?.errorCode || err?.code;
  const serverMessage = typeof err?.message === 'string' && err.message.trim() ? err.message.trim() : '';

  switch (status) {
    case 400:
      return {
        message: serverMessage || 'Invalid request or resume file. Please check your file and try again.',
        retryable: false,
        status,
        errorCode,
      };
    case 401:
      return {
        message: 'Your session has expired. Please sign in again to run AI career analysis.',
        retryable: false,
        status,
        errorCode,
      };
    case 403:
      return {
        message: 'Only candidate accounts can access private AI career reports and coaching.',
        retryable: false,
        status,
        errorCode,
      };
    case 413:
      return {
        message: 'The uploaded resume file exceeds the allowed size limit (max 10 MB). Please upload a smaller file.',
        retryable: false,
        status,
        errorCode,
      };
    case 415:
      return {
        message: 'Unsupported file format. Please upload PDF, DOCX, TXT, PNG, JPG, or JPEG.',
        retryable: false,
        status,
        errorCode,
      };
    case 422:
      return {
        message: serverMessage || 'No readable text could be extracted from the uploaded file. Try a clearer image or PDF/DOCX.',
        retryable: true,
        status,
        errorCode,
      };
    case 429:
      return {
        message: 'AI service rate limit reached. Please wait a few seconds and retry.',
        retryable: true,
        status,
        errorCode,
      };
    case 502:
      return {
        message: serverMessage || 'The AI engine returned an incomplete response and no report was saved. Please retry.',
        retryable: true,
        status,
        errorCode,
      };
    case 503:
      return {
        message: serverMessage || 'Career AI service is temporarily unavailable. Please retry in a moment.',
        retryable: true,
        status,
        errorCode,
      };
    case 504:
      return {
        message: 'AI processing timed out before completion. Please retry or use a shorter document.',
        retryable: true,
        status,
        errorCode,
      };
    default:
      return {
        message: serverMessage || 'Unable to complete AI request right now. Please try again.',
        retryable: true,
        status,
        errorCode,
      };
  }
}

export const api = new ApiClient();
export default api;
