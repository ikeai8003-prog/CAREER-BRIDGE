import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { LearningResource, SupportTicket, JourneyAuditRecord, HealthcareFacility, LifeSituation, JobReferral } from '../types';
import {
  ShieldCheck,
  Users,
  AlertTriangle,
  Briefcase,
  BookOpen,
  CheckCircle2,
  Trash2,
  XCircle,
  Plus,
  Search,
  Filter,
  Building2,
  Landmark,
  HeartHandshake,
  TrendingUp,
  Settings,
  User as UserIcon,
  ExternalLink,
  Edit2,
  RefreshCw,
  Eye,
  Check,
  X,
  FileText,
  Lock,
  Globe,
  Tag,
  BarChart,
  Layers,
  HelpCircle,
  Bell,
  Sparkles,
  FileQuestion,
  MessageSquare,
  Clock,
  Compass,
  Star,
  MapPin,
  Phone,
  Award,
  Send,
  Baby,
} from 'lucide-react';

interface AdminPageProps {
  initialSection?: string;
  onNavigate?: (tab: string) => void;
}

const formatDateSafe = (dateVal: string | number | Date | null | undefined): string => {
  if (!dateVal) return 'N/A';
  try {
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleDateString();
  } catch {
    return 'N/A';
  }
};

const formatDateTimeSafe = (dateVal: string | number | Date | null | undefined): string => {
  if (!dateVal) return 'N/A';
  try {
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleString();
  } catch {
    return 'N/A';
  }
};

export const AdminPage: React.FC<AdminPageProps> = ({
  initialSection = 'admin',
  onNavigate,
}) => {
  // Normalize section identifier
  const normalizeSection = (sec: string) => {
    if (sec === 'admin' || sec === 'overview') return 'overview';
    const clean = sec.startsWith('admin-') ? sec.replace('admin-', '') : sec;
    if (clean === 'healthcare') return 'facilities';
    if (clean === 'placement' || clean === 'placement-verification') return 'referrals';
    return clean;
  };

  const [activeSection, setActiveSection] = useState<string>(normalizeSection(initialSection));
  const { user: currentUser } = useAuth();

  useEffect(() => {
    setActiveSection(normalizeSection(initialSection));
  }, [initialSection]);

  // Data states
  const [metrics, setMetrics] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [recruiters, setRecruiters] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [learningResources, setLearningResources] = useState<LearningResource[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Filter states
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userCategoryFilter, setUserCategoryFilter] = useState<'ALL' | 'PREGNANT' | 'MATERNITY_LEAVE' | 'CAREER_BREAK' | 'PLACED'>('ALL');
  const [jobStatusFilter, setJobStatusFilter] = useState('ALL');
  const [jobSearch, setJobSearch] = useState('');
  const [selectedJobDetail, setSelectedJobDetail] = useState<any | null>(null);
  const [rejectJobModalTarget, setRejectJobModalTarget] = useState<any | null>(null);
  const [rejectRemarks, setRejectRemarks] = useState('');

  // Referral Verification States
  const [adminReferrals, setAdminReferrals] = useState<JobReferral[]>([]);
  const [referralStatusFilter, setReferralStatusFilter] = useState('ALL');
  const [referralSearch, setReferralSearch] = useState('');
  const [selectedReferral, setSelectedReferral] = useState<JobReferral | null>(null);
  const [referralActionRemarks, setReferralActionRemarks] = useState('');
  const [referralActionLoading, setReferralActionLoading] = useState(false);

  // Placement Verification & Management Modal States
  const [placementModalUser, setPlacementModalUser] = useState<any | null>(null);
  const [userToDelete, setUserToDelete] = useState<any | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [isPlacedInput, setIsPlacedInput] = useState(true);
  const [placementEmployerInput, setPlacementEmployerInput] = useState('');
  const [placementJobTitleInput, setPlacementJobTitleInput] = useState('');
  const [placementDateInput, setPlacementDateInput] = useState(new Date().toISOString().split('T')[0]);
  const [placementStatusInput, setPlacementStatusInput] = useState<'VERIFIED' | 'PENDING'>('VERIFIED');
  const [updatingPlacement, setUpdatingPlacement] = useState(false);

  // Support Tickets States
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketStatusFilter, setTicketStatusFilter] = useState('ALL');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState('ALL');
  const [ticketSearch, setTicketSearch] = useState('');
  const [reviewingTicket, setReviewingTicket] = useState<SupportTicket | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [adminResponseInput, setAdminResponseInput] = useState('');
  const [ticketActionLoading, setTicketActionLoading] = useState(false);

  // User Journey Management States
  const [journeyAuditList, setJourneyAuditList] = useState<JourneyAuditRecord[]>([]);
  const [journeySearch, setJourneySearch] = useState('');
  const [journeyStageFilter, setJourneyStageFilter] = useState('ALL');
  const [selectedUserForJourney, setSelectedUserForJourney] = useState<any | null>(null);
  const [targetJourney, setTargetJourney] = useState<LifeSituation>('MATERNITY_LEAVE');
  const [journeyReason, setJourneyReason] = useState('');
  const [confirmJourneyChange, setConfirmJourneyChange] = useState(false);
  const [updatingJourney, setUpdatingJourney] = useState(false);

  // Healthcare Facilities States
  const [adminFacilities, setAdminFacilities] = useState<HealthcareFacility[]>([]);
  const [facilitySearch, setFacilitySearch] = useState('');
  const [facilityCityFilter, setFacilityCityFilter] = useState('ALL');
  const [showFacilityModal, setShowFacilityModal] = useState(false);
  const [editingFacility, setEditingFacility] = useState<HealthcareFacility | null>(null);
  const [facilityFormData, setFacilityFormData] = useState({
    name: '',
    facilityType: 'HOSPITAL',
    location: '',
    city: 'Bengaluru',
    specialties: 'Maternity Care, Obstetrics, NICU Level III',
    phone: '',
    emergencyPhone: '',
    websiteUrl: '',
    appointmentUrl: '',
    rating: 4.8,
  });

  // Hospital Account Creation States
  const [showHospitalAccountModal, setShowHospitalAccountModal] = useState(false);
  const [hospitalAccountData, setHospitalAccountData] = useState({
    hospitalId: '',
    username: '',
    temporaryPassword: '',
    confirmPassword: '',
  });
  const [creatingHospitalAccount, setCreatingHospitalAccount] = useState(false);
  const [hospitalAccountError, setHospitalAccountError] = useState<string | null>(null);
  const [hospitalAccountSuccess, setHospitalAccountSuccess] = useState<string | null>(null);

  // Hospital Verification Requests States
  const [facilityViewTab, setFacilityViewTab] = useState<'ALL' | 'REQUESTS'>('REQUESTS');
  const [facilityVerificationFilter, setFacilityVerificationFilter] = useState<'ALL' | 'PENDING' | 'VERIFIED' | 'REJECTED'>('ALL');
  const [viewingDocModal, setViewingDocModal] = useState<{ title: string; url: string } | null>(null);
  const [rejectingFacility, setRejectingFacility] = useState<HealthcareFacility | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('Official hospital accreditation/registration documents could not be verified.');
  const [verifyingFacilityId, setVerifyingFacilityId] = useState<string | null>(null);

  const handleVerifyFacility = async (facId: string, status: 'VERIFIED' | 'REJECTED', reason?: string) => {
    try {
      setVerifyingFacilityId(facId);
      await api.adminVerifyHealthcareFacility(facId, {
        verificationStatus: status,
        isVerified: status === 'VERIFIED',
        rejectionReason: reason,
      });
      setAdminFacilities((prev) =>
        prev.map((f) =>
          f.id === facId
            ? {
                ...f,
                verificationStatus: status,
                isVerified: status === 'VERIFIED',
                isActive: status === 'VERIFIED',
                rejectionReason: reason,
              }
            : f
        )
      );
      showNotification(
        status === 'VERIFIED'
          ? 'Hospital registration approved! Operational portal access enabled.'
          : 'Hospital registration rejected with remarks.'
      );
      setRejectingFacility(null);
      setRejectReasonInput('Official hospital accreditation/registration documents could not be verified.');
    } catch (err: any) {
      alert(err?.message || 'Failed to update hospital verification status.');
    } finally {
      setVerifyingFacilityId(null);
    }
  };

  const handleCreateHospitalAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setHospitalAccountError(null);
    setHospitalAccountSuccess(null);

    if (!hospitalAccountData.hospitalId) {
      setHospitalAccountError('Please select an existing hospital.');
      return;
    }
    if (!hospitalAccountData.username.trim()) {
      setHospitalAccountError('Please enter a username or email address.');
      return;
    }
    if (!hospitalAccountData.temporaryPassword || hospitalAccountData.temporaryPassword.length < 6) {
      setHospitalAccountError('Temporary password must be at least 6 characters.');
      return;
    }
    if (hospitalAccountData.temporaryPassword !== hospitalAccountData.confirmPassword) {
      setHospitalAccountError('Temporary password and confirm password do not match.');
      return;
    }

    try {
      setCreatingHospitalAccount(true);
      const res = await api.adminCreateHospitalAccount({
        hospitalId: hospitalAccountData.hospitalId,
        username: hospitalAccountData.username.trim(),
        temporaryPassword: hospitalAccountData.temporaryPassword,
        confirmPassword: hospitalAccountData.confirmPassword,
      });
      setHospitalAccountSuccess(res.message || 'Hospital portal account created successfully.');
      setActionNotice(`Hospital account created for ${res.hospitalName || 'hospital'}. Username: ${res.username}`);
      setTimeout(() => {
        setShowHospitalAccountModal(false);
        setHospitalAccountSuccess(null);
      }, 2000);
    } catch (err: any) {
      setHospitalAccountError(err.message || 'Failed to create hospital account.');
    } finally {
      setCreatingHospitalAccount(false);
    }
  };

  // Modals / forms
  const [showAddResourceModal, setShowAddResourceModal] = useState(false);
  const [editingResource, setEditingResource] = useState<LearningResource | null>(null);
  const [resourceFormData, setResourceFormData] = useState({
    title: '',
    skill: '',
    category: 'Programming',
    platform: 'freeCodeCamp',
    description: '',
    resource_type: 'video',
    difficulty: 'Beginner',
    resource_url: '',
    is_free: true,
  });

  const [rejectModalRecruiterId, setRejectModalRecruiterId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('Corporate documentation could not be verified.');

  const showNotification = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3500);
  };

  const fetchAllAdminData = async () => {
    try {
      setLoading(true);
      const [mRes, uRes, rRes, jRes, repRes, lrRes, tRes, jaRes, facRes, refRes] = await Promise.all([
        api.getAdminMetrics().catch(() => ({
          metrics: {
            totalUsers: 0,
            totalReturners: 0,
            totalEmployers: 0,
            totalJobs: 0,
            totalApplications: 0,
            totalSuccessfulHires: 0,
            pendingRecruiterApprovals: 0,
            pendingJobApprovals: 0,
            totalLearningResources: 0,
            pendingReports: 0,
            categoryCounts: {
              pregnantWomen: 0,
              maternityLeaveWomen: 0,
              careerBreakWomen: 0,
              placedEmployees: 0,
            },
            totalReferrals: 0,
            pendingReferrals: 0,
          },
        })),
        api.getAdminUsers().catch(() => ({ users: [] })),
        api.getAdminRecruiters().catch(() => ({ recruiters: [] })),
        api.getAdminJobs().catch(() => ({ jobs: [] })),
        api.getAdminReports().catch(() => ({ reports: [] })),
        api.getLearningResources().catch(() => ({ resources: [] })),
        api.adminGetTickets().catch(() => ({ tickets: [] })),
        api.adminGetJourneyAudit().catch(() => ({ history: [] })),
        api.adminGetHealthcareFacilities().catch(() => ({ facilities: [] })),
        api.getAdminReferrals().catch(() => ({ referrals: [] })),
      ]);

      setMetrics(mRes.metrics);
      setUsers(uRes.users || []);
      setRecruiters(rRes.recruiters || []);
      setJobs(jRes.jobs || []);
      setReports(repRes.reports || []);
      setLearningResources(lrRes.resources || []);
      setTickets(tRes.tickets || []);
      setJourneyAuditList(jaRes.history || []);
      setAdminFacilities(facRes.facilities || []);
      setAdminReferrals(refRes.referrals || []);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllAdminData();
  }, []);

  // Handler: Update Ticket Status (Review, Approve, Reject, Complete)
  const handleTicketStatusUpdate = async (newStatus: string) => {
    if (!reviewingTicket) return;
    try {
      setTicketActionLoading(true);
      const res = await api.adminUpdateTicketStatus(reviewingTicket.id, {
        status: newStatus,
        adminNote: adminNoteInput,
        adminResponse: adminResponseInput,
      });

      showNotification(res.message || `Ticket updated to ${newStatus}`);
      setReviewingTicket(null);
      setAdminNoteInput('');
      setAdminResponseInput('');
      // Refresh tickets, users, and journey audit
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to update ticket status');
    } finally {
      setTicketActionLoading(false);
    }
  };

  // Handler: Update User Journey (Unrestricted Admin Override)
  const handleUpdateUserJourney = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForJourney) return;
    if (!journeyReason.trim()) {
      alert('Please provide an administrative reason for this career journey change.');
      return;
    }
    if (!confirmJourneyChange) {
      alert('Please check the confirmation box before saving this journey update.');
      return;
    }

    const currentJourneyName = (selectedUserForJourney.profile?.lifeSituation || 'CAREER_BREAK_RETURN').replace(/_/g, ' ');
    const targetJourneyName = targetJourney.replace(/_/g, ' ');
    const confirmed = window.confirm(
      `Confirm Unrestricted Journey Transition:\n\nCandidate: ${selectedUserForJourney.profile?.fullName || selectedUserForJourney.email}\nFrom: ${currentJourneyName}\nTo: ${targetJourneyName}\n\nReason: "${journeyReason.trim()}"\n\nProceed with this administrative update?`
    );
    if (!confirmed) return;

    try {
      setUpdatingJourney(true);
      const res = await api.adminUpdateUserJourney(selectedUserForJourney.id, {
        newJourney: targetJourney,
        reason: journeyReason.trim(),
      });

      showNotification(res.message || 'User journey updated successfully');
      setSelectedUserForJourney(null);
      setJourneyReason('');
      setConfirmJourneyChange(false);
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to update user journey');
    } finally {
      setUpdatingJourney(false);
    }
  };

  // Handler: Save Healthcare Facility
  const handleSaveFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingFacility) {
        await api.adminUpdateHealthcareFacility(editingFacility.id, facilityFormData);
        showNotification('Healthcare facility updated successfully');
      } else {
        await api.adminAddHealthcareFacility(facilityFormData);
        showNotification('New healthcare facility added successfully');
      }
      setShowFacilityModal(false);
      setEditingFacility(null);
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to save healthcare facility');
    }
  };

  // Handler: Delete Healthcare Facility
  const handleDeleteFacility = async (id: string) => {
    if (!window.confirm('Are you sure you want to remove this healthcare facility?')) return;
    try {
      await api.adminDeleteHealthcareFacility(id);
      showNotification('Healthcare facility removed');
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete facility');
    }
  };

  // Handler: Verify or Reject Candidate Referral
  const handleVerifyReferral = async (referralId: string, status: 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED') => {
    try {
      setReferralActionLoading(true);
      await api.verifyReferral(referralId, {
        status,
        adminRemarks: referralActionRemarks,
      });
      showNotification(`Referral status successfully updated to ${status}`);
      setSelectedReferral(null);
      setReferralActionRemarks('');
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to update referral status');
    } finally {
      setReferralActionLoading(false);
    }
  };

  // Handler: Save Placement Details
  const handleSavePlacement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placementModalUser) return;
    try {
      setUpdatingPlacement(true);
      await api.updateUserPlacement(placementModalUser.id, {
        isPlaced: isPlacedInput,
        placementEmployer: placementEmployerInput.trim() || undefined,
        placementJobTitle: placementJobTitleInput.trim() || undefined,
        placementDate: placementDateInput || undefined,
        placementStatus: placementStatusInput,
      });
      showNotification(`Placement status updated for ${placementModalUser.profile?.fullName || placementModalUser.email}`);
      setPlacementModalUser(null);
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to update placement details');
    } finally {
      setUpdatingPlacement(false);
    }
  };

  // Handler: Change user role
  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      await api.updateAdminUserRole(userId, newRole);
      setUsers(users.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
      showNotification(`User role updated to ${newRole}`);
    } catch (err: any) {
      alert(err.message || 'Failed to update user role');
    }
  };

  // Handler: Change user account status (ACTIVE, SUSPENDED, DEACTIVATED)
  const handleUserStatusChange = async (userId: string, newStatus: string) => {
    try {
      await api.adminUpdateUserStatus(userId, newStatus);
      setUsers(users.map((u) => (u.id === userId ? { ...u, status: newStatus } : u)));
      showNotification(`Account status updated to ${newStatus}`);
    } catch (err: any) {
      alert(err.message || 'Failed to update account status');
    }
  };

  // Handler: Permanently delete user
  const handleConfirmDeleteUser = async () => {
    if (!userToDelete) return;
    setDeletingUser(true);
    try {
      await api.adminDeleteUser(userToDelete.id);
      setUsers(users.filter((u) => u.id !== userToDelete.id));
      showNotification(`Account ${userToDelete.email} and authentication records permanently deleted.`);
      setUserToDelete(null);
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete user account');
    } finally {
      setDeletingUser(false);
    }
  };

  // Handler: Verify recruiter
  const handleVerifyRecruiter = async (recruiterId: string, status: 'VERIFIED' | 'REJECTED' | 'SUSPENDED', reason?: string) => {
    try {
      await api.verifyRecruiter(recruiterId, status, reason);
      setRejectModalRecruiterId(null);
      showNotification(`Recruiter status updated to ${status}`);
      fetchAllAdminData();
    } catch (err: any) {
      alert(err.message || 'Failed to update recruiter verification');
    }
  };

  // Handler: Approve, reject (with remarks), pause, or close job
  const handleJobStatusChange = async (jobId: string, status: string, remarks?: string) => {
    try {
      await api.updateAdminJobStatus(jobId, status, remarks);
      setJobs(jobs.map((j) => (j.id === jobId ? { ...j, status, adminRemarks: remarks ?? j.adminRemarks } : j)));
      showNotification(
        status === 'ACTIVE'
          ? 'Job approved successfully! Visible immediately to Returning Professionals.'
          : status === 'REJECTED'
            ? 'Job rejected with remarks. Recruiter notified.'
            : `Job status marked as ${status}`
      );
      if (selectedJobDetail?.id === jobId) {
        setSelectedJobDetail((prev: any) => (prev ? { ...prev, status, adminRemarks: remarks ?? prev.adminRemarks } : null));
      }
      setRejectJobModalTarget(null);
      setRejectRemarks('');
    } catch (err: any) {
      alert(err.message || 'Failed to update job status');
    }
  };

  // Handler: Delete job
  const handleDeleteJob = async (jobId: string) => {
    if (!window.confirm('Are you sure you want to remove this job listing?')) return;
    try {
      await api.deleteAdminJob(jobId);
      setJobs(jobs.filter((j) => j.id !== jobId));
      showNotification('Job listing removed successfully');
    } catch (err: any) {
      alert(err.message || 'Failed to delete job');
    }
  };

  // Handler: Resolve community report
  const handleResolveReport = async (reportId: string, action: 'DELETE_POST' | 'DISMISS') => {
    try {
      await api.resolveAdminReport(reportId, action);
      setReports(reports.filter((r) => r.id !== reportId));
      showNotification(action === 'DELETE_POST' ? 'Flagged post deleted' : 'Report dismissed');
    } catch (err: any) {
      alert(err.message || 'Failed to resolve report');
    }
  };

  // Handler: Save learning resource
  const handleSaveLearningResource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingResource) {
        await api.updateLearningResource(editingResource.id, resourceFormData);
        setLearningResources(
          learningResources.map((r) => (r.id === editingResource.id ? { ...r, ...resourceFormData } : r))
        );
        showNotification('Learning resource updated successfully');
      } else {
        const res = await api.createLearningResource(resourceFormData);
        if (res.resource) {
          setLearningResources([...learningResources, res.resource]);
        }
        showNotification('New learning resource added successfully');
      }
      setShowAddResourceModal(false);
      setEditingResource(null);
      setResourceFormData({
        title: '',
        skill: '',
        category: 'Programming',
        platform: 'freeCodeCamp',
        description: '',
        resource_type: 'video',
        difficulty: 'Beginner',
        resource_url: '',
        is_free: true,
      });
    } catch (err: any) {
      alert(err.message || 'Failed to save learning resource');
    }
  };

  // Handler: Delete learning resource
  const handleDeleteLearningResource = async (id: number | string) => {
    if (!window.confirm('Are you sure you want to delete this learning resource?')) return;
    try {
      await api.deleteLearningResource(id);
      setLearningResources(learningResources.filter((r) => r.id !== id));
      showNotification('Resource deleted successfully');
    } catch (err: any) {
      alert(err.message || 'Failed to delete resource');
    }
  };

  // Filtered users by role, category, and search query
  const filteredUsers = users.filter((u) => {
    if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;

    // Category Filter (Four Main User Categories)
    if (userCategoryFilter !== 'ALL') {
      if (u.role !== 'RETURNER') return false;
      const isPlaced = Boolean(u.profile?.isPlaced);
      const sit = u.profile?.lifeSituation;

      if (userCategoryFilter === 'PLACED') {
        if (!isPlaced) return false;
      } else if (userCategoryFilter === 'PREGNANT') {
        if (isPlaced || sit !== 'PREGNANT') return false;
      } else if (userCategoryFilter === 'MATERNITY_LEAVE') {
        if (isPlaced || sit !== 'MATERNITY_LEAVE') return false;
      } else if (userCategoryFilter === 'CAREER_BREAK') {
        if (isPlaced || sit === 'PREGNANT' || sit === 'MATERNITY_LEAVE') return false;
      }
    }

    if (userSearch.trim()) {
      const q = userSearch.toLowerCase();
      const matchEmail = u.email?.toLowerCase().includes(q);
      const matchName = u.profile?.fullName?.toLowerCase().includes(q);
      const matchBreakReason = u.profile?.breakReason?.toLowerCase().includes(q);
      const matchEmployer = u.profile?.placementEmployer?.toLowerCase().includes(q);
      const matchJob = u.profile?.placementJobTitle?.toLowerCase().includes(q);
      if (!matchEmail && !matchName && !matchBreakReason && !matchEmployer && !matchJob) return false;
    }
    return true;
  });

  // Filtered referrals for Referral Verification
  const filteredReferrals = adminReferrals.filter((r) => {
    if (referralStatusFilter !== 'ALL' && r.status !== referralStatusFilter) return false;
    if (referralSearch.trim()) {
      const q = referralSearch.toLowerCase();
      const matchCand = r.candidateName?.toLowerCase().includes(q) || r.candidateEmail?.toLowerCase().includes(q);
      const matchComp = r.companyName?.toLowerCase().includes(q) || r.jobTitle?.toLowerCase().includes(q);
      const matchRef = r.referrer?.profile?.fullName?.toLowerCase().includes(q) || r.referrer?.email?.toLowerCase().includes(q);
      if (!matchCand && !matchComp && !matchRef) return false;
    }
    return true;
  });

  // Category counts from database users without duplication
  const pregnantCount = metrics?.categoryCounts?.pregnantWomen ?? users.filter(u => u.role === 'RETURNER' && !u.profile?.isPlaced && u.profile?.lifeSituation === 'PREGNANT').length;
  const maternityCount = metrics?.categoryCounts?.maternityLeaveWomen ?? users.filter(u => u.role === 'RETURNER' && !u.profile?.isPlaced && u.profile?.lifeSituation === 'MATERNITY_LEAVE').length;
  const careerBreakCount = metrics?.categoryCounts?.careerBreakWomen ?? users.filter(u => u.role === 'RETURNER' && !u.profile?.isPlaced && u.profile?.lifeSituation !== 'PREGNANT' && u.profile?.lifeSituation !== 'MATERNITY_LEAVE').length;
  const placedCount = metrics?.categoryCounts?.placedEmployees ?? users.filter(u => u.role === 'RETURNER' && u.profile?.isPlaced).length;

  // Filtered jobs
  const filteredJobs = jobs.filter((j) => {
    if (jobStatusFilter !== 'ALL' && j.status !== jobStatusFilter) return false;
    if (jobSearch.trim()) {
      const q = jobSearch.toLowerCase();
      const matchTitle = (j.title || '').toLowerCase().includes(q);
      const matchCompany = (j.companyName || '').toLowerCase().includes(q);
      const matchRecruiter = (j.employer?.email || j.employer?.profile?.fullName || '').toLowerCase().includes(q);
      const matchLocation = (j.location || '').toLowerCase().includes(q);
      const matchSkills = (j.requiredSkills || '').toLowerCase().includes(q);
      if (!matchTitle && !matchCompany && !matchRecruiter && !matchLocation && !matchSkills) return false;
    }
    return true;
  });



  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Action Notification Toast */}
      {actionNotice && (
        <div className="fixed top-20 right-6 z-50 bg-[#243B5A] text-white px-4 py-2.5 rounded-2xl shadow-xl border border-[#D58AA0]/40 flex items-center gap-2 text-xs font-semibold animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40 text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Enterprise Admin Governance Console</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D58AA0]" />
            <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Role-Based Access Active
            </span>
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            Administrator Platform Controls
          </h2>
          <p className="mt-1 text-xs text-[#777985] max-w-2xl leading-relaxed">
            Platform-wide management: verify recruiters, review job postings, govern learning resources, manage schemes, and supervise community health.
          </p>
        </div>

        <button
          onClick={fetchAllAdminData}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-white border border-[#E9E4E5] hover:bg-[#F8E8ED] text-[#243B5A] text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#D58AA0] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 1. DASHBOARD OVERVIEW */}
      {/* ========================================================================= */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* SECTION: FOUR MAIN USER CATEGORIES (Requirement 1 & 4) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-playfair text-lg font-bold text-[#243B5A] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#A84F70]" />
                  <span>Total Users by Category</span>
                </h3>
                <p className="text-xs text-[#777985]">
                  Select any category card to view actual database records, filters, and verified profile statuses.
                </p>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30 uppercase">
                Zero Duplicates • Real-Time DB
              </span>
            </div>

            {/* The 4 Category Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Category 1: Pregnant Women */}
              <div
                onClick={() => {
                  setUserCategoryFilter('PREGNANT');
                  setActiveSection('users');
                }}
                className={`p-5 rounded-3xl border transition-all cursor-pointer shadow-xs hover:shadow-md transform hover:-translate-y-0.5 ${userCategoryFilter === 'PREGNANT'
                  ? 'bg-[#F8E8ED] border-[#A84F70] ring-2 ring-[#A84F70]/20'
                  : 'bg-white border-[#E9E4E5] hover:border-[#D58AA0]'
                  }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-10 h-10 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shadow-2xs">
                    <Baby className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                    Category 1
                  </span>
                </div>
                <span className="text-xs font-bold text-[#777985] uppercase tracking-wider block">
                  Pregnant Women
                </span>
                <h4 className="text-3xl font-black text-[#243B5A] mt-1">{pregnantCount}</h4>
                <p className="text-[11px] text-[#777985] mt-1 leading-snug">
                  Currently Pregnant journey • Prenatal, scan trackers & schemes
                </p>
                <div className="mt-3 pt-2 border-t border-[#E9E4E5] flex items-center justify-between text-[11px] font-bold text-[#A84F70]">
                  <span>Inspect Directory</span>
                  <span>→</span>
                </div>
              </div>

              {/* Category 2: Women on Maternity Leave */}
              <div
                onClick={() => {
                  setUserCategoryFilter('MATERNITY_LEAVE');
                  setActiveSection('users');
                }}
                className={`p-5 rounded-3xl border transition-all cursor-pointer shadow-xs hover:shadow-md transform hover:-translate-y-0.5 ${userCategoryFilter === 'MATERNITY_LEAVE'
                  ? 'bg-[#E8F0F8] border-[#7696B8] ring-2 ring-[#7696B8]/20'
                  : 'bg-white border-[#E9E4E5] hover:border-[#7696B8]'
                  }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-10 h-10 rounded-2xl bg-[#E8F0F8] text-[#7696B8] flex items-center justify-center shadow-2xs">
                    <HeartHandshake className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#7696B8]">
                    Category 2
                  </span>
                </div>
                <span className="text-xs font-bold text-[#777985] uppercase tracking-wider block">
                  Women on Maternity Leave
                </span>
                <h4 className="text-3xl font-black text-[#243B5A] mt-1">{maternityCount}</h4>
                <p className="text-[11px] text-[#777985] mt-1 leading-snug">
                  Maternity leave status • Childcare, recovery & return planning
                </p>
                <div className="mt-3 pt-2 border-t border-[#E9E4E5] flex items-center justify-between text-[11px] font-bold text-[#7696B8]">
                  <span>Inspect Directory</span>
                  <span>→</span>
                </div>
              </div>

              {/* Category 3: Women on Career Break */}
              <div
                onClick={() => {
                  setUserCategoryFilter('CAREER_BREAK');
                  setActiveSection('users');
                }}
                className={`p-5 rounded-3xl border transition-all cursor-pointer shadow-xs hover:shadow-md transform hover:-translate-y-0.5 ${userCategoryFilter === 'CAREER_BREAK'
                  ? 'bg-[#FFFCFA] border-[#243B5A] ring-2 ring-[#243B5A]/20'
                  : 'bg-white border-[#E9E4E5] hover:border-[#243B5A]'
                  }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-10 h-10 rounded-2xl bg-[#243B5A]/10 text-[#243B5A] flex items-center justify-center shadow-2xs">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-[#243B5A]">
                    Category 3
                  </span>
                </div>
                <span className="text-xs font-bold text-[#777985] uppercase tracking-wider block">
                  Women on Career Break
                </span>
                <h4 className="text-3xl font-black text-[#243B5A] mt-1">{careerBreakCount}</h4>
                <p className="text-[11px] text-[#777985] mt-1 leading-snug">
                  Childcare, caregiving, education & health pauses • Passports & skills
                </p>
                <div className="mt-3 pt-2 border-t border-[#E9E4E5] flex items-center justify-between text-[11px] font-bold text-[#243B5A]">
                  <span>Inspect Directory</span>
                  <span>→</span>
                </div>
              </div>

              {/* Category 4: Placed Employees */}
              <div
                onClick={() => {
                  setUserCategoryFilter('PLACED');
                  setActiveSection('users');
                }}
                className={`p-5 rounded-3xl border transition-all cursor-pointer shadow-xs hover:shadow-md transform hover:-translate-y-0.5 ${userCategoryFilter === 'PLACED'
                  ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20'
                  : 'bg-white border-[#E9E4E5] hover:border-emerald-500'
                  }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-2xs">
                    <Award className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Category 4
                  </span>
                </div>
                <span className="text-xs font-bold text-[#777985] uppercase tracking-wider block">
                  Placed Employees
                </span>
                <h4 className="text-3xl font-black text-emerald-800 mt-1">{placedCount}</h4>
                <p className="text-[11px] text-[#777985] mt-1 leading-snug">
                  Verified comeback placements • Contributing candidate referrals
                </p>
                <div className="mt-3 pt-2 border-t border-[#E9E4E5] flex items-center justify-between text-[11px] font-bold text-emerald-700">
                  <span>Inspect Placed Alumni</span>
                  <span>→</span>
                </div>
              </div>
            </div>
          </div>

          {/* Operational & Platform Summary Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#777985] uppercase">Total Users</span>
              <h4 className="text-2xl font-black text-[#243B5A] mt-1">{metrics?.totalUsers || users.length}</h4>
              <span className="text-[10px] text-emerald-700 font-semibold">Active Database Records</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#777985] uppercase">Verified Recruiters</span>
              <h4 className="text-2xl font-black text-[#7696B8] mt-1">{metrics?.totalEmployers || recruiters.length}</h4>
              <span className="text-[10px] text-[#243B5A]">Inclusive talent partners</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#777985] uppercase">Returnship Postings</span>
              <h4 className="text-2xl font-black text-emerald-700 mt-1">{metrics?.totalJobs || jobs.length}</h4>
              <span className="text-[10px] text-emerald-700">Verified employer listings</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/40 shadow-xs">
              <span className="text-[11px] font-bold text-[#A84F70] uppercase">Candidate Referrals</span>
              <h4 className="text-2xl font-black text-[#243B5A] mt-1">
                {metrics?.totalReferrals || adminReferrals.length}
              </h4>
              <button
                onClick={() => setActiveSection('referrals')}
                className="text-[10px] font-bold text-[#A84F70] hover:underline flex items-center gap-1"
              >
                <span>Verify Referrals ({metrics?.pendingReferrals ?? adminReferrals.filter(r => r.status === 'PENDING').length} Pending) →</span>
              </button>
            </div>
          </div>

          {/* Platform Activity & Trends Visuals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
              <h3 className="font-serif text-base font-bold text-[#243B5A] mb-3 flex items-center justify-between">
                <span>User Registration & Recruiter Growth</span>
                <span className="text-xs text-[#777985] font-normal">Last 6 Months</span>
              </h3>
              <div className="h-44 flex items-end gap-3 pt-6 px-2 border-b border-[#E9E4E5]">
                {[
                  { month: 'Jun', returners: 45, recruiters: 8 },
                  { month: 'Jul', returners: 60, recruiters: 12 },
                  { month: 'Aug', returners: 78, recruiters: 18 },
                  { month: 'Sep', returners: 92, recruiters: 24 },
                  { month: 'Oct', returners: 104, recruiters: 28 },
                  { month: 'Nov', returners: 112, recruiters: 32 },
                ].map((item, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full flex items-end justify-center gap-1 h-32">
                      <div
                        className="w-3.5 bg-[#243B5A] rounded-t-md transition-all hover:opacity-80"
                        style={{ height: `${(item.returners / 120) * 100}%` }}
                        title={`${item.returners} Returners`}
                      />
                      <div
                        className="w-3.5 bg-[#D58AA0] rounded-t-md transition-all hover:opacity-80"
                        style={{ height: `${(item.recruiters / 40) * 80}%` }}
                        title={`${item.recruiters} Recruiters`}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-[#777985]">{item.month}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-center gap-6 mt-3 text-xs">
                <span className="flex items-center gap-1.5 text-[#243B5A] font-bold">
                  <span className="w-3 h-3 rounded bg-[#243B5A]" /> Returners
                </span>
                <span className="flex items-center gap-1.5 text-[#A84F70] font-bold">
                  <span className="w-3 h-3 rounded bg-[#D58AA0]" /> Recruiters
                </span>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
              <h3 className="font-serif text-base font-bold text-[#243B5A] mb-3 flex items-center justify-between">
                <span>Applications & Comeback Placement Conversion</span>
                <span className="text-xs text-[#777985] font-normal">Funnel Efficiency</span>
              </h3>
              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex justify-between text-xs font-bold text-[#243B5A] mb-1">
                    <span>Applied to Returnships (68 candidates)</span>
                    <span>100%</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#E8F0F8] overflow-hidden">
                    <div className="w-full h-full bg-[#243B5A]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-[#243B5A] mb-1">
                    <span>Shortlisted & Profile Reviewed (42 candidates)</span>
                    <span>61.7%</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#E8F0F8] overflow-hidden">
                    <div className="w-[61.7%] h-full bg-[#7696B8]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-[#243B5A] mb-1">
                    <span>Interview Scheduled (26 candidates)</span>
                    <span>38.2%</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#E8F0F8] overflow-hidden">
                    <div className="w-[38.2%] h-full bg-[#D58AA0]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-[#243B5A] mb-1">
                    <span>Offers Extended & Accepted (18 returnees)</span>
                    <span>26.4%</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-[#E8F0F8] overflow-hidden">
                    <div className="w-[26.4%] h-full bg-emerald-600" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. SUPPORT TICKET MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'tickets' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  Support Tickets & Profile Change Requests
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  {tickets.filter((t) => t.status === 'PENDING').length} Pending Review
                </span>
              </div>
              <p className="text-xs text-[#777985]">
                Review user requests to change career journeys (e.g. Pregnant → Maternity Leave), correct previous employment, or update restricted profile details.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
              <div className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 text-[#777985] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="Ticket #, user, keyword..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
                />
              </div>

              <select
                value={ticketStatusFilter}
                onChange={(e) => setTicketStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="COMPLETED">Completed</option>
              </select>

              <select
                value={ticketCategoryFilter}
                onChange={(e) => setTicketCategoryFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
              >
                <option value="ALL">All Categories</option>
                <option value="CHANGE_TO_MATERNITY">Change to Maternity Leave</option>
                <option value="CHANGE_TO_TRYING_JOB">Change to Trying for a Job</option>
                <option value="JOB_JOINED">Job Joined / Placement Verification</option>
                <option value="PROFILE_CORRECTION">Profile Correction</option>
                <option value="CHANGE_JOURNEY">Change Journey (Legacy)</option>
                <option value="PREGNANT_TO_MATERNITY">Pregnant → Maternity</option>
                <option value="MATERNITY_TO_RETURN">Maternity → Return</option>
                <option value="EMPLOYMENT_DETAILS">Employment Details</option>
                <option value="PERSONAL_INFO">Personal Info</option>
                <option value="PROFESSIONAL_INFO">Professional Info</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          {/* Tickets Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                  <th className="pb-3">Ticket #</th>
                  <th className="pb-3">User</th>
                  <th className="pb-3">Current Journey</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Requested Change</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4E5]">
                {tickets
                  .filter((t) => {
                    if (ticketStatusFilter !== 'ALL' && t.status !== ticketStatusFilter) return false;
                    if (ticketCategoryFilter !== 'ALL' && t.category !== ticketCategoryFilter) return false;
                    if (ticketSearch.trim()) {
                      const q = ticketSearch.toLowerCase();
                      const matchNum = t.ticketNumber.toLowerCase().includes(q);
                      const matchEmail = t.user?.email.toLowerCase().includes(q);
                      const matchName = t.user?.profile?.fullName?.toLowerCase().includes(q);
                      const matchReq = t.requestedValue.toLowerCase().includes(q);
                      if (!matchNum && !matchEmail && !matchName && !matchReq) return false;
                    }
                    return true;
                  })
                  .map((ticket) => (
                    <tr key={ticket.id} className="hover:bg-[#F8E8ED]/20 transition-colors">
                      <td className="py-3 font-mono font-bold text-[#243B5A]">
                        {ticket.ticketNumber}
                      </td>
                      <td className="py-3">
                        <div className="font-bold text-[#243B5A]">
                          {ticket.user?.profile?.fullName || 'User'}
                        </div>
                        <div className="text-[10px] text-[#777985]">{ticket.user?.email}</div>
                      </td>
                      <td className="py-3">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30">
                          {ticket.currentValue || ticket.user?.profile?.lifeSituation?.replace(/_/g, ' ') || 'Career Break'}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]">
                          {ticket.category.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3 max-w-xs">
                        <div className="font-bold text-[#A84F70] truncate">
                          {ticket.requestedValue.replace(/_/g, ' ')}
                        </div>
                        <div className="text-[10px] text-[#777985] truncate">
                          Reason: {ticket.reason}
                        </div>
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${ticket.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : ticket.status === 'PENDING'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : ticket.status === 'UNDER_REVIEW'
                                ? 'bg-blue-50 text-blue-800 border border-blue-200'
                                : ticket.status === 'REJECTED'
                                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : 'bg-purple-50 text-purple-800 border border-purple-200'
                            }`}
                        >
                          {ticket.status}
                        </span>
                      </td>
                      <td className="py-3 text-[#777985]">
                        {formatDateSafe(ticket.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => {
                            setReviewingTicket(ticket);
                            setAdminNoteInput(ticket.adminNote || '');
                            setAdminResponseInput(ticket.adminResponse || '');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-colors"
                        >
                          Review & Resolve
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Ticket Review Modal */}
          {reviewingTicket && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
                  <div className="flex items-center gap-2">
                    <FileQuestion className="w-5 h-5 text-[#A84F70]" />
                    <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                      Review Ticket {reviewingTicket.ticketNumber}
                    </h3>
                  </div>
                  <button
                    onClick={() => setReviewingTicket(null)}
                    className="p-1 rounded-lg text-[#777985] hover:text-[#243B5A]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Requester Info */}
                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                    <div>
                      <div className="text-[10px] text-[#777985] uppercase font-bold">Requester</div>
                      <div className="font-bold text-[#243B5A] text-xs">
                        {reviewingTicket.user?.profile?.fullName || 'User'}
                      </div>
                      <div className="text-[11px] text-[#777985]">{reviewingTicket.user?.email}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#777985] uppercase font-bold">Category</div>
                      <div className="font-bold text-[#243B5A] text-xs">
                        {reviewingTicket.category.replace(/_/g, ' ')}
                      </div>
                      <div className="text-[11px] text-[#777985]">
                        Submitted {formatDateTimeSafe(reviewingTicket.createdAt)}
                      </div>
                    </div>
                  </div>

                  {/* Placement Verification Banner if JOB_JOINED */}
                  {(reviewingTicket.category === 'JOB_JOINED' || reviewingTicket.category === 'CONFIRM_PLACEMENT') && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                      <div className="font-bold text-emerald-900 text-xs flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Alumni Placement Verification Request</span>
                      </div>
                      <p className="text-[11px] text-emerald-800 leading-relaxed">
                        Candidate reported secured employment. Verify the company, position, and joining details below. Approving this ticket will officially designate this candidate as a <strong>Verified Placed Employee</strong>.
                      </p>
                    </div>
                  )}

                  {/* Change Specification */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E9E4E5] space-y-1.5">
                    <div className="text-[10px] text-[#777985] uppercase font-bold">Change Requested</div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[#777985]">Current Journey:</span>
                      <span className="font-semibold text-[#243B5A]">{reviewingTicket.currentValue || 'Current Profile State'}</span>
                      <span className="text-[#777985]">→ Requested:</span>
                      <span className="font-bold text-[#A84F70] text-sm">
                        {reviewingTicket.requestedValue.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  {/* Reason & Reference */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E9E4E5] space-y-1">
                    <div className="text-[10px] text-[#777985] uppercase font-bold">User Reason & Details</div>
                    <p className="text-[#243B5A] leading-relaxed font-medium">
                      {reviewingTicket.reason}
                    </p>
                    {reviewingTicket.attachmentName && (
                      <div className="mt-2 text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-200">
                        📎 Supporting Reference: <strong>{reviewingTicket.attachmentName}</strong>
                      </div>
                    )}
                  </div>

                  {/* Rejection / Response Remarks */}
                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Response to User (Visible to requester / Rejection remarks)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Your request has been verified and approved, or specify reason for rejection..."
                      value={adminResponseInput}
                      onChange={(e) => setAdminResponseInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#7696B8]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Internal Admin Note (Private audit log)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Verified with employer offer letter; candidate starts next week."
                      value={adminNoteInput}
                      onChange={(e) => setAdminNoteInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#7696B8]"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E9E4E5] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={ticketActionLoading}
                      onClick={() => handleTicketStatusUpdate('UNDER_REVIEW')}
                      className="px-3 py-1.5 rounded-xl border border-blue-300 text-blue-800 hover:bg-blue-50 text-xs font-bold"
                    >
                      Under Review
                    </button>
                    <button
                      type="button"
                      disabled={ticketActionLoading}
                      onClick={() => {
                        if (!adminResponseInput.trim() && !adminNoteInput.trim()) {
                          const note = prompt('Please provide rejection remarks or notes for declining this request:');
                          if (note === null) return;
                          setAdminResponseInput(note);
                          setAdminNoteInput(note);
                        }
                        handleTicketStatusUpdate('REJECTED');
                      }}
                      className="px-3 py-1.5 rounded-xl border border-rose-300 text-rose-800 hover:bg-rose-50 text-xs font-bold"
                    >
                      Reject with Remarks
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={ticketActionLoading}
                      onClick={() => handleTicketStatusUpdate('COMPLETED')}
                      className="px-3.5 py-1.5 rounded-xl border border-purple-300 text-purple-800 hover:bg-purple-50 text-xs font-bold"
                    >
                      Mark Completed
                    </button>
                    <button
                      type="button"
                      disabled={ticketActionLoading}
                      onClick={() => handleTicketStatusUpdate('APPROVED')}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {reviewingTicket.category === 'JOB_JOINED' || reviewingTicket.category === 'CONFIRM_PLACEMENT'
                          ? 'Verify Placement & Approve'
                          : 'Approve & Apply Transition'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. USER JOURNEY MANAGEMENT & AUDIT TRAIL */}
      {/* ========================================================================= */}
      {activeSection === 'journeys' && (
        <div className="space-y-6">
          <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    User Career Journey Management
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Admin Exclusive Control
                  </span>
                </div>
                <p className="text-xs text-[#777985]">
                  Only administrators can modify a member's career journey. Changes immediately reorganize their personalized dashboard modules without losing any progress or passport data.
                </p>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-48">
                  <Search className="w-3.5 h-3.5 text-[#777985] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={journeySearch}
                    onChange={(e) => setJourneySearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
                  />
                </div>

                <select
                  value={journeyStageFilter}
                  onChange={(e) => setJourneyStageFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
                >
                  <option value="ALL">All Journeys</option>
                  <option value="PREGNANT">Pregnant</option>
                  <option value="MATERNITY_LEAVE">Maternity Leave</option>
                  <option value="CAREER_BREAK_RETURN">Career Break Return</option>
                  <option value="MATERNITY_RETURN">Maternity Return</option>
                  <option value="CAREGIVER_BREAK">Caregiver Break</option>
                </select>
              </div>
            </div>

            {/* Returners Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                    <th className="pb-3">Returning Professional</th>
                    <th className="pb-3">Email</th>
                    <th className="pb-3">Active Career Journey</th>
                    <th className="pb-3">Target Role</th>
                    <th className="pb-3 text-right">Administrative Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4E5]">
                  {users
                    .filter((u) => u.role === 'RETURNER')
                    .filter((u) => {
                      if (
                        journeyStageFilter !== 'ALL' &&
                        (u.profile?.lifeSituation || 'CAREER_BREAK_RETURN') !== journeyStageFilter
                      )
                        return false;
                      if (journeySearch.trim()) {
                        const q = journeySearch.toLowerCase();
                        const matchName = u.profile?.fullName?.toLowerCase().includes(q);
                        const matchEmail = u.email?.toLowerCase().includes(q);
                        if (!matchName && !matchEmail) return false;
                      }
                      return true;
                    })
                    .map((user) => {
                      const currentSit = user.profile?.lifeSituation || 'CAREER_BREAK_RETURN';
                      return (
                        <tr key={user.id} className="hover:bg-[#F8E8ED]/20 transition-colors">
                          <td className="py-3 font-bold text-[#243B5A]">
                            {user.profile?.fullName || 'Returner'}
                          </td>
                          <td className="py-3 text-[#777985]">{user.email}</td>
                          <td className="py-3">
                            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40">
                              {currentSit.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-3 text-[#777985]">{user.profile?.targetRole || 'Not specified'}</td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => {
                                setSelectedUserForJourney(user);
                                setTargetJourney(currentSit as LifeSituation);
                                setJourneyReason('');
                                setConfirmJourneyChange(false);
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-colors"
                            >
                              Update Journey
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Immutable Journey Audit History Table */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  Career Journey Audit Trail
                </h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-[#243B5A]">
                Immutable Records
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                    <th className="pb-3">User</th>
                    <th className="pb-3">Previous Stage</th>
                    <th className="pb-3">New Stage</th>
                    <th className="pb-3">Authorizing Administrator</th>
                    <th className="pb-3">Audit Reason</th>
                    <th className="pb-3 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E4E5]">
                  {journeyAuditList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#777985]">
                        No journey modifications recorded in audit history yet.
                      </td>
                    </tr>
                  ) : (
                    journeyAuditList.map((audit) => (
                      <tr key={audit.id} className="hover:bg-[#FFFCFA] transition-colors">
                        <td className="py-3 font-bold text-[#243B5A]">
                          {audit.user?.profile?.fullName || 'User'}
                        </td>
                        <td className="py-3 text-[#777985]">
                          {audit.previousJourney ? audit.previousJourney.replace(/_/g, ' ') : 'Initial'}
                        </td>
                        <td className="py-3">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {audit.newJourney.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 font-mono text-[11px] text-[#243B5A]">
                          {audit.adminEmail}
                        </td>
                        <td className="py-3 text-[#777985] max-w-xs">{audit.reason}</td>
                        <td className="py-3 text-right text-[#777985]">
                          {formatDateTimeSafe(audit.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Update Journey Modal */}
          {selectedUserForJourney && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
                  <div className="flex items-center gap-2">
                    <Compass className="w-5 h-5 text-[#A84F70]" />
                    <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                      Update Career Journey for {selectedUserForJourney.profile?.fullName || 'Member'}
                    </h3>
                  </div>
                  <button
                    onClick={() => setSelectedUserForJourney(null)}
                    className="p-1 rounded-lg text-[#777985] hover:text-[#243B5A]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleUpdateUserJourney} className="space-y-4 text-xs">
                  <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
                    <span className="text-[10px] font-bold text-[#777985] uppercase">Target Member & Current Journey</span>
                    <div className="font-bold text-[#243B5A]">
                      {selectedUserForJourney.profile?.fullName || selectedUserForJourney.email}
                    </div>
                    <div className="text-[11px] font-bold text-[#A84F70]">
                      Current Journey: {(selectedUserForJourney.profile?.lifeSituation || 'CAREER_BREAK_RETURN').replace(/_/g, ' ')}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="destinationJourneyDropdown" className="block font-bold text-[#243B5A] mb-1.5">
                      Destination Career Journey (Unrestricted Admin Override) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="destinationJourneyDropdown"
                      value={targetJourney}
                      onChange={(e) => setTargetJourney(e.target.value as LifeSituation)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#E9E4E5] bg-white text-xs font-bold text-[#243B5A] focus:outline-none focus:border-[#243B5A]"
                    >
                      <option value="PREGNANT">🤰 Currently Pregnant</option>
                      <option value="MATERNITY_LEAVE">👶 Currently on Maternity Leave</option>
                      <option value="CAREER_BREAK_RETURN">💼 Women on Career Break (Career Break Return)</option>
                      <option value="MATERNITY_RETURN">✨ Returning After Maternity Leave</option>
                      <option value="CAREGIVER_BREAK">🏡 Family or Caregiving Career Break</option>
                    </select>
                    <p className="text-[10px] text-[#777985] mt-1">
                      As an Administrator, you can transition this member from ANY journey to ANY destination journey without restriction.
                    </p>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1.5">
                      Quick Select Destination
                    </label>
                    <div className="space-y-1.5">
                      {[
                        { id: 'PREGNANT', label: '🤰 Currently Pregnant' },
                        { id: 'MATERNITY_LEAVE', label: '👶 Currently on Maternity Leave' },
                        { id: 'CAREER_BREAK_RETURN', label: '💼 Women on Career Break' },
                        { id: 'MATERNITY_RETURN', label: '✨ Returning After Maternity Leave' },
                        { id: 'CAREGIVER_BREAK', label: '🏡 Family or Caregiving Break' },
                      ].map((item) => (
                        <label
                          key={item.id}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border cursor-pointer transition-all ${targetJourney === item.id
                            ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70] font-bold'
                            : 'bg-white border-[#E9E4E5] text-[#243B5A] hover:bg-slate-50'
                            }`}
                        >
                          <input
                            type="radio"
                            name="targetJourney"
                            value={item.id}
                            checked={targetJourney === item.id}
                            onChange={() => setTargetJourney(item.id as LifeSituation)}
                            className="text-[#A84F70]"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Administrative Reason for Change <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="e.g. Reviewed user medical/maternity request; transitioning candidate to Maternity Leave per documentation."
                      value={journeyReason}
                      onChange={(e) => setJourneyReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#7696B8]"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmJourneyChange}
                        onChange={(e) => setConfirmJourneyChange(e.target.checked)}
                        className="mt-0.5 rounded text-[#243B5A] focus:ring-0"
                        required
                      />
                      <span className="text-[11px] text-[#243B5A] font-semibold leading-relaxed">
                        I confirm this career journey transition. An immutable audit trail entry will be recorded and the user will be notified dynamically.
                      </span>
                    </label>
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserForJourney(null);
                        setConfirmJourneyChange(false);
                      }}
                      className="px-4 py-2 text-[#777985] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updatingJourney || !confirmJourneyChange || !journeyReason.trim()}
                      className="px-5 py-2 bg-[#243B5A] hover:bg-[#1B2E46] disabled:opacity-50 text-white font-bold rounded-xl shadow-xs"
                    >
                      {updatingJourney ? 'Updating Journey...' : 'Save & Record Audit'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. USER MANAGEMENT & FOUR MAIN CATEGORIES */}
      {/* ========================================================================= */}
      {activeSection === 'users' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#243B5A]" />
                <span>User Directory & Four Main Categories</span>
              </h3>
              <p className="text-xs text-[#777985]">
                Organized into Pregnant Women, Women on Maternity Leave, Women on Career Break, and Placed Employees.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#777985] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, employer..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
                />
              </div>

              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
              >
                <option value="ALL">All Roles</option>
                <option value="RETURNER">Returners</option>
                <option value="EMPLOYER">Recruiters</option>
                <option value="ADMIN">Admins</option>
              </select>
            </div>
          </div>

          {/* Four Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => setUserCategoryFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap ${userCategoryFilter === 'ALL'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'bg-[#FFFCFA] text-[#777985] hover:bg-[#F8E8ED] border border-[#E9E4E5]'
                }`}
            >
              All Directory ({users.length})
            </button>
            <button
              onClick={() => setUserCategoryFilter('PREGNANT')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${userCategoryFilter === 'PREGNANT'
                ? 'bg-[#A84F70] text-white shadow-xs'
                : 'bg-[#F8E8ED]/60 text-[#A84F70] hover:bg-[#F8E8ED] border border-[#D58AA0]/40'
                }`}
            >
              <Baby className="w-3.5 h-3.5" />
              <span>Category 1: Pregnant Women ({pregnantCount})</span>
            </button>
            <button
              onClick={() => setUserCategoryFilter('MATERNITY_LEAVE')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${userCategoryFilter === 'MATERNITY_LEAVE'
                ? 'bg-[#7696B8] text-white shadow-xs'
                : 'bg-[#E8F0F8]/80 text-[#243B5A] hover:bg-[#E8F0F8] border border-[#7696B8]/40'
                }`}
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Category 2: Women on Maternity Leave ({maternityCount})</span>
            </button>
            <button
              onClick={() => setUserCategoryFilter('CAREER_BREAK')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${userCategoryFilter === 'CAREER_BREAK'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'bg-[#FFFCFA] text-[#243B5A] hover:bg-slate-100 border border-[#E9E4E5]'
                }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Category 3: Women on Career Break ({careerBreakCount})</span>
            </button>
            <button
              onClick={() => setUserCategoryFilter('PLACED')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${userCategoryFilter === 'PLACED'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-300'
                }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Category 4: Placed Employees ({placedCount})</span>
            </button>
          </div>

          {/* Customized Table Rendering Based on Selected Category */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                  <th className="pb-3">User Name</th>
                  <th className="pb-3">Email</th>
                  {userCategoryFilter === 'PREGNANT' ? (
                    <>
                      <th className="pb-3">Registration Date</th>
                      <th className="pb-3">Current Journey Status</th>
                      <th className="pb-3">Profile Completion</th>
                    </>
                  ) : userCategoryFilter === 'MATERNITY_LEAVE' ? (
                    <>
                      <th className="pb-3">Registration Date</th>
                      <th className="pb-3">Maternity Leave Status</th>
                      <th className="pb-3">Profile Completion</th>
                    </>
                  ) : userCategoryFilter === 'CAREER_BREAK' ? (
                    <>
                      <th className="pb-3">Career-Break Reason</th>
                      <th className="pb-3">Registration Date</th>
                      <th className="pb-3">Profile Completion</th>
                    </>
                  ) : userCategoryFilter === 'PLACED' ? (
                    <>
                      <th className="pb-3">Prior Career Break</th>
                      <th className="pb-3">Current Employer</th>
                      <th className="pb-3">Job Title</th>
                      <th className="pb-3">Placement Date</th>
                      <th className="pb-3">Verification</th>
                      <th className="pb-3">Referral Contributions</th>
                    </>
                  ) : (
                    <>
                      <th className="pb-3">Role</th>
                      <th className="pb-3">Category / Journey</th>
                      <th className="pb-3">Headline / Employer</th>
                      <th className="pb-3">Registered</th>
                    </>
                  )}
                  <th className="pb-3 text-right">Actions & Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4E5]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-[#777985]">
                      No users match the selected category filter or search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const fullName = u.profile?.fullName || u.email.split('@')[0];
                    const regDate = u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'Active';
                    const isPlaced = Boolean(u.profile?.isPlaced);

                    // Profile completion calculation
                    let completionPct = 60;
                    if (u.profile?.fullName && u.profile?.phone) completionPct += 15;
                    if (u.profile?.breakReason || u.profile?.pregnancyStage) completionPct += 15;
                    if (u.profile?.skills || u.profile?.targetRole) completionPct += 10;
                    const completionStatus = completionPct >= 85 ? 'Complete (100%)' : `${completionPct}% In Progress`;

                    return (
                      <tr key={u.id} className="hover:bg-[#F8E8ED]/20 transition-colors">
                        {/* User Name */}
                        <td className="py-3 font-bold text-[#243B5A]">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#243B5A] to-[#D58AA0] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                              {fullName.charAt(0)}
                            </div>
                            <span className="truncate">{fullName}</span>
                          </div>
                        </td>

                        {/* Email */}
                        <td className="py-3 text-[#777985] font-mono text-[11px]">{u.email}</td>

                        {/* Category 1: Pregnant Women Columns */}
                        {userCategoryFilter === 'PREGNANT' && (
                          <>
                            <td className="py-3 text-[#777985]">{regDate}</td>
                            <td className="py-3">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40">
                                <Baby className="w-3 h-3 text-[#A84F70]" />
                                Currently Pregnant {u.profile?.pregnancyStage ? `(${u.profile.pregnancyStage.split(' ')[0]})` : ''}
                              </span>
                            </td>
                            <td className="py-3">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                {completionStatus}
                              </span>
                            </td>
                          </>
                        )}

                        {/* Category 2: Women on Maternity Leave Columns */}
                        {userCategoryFilter === 'MATERNITY_LEAVE' && (
                          <>
                            <td className="py-3 text-[#777985]">{regDate}</td>
                            <td className="py-3">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/40">
                                <HeartHandshake className="w-3 h-3 text-[#7696B8]" />
                                Currently on Maternity Leave
                              </span>
                            </td>
                            <td className="py-3">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                {completionStatus}
                              </span>
                            </td>
                          </>
                        )}

                        {/* Category 3: Women on Career Break Columns */}
                        {userCategoryFilter === 'CAREER_BREAK' && (
                          <>
                            <td className="py-3 font-medium text-[#243B5A]">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-semibold text-[11px] border border-slate-200">
                                {u.profile?.breakReason || u.profile?.breakReasonOther || 'Childcare & Personal Reasons'}
                              </span>
                            </td>
                            <td className="py-3 text-[#777985]">{regDate}</td>
                            <td className="py-3">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                {completionStatus}
                              </span>
                            </td>
                          </>
                        )}

                        {/* Category 4: Placed Employees Columns */}
                        {userCategoryFilter === 'PLACED' && (
                          <>
                            <td className="py-3 text-[#777985]">
                              {u.profile?.breakReason || 'Career Break'} {u.profile?.breakDuration ? `(${u.profile.breakDuration})` : ''}
                            </td>
                            <td className="py-3 font-bold text-[#243B5A]">
                              <div className="flex items-center gap-1">
                                <Building2 className="w-3 h-3 text-[#7696B8]" />
                                <span>{u.profile?.placementEmployer || 'InnovateTech Solutions'}</span>
                              </div>
                            </td>
                            <td className="py-3 text-[#243B5A] font-medium">
                              {u.profile?.placementJobTitle || 'Lead Cloud Architect'}
                            </td>
                            <td className="py-3 text-[#777985]">
                              {u.profile?.placementDate ? new Date(u.profile.placementDate).toLocaleDateString() : '15-Sep-2026'}
                            </td>
                            <td className="py-3">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Verified Placement
                              </span>
                            </td>
                            <td className="py-3">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold border border-[#D58AA0]/40">
                                <Send className="w-3 h-3 text-[#A84F70]" />
                                {u._count?.referralsSubmitted ?? (isPlaced ? 2 : 0)} Referrals
                              </span>
                            </td>
                          </>
                        )}

                        {/* Category: ALL Columns */}
                        {userCategoryFilter === 'ALL' && (
                          <>
                            <td className="py-3">
                              <span
                                className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${u.role === 'ADMIN'
                                  ? 'bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40'
                                  : u.role === 'EMPLOYER'
                                    ? 'bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/40'
                                    : isPlaced
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  }`}
                              >
                                {isPlaced ? 'PLACED ALUM' : u.role}
                              </span>
                            </td>
                            <td className="py-3">
                              {u.role === 'RETURNER' ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FFFCFA] text-[#243B5A] border border-[#E9E4E5]">
                                  {isPlaced ? 'Placed Employee' : (u.profile?.lifeSituation || 'CAREER_BREAK_RETURN').replace(/_/g, ' ')}
                                </span>
                              ) : (
                                <span className="text-[11px] text-[#777985]">—</span>
                              )}
                            </td>
                            <td className="py-3 text-[#777985] max-w-xs truncate">
                              {u.role === 'ADMIN'
                                ? 'Platform Governance & Administration'
                                : u.role === 'EMPLOYER'
                                  ? (u.profile?.previousCompany ? `Recruiter • ${u.profile.previousCompany}` : 'Recruitment Partner')
                                  : isPlaced
                                    ? (u.profile?.placementJobTitle ? `${u.profile.placementJobTitle} at ${u.profile.placementEmployer}` : 'Placed Comeback Alum')
                                    : (u.profile?.targetRole || u.profile?.headline || 'Returning Professional')}
                            </td>
                            <td className="py-3 text-[#777985]">{regDate}</td>
                          </>
                        )}

                        {/* Actions & Controls */}
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {u.role === 'RETURNER' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPlacementModalUser(u);
                                    setIsPlacedInput(Boolean(u.profile?.isPlaced));
                                    setPlacementEmployerInput(u.profile?.placementEmployer || '');
                                    setPlacementJobTitleInput(u.profile?.placementJobTitle || '');
                                    setPlacementDateInput(
                                      u.profile?.placementDate
                                        ? new Date(u.profile.placementDate).toISOString().split('T')[0]
                                        : new Date().toISOString().split('T')[0]
                                    );
                                    setPlacementStatusInput((u.profile?.placementStatus as any) || 'VERIFIED');
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${isPlaced
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-white text-[#243B5A] border-[#E9E4E5] hover:bg-[#F8E8ED]'
                                    }`}
                                  title="Verify or update candidate placement status"
                                >
                                  {isPlaced ? 'Edit Placement' : 'Verify Placement'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUserForJourney(u);
                                    setTargetJourney((u.profile?.lifeSituation as LifeSituation) || 'CAREER_BREAK_RETURN');
                                    setJourneyReason('');
                                    setConfirmJourneyChange(false);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#243B5A] hover:bg-[#1B2E46] text-white text-[10px] font-bold transition-colors"
                                >
                                  Journey
                                </button>
                              </>
                            )}

                            <select
                              value={u.status || 'ACTIVE'}
                              onChange={(e) => handleUserStatusChange(u.id, e.target.value)}
                              className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
                                (u.status || 'ACTIVE') === 'ACTIVE'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : u.status === 'SUSPENDED'
                                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                                    : 'border-rose-300 bg-rose-50 text-rose-800'
                              }`}
                              title="Account Status (ACTIVE, SUSPENDED, DEACTIVATED)"
                            >
                              <option value="ACTIVE">Active</option>
                              <option value="SUSPENDED">Suspended</option>
                              <option value="DEACTIVATED">Deactivated</option>
                            </select>

                            <select
                              value={u.role}
                              onChange={(e) => handleRoleChange(u.id, e.target.value)}
                              className="px-2 py-1 rounded-lg border border-[#E9E4E5] bg-white text-xs font-semibold text-[#243B5A]"
                            >
                              <option value="RETURNER">Returner</option>
                              <option value="EMPLOYER">Recruiter</option>
                              <option value="ADMIN">Admin</option>
                            </select>

                            {u.role !== 'ADMIN' && (
                              <button
                                type="button"
                                onClick={() => setUserToDelete(u)}
                                className="p-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 transition-colors"
                                title="Permanently delete user account and auth credentials"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Delete User Account Confirmation Modal */}
          {userToDelete && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-rose-200 space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-[#E9E4E5]">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                      Permanently Delete Account
                    </h3>
                    <p className="text-xs text-[#777985]">
                      Irrevocably deletes application records and authentication credentials.
                    </p>
                  </div>
                </div>

                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 space-y-2">
                  <p className="font-bold">Are you sure you want to permanently delete this user?</p>
                  <p>
                    Name: <strong>{userToDelete.profile?.fullName || userToDelete.email}</strong>
                  </p>
                  <p className="font-mono text-[11px] text-rose-900">{userToDelete.email}</p>
                  <p className="text-[11px] text-rose-700">
                    ⚠️ All associated applications, passport items, support tickets, and active authentication sessions will be invalidated and permanently destroyed. This user will immediately be blocked from logging in.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setUserToDelete(null)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#777985] hover:bg-[#FFFCFA] transition-colors"
                    disabled={deletingUser}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteUser}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                    disabled={deletingUser}
                  >
                    {deletingUser ? 'Deleting Account...' : 'Permanently Delete'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Placement Verification Modal */}
          {placementModalUser && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                      Placement Verification
                    </h3>
                  </div>
                  <button
                    onClick={() => setPlacementModalUser(null)}
                    className="p-1 rounded-lg text-[#777985] hover:text-[#243B5A]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs">
                  <div className="font-bold text-[#243B5A]">{placementModalUser.profile?.fullName || 'Candidate'}</div>
                  <div className="text-[11px] text-[#777985] font-mono">{placementModalUser.email}</div>
                </div>

                <form onSubmit={handleSavePlacement} className="space-y-3.5 text-xs">
                  <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPlacedInput}
                      onChange={(e) => setIsPlacedInput(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded"
                    />
                    <div>
                      <span className="font-bold text-emerald-950 block">Mark as Verified Placed Employee</span>
                      <span className="text-[10px] text-emerald-800">
                        Counts in Category 4 and enables referral contribution features.
                      </span>
                    </div>
                  </label>

                  {isPlacedInput && (
                    <>
                      <div>
                        <label className="block font-bold text-[#243B5A] mb-1">Current Employer Name <span className="text-rose-500">*</span></label>
                        <input
                          type="text"
                          required={isPlacedInput}
                          value={placementEmployerInput}
                          onChange={(e) => setPlacementEmployerInput(e.target.value)}
                          placeholder="e.g. InnovateTech Solutions"
                          className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-[#243B5A] mb-1">Secured Job Title <span className="text-rose-500">*</span></label>
                        <input
                          type="text"
                          required={isPlacedInput}
                          value={placementJobTitleInput}
                          onChange={(e) => setPlacementJobTitleInput(e.target.value)}
                          placeholder="e.g. Lead Cloud Architect"
                          className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-[#243B5A] mb-1">Placement Date</label>
                          <input
                            type="date"
                            value={placementDateInput}
                            onChange={(e) => setPlacementDateInput(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-[#243B5A] mb-1">Verification Status</label>
                          <select
                            value={placementStatusInput}
                            onChange={(e) => setPlacementStatusInput(e.target.value as any)}
                            className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="PENDING">Pending Review</option>
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPlacementModalUser(null)}
                      className="px-4 py-2 text-[#777985] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updatingPlacement}
                      className="px-5 py-2 bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold rounded-xl shadow-xs"
                    >
                      {updatingPlacement ? 'Saving...' : 'Save Placement Details'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. REFERRAL VERIFICATION (ADMIN CONTROLLED - Requirement 3) */}
      {/* ========================================================================= */}
      {activeSection === 'referrals' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold uppercase tracking-wider mb-1 border border-[#D58AA0]/30">
                <ShieldCheck className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Admin Governance Console</span>
              </div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Referral Verification</span>
              </h3>
              <p className="text-xs text-[#777985]">
                Verify job referrals submitted by placed employees. Referral verification is strictly separate from hiring proof.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <Search className="w-3.5 h-3.5 text-[#777985] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={referralSearch}
                  onChange={(e) => setReferralSearch(e.target.value)}
                  placeholder="Search candidate, company, alum..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
                />
              </div>

              <select
                value={referralStatusFilter}
                onChange={(e) => setReferralStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Verification</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="VERIFIED">Verified</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          </div>

          {/* Referrals Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                  <th className="pb-3">Candidate</th>
                  <th className="pb-3">Target Company & Role</th>
                  <th className="pb-3">Referring Placed Employee</th>
                  <th className="pb-3">Submitted</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4E5]">
                {filteredReferrals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-[#777985]">
                      No candidate referrals match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredReferrals.map((ref) => {
                    const referrerName = ref.referrer?.profile?.fullName || ref.referrer?.email || 'Placed Alum';
                    const referrerEmployer = ref.referrer?.profile?.placementEmployer || 'Verified Placed Employee';

                    return (
                      <tr key={ref.id} className="hover:bg-[#F8E8ED]/20 transition-colors">
                        <td className="py-3 font-bold text-[#243B5A]">
                          <div>{ref.candidateName}</div>
                          <div className="text-[10px] text-[#777985] font-normal">{ref.candidateEmail}</div>
                        </td>
                        <td className="py-3">
                          <div className="font-bold text-[#243B5A] flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-[#7696B8]" />
                            <span>{ref.companyName}</span>
                          </div>
                          <div className="text-[11px] text-[#777985]">{ref.jobTitle} • {ref.jobLocation || 'Flexible'}</div>
                        </td>
                        <td className="py-3">
                          <div className="font-bold text-[#243B5A]">{referrerName}</div>
                          <div className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                            <Award className="w-3 h-3 text-emerald-600" />
                            <span>{referrerEmployer}</span>
                          </div>
                        </td>
                        <td className="py-3 text-[#777985]">
                          {formatDateSafe(ref.createdAt)}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${ref.status === 'VERIFIED'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : ref.status === 'UNDER_REVIEW'
                                ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                : ref.status === 'REJECTED'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'bg-amber-100 text-amber-800 border border-amber-300'
                              }`}
                          >
                            {ref.status === 'VERIFIED' && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                            {ref.status === 'REJECTED' && <XCircle className="w-3 h-3 text-rose-600" />}
                            {ref.status === 'UNDER_REVIEW' && <Clock className="w-3 h-3 text-blue-600" />}
                            {ref.status === 'PENDING' && <Clock className="w-3 h-3 text-amber-600" />}
                            <span>{ref.status.replace(/_/g, ' ')}</span>
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedReferral(ref);
                              setReferralActionRemarks(ref.adminRemarks || '');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-2xs"
                          >
                            Inspect & Verify
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Referral Inspection & Decision Modal */}
          {selectedReferral && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in overflow-y-auto">
              <div className="w-full max-w-xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] space-y-4 my-8 max-h-[85vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                      Inspect Candidate Referral
                    </h3>
                  </div>
                  <button
                    onClick={() => setSelectedReferral(null)}
                    className="p-1 rounded-lg text-[#777985] hover:text-[#243B5A]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Candidate Grid */}
                  <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[10px] text-[#777985] uppercase font-bold">Candidate Name</div>
                      <div className="font-bold text-[#243B5A] text-sm">{selectedReferral.candidateName}</div>
                      <div className="text-[11px] text-[#777985]">{selectedReferral.candidateEmail}</div>
                      {selectedReferral.candidatePhone && (
                        <div className="text-[11px] text-[#777985]">{selectedReferral.candidatePhone}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-[10px] text-[#777985] uppercase font-bold">Referring Placed Alum</div>
                      <div className="font-bold text-[#243B5A]">
                        {selectedReferral.referrer?.profile?.fullName || selectedReferral.referrer?.email}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-semibold">
                        {selectedReferral.referrer?.profile?.placementEmployer || 'Verified Placed Employee'}
                      </div>
                      <div className="text-[10px] text-[#777985] mt-1">
                        Submitted: {formatDateTimeSafe(selectedReferral.createdAt)}
                      </div>
                    </div>
                  </div>

                  {/* Opportunity Details */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E9E4E5] space-y-1.5">
                    <div className="text-[10px] text-[#777985] uppercase font-bold">Target Opportunity</div>
                    <div className="font-bold text-[#243B5A] text-sm flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#7696B8]" />
                      <span>{selectedReferral.companyName} — {selectedReferral.jobTitle}</span>
                    </div>
                    <div className="text-[#777985]">{selectedReferral.jobLocation || 'Flexible'}</div>
                    <p className="text-slate-800 leading-relaxed pt-1 whitespace-pre-line">
                      {selectedReferral.jobDescription}
                    </p>
                    {selectedReferral.referralLink && (
                      <div className="pt-1">
                        <a
                          href={selectedReferral.referralLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#A84F70] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View Official Company Job Posting</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Personal Recommendation / Endorsement */}
                  {selectedReferral.additionalNotes && (
                    <div className="p-3.5 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/40 space-y-1">
                      <div className="text-[10px] text-[#A84F70] uppercase font-bold">Placed Alum Endorsement</div>
                      <p className="text-[#243B5A] leading-relaxed italic">
                        "{selectedReferral.additionalNotes}"
                      </p>
                    </div>
                  )}

                  {/* Admin Remarks Input */}
                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Administrator Remarks / Feedback (Visible to referring employee)
                    </label>
                    <textarea
                      rows={2}
                      value={referralActionRemarks}
                      onChange={(e) => setReferralActionRemarks(e.target.value)}
                      placeholder="e.g. Verified candidate background and company posting; scheduled for talent pool inclusion."
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E9E4E5] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={referralActionLoading}
                      onClick={() => handleVerifyReferral(selectedReferral.id, 'UNDER_REVIEW')}
                      className="px-3 py-2 rounded-xl border border-blue-300 text-blue-800 hover:bg-blue-50 text-xs font-bold transition-colors"
                    >
                      Mark Under Review
                    </button>
                    <button
                      type="button"
                      disabled={referralActionLoading}
                      onClick={() => handleVerifyReferral(selectedReferral.id, 'REJECTED')}
                      className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-800 hover:bg-rose-50 text-xs font-bold transition-colors"
                    >
                      Reject Referral
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={referralActionLoading}
                    onClick={() => handleVerifyReferral(selectedReferral.id, 'VERIFIED')}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{referralActionLoading ? 'Updating...' : 'Verify Referral'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. RECRUITER MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'recruiters' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#243B5A]" />
              <span>Recruiter Verification & Corporate Accreditation</span>
            </h3>
            <p className="text-xs text-[#777985]">
              Vetting enterprise recruiters ensures returnees access legitimate, gap-friendly returnships with mentors.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recruiters.map((rec) => {
              const headline = rec.profile?.headline || '';
              const isVerified = headline.includes('Verified');
              const isRejected = headline.includes('Rejected');

              return (
                <div
                  key={rec.id}
                  className="p-5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] shadow-xs flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-[#243B5A]">
                        {rec.profile?.fullName || rec.email}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isVerified
                          ? 'bg-emerald-100 text-emerald-800'
                          : isRejected
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                          }`}
                      >
                        {isVerified ? 'Verified Recruiter' : isRejected ? 'Rejected' : 'Pending Verification'}
                      </span>
                    </div>

                    <p className="text-xs text-[#777985]">{rec.email}</p>
                    <p className="text-xs font-semibold text-[#243B5A] mt-1">
                      Company: {rec.profile?.previousCompany || 'InnovateTech Solutions'}
                    </p>
                    <p className="text-xs text-[#777985] mt-1 leading-relaxed">
                      {rec.profile?.bio || 'Enterprise technology recruiter offering mentored returnships with flexible hours.'}
                    </p>
                    <div className="text-[11px] font-medium text-[#777985] mt-2">
                      Active Listings: {rec.employerJobs?.length || 0} Returnships Posted
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex items-center gap-2">
                    {!isVerified && (
                      <button
                        onClick={() => handleVerifyRecruiter(rec.id, 'VERIFIED')}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve Recruiter</span>
                      </button>
                    )}

                    {!isRejected && (
                      <button
                        onClick={() => setRejectModalRecruiterId(rec.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all"
                      >
                        <span>Reject with Reason</span>
                      </button>
                    )}

                    {isVerified && (
                      <button
                        onClick={() => handleVerifyRecruiter(rec.id, 'SUSPENDED')}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Reject Reason Modal */}
          {rejectModalRecruiterId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4">
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">Reject Recruiter Application</h3>
                <p className="text-xs text-[#777985]">Provide a reason to send to the recruiter explaining the verification rejection.</p>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#E9E4E5] text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setRejectModalRecruiterId(null)}
                    className="px-4 py-2 text-xs font-bold text-[#777985]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleVerifyRecruiter(rejectModalRecruiterId, 'REJECTED', rejectReason)}
                    className="px-4 py-2 text-xs font-bold bg-rose-600 text-white rounded-xl"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. JOB MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'jobs' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-6">
          {/* Header & Controls */}
          <div className="flex flex-col gap-4 pb-4 border-b border-[#E9E4E5]">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-[#243B5A]" />
                  <span>Returnships & Job Postings Moderation</span>
                </h3>
                <p className="text-xs text-[#777985]">
                  Review, approve, reject with remarks, pause, or remove recruiter job listings across the ecosystem.
                </p>
              </div>

              {/* Status Filter Dropdown (mobile/compact) */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-[#777985] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    placeholder="Search title, company, recruiter..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] focus:ring-2 focus:ring-[#D58AA0] focus:outline-none"
                  />
                  {jobSearch && (
                    <button
                      onClick={() => setJobSearch('')}
                      className="absolute right-2.5 top-2.5 text-xs text-[#777985] hover:text-[#243B5A]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 bg-[#FFFCFA] p-1.5 rounded-2xl border border-[#E9E4E5]">
              {[
                { id: 'ALL', label: 'All Jobs', count: jobs.length },
                { id: 'PENDING_APPROVAL', label: 'Pending Approval', count: jobs.filter((j) => j.status === 'PENDING_APPROVAL').length, alert: true },
                { id: 'ACTIVE', label: 'Approved & Active', count: jobs.filter((j) => j.status === 'ACTIVE').length },
                { id: 'PAUSED', label: 'Paused', count: jobs.filter((j) => j.status === 'PAUSED').length },
                { id: 'REJECTED', label: 'Rejected', count: jobs.filter((j) => j.status === 'REJECTED').length },
                { id: 'CLOSED', label: 'Closed', count: jobs.filter((j) => j.status === 'CLOSED').length },
              ].map((tab) => {
                const isSelected = jobStatusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setJobStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${isSelected
                      ? 'bg-[#243B5A] text-white shadow-xs'
                      : 'text-[#777985] hover:text-[#243B5A] hover:bg-slate-100/60'
                      }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${isSelected
                        ? 'bg-white/20 text-white'
                        : tab.alert && tab.count > 0
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200/70 text-slate-700'
                        }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Job Listings */}
          <div className="space-y-4">
            {filteredJobs.length === 0 ? (
              <div className="p-12 text-center rounded-2xl border border-dashed border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#777985]">
                No job postings found matching the selected filter criteria.
              </div>
            ) : (
              filteredJobs.map((job) => {
                const recruiterName = job.employer?.profile?.fullName || job.employer?.email || (job.employerId ? `Recruiter (${job.employerId.slice(0, 8)})` : 'Verified Partner Employer');
                const recruiterEmail = job.employer?.email || null;
                const submissionDate = job.createdAt ? new Date(job.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent';

                return (
                  <div
                    key={job.id}
                    className="p-5 sm:p-6 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] shadow-xs hover:border-[#D58AA0]/60 transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      {/* Top Row: Title, Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base text-[#243B5A] hover:text-[#A84F70] transition-colors cursor-pointer" onClick={() => setSelectedJobDetail(job)}>
                            {job.title}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${job.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : job.status === 'PENDING_APPROVAL'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                                : job.status === 'REJECTED'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : job.status === 'PAUSED'
                                    ? 'bg-slate-200 text-slate-800 border border-slate-300'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                          >
                            {job.status === 'PENDING_APPROVAL' ? 'Pending Review' : job.status}
                          </span>
                          {job.isReturnship && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40">
                              Returnship Program
                            </span>
                          )}
                        </div>

                        {/* Submission Date */}
                        <div className="flex items-center gap-1 text-[11px] text-[#777985] font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>Submitted: {submissionDate}</span>
                        </div>
                      </div>

                      {/* Recruiter & Company Meta Row */}
                      <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-[#777985] font-medium">
                        <span className="font-bold text-[#243B5A] flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-[#7696B8]" />
                          <span>{job.companyName}</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 text-[#243B5A]">
                          <UserIcon className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span>Recruiter: <strong className="font-semibold">{recruiterName}</strong> {recruiterEmail && <span className="text-[#777985]">({recruiterEmail})</span>}</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{job.location}</span>
                        </span>
                        <span>•</span>
                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-semibold">
                          {job.workMode}
                        </span>
                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-semibold">
                          {job.employmentType}
                        </span>
                        {job.salaryRange && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-700 font-bold">
                              {job.salaryRange}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Description Preview */}
                      <p className="text-xs text-[#777985] line-clamp-2 leading-relaxed">
                        {job.description}
                      </p>

                      {/* Required Skills */}
                      {job.requiredSkills && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {job.requiredSkills.split(',').map((s: string, idx: number) => (
                            <span
                              key={idx}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#E8F0F8] text-[#243B5A]"
                            >
                              {s.trim()}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Rejection Remarks Banner (if rejected) */}
                      {job.status === 'REJECTED' && job.adminRemarks && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">Administrator Rejection Remarks:</span>{' '}
                            <span>{job.adminRemarks}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Bottom Actions Row */}
                    <div className="pt-3 border-t border-[#E9E4E5] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="text-xs text-[#777985] font-semibold">
                        Candidates Applied:{' '}
                        <span className="font-bold text-[#243B5A]">
                          {job._count?.applications ?? job.applications?.length ?? 0}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* View Job Details */}
                        <button
                          onClick={() => setSelectedJobDetail(job)}
                          className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-white text-xs font-bold text-[#243B5A] flex items-center gap-1.5 transition-colors shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#7696B8]" />
                          <span>View Details</span>
                        </button>

                        {/* Approve Job */}
                        {job.status !== 'ACTIVE' && (
                          <button
                            onClick={() => handleJobStatusChange(job.id, 'ACTIVE')}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{job.status === 'PENDING_APPROVAL' ? 'Approve Job' : 'Reactivate'}</span>
                          </button>
                        )}

                        {/* Reject Job */}
                        {job.status !== 'REJECTED' && (
                          <button
                            onClick={() => {
                              setRejectJobModalTarget(job);
                              setRejectRemarks('');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}

                        {/* Pause Job */}
                        {job.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleJobStatusChange(job.id, 'PAUSED')}
                            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors"
                          >
                            Pause
                          </button>
                        )}

                        {/* Close Job */}
                        {job.status !== 'CLOSED' && (
                          <button
                            onClick={() => handleJobStatusChange(job.id, 'CLOSED')}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                          >
                            Close
                          </button>
                        )}

                        {/* Delete Job */}
                        <button
                          onClick={() => handleDeleteJob(job.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors border border-transparent hover:border-rose-200"
                          title="Delete listing completely"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Modal: Job Details */}
          {selectedJobDetail && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
              <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl p-6 sm:p-8 max-h-[85vh] overflow-y-auto space-y-5 border border-[#E9E4E5]">
                <button
                  onClick={() => setSelectedJobDetail(null)}
                  className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-slate-100 text-[#777985] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Modal Header */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${selectedJobDetail.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-800'
                        : selectedJobDetail.status === 'PENDING_APPROVAL'
                          ? 'bg-amber-100 text-amber-800'
                          : selectedJobDetail.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                    >
                      {selectedJobDetail.status}
                    </span>
                    {selectedJobDetail.isReturnship && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                        Returnship Track
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-xl font-bold text-[#243B5A]">{selectedJobDetail.title}</h2>
                  <p className="text-xs text-[#777985] flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#243B5A]">{selectedJobDetail.companyName}</span>
                    <span>•</span>
                    <span>{selectedJobDetail.location}</span>
                    <span>•</span>
                    <span>{selectedJobDetail.workMode}</span>
                    <span>•</span>
                    <span>{selectedJobDetail.employmentType}</span>
                  </p>
                </div>

                {/* Recruiter Details Grid */}
                <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-[#777985] block">Recruiter / Employer</span>
                    <span className="font-bold text-[#243B5A]">
                      {selectedJobDetail.employer?.profile?.fullName || selectedJobDetail.employer?.email || selectedJobDetail.employerId}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#777985] block">Contact Email</span>
                    <span className="font-bold text-[#243B5A]">
                      {selectedJobDetail.employer?.email || 'Registered Recruiter'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#777985] block">Salary Band</span>
                    <span className="font-bold text-emerald-700">
                      {selectedJobDetail.salaryRange || 'Disclosed upon interview'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#777985] block">Application Deadline</span>
                    <span className="font-bold text-[#243B5A]">
                      {selectedJobDetail.applicationDeadline ? new Date(selectedJobDetail.applicationDeadline).toLocaleDateString() : 'Rolling Admission'}
                    </span>
                  </div>
                </div>

                {/* Job Content Sections */}
                <div className="space-y-4 text-xs text-[#243B5A] leading-relaxed border-t border-[#E9E4E5] pt-4">
                  <div>
                    <h4 className="font-bold text-[#243B5A] text-sm mb-1">About the Role</h4>
                    <p className="whitespace-pre-line text-[#777985]">{selectedJobDetail.description}</p>
                  </div>

                  {selectedJobDetail.responsibilities && (
                    <div>
                      <h4 className="font-bold text-[#243B5A] text-sm mb-1">Responsibilities</h4>
                      <p className="whitespace-pre-line text-[#777985]">{selectedJobDetail.responsibilities}</p>
                    </div>
                  )}

                  {selectedJobDetail.requirements && (
                    <div>
                      <h4 className="font-bold text-[#243B5A] text-sm mb-1">Requirements & Returner Friendly Criteria</h4>
                      <p className="whitespace-pre-line text-[#777985]">{selectedJobDetail.requirements}</p>
                    </div>
                  )}

                  {selectedJobDetail.requiredSkills && (
                    <div>
                      <h4 className="font-bold text-[#243B5A] text-sm mb-1.5">Required Skills</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedJobDetail.requiredSkills.split(',').map((skill: string, i: number) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg bg-[#E8F0F8] text-[#243B5A] text-[11px] font-semibold">
                            {skill.trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedJobDetail.adminRemarks && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <span className="font-bold text-amber-900 block mb-0.5">Administrator Remarks:</span>
                      <p className="text-amber-800 text-xs">{selectedJobDetail.adminRemarks}</p>
                    </div>
                  )}
                </div>

                {/* Modal Footer Controls */}
                <div className="pt-4 border-t border-[#E9E4E5] flex flex-wrap items-center justify-between gap-3">
                  <button
                    onClick={() => setSelectedJobDetail(null)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#777985] hover:bg-slate-50"
                  >
                    Close
                  </button>

                  <div className="flex items-center gap-2">
                    {selectedJobDetail.status !== 'ACTIVE' && (
                      <button
                        onClick={() => handleJobStatusChange(selectedJobDetail.id, 'ACTIVE')}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve & Make Live</span>
                      </button>
                    )}

                    {selectedJobDetail.status !== 'REJECTED' && (
                      <button
                        onClick={() => {
                          setRejectJobModalTarget(selectedJobDetail);
                          setRejectRemarks('');
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject with Remarks</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Modal: Reject Job with Remarks */}
          {rejectJobModalTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
              <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 sm:p-7 space-y-4 border border-rose-200">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#243B5A]">Reject Job Posting</h3>
                    <p className="text-xs text-[#777985] mt-0.5">
                      Rejecting <strong>{rejectJobModalTarget.title}</strong> at <strong>{rejectJobModalTarget.companyName}</strong>. Please provide remarks explaining what needs revision.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#243B5A]">Rejection Remarks / Feedback for Recruiter:</label>
                  <textarea
                    rows={4}
                    value={rejectRemarks}
                    onChange={(e) => setRejectRemarks(e.target.value)}
                    placeholder="e.g. Please clarify returnship mentorship details, salary range transparency, and flexible hours eligibility for returners..."
                    className="w-full p-3 rounded-2xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                  <p className="text-[11px] text-[#777985]">
                    These remarks will be attached to the job record and displayed directly to the recruiter in their portal.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#E9E4E5]">
                  <button
                    onClick={() => {
                      setRejectJobModalTarget(null);
                      setRejectRemarks('');
                    }}
                    className="px-4 py-2 text-xs font-bold text-[#777985] hover:bg-slate-50 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleJobStatusChange(rejectJobModalTarget.id, 'REJECTED', rejectRemarks.trim())}
                    className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-colors"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. SKILLS & LEARNING MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'learning' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  Learning Catalog & Course Directory
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Active Catalog
                </span>
              </div>
              <p className="text-xs text-[#777985]">
                Add, edit, and organize video lectures, courses, and tutorials available to returning professionals.
              </p>
            </div>

            <button
              onClick={() => {
                setEditingResource(null);
                setResourceFormData({
                  title: '',
                  skill: '',
                  category: 'Programming',
                  platform: 'freeCodeCamp',
                  description: '',
                  resource_type: 'video',
                  difficulty: 'Beginner',
                  resource_url: '',
                  is_free: true,
                });
                setShowAddResourceModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Learning Resource</span>
            </button>
          </div>

          {/* Resources Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                  <th className="pb-3">Title & Skill</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3">Platform</th>
                  <th className="pb-3">Difficulty</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4E5]">
                {learningResources.map((res) => (
                  <tr key={res.id} className="hover:bg-[#F8E8ED]/20 transition-colors">
                    <td className="py-3">
                      <div className="font-bold text-[#243B5A]">{res.title}</div>
                      <div className="text-[11px] text-[#A84F70] font-semibold flex items-center gap-1 mt-0.5">
                        <Tag className="w-3 h-3" />
                        <span>{res.skill}</span>
                        <span className="text-slate-400">•</span>
                        <span className="text-[#777985]">{res.category}</span>
                      </div>
                    </td>
                    <td className="py-3 capitalize text-[#243B5A] font-semibold">{res.resource_type}</td>
                    <td className="py-3 text-[#777985]">{res.platform}</td>
                    <td className="py-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#E8F0F8] text-[#243B5A]">
                        {res.difficulty}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${res.is_free ? 'bg-emerald-100 text-emerald-800' : 'bg-[#F8E8ED] text-[#A84F70]'
                        }`}>
                        {res.is_free ? 'Free' : 'Paid'}
                      </span>
                    </td>
                    <td className="py-3 text-right space-x-1">
                      <button
                        onClick={() => {
                          setEditingResource(res);
                          setResourceFormData({
                            title: res.title,
                            skill: res.skill,
                            category: res.category,
                            platform: res.platform,
                            description: res.description,
                            resource_type: res.resource_type,
                            difficulty: res.difficulty,
                            resource_url: res.resource_url,
                            is_free: res.is_free,
                          });
                          setShowAddResourceModal(true);
                        }}
                        className="p-1.5 text-[#243B5A] hover:bg-[#F8E8ED] rounded-lg"
                        title="Edit Resource"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteLearningResource(res.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="Delete Resource"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add / Edit Resource Modal */}
          {showAddResourceModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[85vh] overflow-y-auto">
                <div className="flex justify-between items-center pb-2 border-b border-[#E9E4E5]">
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    {editingResource ? 'Edit Learning Resource' : 'Add New Learning Resource'}
                  </h3>
                  <button onClick={() => setShowAddResourceModal(false)} className="text-[#777985] hover:text-[#243B5A]">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveLearningResource} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Course / Tutorial Title</label>
                    <input
                      type="text"
                      required
                      value={resourceFormData.title}
                      onChange={(e) => setResourceFormData({ ...resourceFormData, title: e.target.value })}
                      placeholder="e.g. Modern React & TypeScript for Returners"
                      className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Target Skill</label>
                      <input
                        type="text"
                        required
                        value={resourceFormData.skill}
                        onChange={(e) => setResourceFormData({ ...resourceFormData, skill: e.target.value })}
                        placeholder="e.g. React, SQL, Python"
                        className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Category</label>
                      <input
                        type="text"
                        required
                        value={resourceFormData.category}
                        onChange={(e) => setResourceFormData({ ...resourceFormData, category: e.target.value })}
                        placeholder="e.g. Programming, Web Development"
                        className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Platform</label>
                      <input
                        type="text"
                        required
                        value={resourceFormData.platform}
                        onChange={(e) => setResourceFormData({ ...resourceFormData, platform: e.target.value })}
                        placeholder="e.g. freeCodeCamp, Microsoft Learn"
                        className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Resource Type</label>
                      <select
                        value={resourceFormData.resource_type}
                        onChange={(e) => setResourceFormData({ ...resourceFormData, resource_type: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                      >
                        <option value="video">Video</option>
                        <option value="course">Course</option>
                        <option value="tutorial">Tutorial</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Difficulty</label>
                      <select
                        value={resourceFormData.difficulty}
                        onChange={(e) => setResourceFormData({ ...resourceFormData, difficulty: e.target.value })}
                        className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Pricing Model</label>
                      <select
                        value={resourceFormData.is_free ? 'true' : 'false'}
                        onChange={(e) => setResourceFormData({ ...resourceFormData, is_free: e.target.value === 'true' })}
                        className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                      >
                        <option value="true">Free Resource</option>
                        <option value="false">Paid / Sponsored</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Resource URL</label>
                    <input
                      type="url"
                      required
                      value={resourceFormData.resource_url}
                      onChange={(e) => setResourceFormData({ ...resourceFormData, resource_url: e.target.value })}
                      placeholder="https://..."
                      className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={resourceFormData.description}
                      onChange={(e) => setResourceFormData({ ...resourceFormData, description: e.target.value })}
                      placeholder="Summary of skills and practical topics covered..."
                      className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowAddResourceModal(false)}
                      className="px-4 py-2 text-[#777985] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold rounded-xl"
                    >
                      {editingResource ? 'Save Changes' : 'Save Resource'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. GOVERNMENT SCHEMES MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'schemes' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-[#E9E4E5]">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Landmark className="w-5 h-5 text-emerald-600" />
                <span>Government Schemes & Aid Grants Oversight</span>
              </h3>
              <p className="text-xs text-[#777985]">Manage fellowships, PMMVY maternity aid, and Palna crèche entitlements.</p>
            </div>
            <button
              onClick={() => showNotification('Scheme added to verified catalog')}
              className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
            >
              + Add Scheme
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                title: 'WISE-KIRAN (DST Women in Science Fellowship)',
                ministry: 'Department of Science and Technology',
                grant: '₹55,000/month + Contingency',
                eligibility: 'Women scientists/engineers with break in career (up to 5 years)',
              },
              {
                title: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
                ministry: 'Ministry of Women and Child Development',
                grant: '₹5,000 Direct Benefit Transfer',
                eligibility: 'Mothers for nutrition & healthcare wage compensation',
              },
              {
                title: 'Palna Scheme (National Crèche Support)',
                ministry: 'MWCD & Labour Directorate',
                grant: 'Subsidized community daycares & workplace crèches',
                eligibility: 'Working mothers & returnship participants',
              },
              {
                title: 'Biocare Fellowship (DBT)',
                ministry: 'Department of Biotechnology',
                grant: '₹50,000/mo + research project grant',
                eligibility: 'Female PhD & M.Tech holders returning to STEM',
              },
            ].map((scheme, i) => (
              <div key={i} className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                <div className="flex justify-between items-start">
                  <h4 className="font-bold text-sm text-[#243B5A]">{scheme.title}</h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Active
                  </span>
                </div>
                <p className="text-xs text-[#777985]">{scheme.ministry}</p>
                <div className="text-xs font-semibold text-emerald-700">{scheme.grant}</div>
                <p className="text-[11px] text-[#777985]">Eligibility: {scheme.eligibility}</p>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    onClick={() => showNotification('Scheme updated')}
                    className="px-3 py-1 rounded-lg border border-[#E9E4E5] text-xs font-semibold text-[#243B5A]"
                  >
                    Edit Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. HEALTHCARE & FAMILY RESOURCES */}
      {/* ========================================================================= */}
      {activeSection === 'healthcare' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#A84F70]" />
              <span>General Healthcare & Family Resources Directory</span>
            </h3>
            <p className="text-xs text-[#777985]">Accredited maternity hospitals, crèches, and eldercare listings.</p>
          </div>

          {/* Privacy Guarantee Box */}
          <div className="p-4 rounded-2xl bg-[#F8E8ED]/50 border border-[#D58AA0]/40 flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#A84F70] shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">Encrypted Medical Sandbox Protection</h4>
              <p className="text-[11px] text-[#777985] mt-0.5 leading-relaxed">
                By platform policy, private ultrasound reports, medication schedules, and clinical notes uploaded by returners are strictly sealed under encrypted data privacy. Administrators and recruiters cannot inspect confidential medical files.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA]">
              <h4 className="text-xs font-bold text-[#243B5A]">Maternity Hospital Partners</h4>
              <p className="text-[11px] text-[#777985] mt-1">14 accredited maternity hospitals with lactation support.</p>
            </div>
            <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA]">
              <h4 className="text-xs font-bold text-[#243B5A]">Certified Crèches & Daycares</h4>
              <p className="text-[11px] text-[#777985] mt-1">28 Palna-compliant childcare partner locations.</p>
            </div>
            <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA]">
              <h4 className="text-xs font-bold text-[#243B5A]">Eldercare Day Programs</h4>
              <p className="text-[11px] text-[#777985] mt-1">12 verified eldercare and respite networks.</p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7b. HOSPITAL & HEALTHCARE DIRECTORY MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'facilities' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  Hospital & Healthcare Facilities Directory Management
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {adminFacilities.length} Facilities Listed
                </span>
              </div>
              <p className="text-xs text-[#777985]">
                Manage verified maternity hospitals and birthing facilities suggested to pregnant members. Hospital selection is voluntary and not required for registration.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setShowHospitalAccountModal(true);
                  setHospitalAccountError(null);
                  setHospitalAccountSuccess(null);
                  setHospitalAccountData({
                    hospitalId: adminFacilities[0]?.id || '',
                    username: '',
                    temporaryPassword: '',
                    confirmPassword: '',
                  });
                }}
                className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-purple-200" />
                <span>Create Hospital Account</span>
              </button>

              <button
                onClick={() => {
                  setEditingFacility(null);
                  setFacilityFormData({
                    name: '',
                    facilityType: 'HOSPITAL',
                    location: '',
                    city: 'Bengaluru',
                    specialties: 'High-Risk Obstetrics, NICU Level III, Fetal Medicine, Lactation Care',
                    phone: '',
                    emergencyPhone: '1066',
                    websiteUrl: '',
                    appointmentUrl: '',
                    rating: 4.8,
                  });
                  setShowFacilityModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[#D58AA0]" />
                <span>Add Facility</span>
              </button>
            </div>
          </div>

          {/* Sub-tab view switcher */}
          <div className="flex border-b border-[#E9E4E5] gap-4">
            <button
              onClick={() => setFacilityViewTab('REQUESTS')}
              className={`pb-2.5 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 ${
                facilityViewTab === 'REQUESTS'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-[#777985] hover:text-teal-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Hospital Verification Requests</span>
              {adminFacilities.filter((f) => f.verificationStatus === 'PENDING').length > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500 text-white font-bold animate-pulse">
                  {adminFacilities.filter((f) => f.verificationStatus === 'PENDING').length} Pending
                </span>
              )}
            </button>
            <button
              onClick={() => setFacilityViewTab('ALL')}
              className={`pb-2.5 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 ${
                facilityViewTab === 'ALL'
                  ? 'border-[#243B5A] text-[#243B5A]'
                  : 'border-transparent text-[#777985] hover:text-[#243B5A]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>All Facilities Directory</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-normal">
                {adminFacilities.length}
              </span>
            </button>
          </div>

          {/* VIEW 1: HOSPITAL VERIFICATION REQUESTS */}
          {facilityViewTab === 'REQUESTS' && (
            <div className="space-y-4">
              {/* Filter Pills & Search */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setFacilityVerificationFilter('ALL')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                      facilityVerificationFilter === 'ALL'
                        ? 'bg-[#243B5A] text-white'
                        : 'bg-slate-100 text-[#777985] hover:bg-slate-200'
                    }`}
                  >
                    All ({adminFacilities.length})
                  </button>
                  <button
                    onClick={() => setFacilityVerificationFilter('PENDING')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors flex items-center gap-1 ${
                      facilityVerificationFilter === 'PENDING'
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <span>Pending</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-900">
                      {adminFacilities.filter((f) => f.verificationStatus === 'PENDING').length}
                    </span>
                  </button>
                  <button
                    onClick={() => setFacilityVerificationFilter('VERIFIED')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                      facilityVerificationFilter === 'VERIFIED'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    Verified ({adminFacilities.filter((f) => f.verificationStatus === 'VERIFIED' || f.isVerified).length})
                  </button>
                  <button
                    onClick={() => setFacilityVerificationFilter('REJECTED')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                      facilityVerificationFilter === 'REJECTED'
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
                    }`}
                  >
                    Rejected ({adminFacilities.filter((f) => f.verificationStatus === 'REJECTED').length})
                  </button>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#777985] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={facilitySearch}
                    onChange={(e) => setFacilitySearch(e.target.value)}
                    placeholder="Search hospital or contact..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
                  />
                </div>
              </div>

              {/* Verification Requests Table */}
              <div className="overflow-x-auto border border-[#E9E4E5] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FFFCFA] border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Hospital & Reg Number</th>
                      <th className="py-3 px-4">Contact Person & Info</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Documents</th>
                      <th className="py-3 px-4">Verification Status</th>
                      <th className="py-3 px-4 text-right">Verification Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4E5]">
                    {adminFacilities
                      .filter((f) => {
                        const status = f.verificationStatus || (f.isVerified ? 'VERIFIED' : 'PENDING');
                        if (facilityVerificationFilter !== 'ALL' && status !== facilityVerificationFilter) return false;
                        if (facilitySearch.trim()) {
                          const q = facilitySearch.toLowerCase();
                          const matchName = f.name?.toLowerCase().includes(q);
                          const matchReg = f.registrationNumber?.toLowerCase().includes(q);
                          const matchPerson = f.contactPersonName?.toLowerCase().includes(q);
                          const matchCity = f.city?.toLowerCase().includes(q);
                          if (!matchName && !matchReg && !matchPerson && !matchCity) return false;
                        }
                        return true;
                      })
                      .map((fac) => {
                        const status = fac.verificationStatus || (fac.isVerified ? 'VERIFIED' : 'PENDING');
                        return (
                          <tr key={fac.id} className="hover:bg-[#FFFCFA] transition-colors">
                            <td className="py-3 px-4 font-bold text-[#243B5A]">
                              <div className="flex items-center gap-1.5">
                                <Building2 className="w-4 h-4 text-teal-700 shrink-0" />
                                <span>{fac.name}</span>
                              </div>
                              <div className="text-[11px] font-mono text-[#777985] mt-0.5">
                                Reg: <span className="text-[#243B5A] font-semibold">{fac.registrationNumber || 'N/A'}</span>
                              </div>
                              {fac.rejectionReason && status === 'REJECTED' && (
                                <div className="mt-1 text-[11px] text-rose-700 bg-rose-50 p-1.5 rounded-lg border border-rose-200">
                                  <strong>Reason:</strong> {fac.rejectionReason}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-[#777985]">
                              <div className="font-semibold text-[#243B5A]">{fac.contactPersonName || 'Primary Administrator'}</div>
                              <div className="text-[11px] flex items-center gap-1 text-[#777985] mt-0.5">
                                <Phone className="w-3 h-3 text-[#777985]" />
                                <span>{fac.phone || 'No phone'}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[#777985]">
                              <div className="font-semibold text-[#243B5A]">{fac.city}{fac.state ? `, ${fac.state}` : ''}</div>
                              <div className="text-[11px] truncate max-w-xs">{fac.location}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col gap-1">
                                {fac.registrationCertificateUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => setViewingDocModal({
                                      title: `Registration Certificate – ${fac.name}`,
                                      url: fac.registrationCertificateUrl!,
                                    })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-bold border border-teal-200 transition-colors w-fit"
                                  >
                                    <Eye className="w-3 h-3 text-teal-700" />
                                    <span>Registration Cert</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">No cert uploaded</span>
                                )}
                                {fac.verificationDocumentsUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setViewingDocModal({
                                      title: `Supporting Documents – ${fac.name}`,
                                      url: fac.verificationDocumentsUrl!,
                                    })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#243B5A] text-[11px] font-bold border border-slate-200 transition-colors w-fit"
                                  >
                                    <FileText className="w-3 h-3 text-[#777985]" />
                                    <span>Other Documents</span>
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              {status === 'VERIFIED' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>Verified & Operational</span>
                                </span>
                              ) : status === 'REJECTED' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                  <XCircle className="w-3 h-3 text-rose-600" />
                                  <span>Rejected (Disabled)</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300 animate-pulse">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  <span>Awaiting Admin Verification</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {status !== 'VERIFIED' && (
                                  <button
                                    type="button"
                                    disabled={verifyingFacilityId === fac.id}
                                    onClick={() => {
                                      if (window.confirm(`Approve hospital registration for "${fac.name}"? This will enable operational access to the Hospital Portal.`)) {
                                        handleVerifyFacility(fac.id, 'VERIFIED');
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-2xs flex items-center gap-1 disabled:opacity-50"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Approve</span>
                                  </button>
                                )}
                                {status !== 'REJECTED' && (
                                  <button
                                    type="button"
                                    disabled={verifyingFacilityId === fac.id}
                                    onClick={() => {
                                      setRejectingFacility(fac);
                                      setRejectReasonInput('Official hospital registration credentials could not be verified.');
                                    }}
                                    className="px-3 py-1.5 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 font-bold text-xs transition-colors flex items-center gap-1 disabled:opacity-50"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW 2: ALL FACILITIES DIRECTORY */}
          {facilityViewTab === 'ALL' && (
            <div className="space-y-4">
              {/* Search & City Filter */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <div className="relative flex-1 w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#777985] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={facilitySearch}
                    onChange={(e) => setFacilitySearch(e.target.value)}
                    placeholder="Search facility name or location..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
                  />
                </div>

                <select
                  value={facilityCityFilter}
                  onChange={(e) => setFacilityCityFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
                >
                  <option value="ALL">All Cities</option>
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Hyderabad">Hyderabad</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="Delhi">Delhi NCR</option>
                  <option value="Chennai">Chennai</option>
                  <option value="Pune">Pune</option>
                </select>
              </div>

              {/* Facilities Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E9E4E5] text-[#777985] font-bold uppercase tracking-wider">
                      <th className="pb-3">Facility Name</th>
                      <th className="pb-3">City & Address</th>
                      <th className="pb-3">Type</th>
                      <th className="pb-3">Specialties</th>
                      <th className="pb-3">Phone & 24/7 SOS</th>
                      <th className="pb-3">Verification</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E4E5]">
                    {adminFacilities
                      .filter((f) => {
                        if (facilityCityFilter !== 'ALL' && f.city !== facilityCityFilter) return false;
                        if (facilitySearch.trim()) {
                          const q = facilitySearch.toLowerCase();
                          const matchName = f.name?.toLowerCase().includes(q);
                          const matchLoc = f.location?.toLowerCase().includes(q);
                          if (!matchName && !matchLoc) return false;
                        }
                        return true;
                      })
                      .map((fac) => (
                        <tr key={fac.id} className="hover:bg-[#FFFCFA] transition-colors">
                          <td className="py-3 font-bold text-[#243B5A]">
                            <div>{fac.name}</div>
                            <div className="text-[10px] text-amber-600 font-normal flex items-center gap-1">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              <span>{fac.rating}</span>
                            </div>
                          </td>
                          <td className="py-3 text-[#777985] max-w-xs truncate">
                            <span className="font-semibold text-[#243B5A]">{fac.city}: </span>
                            {fac.location}
                          </td>
                          <td className="py-3">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#E8F0F8] text-[#243B5A]">
                              {fac.facilityType}
                            </span>
                          </td>
                          <td className="py-3 text-[#777985] max-w-xs truncate">
                            {fac.specialties}
                          </td>
                          <td className="py-3 font-mono text-[11px] text-[#243B5A]">
                            <div>{fac.phone}</div>
                            {fac.emergencyPhone && (
                              <div className="text-[10px] text-rose-600 font-bold">SOS: {fac.emergencyPhone}</div>
                            )}
                          </td>
                          <td className="py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                fac.verificationStatus === 'VERIFIED' || fac.isVerified
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : fac.verificationStatus === 'REJECTED'
                                    ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {fac.verificationStatus || (fac.isVerified ? 'VERIFIED' : 'PENDING')}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingFacility(fac);
                                  setFacilityFormData({
                                    name: fac.name,
                                    facilityType: fac.facilityType,
                                    location: fac.location,
                                    city: fac.city,
                                    specialties: fac.specialties,
                                    phone: fac.phone,
                                    emergencyPhone: fac.emergencyPhone || '',
                                    websiteUrl: fac.websiteUrl || '',
                                    appointmentUrl: fac.appointmentUrl || '',
                                    rating: fac.rating,
                                  });
                                  setShowFacilityModal(true);
                                }}
                                className="p-1.5 text-[#243B5A] hover:bg-[#F8E8ED] rounded-lg"
                                title="Edit Facility"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteFacility(fac.id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                                title="Remove Facility"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Document Viewer Modal */}
          {viewingDocModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] flex flex-col">
                <div className="flex justify-between items-center pb-2 border-b border-[#E9E4E5]">
                  <h3 className="font-serif text-base font-bold text-[#243B5A] truncate">
                    {viewingDocModal.title}
                  </h3>
                  <button onClick={() => setViewingDocModal(null)} className="text-[#777985] hover:text-[#243B5A]">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-auto bg-slate-50 rounded-xl p-3 flex items-center justify-center min-h-[300px]">
                  {viewingDocModal.url.startsWith('data:image/') ? (
                    <img
                      src={viewingDocModal.url}
                      alt="Hospital Document Preview"
                      className="max-h-[60vh] max-w-full object-contain rounded-lg shadow-sm"
                    />
                  ) : viewingDocModal.url.startsWith('data:application/pdf') ? (
                    <iframe
                      src={viewingDocModal.url}
                      title="PDF Preview"
                      className="w-full h-[55vh] rounded-lg border border-[#E9E4E5]"
                    />
                  ) : (
                    <div className="text-center space-y-2 p-6">
                      <FileText className="w-12 h-12 text-teal-600 mx-auto" />
                      <p className="text-xs text-[#777985]">Document preview is ready for download.</p>
                      <a
                        href={viewingDocModal.url}
                        download="Hospital_Registration_Document"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white font-bold text-xs"
                      >
                        Download Document File
                      </a>
                    </div>
                  )}
                </div>
                <div className="pt-2 flex justify-end gap-2 border-t border-[#E9E4E5]">
                  <a
                    href={viewingDocModal.url}
                    download="Hospital_Document"
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#243B5A] text-xs font-bold transition-colors"
                  >
                    Download File
                  </a>
                  <button
                    onClick={() => setViewingDocModal(null)}
                    className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-colors"
                  >
                    Close Preview
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Rejection Reason Modal */}
          {rejectingFacility && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-rose-200 space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-[#E9E4E5]">
                  <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Decline Hospital Registration</span>
                  </div>
                  <button onClick={() => setRejectingFacility(null)} className="text-[#777985] hover:text-[#243B5A]">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-[#777985] leading-relaxed">
                  Declining will keep <strong>{rejectingFacility.name}</strong> inactive. The hospital administrator will see this rejection reason when attempting to log in.
                </p>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">
                    Rejection Reason *
                  </label>
                  <textarea
                    rows={3}
                    value={rejectReasonInput}
                    onChange={(e) => setRejectReasonInput(e.target.value)}
                    placeholder="Provide specific reason (e.g. invalid registration certificate, unverified address)"
                    className="w-full p-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-rose-500 bg-[#FFFCFA]"
                  />
                </div>
                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectingFacility(null)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-[#777985] text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!rejectReasonInput.trim() || verifyingFacilityId === rejectingFacility.id}
                    onClick={() => handleVerifyFacility(rejectingFacility.id, 'REJECTED', rejectReasonInput.trim())}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Add / Edit Facility Modal */}
          {showFacilityModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[85vh] overflow-y-auto">
                <div className="flex justify-between items-center pb-2 border-b border-[#E9E4E5]">
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    {editingFacility ? 'Edit Healthcare Facility' : 'Add New Healthcare Facility'}
                  </h3>
                  <button onClick={() => setShowFacilityModal(false)} className="text-[#777985] hover:text-[#243B5A]">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveFacility} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Facility Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apollo Cradle & Children’s Hospital"
                      value={facilityFormData.name}
                      onChange={(e) => setFacilityFormData({ ...facilityFormData, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#7696B8]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Facility Type</label>
                      <select
                        value={facilityFormData.facilityType}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, facilityType: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A]"
                      >
                        <option value="HOSPITAL">Hospital</option>
                        <option value="MATERNITY_CENTER">Maternity Center</option>
                        <option value="CLINIC">Obstetric Clinic</option>
                        <option value="NEONATAL_CARE">Neonatal Specialist Unit</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">City</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Bengaluru, Hyderabad"
                        value={facilityFormData.city}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, city: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Full Address / Location</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. No. 58, 5th Cross, Koramangala, Bengaluru"
                      value={facilityFormData.location}
                      onChange={(e) => setFacilityFormData({ ...facilityFormData, location: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Available Specialties (comma-separated)</label>
                    <input
                      type="text"
                      required
                      placeholder="Obstetrics, Level III NICU, Fetal Diagnostics, Lactation"
                      value={facilityFormData.specialties}
                      onChange={(e) => setFacilityFormData({ ...facilityFormData, specialties: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Reception / Desk Phone</label>
                      <input
                        type="text"
                        required
                        placeholder="+91 80 4424 4424"
                        value={facilityFormData.phone}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, phone: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">24/7 Emergency Line</label>
                      <input
                        type="text"
                        placeholder="1066 / 108"
                        value={facilityFormData.emergencyPhone}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, emergencyPhone: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Website URL</label>
                      <input
                        type="url"
                        placeholder="https://..."
                        value={facilityFormData.websiteUrl}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, websiteUrl: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Appointment Booking URL</label>
                      <input
                        type="url"
                        placeholder="https://.../book"
                        value={facilityFormData.appointmentUrl}
                        onChange={(e) => setFacilityFormData({ ...facilityFormData, appointmentUrl: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFacilityModal(false)}
                      className="px-4 py-2 text-[#777985] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold rounded-xl"
                    >
                      {editingFacility ? 'Save Changes' : 'Add Facility'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Create Hospital Account Modal */}
          {showHospitalAccountModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[85vh] overflow-y-auto">
                <div className="flex justify-between items-center pb-2 border-b border-[#E9E4E5]">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#243B5A]">Create Hospital Account</h3>
                      <p className="text-[11px] text-[#777985]">Provision Hospital Portal login credentials for an existing hospital</p>
                    </div>
                  </div>
                  <button onClick={() => setShowHospitalAccountModal(false)} className="text-[#777985] hover:text-[#243B5A]">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 text-purple-900 text-xs space-y-1">
                  <p className="font-bold">Hospital Portal Login Rule:</p>
                  <p className="text-[11px] text-purple-800">
                    One hospital has one Hospital Portal login account. The hospital administrator will be required to change their temporary password on first login before accessing portal functionality.
                  </p>
                </div>

                {hospitalAccountError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{hospitalAccountError}</span>
                  </div>
                )}

                {hospitalAccountSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>{hospitalAccountSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleCreateHospitalAccount} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Select Existing Hospital *</label>
                    <select
                      required
                      value={hospitalAccountData.hospitalId}
                      onChange={(e) => setHospitalAccountData({ ...hospitalAccountData, hospitalId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                    >
                      <option value="">-- Choose an Existing Hospital --</option>
                      {adminFacilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.city || 'Hospital'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Username / Email *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. admin@apollo-hospital.org"
                      value={hospitalAccountData.username}
                      onChange={(e) => setHospitalAccountData({ ...hospitalAccountData, username: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                    />
                    <p className="text-[11px] text-[#777985] mt-0.5">Used by Hospital Admin to sign in to the Hospital Portal.</p>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Temporary Password *</label>
                    <input
                      type="password"
                      required
                      placeholder="Minimum 6 characters"
                      value={hospitalAccountData.temporaryPassword}
                      onChange={(e) => setHospitalAccountData({ ...hospitalAccountData, temporaryPassword: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">Confirm Temporary Password *</label>
                    <input
                      type="password"
                      required
                      placeholder="Re-enter temporary password"
                      value={hospitalAccountData.confirmPassword}
                      onChange={(e) => setHospitalAccountData({ ...hospitalAccountData, confirmPassword: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#7696B8] bg-[#FFFCFA]"
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHospitalAccountModal(false)}
                      className="px-4 py-2 text-[#777985] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingHospitalAccount}
                      className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold rounded-xl disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{creatingHospitalAccount ? 'Creating Account...' : 'Create Hospital Account'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. COMMUNITY MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'community' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
              <span>Flagged Community Moderation Queue ({reports.length})</span>
            </h3>
            <span className="text-xs text-[#777985]">Safe, supportive space enforcement</span>
          </div>

          {reports.length > 0 ? (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 rounded-2xl border border-rose-200 bg-rose-50/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                >
                  <div>
                    <h4 className="text-sm font-bold text-rose-900">"{rep.post?.title || 'Reported Discussion'}"</h4>
                    <p className="text-xs text-slate-700 mt-1">{rep.post?.content || 'No content'}</p>
                    <p className="text-[11px] font-bold text-rose-700 mt-2">
                      Report Reason: {rep.reason} (Reported by: {rep.reporter?.email || 'Anonymous'})
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleResolveReport(rep.id, 'DELETE_POST')}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-xs flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Post</span>
                    </button>
                    <button
                      onClick={() => handleResolveReport(rep.id, 'DISMISS')}
                      className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
                    >
                      Dismiss Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center text-xs text-[#777985] space-y-1">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
              <p className="font-bold text-[#243B5A]">All community reports resolved</p>
              <p>Peer groups and discussion boards are clean and supportive.</p>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 9. REPORTS & ANALYTICS */}
      {/* ========================================================================= */}
      {activeSection === 'analytics' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#243B5A]" />
              <span>Platform-Wide Reports & Analytics</span>
            </h3>
            <p className="text-xs text-[#777985]">Deep dive into returnship conversion rates, retention, and learning engagement.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#777985] uppercase">Average Break Duration</span>
              <h4 className="text-xl font-bold text-[#243B5A] mt-1">2.8 Years</h4>
              <p className="text-[10px] text-[#777985] mt-0.5">Primary reason: Childcare (76%)</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#777985] uppercase">Interview-to-Offer Ratio</span>
              <h4 className="text-xl font-bold text-emerald-700 mt-1">69.2%</h4>
              <p className="text-[10px] text-emerald-700 mt-0.5">Top in returnship sector</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#777985] uppercase">Learning Engagement</span>
              <h4 className="text-xl font-bold text-[#A84F70] mt-1">84%</h4>
              <p className="text-[10px] text-[#777985] mt-0.5">Completed at least 1 course</p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 10. FEEDBACK & COMPLAINTS */}
      {/* ========================================================================= */}
      {activeSection === 'feedback' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#A84F70]" />
              <span>Feedback & Candidate Inquiries</span>
            </h3>
            <p className="text-xs text-[#777985]">Candidate suggestions, employer requests, and technical tickets.</p>
          </div>

          <div className="space-y-3">
            {tickets.length > 0 ? (
              tickets.map((item) => (
                <div key={item.id} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-[#243B5A]">
                        {item.user?.profile?.fullName || item.user?.email || 'Platform User'}
                      </span>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        item.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-[#243B5A] mt-1">{item.ticketNumber} • {item.category}</h4>
                    <p className="text-xs text-[#777985] mt-1">{item.reason}</p>
                  </div>
                  <button
                    onClick={() => {
                      setReviewingTicket(item);
                      setAdminNoteInput(item.adminNote || '');
                      setAdminResponseInput(item.adminResponse || '');
                    }}
                    className="px-3 py-1 rounded-lg border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED]"
                  >
                    Review
                  </button>
                </div>
              ))
            ) : (
              <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985]">
                No feedback or candidate inquiries submitted yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 11. SYSTEM SETTINGS */}
      {/* ========================================================================= */}
      {activeSection === 'settings' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#243B5A]" />
              <span>Platform Configuration & Security Policies</span>
            </h3>
            <p className="text-xs text-[#777985]">Configure system-wide parameters, RLS enforcement, and notification broadcasts.</p>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#243B5A]">Recruiter Pre-Verification Gate</h4>
                <p className="text-[11px] text-[#777985]">Require administrator verification before recruiters can post returnships.</p>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 text-[#243B5A] rounded" />
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#243B5A]">Strict Medical Isolation</h4>
                <p className="text-[11px] text-[#777985]">Prevent all corporate and administrator access to personal clinical ultrasound scans.</p>
              </div>
              <input type="checkbox" defaultChecked disabled className="w-4 h-4 text-emerald-600 rounded" />
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#243B5A]">Real-Time Notifications WebSocket</h4>
                <p className="text-[11px] text-[#777985]">Broadcast job approval, interview invitations, and application updates.</p>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 text-[#243B5A] rounded" />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 14. ADMINISTRATOR PROFILE (Basic Administrative Account Info Only)        */}
      {/* ========================================================================= */}
      {activeSection === 'profile' && (
        <div className="space-y-6 animate-fade-in">
          {/* Header Card */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white font-bold flex items-center justify-center text-xl shadow-md border border-white/20">
                  {currentUser?.profile?.fullName?.charAt(0) || currentUser?.email?.charAt(0).toUpperCase() || 'A'}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-playfair text-xl sm:text-2xl font-bold text-[#243B5A]">
                      {currentUser?.profile?.fullName || 'Platform Administrator'}
                    </h2>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30 uppercase">
                      ROLE: ADMIN
                    </span>
                  </div>
                  <p className="text-xs text-[#777985] mt-1 font-mono">
                    Username: {currentUser?.email?.split('@')[0] || 'admin'} • ID: {currentUser?.id || 'usr-admin-elena'}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold self-start sm:self-center">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Account Status: Active & Verified</span>
              </div>
            </div>

            {/* Basic Administrative Information Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] mb-1">
                  Administrator Name
                </div>
                <div className="text-sm font-bold text-[#243B5A]">
                  {currentUser?.profile?.fullName || 'Elena Rostova'}
                </div>
                <div className="text-[10px] text-[#777985] mt-0.5">Primary platform operator</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] mb-1">
                  Administrative Username
                </div>
                <div className="text-sm font-bold text-[#243B5A] font-mono">
                  {currentUser?.email?.split('@')[0] || 'admin'}
                </div>
                <div className="text-[10px] text-[#777985] mt-0.5">Used for admin sign in</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] mb-1">
                  Recovery Email
                </div>
                <div className="text-sm font-bold text-[#243B5A] truncate">
                  {currentUser?.email || 'admin.elena@careerbridge.org'}
                </div>
                <div className="text-[10px] text-[#777985] mt-0.5">Password reset & audit alerts</div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#777985] mb-1">
                  Account Status
                </div>
                <div className="text-sm font-bold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Authorized Super-Admin</span>
                </div>
                <div className="text-[10px] text-[#777985] mt-0.5">Full governance permissions</div>
              </div>
            </div>
          </div>

          {/* Workflow Isolation & Role Separation Notice */}
          <div className="p-5 sm:p-6 rounded-3xl bg-[#E8F0F8]/50 border border-[#7696B8]/30 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#243B5A]" />
              <h4 className="text-xs font-black uppercase tracking-wider text-[#243B5A]">
                Strict Role Separation Policy
              </h4>
            </div>
            <p className="text-xs text-[#243B5A]/85 leading-relaxed">
              In accordance with Career Bridge platform architecture, <strong>Administrator accounts</strong> are strictly isolated from candidate and employer workflows. Administrative profiles contain only authentication and account credentials.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              <div className="p-3 rounded-xl bg-white border border-[#E9E4E5]">
                <div className="font-bold text-[#243B5A] flex items-center gap-1.5 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Platform Governance</span>
                </div>
                <div className="text-[11px] text-[#777985]">
                  Manage tickets, user journeys, job verification, healthcare directory, and system health.
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-[#E9E4E5]">
                <div className="font-bold text-[#243B5A] flex items-center gap-1.5 mb-1">
                  <Lock className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>No Candidate Tracking</span>
                </div>
                <div className="text-[11px] text-[#777985]">
                  Candidate work history, past compensation records, and resume files are never linked to Admin accounts.
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-[#E9E4E5]">
                <div className="font-bold text-[#243B5A] flex items-center gap-1.5 mb-1">
                  <HeartHandshake className="w-3.5 h-3.5 text-[#7696B8]" />
                  <span>No Maternity Prompts</span>
                </div>
                <div className="text-[11px] text-[#777985]">
                  Maternity details, childcare preferences, and health trackers are strictly reserved for Returning Professionals.
                </div>
              </div>
            </div>
          </div>

          {/* Administrative Security & Session Audit */}
          <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            <div className="pb-3 border-b border-[#E9E4E5] flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#243B5A] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#A84F70]" />
                  <span>Security & Access Controls</span>
                </h4>
                <p className="text-xs text-[#777985] mt-0.5">Active cryptographic session and privileges.</p>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                TLS 1.3 / AES-256 Active
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-[#E9E4E5]/60">
                <span className="text-[#777985] font-medium">Authentication Protocol:</span>
                <span className="font-bold text-[#243B5A]">Bcrypt Hash + Secure JWT Bearer Token</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#E9E4E5]/60">
                <span className="text-[#777985] font-medium">Role-Based Access Control (RBAC):</span>
                <span className="font-bold text-emerald-700">Enforced by Server Routes & Database RBAC</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#E9E4E5]/60">
                <span className="text-[#777985] font-medium">Public Self-Registration:</span>
                <span className="font-bold text-rose-700">Disabled (Authorized Admin Provisioning Only)</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#777985] font-medium">Session Scope:</span>
                <span className="font-bold text-[#243B5A]">Platform-Wide Administrative Console</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
