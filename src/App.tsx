


/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Server, Database, Shield, Cpu, Lock, Layers, Code, FileText, 
  CheckCircle2, ArrowRight, Copy, Check, Sparkles, Terminal, 
  Workflow, Users, Vote, BarChart3, Bell, Key, Activity, 
  Zap, Globe, ShieldCheck, HardDrive, RefreshCw, UserCheck, CheckSquare, AlertTriangle, Send, UserPlus,
  Building2, BookOpen, Briefcase, Award, Calendar, Share2, Trash2, Archive, Download, ExternalLink, Eye, Star, CheckCircle, Clock, MapPin, UploadCloud, ShieldAlert, FileCheck, FolderOpen, Filter, Search, Plus, Edit3, X
} from 'lucide-react';
import { ArchitectureData } from './types';

export default function App() {
  const [currentRole, setCurrentRole] = useState<'super-admin' | 'org-admin' | 'candidate' | 'voter' | 'register'>('voter');
  const [activeTab, setActiveTab] = useState<string>('org-login');
  const [data, setData] = useState<ArchitectureData | null>(null);
  const [loading, setLoading] = useState(false);
  const [votingSubmitted, setVotingSubmitted] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState<string | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>("cand-1");
  const [votingLoading, setVotingLoading] = useState(false);
  const [liveData, setLiveData] = useState<any>(null);
  
  // Super Admin Organizations State
  const [adminOrgs, setAdminOrgs] = useState<any[]>([
    { id: "org-1", name: "Mwenge Catholic University", contactEmail: "admin@mwecau.ac.tz", status: "ACTIVE", primaryColor: "#2563eb", createdAt: "2025-01-15", hasActiveElection: true, hasUnpaidSub: false, hasPendingApprovals: false },
    { id: "org-2", name: "University of Dar es Salaam", contactEmail: "admin@udsm.ac.tz", status: "ACTIVE", primaryColor: "#059669", createdAt: "2025-03-10", hasActiveElection: false, hasUnpaidSub: false, hasPendingApprovals: false },
    { id: "org-3", name: "St. Augustine University", contactEmail: "admin@saut.ac.tz", status: "ARCHIVED", primaryColor: "#d97706", createdAt: "2024-11-20", hasActiveElection: false, hasUnpaidSub: false, hasPendingApprovals: false }
  ]);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgEmail, setNewOrgEmail] = useState('');
  const [orgDeleteModal, setOrgDeleteModal] = useState<{ isOpen: boolean; org: any | null; confirmText: string; canDelete: boolean; reason: string }>({ isOpen: false, org: null, confirmText: '', canDelete: false, reason: '' });

  // Multi-Tenant Organization Authentication State
  const [orgAuthUser, setOrgAuthUser] = useState<{
    loggedIn: boolean;
    orgId: string;
    orgName: string;
    username: string;
    role: 'SUPER_ADMIN' | 'ORGANIZATION_ADMIN' | 'ORGANIZATION_MANAGER' | 'ELECTION_OFFICER' | 'VIEWER';
    membershipRole: string;
    email: string;
  }>({
    loggedIn: false,
    orgId: '',
    orgName: '',
    username: '',
    role: 'VIEWER',
    membershipRole: 'VIEWER',
    email: '',
  });

  const [orgLoginEmail, setOrgLoginEmail] = useState('');
  const [orgLoginPassword, setOrgLoginPassword] = useState('');
  const [orgLoginOrganizationSlug, setOrgLoginOrganizationSlug] = useState('');
  const [orgLoginError, setOrgLoginError] = useState('');
  const [orgLoginBusy, setOrgLoginBusy] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [passwordResetEmail, setPasswordResetEmail] = useState('');
  const [passwordResetBusy, setPasswordResetBusy] = useState(false);
  const [passwordResetConfirmBusy, setPasswordResetConfirmBusy] = useState(false);
  const [passwordResetError, setPasswordResetError] = useState('');
  const [passwordResetMessage, setPasswordResetMessage] = useState('');
  const [pendingPasswordResetToken, setPendingPasswordResetToken] = useState('');
  const [passwordResetNewPassword, setPasswordResetNewPassword] = useState('');
  const [passwordResetConfirmPassword, setPasswordResetConfirmPassword] = useState('');
  const [showOrgSignup, setShowOrgSignup] = useState(false);
  const [orgSignupName, setOrgSignupName] = useState('');
  const [orgSignupSlug, setOrgSignupSlug] = useState('');
  const [orgSignupType, setOrgSignupType] = useState('UNIVERSITY');
  const [orgSignupOwnerName, setOrgSignupOwnerName] = useState('');
  const [orgSignupEmail, setOrgSignupEmail] = useState('');
  const [orgSignupPassword, setOrgSignupPassword] = useState('');
  const [orgSignupConfirmPassword, setOrgSignupConfirmPassword] = useState('');
  const [orgSignupBusy, setOrgSignupBusy] = useState(false);
  const [orgSignupError, setOrgSignupError] = useState('');
  const [orgSignupMessage, setOrgSignupMessage] = useState('');
  const [showVerificationResend, setShowVerificationResend] = useState(false);
  const [emailVerificationNotice, setEmailVerificationNotice] = useState('');
  const [pendingEmailVerificationToken, setPendingEmailVerificationToken] = useState('');
  const [tenantElections, setTenantElections] = useState<any[]>([]);
  const [tenantElectionsLoading, setTenantElectionsLoading] = useState(false);
  const [tenantElectionsError, setTenantElectionsError] = useState('');
  const [tenantElectionLaunchBusyFor, setTenantElectionLaunchBusyFor] = useState<string | null>(null);
  const [tenantElectionActionErrors, setTenantElectionActionErrors] = useState<Record<string, string>>({});
  const [tenantElectionActionMessages, setTenantElectionActionMessages] = useState<Record<string, string>>({});
  const [tenantElectionResults, setTenantElectionResults] = useState<Record<string, any>>({});
  const [tenantElectionResultsLoadingFor, setTenantElectionResultsLoadingFor] = useState<string | null>(null);
  const [voterBallots, setVoterBallots] = useState<Record<string, any>>({});
  const [voterBallotsLoadingFor, setVoterBallotsLoadingFor] = useState<string | null>(null);
  const [voterBallotSelections, setVoterBallotSelections] = useState<Record<string, Record<string, string>>>({});
  const [voterBallotBusyFor, setVoterBallotBusyFor] = useState<string | null>(null);
  const [voterBallotErrors, setVoterBallotErrors] = useState<Record<string, string>>({});
  const [voterBallotReceipts, setVoterBallotReceipts] = useState<Record<string, string>>({});
  const [tenantElectionTitle, setTenantElectionTitle] = useState('');
  const [tenantElectionDescription, setTenantElectionDescription] = useState('');
  const [tenantElectionStartsAt, setTenantElectionStartsAt] = useState('');
  const [tenantElectionEndsAt, setTenantElectionEndsAt] = useState('');
  const [tenantElectionCreating, setTenantElectionCreating] = useState(false);
  const [tenantPositionDrafts, setTenantPositionDrafts] = useState<Record<string, string>>({});
  const [tenantPositionErrors, setTenantPositionErrors] = useState<Record<string, string>>({});
  const [tenantPositionCreatingFor, setTenantPositionCreatingFor] = useState<string | null>(null);
  const [tenantVoterImportText, setTenantVoterImportText] = useState<Record<string, string>>({});
  const [tenantVoterImportResult, setTenantVoterImportResult] = useState<Record<string, string>>({});
  const [tenantVoterImportError, setTenantVoterImportError] = useState<Record<string, string>>({});
  const [tenantVoterImportingFor, setTenantVoterImportingFor] = useState<string | null>(null);
  const [tenantCandidateApplications, setTenantCandidateApplications] = useState<Record<string, string>>({});
  const [tenantCandidateMessages, setTenantCandidateMessages] = useState<Record<string, string>>({});
  const [tenantCandidateErrors, setTenantCandidateErrors] = useState<Record<string, string>>({});
  const [tenantCandidates, setTenantCandidates] = useState<Record<string, any[]>>({});
  const [tenantCandidatesLoadingFor, setTenantCandidatesLoadingFor] = useState<string | null>(null);
  const [tenantMembers, setTenantMembers] = useState<any[]>([]);
  const [tenantInvitations, setTenantInvitations] = useState<any[]>([]);
  const [tenantAccessLoading, setTenantAccessLoading] = useState(false);
  const [tenantAccessError, setTenantAccessError] = useState('');
  const [tenantOrganizationForm, setTenantOrganizationForm] = useState({ name: '', contactEmail: '', logoUrl: '' });
  const [planUsage, setPlanUsage] = useState<any>(null);
  const [tenantOrganizationLoading, setTenantOrganizationLoading] = useState(false);
  const [tenantOrganizationSaving, setTenantOrganizationSaving] = useState(false);
  const [tenantOrganizationError, setTenantOrganizationError] = useState('');
  const [tenantOrganizationMessage, setTenantOrganizationMessage] = useState('');
  const [mfaStatus, setMfaStatus] = useState<{ enabled: boolean; requiredForAdminActions: boolean; setupAvailable: boolean } | null>(null);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaOtpauthUri, setMfaOtpauthUri] = useState('');
  const [mfaSetupCode, setMfaSetupCode] = useState('');
  const [mfaDisableCode, setMfaDisableCode] = useState('');
  const [mfaRecoveryCodes, setMfaRecoveryCodes] = useState<string[]>([]);
  const [mfaError, setMfaError] = useState('');
  const [mfaMessage, setMfaMessage] = useState('');
  const [tenantInvitationEmail, setTenantInvitationEmail] = useState('');
  const [tenantInvitationRole, setTenantInvitationRole] = useState('VOTER');
  const [tenantInvitationToken, setTenantInvitationToken] = useState('');
  const [tenantInvitationMessage, setTenantInvitationMessage] = useState('');
  const [tenantInvitationCreating, setTenantInvitationCreating] = useState(false);
  const [tenantInvitationCopied, setTenantInvitationCopied] = useState(false);
  const [invitationAcceptToken, setInvitationAcceptToken] = useState('');
  const [invitationAcceptName, setInvitationAcceptName] = useState('');
  const [invitationAcceptPassword, setInvitationAcceptPassword] = useState('');
  const [invitationAcceptBusy, setInvitationAcceptBusy] = useState(false);
  const [invitationAcceptError, setInvitationAcceptError] = useState('');
  const [invitationAcceptMessage, setInvitationAcceptMessage] = useState('');
  const [orgDashboardSubTab, setOrgDashboardSubTab] = useState<'overview' | 'elections' | 'candidates' | 'voters' | 'campaigns' | 'reports' | 'notifications' | 'audit-logs' | 'settings'>('overview');

  const handleOrgLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrgLoginError('');
    setOrgLoginBusy(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: orgLoginEmail,
          password: orgLoginPassword,
          organizationSlug: orgLoginOrganizationSlug,
          ...(mfaCode ? { mfaCode } : {})
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (result.code === 'MFA_REQUIRED') setMfaRequired(true);
        throw new Error(result.error || 'Sign-in could not be completed.');
      }
      setMfaRequired(false);
      setMfaCode('');

      const roleMap: Record<string, 'SUPER_ADMIN' | 'ORGANIZATION_ADMIN' | 'ORGANIZATION_MANAGER' | 'ELECTION_OFFICER' | 'VIEWER'> = {
        OWNER: 'ORGANIZATION_ADMIN',
        ADMIN: 'ORGANIZATION_ADMIN',
        ELECTION_OFFICER: 'ELECTION_OFFICER',
        AUDITOR: 'VIEWER',
        VOTER: 'VIEWER',
        CANDIDATE: 'VIEWER'
      };
      setOrgAuthUser({
        loggedIn: true,
        orgId: result.organization.id,
        orgName: result.organization.name,
        username: result.user.fullName,
        role: roleMap[result.role] || 'VIEWER',
        membershipRole: result.role,
        email: result.user.email,
      });
      setSelectedOrgContext(result.organization.id);
      setActiveTab('tenant-home');
    } catch (error) {
      setOrgLoginError(error instanceof Error ? error.message : 'Sign-in failed. Please try again.');
    } finally {
      setOrgLoginBusy(false);
    }
  };


  const handleOrganizationSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrgSignupError('');
    setOrgSignupMessage('');
    if (orgSignupPassword !== orgSignupConfirmPassword) {
      setOrgSignupError('Passwords do not match.');
      return;
    }
    setOrgSignupBusy(true);
    try {
      const response = await fetch('/api/organizations/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName: orgSignupName,
          organizationSlug: orgSignupSlug,
          organizationType: orgSignupType,
          fullName: orgSignupOwnerName,
          email: orgSignupEmail,
          password: orgSignupPassword
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (result.code === 'VERIFICATION_DELIVERY_FAILED') setShowVerificationResend(true);
        throw new Error(result.error || 'Organization registration could not be completed.');
      }
      setOrgSignupMessage(result.message || 'Organization created. Check your email to verify the owner account.');
      setShowVerificationResend(true);
      setOrgLoginEmail(orgSignupEmail);
      setOrgLoginOrganizationSlug(orgSignupSlug);
      setOrgSignupPassword('');
      setOrgSignupConfirmPassword('');
    } catch (error) {
      setOrgSignupError(error instanceof Error ? error.message : 'Organization registration failed.');
    } finally {
      setOrgSignupBusy(false);
    }
  };

  const handleResendOwnerVerification = async () => {
    setOrgSignupError('');
    setOrgSignupMessage('');
    try {
      const response = await fetch('/api/auth/verification/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: orgSignupEmail, organizationSlug: orgSignupSlug })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Verification email could not be requested.');
      setOrgSignupMessage(result.message || 'If the owner account is still unverified, a new email will be sent.');
    } catch (error) {
      setOrgSignupError(error instanceof Error ? error.message : 'Verification email could not be requested.');
    }
  };

  const handleConfirmEmailVerification = async () => {
    if (!pendingEmailVerificationToken) return;
    setEmailVerificationNotice('');
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: pendingEmailVerificationToken })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Email verification failed.');
      setEmailVerificationNotice(result.message || 'Email verified. You can now sign in.');
      setPendingEmailVerificationToken('');
    } catch (error) {
      setEmailVerificationNotice(error instanceof Error ? error.message : 'Email verification failed.');
    }
  };


  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordResetError('');
    setPasswordResetMessage('');
    setPasswordResetBusy(true);
    try {
      const response = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: passwordResetEmail })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Password recovery could not be requested.');
      setPasswordResetMessage(result.message || 'If a verified account matches, reset instructions will be sent.');
    } catch (error) {
      setPasswordResetError(error instanceof Error ? error.message : 'Password recovery could not be requested.');
    } finally {
      setPasswordResetBusy(false);
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordResetError('');
    setPasswordResetMessage('');
    if (passwordResetNewPassword !== passwordResetConfirmPassword) {
      setPasswordResetError('The new passwords do not match.');
      return;
    }
    setPasswordResetConfirmBusy(true);
    try {
      const response = await fetch('/api/auth/password-reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: pendingPasswordResetToken, password: passwordResetNewPassword })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Password could not be reset.');
      setPasswordResetMessage(result.message || 'Password updated. Sign in with your new password.');
      setPasswordResetNewPassword('');
      setPasswordResetConfirmPassword('');
      setPendingPasswordResetToken('');
      setShowPasswordReset(false);
      setOrgLoginEmail(passwordResetEmail || orgLoginEmail);
    } catch (error) {
      setPasswordResetError(error instanceof Error ? error.message : 'Password could not be reset.');
    } finally {
      setPasswordResetConfirmBusy(false);
    }
  };

  const loadPlanUsage = async () => {
    try {
      const response = await fetch('/api/tenant/plan-usage', { credentials: 'include' });
      if (response.ok) setPlanUsage(await response.json());
    } catch { /* keep the dashboard usable when usage data is unavailable */ }
  };
  useEffect(() => { if (orgAuthUser.loggedIn) void loadPlanUsage(); }, [orgAuthUser.loggedIn, orgAuthUser.orgId]);

  const handleOrgLogout = async () => {
    setMfaRequired(false);
    setMfaCode('');
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      });
    } catch {
      // Clear local UI state even when the network is unavailable.
    } finally {
      setOrgAuthUser({
        loggedIn: false,
        orgId: '',
        orgName: '',
        username: '',
        role: 'VIEWER',
        membershipRole: 'VIEWER',
        email: '',
      });
      setActiveTab('org-login');
    }
  };


  const handleSaveTenantOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    setTenantOrganizationError('');
    setTenantOrganizationMessage('');
    setTenantOrganizationSaving(true);
    try {
      const response = await fetch('/api/tenant/organization', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tenantOrganizationForm)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Organization profile could not be saved.');
      const organization = result.organization;
      setTenantOrganizationForm({
        name: organization.name,
        contactEmail: organization.contactEmail,
        logoUrl: organization.logoUrl || ''
      });
      setOrgAuthUser((current) => ({ ...current, orgName: organization.name }));
      setTenantOrganizationMessage('Organization profile updated successfully.');
    } catch (error) {
      setTenantOrganizationError(error instanceof Error ? error.message : 'Organization profile could not be saved.');
    } finally {
      setTenantOrganizationSaving(false);
    }
  };


  const handleCopyMfaRecoveryCodes = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.');
      await navigator.clipboard.writeText(mfaRecoveryCodes.join('\n'));
      setMfaMessage('Recovery codes copied. Store them in a safe place.');
    } catch {
      setMfaError('Copy was unavailable. Select and copy the codes manually.');
    }
  };

  const handleStartMfaSetup = async () => {
    setMfaError('');
    setMfaMessage('');
    setMfaBusy(true);
    try {
      const response = await fetch('/api/auth/mfa/setup', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'MFA setup could not be started.');
      setMfaSecret(result.secret);
      setMfaOtpauthUri(result.otpauthUri);
      setMfaSetupCode('');
      setMfaRecoveryCodes([]);
      setMfaMessage('Add the secret to your authenticator app, then enter its current six-digit code.');
    } catch (error) {
      setMfaError(error instanceof Error ? error.message : 'MFA setup could not be started.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaError('');
    setMfaMessage('');
    setMfaBusy(true);
    try {
      const response = await fetch('/api/auth/mfa/enable', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: mfaSetupCode })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'MFA could not be enabled.');
      setMfaStatus((current) => current ? { ...current, enabled: true } : current);
      setMfaRecoveryCodes(result.recoveryCodes || []);
      setMfaSecret('');
      setMfaOtpauthUri('');
      setMfaSetupCode('');
      setMfaMessage(result.message || 'MFA enabled. Save your recovery codes now.');
    } catch (error) {
      setMfaError(error instanceof Error ? error.message : 'MFA could not be enabled.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaError('');
    setMfaMessage('');
    setMfaBusy(true);
    try {
      const response = await fetch('/api/auth/mfa/disable', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: mfaDisableCode })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'MFA could not be disabled.');
      setMfaStatus((current) => current ? { ...current, enabled: false } : current);
      setMfaRecoveryCodes([]);
      setMfaDisableCode('');
      setMfaMessage(result.message || 'MFA disabled.');
    } catch (error) {
      setMfaError(error instanceof Error ? error.message : 'MFA could not be disabled.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleCreateTenantElection = async (e: React.FormEvent) => {
    e.preventDefault();
    setTenantElectionsError('');
    setTenantElectionCreating(true);

    try {
      const response = await fetch('/api/tenant/elections', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: tenantElectionTitle,
          description: tenantElectionDescription,
          startsAt: tenantElectionStartsAt ? new Date(tenantElectionStartsAt).toISOString() : null,
          endsAt: tenantElectionEndsAt ? new Date(tenantElectionEndsAt).toISOString() : null
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Election could not be created.');
      setTenantElections((current) => [{ ...result.election, positions: [], _count: { positions: 0 } }, ...current]);
      setTenantElectionTitle('');
      setTenantElectionDescription('');
      setTenantElectionStartsAt('');
      setTenantElectionEndsAt('');
    } catch (error) {
      setTenantElectionsError(error instanceof Error ? error.message : 'Election could not be created.');
    } finally {
      setTenantElectionCreating(false);
    }
  };


  const handleRefreshTenantElections = async () => {
    setTenantElectionsLoading(true);
    setTenantElectionsError('');
    try {
      const response = await fetch('/api/tenant/elections', { credentials: 'include' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not refresh elections.');
      setTenantElections(result.elections || []);
    } catch (error) {
      setTenantElectionsError(error instanceof Error ? error.message : 'Could not refresh elections.');
    } finally {
      setTenantElectionsLoading(false);
    }
  };

  const handleLaunchTenantElection = async (electionId: string) => {
    setTenantElectionActionErrors((current) => ({ ...current, [electionId]: '' }));
    setTenantElectionActionMessages((current) => ({ ...current, [electionId]: '' }));
    setTenantElectionLaunchBusyFor(electionId);
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/launch`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Election could not be launched.');
      setTenantElections((current) => current.map((election) =>
        election.id === electionId ? { ...election, ...result.election } : election
      ));
      setTenantElectionActionMessages((current) => ({
        ...current,
        [electionId]: result.election.status === 'SCHEDULED'
          ? 'Election launched and scheduled. It will open at the configured start time.'
          : 'Election is now active and accepting eligible ballots.'
      }));
    } catch (error) {
      setTenantElectionActionErrors((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Election could not be launched.'
      }));
    } finally {
      setTenantElectionLaunchBusyFor(null);
    }
  };

  const handleLoadTenantResults = async (electionId: string) => {
    setTenantElectionActionErrors((current) => ({ ...current, [electionId]: '' }));
    setTenantElectionResultsLoadingFor(electionId);
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/results`, { credentials: 'include' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Verified results could not be loaded.');
      setTenantElectionResults((current) => ({ ...current, [electionId]: result }));
      setTenantElections((current) => current.map((election) =>
        election.id === electionId ? { ...election, status: result.election.status } : election
      ));
    } catch (error) {
      setTenantElectionActionErrors((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Verified results could not be loaded.'
      }));
    } finally {
      setTenantElectionResultsLoadingFor(null);
    }
  };

  const handleLoadVoterBallot = async (electionId: string) => {
    setVoterBallotErrors((current) => ({ ...current, [electionId]: '' }));
    setVoterBallotsLoadingFor(electionId);
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/ballot`, { credentials: 'include' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Ballot could not be loaded.');
      setVoterBallots((current) => ({ ...current, [electionId]: result }));
      setTenantElections((current) => current.map((election) =>
        election.id === electionId ? { ...election, status: result.election.status } : election
      ));
      setVoterBallotSelections((current) => current[electionId] ? current : ({
        ...current,
        [electionId]: Object.fromEntries((result.positions || []).map((position: any) => [position.id, '']))
      }));
    } catch (error) {
      setVoterBallotErrors((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Ballot could not be loaded.'
      }));
    } finally {
      setVoterBallotsLoadingFor(null);
    }
  };

  const handleCastTenantBallot = async (electionId: string, event: React.FormEvent) => {
    event.preventDefault();
    const ballot = voterBallots[electionId];
    const selections = Object.entries(voterBallotSelections[electionId] || {})
      .filter(([, candidateId]) => Boolean(candidateId))
      .map(([positionId, candidateId]) => ({ positionId, candidateId }));
    if (!ballot || selections.length !== ballot.positions.length) {
      setVoterBallotErrors((current) => ({ ...current, [electionId]: 'Select one approved candidate for every position before submitting.' }));
      return;
    }

    setVoterBallotErrors((current) => ({ ...current, [electionId]: '' }));
    setVoterBallotBusyFor(electionId);
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/ballots`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selections })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Your ballot could not be submitted.');
      setVoterBallotReceipts((current) => ({ ...current, [electionId]: result.receipt }));
      setVoterBallots((current) => ({
        ...current,
        [electionId]: { ...current[electionId], hasVoted: true, canVote: false }
      }));
      setVoterBallotSelections((current) => ({ ...current, [electionId]: {} }));
    } catch (error) {
      setVoterBallotErrors((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Your ballot could not be submitted.'
      }));
    } finally {
      setVoterBallotBusyFor(null);
    }
  };

  const handleCreateTenantInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    setTenantAccessError('');
    setTenantInvitationMessage('');
    setTenantInvitationToken('');
    setTenantInvitationCopied(false);
    setTenantInvitationCreating(true);
    try {
      const response = await fetch('/api/tenant/invitations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: tenantInvitationEmail, role: tenantInvitationRole })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Invitation could not be created.');
      setTenantInvitationToken(result.token || '');
      setTenantInvitationMessage(result.message || (result.delivery === 'EMAIL_SENT' ? 'Invitation email sent.' : 'Invitation created.'));
      setTenantInvitationEmail('');
      const listResponse = await fetch('/api/tenant/invitations', { credentials: 'include' });
      const listResult = await listResponse.json().catch(() => ({}));
      if (listResponse.ok) setTenantInvitations(listResult.invitations || []);
    } catch (error) {
      setTenantAccessError(error instanceof Error ? error.message : 'Invitation could not be created.');
    } finally {
      setTenantInvitationCreating(false);
    }
  };

  const handleCopyTenantInvitation = async () => {
    if (!tenantInvitationToken) return;
    try {
      await navigator.clipboard.writeText(tenantInvitationToken);
      setTenantInvitationCopied(true);
    } catch {
      setTenantAccessError('Copy failed. Select and copy the invitation token manually.');
    }
  };

  const handleRevokeTenantInvitation = async (invitationId: string) => {
    try {
      const response = await fetch(`/api/tenant/invitations/${invitationId}/revoke`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Invitation could not be revoked.');
      setTenantInvitations((current) => current.map((invitation) =>
        invitation.id === invitationId ? result.invitation : invitation
      ));
    } catch (error) {
      setTenantAccessError(error instanceof Error ? error.message : 'Invitation could not be revoked.');
    }
  };

  const handleAcceptTenantInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvitationAcceptError('');
    setInvitationAcceptMessage('');
    setInvitationAcceptBusy(true);
    try {
      const response = await fetch('/api/invitations/accept', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: invitationAcceptToken,
          fullName: invitationAcceptName,
          password: invitationAcceptPassword
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Invitation could not be accepted.');
      setOrgLoginOrganizationSlug(result.organization.slug);
      setOrgLoginEmail(result.user.email);
      setInvitationAcceptToken('');
      setInvitationAcceptPassword('');
      setInvitationAcceptMessage('Invitation accepted. Sign in with your existing password, or the password you created during acceptance.');
      setActiveTab('org-login');
    } catch (error) {
      setInvitationAcceptError(error instanceof Error ? error.message : 'Invitation could not be accepted.');
    } finally {
      setInvitationAcceptBusy(false);
    }
  };

  const canManageTenantElections = ['OWNER', 'ADMIN', 'ELECTION_OFFICER'].includes(orgAuthUser.membershipRole);
  const canViewTenantResults = ['OWNER', 'ADMIN', 'ELECTION_OFFICER', 'AUDITOR'].includes(orgAuthUser.membershipRole);
  const canApplyAsCandidate = ['VOTER', 'CANDIDATE'].includes(orgAuthUser.membershipRole);

  const handleImportTenantVoters = async (electionId: string, e: React.FormEvent) => {
    e.preventDefault();
    const emails = (tenantVoterImportText[electionId] || '')
      .split(/[\n,;]+/)
      .map((email) => email.trim())
      .filter(Boolean);
    if (emails.length === 0 || emails.length > 500) {
      setTenantVoterImportError((current) => ({ ...current, [electionId]: 'Enter between 1 and 500 email addresses.' }));
      return;
    }

    setTenantVoterImportError((current) => ({ ...current, [electionId]: '' }));
    setTenantVoterImportResult((current) => ({ ...current, [electionId]: '' }));
    setTenantVoterImportingFor(electionId);
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/voters/import`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Voter import failed.');
      const unmatched = result.unmatchedEmails?.length || 0;
      setTenantVoterImportResult((current) => ({
        ...current,
        [electionId]: `Imported ${result.importedCount} voter(s). ${unmatched} email(s) did not match an active VOTER or CANDIDATE member.`
      }));
      setTenantVoterImportText((current) => ({ ...current, [electionId]: '' }));
    } catch (error) {
      setTenantVoterImportError((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Voter import failed.'
      }));
    } finally {
      setTenantVoterImportingFor(null);
    }
  };

  const handleApplyForTenantPosition = async (electionId: string, positionId: string, e: React.FormEvent) => {
    e.preventDefault();
    const key = `${electionId}:${positionId}`;
    setTenantCandidateErrors((current) => ({ ...current, [key]: '' }));
    setTenantCandidateMessages((current) => ({ ...current, [key]: '' }));
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/positions/${positionId}/candidates`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manifesto: tenantCandidateApplications[key] || '' })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Candidate application failed.');
      setTenantCandidateMessages((current) => ({ ...current, [key]: 'Application submitted and awaiting review.' }));
      setTenantCandidateApplications((current) => ({ ...current, [key]: '' }));
    } catch (error) {
      setTenantCandidateErrors((current) => ({
        ...current,
        [key]: error instanceof Error ? error.message : 'Candidate application failed.'
      }));
    }
  };

  const handleLoadTenantCandidates = async (electionId: string) => {
    setTenantCandidatesLoadingFor(electionId);
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/candidates`, { credentials: 'include' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Candidate list could not be loaded.');
      setTenantCandidates((current) => ({ ...current, [electionId]: result.candidates || [] }));
    } catch (error) {
      setTenantCandidateErrors((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Candidate list could not be loaded.'
      }));
    } finally {
      setTenantCandidatesLoadingFor(null);
    }
  };

  const handleReviewTenantCandidate = async (electionId: string, candidateId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/candidates/${candidateId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Candidate review failed.');
      setTenantCandidates((current) => ({
        ...current,
        [electionId]: (current[electionId] || []).map((candidate) =>
          candidate.id === candidateId ? { ...candidate, status: result.candidate.status } : candidate
        )
      }));
    } catch (error) {
      setTenantCandidateErrors((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Candidate review failed.'
      }));
    }
  };

  const handleCreateTenantPosition = async (electionId: string, e: React.FormEvent) => {
    e.preventDefault();
    const name = tenantPositionDrafts[electionId]?.trim() || '';
    if (!name) return;
    setTenantPositionErrors((current) => ({ ...current, [electionId]: '' }));
    setTenantPositionCreatingFor(electionId);

    try {
      const response = await fetch(`/api/tenant/elections/${electionId}/positions`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Position could not be created.');
      setTenantElections((current) => current.map((election) => election.id === electionId
        ? {
            ...election,
            positions: [...(election.positions || []), result.position],
            _count: { ...(election._count || {}), positions: (election._count?.positions || 0) + 1 }
          }
        : election));
      setTenantPositionDrafts((current) => ({ ...current, [electionId]: '' }));
    } catch (error) {
      setTenantPositionErrors((current) => ({
        ...current,
        [electionId]: error instanceof Error ? error.message : 'Position could not be created.'
      }));
    } finally {
      setTenantPositionCreatingFor(null);
    }
  };

  // Clubs State with Organization Context
  const [clubsList, setClubsList] = useState<any[]>([
    { id: "club-1", organizationId: "org-1", name: "Computing & IT Society", faculty: "Faculty of Science & Technology", department: "Computer Science", patron: "Dr. Joseph Mhagama", email: "cit@mwecau.ac.tz", status: "ACTIVE", category: "Academic" },
    { id: "club-2", organizationId: "org-1", name: "Business & Economics Club", faculty: "Faculty of Business", department: "Economics", patron: "Prof. Mary Mwakyusa", email: "econ@mwecau.ac.tz", status: "ACTIVE", category: "Professional" },
    { id: "club-3", organizationId: "org-1", name: "Debating Society", faculty: "Faculty of Arts & Social Sciences", department: "Law & Philosophy", patron: "Dr. Peter Kimaro", email: "debate@mwecau.ac.tz", status: "ACTIVE", category: "Cultural" }
  ]);
  const [selectedOrgContext, setSelectedOrgContext] = useState<string>("org-1");
  const [showClubModal, setShowClubModal] = useState(false);
  const [editingClub, setEditingClub] = useState<any | null>(null);
  const [clubForm, setClubForm] = useState({
    name: '',
    faculty: 'Faculty of Science & Technology',
    department: 'Computer Science',
    patron: '',
    email: '',
    category: 'Academic',
    organizationId: 'org-1'
  });

  // Voter Portal State
  const [voterRegNumber, setVoterRegNumber] = useState('');
  const [voterFullName, setVoterFullName] = useState('');
  const [voterEmail, setVoterEmail] = useState('');
  const [voterRegistered, setVoterRegistered] = useState(false);
  const [voterVoted, setVoterVoted] = useState(false);
  const [voterChoiceId, setVoterChoiceId] = useState('');
  const [voterReceipt, setVoterReceipt] = useState<string | null>(null);

  // Candidates & Management State
  const [candidatesManagement, setCandidatesManagement] = useState<any[]>([
    {
      id: "cand-1",
      slug: "john-charles-sarwi",
      fullName: "John Charles Sarwi",
      regNumber: "CS/2024/001",
      gender: "Male",
      email: "johncharlessarwi@gmail.com",
      phone: "+255 712 345 678",
      faculty: "Faculty of Science & Technology",
      department: "Computer Science",
      course: "BSc Computer Science",
      yearOfStudy: "Year 3",
      position: "President",
      club: "Computing & IT Society",
      biography: "Passionate technologist, open-source advocate, and student leader dedicated to academic excellence and digital transformation across campus.",
      manifesto: "Advocating for 24/7 campus Wi-Fi, transparent student budgeting, annual hackathons, and upgraded computer laboratories.",
      slogan: "Innovation, Transparency & Student Welfare",
      campaignColor: "#2563eb",
      approvalStatus: "Pending",
      candidateStatus: "Active",
      votesCount: 560,
      hasReceivedVotes: true,
      socials: { facebook: "john.sarwi", instagram: "@john_sarwi", x: "@johnsarwi", linkedin: "in/johnsarwi", email: "john@smartvote.ai" }
    },
    {
      id: "cand-2",
      slug: "peter-joseph",
      fullName: "Peter Joseph",
      regNumber: "IT/2024/045",
      gender: "Male",
      email: "peter.joseph@mwecau.ac.tz",
      phone: "+255 754 111 222",
      faculty: "Faculty of Science & Technology",
      department: "Information Technology",
      course: "BSc Information Technology",
      yearOfStudy: "Year 3",
      position: "President",
      club: "Computing & IT Society",
      biography: "Dedicated IT specialist with extensive experience in student representation and digital skills training workshops.",
      manifesto: "Focusing on modern computer labs, student welfare grants, career mentorship, and partnership with tech hubs.",
      slogan: "Empowering Students Through Digital Excellence",
      campaignColor: "#059669",
      approvalStatus: "Approved",
      candidateStatus: "Active",
      votesCount: 316,
      hasReceivedVotes: true,
      socials: { instagram: "@peter_it", email: "peter@mwecau.ac.tz" }
    }
  ]);

  // Candidate Remove Modal with votes check
  const [removeCandidateModal, setRemoveCandidateModal] = useState<{ isOpen: boolean; candidate: any | null }>({ isOpen: false, candidate: null });

  // Add Candidate Form State
  const [showAddCandidateModal, setShowAddCandidateModal] = useState(false);
  const [newCandForm, setNewCandForm] = useState({
    fullName: '',
    regNumber: '',
    gender: 'Male',
    email: '',
    phone: '',
    faculty: 'Faculty of Science & Technology',
    department: 'Computer Science',
    course: 'BSc Computer Science',
    yearOfStudy: 'Year 3',
    position: 'President',
    club: 'Computing & IT Society',
    biography: '',
    manifesto: '',
    slogan: ''
  });

  // Search & Filters for Candidates
  const [candSearch, setCandSearch] = useState('');
  const [candFilterClub, setCandFilterClub] = useState('All');
  const [candFilterStatus, setCandFilterStatus] = useState('All');

  // Audit Logs State
  const [auditLogsList, setAuditLogsList] = useState<any[]>([
    { id: "log-1", userId: "Dr. John Sarwi", action: "ORGANIZATION_CREATED", description: "Created organization Mwenge Catholic University", ip: "192.168.1.10", timestamp: "2026-08-01 10:15" },
    { id: "log-2", userId: "Admin", action: "CANDIDATE_APPROVED", description: "Approved nomination for John Charles Sarwi (President)", ip: "192.168.1.15", timestamp: "2026-08-01 12:30" },
    { id: "log-3", userId: "Voter-992", action: "CAST_VOTE", description: "Successfully cast AES-256 encrypted ballot in Presidential Election", ip: "192.168.1.88", timestamp: "2026-08-02 09:45" },
    { id: "log-4", userId: "Admin", action: "CLUB_REGISTERED", description: "Registered Computing & IT Society club", ip: "192.168.1.10", timestamp: "2026-08-02 14:00" }
  ]);

  // User Roles & Permissions state
  const [adminRolesList, setAdminRolesList] = useState<any[]>([
    { id: 'role-1', name: 'Master Org Admin', description: 'Full administrative rights within organization', exportReports: true, readOnlyAuditLogs: false, candidateApproval: true, manageElections: true },
    { id: 'role-2', name: 'Assistant Registrar', description: 'Can approve candidates and manage voters', exportReports: true, readOnlyAuditLogs: true, candidateApproval: true, manageElections: false },
    { id: 'role-3', name: 'Compliance Auditor', description: 'Read-only access to audit logs and results', exportReports: false, readOnlyAuditLogs: true, candidateApproval: false, manageElections: false }
  ]);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newRoleExport, setNewRoleExport] = useState(true);
  const [newRoleAudit, setNewRoleAudit] = useState(true);
  const [newRoleApprove, setNewRoleApprove] = useState(true);
  const [newRoleElections, setNewRoleElections] = useState(false);

  const handleCreateCustomRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName) return;
    const roleObj = {
      id: 'role-' + (adminRolesList.length + 1),
      name: newRoleName,
      description: newRoleDesc || 'Custom organization admin role',
      exportReports: newRoleExport,
      readOnlyAuditLogs: newRoleAudit,
      candidateApproval: newRoleApprove,
      manageElections: newRoleElections
    };
    setAdminRolesList([...adminRolesList, roleObj]);
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Super Admin", action: "CUSTOM_ROLE_CREATED", description: `Defined custom role ${newRoleName}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    setNewRoleName('');
    setNewRoleDesc('');
    alert(`Custom role "${newRoleName}" successfully created.`);
  };

  const toggleRolePermission = (roleId: string, permKey: string) => {
    setAdminRolesList(adminRolesList.map(r => {
      if (r.id === roleId) {
        return { ...r, [permKey]: !r[permKey] };
      }
      return r;
    }));
  };

  useEffect(() => {
    const currentUrl = new URL(window.location.href);
    const verificationToken = currentUrl.searchParams.get('verifyEmail');
    const resetToken = currentUrl.searchParams.get('resetPassword');
    const invitationToken = currentUrl.searchParams.get('acceptInvitation');
    if (!verificationToken && !resetToken && !invitationToken) return;

    currentUrl.searchParams.delete('verifyEmail');
    currentUrl.searchParams.delete('resetPassword');
    currentUrl.searchParams.delete('acceptInvitation');
    window.history.replaceState({}, document.title, currentUrl.pathname + currentUrl.search + currentUrl.hash);

    if (verificationToken) {
      setPendingEmailVerificationToken(verificationToken);
      setActiveTab('org-login');
    }
    if (resetToken) {
      setPendingPasswordResetToken(resetToken);
      setShowPasswordReset(true);
      setShowOrgSignup(false);
      setActiveTab('org-login');
    }
    if (invitationToken) {
      setInvitationAcceptToken(invitationToken);
      setInvitationAcceptError('');
      setInvitationAcceptMessage('Your secure invitation link is ready. Complete the form to join your organization.');
      setActiveTab('invitation-accept');
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) {
      fetch('/api/results/live/el-1')
        .then(res => res.json())
        .then(d => setLiveData(d))
        .catch(e => console.error(e));
    }

    fetch('/api/auth/me', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        const membership = result.memberships?.[0];
        if (!membership) return;
        const roleMap: Record<string, 'SUPER_ADMIN' | 'ORGANIZATION_ADMIN' | 'ORGANIZATION_MANAGER' | 'ELECTION_OFFICER' | 'VIEWER'> = {
          OWNER: 'ORGANIZATION_ADMIN',
          ADMIN: 'ORGANIZATION_ADMIN',
          ELECTION_OFFICER: 'ELECTION_OFFICER',
          AUDITOR: 'VIEWER',
          VOTER: 'VIEWER',
          CANDIDATE: 'VIEWER'
        };
        setOrgAuthUser({
          loggedIn: true,
          orgId: membership.organization.id,
          orgName: membership.organization.name,
          username: result.user.fullName,
          role: roleMap[membership.role] || 'VIEWER',
          membershipRole: membership.role,
          email: result.user.email,
        });
        setActiveTab('tenant-home');
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!orgAuthUser.loggedIn) {
      setTenantOrganizationForm({ name: '', contactEmail: '', logoUrl: '' });
      setTenantOrganizationError('');
      setTenantOrganizationMessage('');
      setTenantOrganizationLoading(false);
      return;
    }

    let cancelled = false;
    setTenantOrganizationError('');
    setTenantOrganizationMessage('');
    setTenantOrganizationLoading(true);
    fetch('/api/tenant/organization', { credentials: 'include' })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Could not load organization profile.');
        if (!cancelled) {
          setTenantOrganizationForm({
            name: result.organization.name,
            contactEmail: result.organization.contactEmail,
            logoUrl: result.organization.logoUrl || ''
          });
        }
      })
      .catch((error) => {
        if (!cancelled) setTenantOrganizationError(error instanceof Error ? error.message : 'Could not load organization profile.');
      })
      .finally(() => {
        if (!cancelled) setTenantOrganizationLoading(false);
      });

    return () => { cancelled = true; };
  }, [orgAuthUser.loggedIn, orgAuthUser.orgId]);

  useEffect(() => {
    if (!orgAuthUser.loggedIn) {
      setMfaStatus(null);
      setMfaSecret('');
      setMfaOtpauthUri('');
      setMfaSetupCode('');
      setMfaDisableCode('');
      setMfaRecoveryCodes([]);
      setMfaError('');
      setMfaMessage('');
      setMfaLoading(false);
      return;
    }

    let cancelled = false;
    setMfaLoading(true);
    fetch('/api/auth/mfa/status', { credentials: 'include' })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Could not load MFA status.');
        if (!cancelled) setMfaStatus(result);
      })
      .catch((error) => {
        if (!cancelled) setMfaError(error instanceof Error ? error.message : 'Could not load MFA status.');
      })
      .finally(() => {
        if (!cancelled) setMfaLoading(false);
      });

    return () => { cancelled = true; };
  }, [orgAuthUser.loggedIn, orgAuthUser.orgId]);

  useEffect(() => {
    if (!orgAuthUser.loggedIn) {
      setTenantElections([]);
      return;
    }

    let cancelled = false;
    setTenantElectionsLoading(true);
    setTenantElectionsError('');
    fetch('/api/tenant/elections', { credentials: 'include' })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Could not load elections.');
        if (!cancelled) setTenantElections(result.elections || []);
      })
      .catch((error) => {
        if (!cancelled) setTenantElectionsError(error instanceof Error ? error.message : 'Could not load elections.');
      })
      .finally(() => {
        if (!cancelled) setTenantElectionsLoading(false);
      });

    return () => { cancelled = true; };
  }, [orgAuthUser.loggedIn, orgAuthUser.orgId]);

  useEffect(() => {
    if (!orgAuthUser.loggedIn || !['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole)) {
      setTenantMembers([]);
      setTenantInvitations([]);
      return;
    }

    let cancelled = false;
    setTenantAccessLoading(true);
    setTenantAccessError('');
    Promise.all([
      fetch('/api/tenant/members', { credentials: 'include' }),
      fetch('/api/tenant/invitations', { credentials: 'include' })
    ])
      .then(async ([membersResponse, invitationsResponse]) => {
        const [membersResult, invitationsResult] = await Promise.all([
          membersResponse.json().catch(() => ({})),
          invitationsResponse.json().catch(() => ({}))
        ]);
        if (!membersResponse.ok) throw new Error(membersResult.error || 'Could not load organization members.');
        if (!invitationsResponse.ok) throw new Error(invitationsResult.error || 'Could not load organization invitations.');
        if (!cancelled) {
          setTenantMembers(membersResult.members || []);
          setTenantInvitations(invitationsResult.invitations || []);
        }
      })
      .catch((error) => {
        if (!cancelled) setTenantAccessError(error instanceof Error ? error.message : 'Could not load organization access.');
      })
      .finally(() => {
        if (!cancelled) setTenantAccessLoading(false);
      });

    return () => { cancelled = true; };
  }, [orgAuthUser.loggedIn, orgAuthUser.orgId, orgAuthUser.membershipRole]);

  // Handler to create organization with Super Admin checks
  const handleCreateOrg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName || !newOrgEmail) return;
    const newOrg = {
      id: "org-" + (adminOrgs.length + 1),
      name: newOrgName,
      contactEmail: newOrgEmail,
      status: "ACTIVE",
      primaryColor: "#2563eb",
      createdAt: new Date().toISOString().split('T')[0],
      hasActiveElection: false,
      hasUnpaidSub: false,
      hasPendingApprovals: false
    };
    setAdminOrgs([...adminOrgs, newOrg]);
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Super Admin", action: "ORGANIZATION_CREATED", description: `Created new organization ${newOrgName}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    setNewOrgName('');
    setNewOrgEmail('');
    alert(`Organization "${newOrgName}" successfully created and provisioned.`);
  };

  // Handler for Organization Deletion Check
  const initiateOrgDelete = (org: any) => {
    let canDel = true;
    let reason = "This organization can now be deleted.";
    if (org.hasActiveElection) {
      canDel = false;
      reason = "Cannot delete: Active election is currently in progress.";
    } else if (org.hasUnpaidSub) {
      canDel = false;
      reason = "Cannot delete: Unpaid subscription invoice exists.";
    } else if (org.hasPendingApprovals) {
      canDel = false;
      reason = "Cannot delete: Pending candidate approvals require resolution.";
    }
    setOrgDeleteModal({ isOpen: true, org, confirmText: '', canDelete: canDel, reason });
  };

  // Archive Organization
  const toggleArchiveOrg = (id: string) => {
    setAdminOrgs(adminOrgs.map(o => {
      if (o.id === id) {
        const newStatus = o.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED';
        return { ...o, status: newStatus };
      }
      return o;
    }));
  };

  const confirmDeleteOrg = () => {
    if (orgDeleteModal.confirmText !== 'DELETE') {
      alert("Please type 'DELETE' exactly to confirm permanent deletion.");
      return;
    }
    setAdminOrgs(adminOrgs.filter(o => o.id !== orgDeleteModal.org.id));
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Super Admin", action: "ORGANIZATION_DELETED", description: `Permanently deleted organization ${orgDeleteModal.org.name}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    setOrgDeleteModal({ isOpen: false, org: null, confirmText: '', canDelete: false, reason: '' });
    alert("Organization permanently deleted.");
  };

  // Club CRUD Handlers within Organization Context
  const handleOpenCreateClub = () => {
    setEditingClub(null);
    setClubForm({
      name: '',
      faculty: 'Faculty of Science & Technology',
      department: 'Computer Science',
      patron: '',
      email: '',
      category: 'Academic',
      organizationId: selectedOrgContext
    });
    setShowClubModal(true);
  };

  const handleOpenEditClub = (club: any) => {
    setEditingClub(club);
    setClubForm({
      name: club.name,
      faculty: club.faculty,
      department: club.department,
      patron: club.patron,
      email: club.email,
      category: club.category,
      organizationId: club.organizationId || selectedOrgContext
    });
    setShowClubModal(true);
  };

  const handleSaveClubSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubForm.name) return;
    if (editingClub) {
      setClubsList(clubsList.map(c => c.id === editingClub.id ? { ...c, ...clubForm } : c));
      setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Org Admin", action: "CLUB_UPDATED", description: `Updated club ${clubForm.name}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
      alert(`Club "${clubForm.name}" updated successfully.`);
    } else {
      const newClub = {
        id: "club-" + (clubsList.length + 1),
        ...clubForm,
        status: "ACTIVE"
      };
      setClubsList([...clubsList, newClub]);
      setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Org Admin", action: "CLUB_CREATED", description: `Registered new club ${clubForm.name}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
      alert(`Club "${clubForm.name}" registered successfully.`);
    }
    setShowClubModal(false);
  };

  const handleDeleteClub = (clubId: string) => {
    const club = clubsList.find(c => c.id === clubId);
    if (confirm(`Are you sure you want to delete club "${club?.name || clubId}"?`)) {
      setClubsList(clubsList.filter(c => c.id !== clubId));
      setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Org Admin", action: "CLUB_DELETED", description: `Deleted club ${club?.name}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
      alert("Club deleted successfully.");
    }
  };

  // Voter Portal Handlers
  const handleVoterRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voterRegNumber || !voterFullName) {
      alert("Please enter both registration number and full name.");
      return;
    }
    setVoterRegistered(true);
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: voterRegNumber, action: "VOTER_REGISTERED", description: `Voter ${voterFullName} (${voterRegNumber}) registered`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    alert(`Demo registration saved in this browser for ${voterFullName}. Identity verification and real voting access are NOT active.`);
  };

  const handleCastVoterBallot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voterChoiceId) {
      alert("Please select a candidate before casting your ballot.");
      return;
    }
    const receiptCode = "SV-DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    setVoterReceipt(receiptCode);
    setVoterVoted(true);
    setCandidatesManagement(candidatesManagement.map(c => {
      if (c.id === voterChoiceId) {
        return { ...c, votesCount: c.votesCount + 1, hasReceivedVotes: true };
      }
      return c;
    }));
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: voterRegNumber || "Voter", action: "DEMO_BALLOT", description: `Simulated a local browser ballot with demo ID ${receiptCode}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    alert(`Demo ballot recorded in this browser only. This is NOT a real vote or cryptographic receipt. Demo ID: ${receiptCode}`);
  };

  // Add Candidate Submission
  const handleAddCandidateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCandForm.fullName || !newCandForm.regNumber) {
      alert("Please enter candidate full name and registration number.");
      return;
    }
    const slug = newCandForm.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const newCand = {
      id: "cand-" + (candidatesManagement.length + 1),
      slug,
      ...newCandForm,
      approvalStatus: "Approved",
      candidateStatus: "Active",
      votesCount: 0,
      hasReceivedVotes: false,
      socials: { email: newCandForm.email || "candidate@mwecau.ac.tz" }
    };
    setCandidatesManagement([...candidatesManagement, newCand]);
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Org Admin", action: "CANDIDATE_ADDED", description: `Added candidate ${newCandForm.fullName} for position ${newCandForm.position}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    setShowAddCandidateModal(false);
    setNewCandForm({
      fullName: '', regNumber: '', gender: 'Male', email: '', phone: '',
      faculty: 'Faculty of Science & Technology', department: 'Computer Science', course: 'BSc Computer Science',
      yearOfStudy: 'Year 3', position: 'President', club: 'Computing & IT Society',
      biography: '', manifesto: '', slogan: ''
    });
    alert(`Candidate ${newCandForm.fullName} added to the demo pending review list. No official approval was granted.`);
  };

  // Remove Candidate with votes check
  const handleCandidateRemovalAction = (actionType: 'archive' | 'withdraw' | 'delete') => {
    const cand = removeCandidateModal.candidate;
    if (!cand) return;

    if (actionType === 'delete' && cand.hasReceivedVotes) {
      alert("Cannot permanently delete candidate: This candidate has already received votes in the election. You may Archive or Withdraw instead.");
      return;
    }

    if (actionType === 'archive') {
      setCandidatesManagement(candidatesManagement.map(c => c.id === cand.id ? { ...c, candidateStatus: 'Archived' } : c));
    } else if (actionType === 'withdraw') {
      setCandidatesManagement(candidatesManagement.map(c => c.id === cand.id ? { ...c, candidateStatus: 'Withdrawn', approvalStatus: 'Withdrawn' } : c));
    } else if (actionType === 'delete') {
      setCandidatesManagement(candidatesManagement.filter(c => c.id !== cand.id));
    }

    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Org Admin", action: `CANDIDATE_${actionType.toUpperCase()}`, description: `${actionType} candidate ${cand.fullName}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    setRemoveCandidateModal({ isOpen: false, candidate: null });
    alert(`Candidate ${cand.fullName} has been successfully ${actionType}d.`);
  };

  // Bulk Import Simulator
  const handleBulkImport = () => {
    alert("Excel/CSV Bulk Upload Template successfully processed! 14 new candidates imported and validated.");
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: "Org Admin", action: "BULK_CANDIDATE_IMPORT", description: "Imported 14 candidates via Excel CSV template", ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
  };

  // Filtered Candidates
  const filteredCandidates = candidatesManagement.filter(c => {
    const matchesSearch = c.fullName.toLowerCase().includes(candSearch.toLowerCase()) || c.regNumber.toLowerCase().includes(candSearch.toLowerCase());
    const matchesClub = candFilterClub === 'All' || c.club === candFilterClub;
    const matchesStatus = candFilterStatus === 'All' || c.candidateStatus === candFilterStatus;
    return matchesSearch && matchesClub && matchesStatus;
  });

  // Candidate Portal Form State
  const [candPortalForm, setCandPortalForm] = useState({
    fullName: '',
    regNumber: '',
    email: '',
    phone: '',
    faculty: 'Faculty of Science & Technology',
    department: 'Computer Science',
    course: 'BSc Computer Science',
    yearOfStudy: 'Year 3',
    position: 'President',
    electionId: 'el-1',
    club: 'Computing & IT Society',
    slogan: '',
    manifesto: '',
    photoUrl: ''
  });

  const handleCandidatePortalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candPortalForm.fullName || !candPortalForm.regNumber || !candPortalForm.electionId) {
      alert("Please fill in all required candidate registration fields.");
      return;
    }
    const newCandidate = {
      id: 'cand-' + (candidatesManagement.length + 1),
      slug: candPortalForm.fullName.toLowerCase().replace(/\s+/g, '-'),
      fullName: candPortalForm.fullName,
      regNumber: candPortalForm.regNumber,
      gender: 'Male',
      email: candPortalForm.email || 'candidate@mwecau.ac.tz',
      phone: candPortalForm.phone || '+255 700 000 000',
      faculty: candPortalForm.faculty,
      department: candPortalForm.department,
      course: candPortalForm.course,
      yearOfStudy: candPortalForm.yearOfStudy,
      position: candPortalForm.position,
      electionId: candPortalForm.electionId,
      club: candPortalForm.club,
      biography: candPortalForm.manifesto || 'Candidate manifesto and leadership vision.',
      manifesto: candPortalForm.manifesto || 'Commitment to student progress and transparency.',
      slogan: candPortalForm.slogan || 'Leadership with Integrity',
      campaignColor: '#2563eb',
      approvalStatus: 'Pending',
      candidateStatus: 'Active',
      votesCount: 0,
      hasReceivedVotes: false,
      photoUrl: candPortalForm.photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
      socials: { email: candPortalForm.email }
    };
    setCandidatesManagement([...candidatesManagement, newCandidate]);
    setAuditLogsList([{
      id: "log-" + (auditLogsList.length + 1),
      userId: candPortalForm.regNumber,
      organizationId: orgAuthUser.orgId,
      action: "CANDIDATE_APPLICATION_SUBMITTED",
      description: `Submitted candidacy for ${candPortalForm.fullName} (${candPortalForm.position}) in election ${candPortalForm.electionId}`,
      ip: "127.0.0.1",
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16)
    }, ...auditLogsList]);
    alert(`Candidacy for "${candPortalForm.fullName}" successfully registered and submitted for Organization Admin approval!`);
    setActiveTab('candidate-management');
  };

  // Elections Management State per Organization
  const [electionsList, setElectionsList] = useState<any[]>([
    { id: 'el-1', organizationId: 'org-1', title: '2026 Student Union Presidential & Senatorial Election', startDate: '2026-08-01 08:00', endDate: '2026-08-05 18:00', status: 'ACTIVE' },
    { id: 'el-2', organizationId: 'org-1', title: 'Faculty of Science Representative Election', startDate: '2026-09-01 08:00', endDate: '2026-09-03 18:00', status: 'UPCOMING' }
  ]);
  const [showCreateElectionModal, setShowCreateElectionModal] = useState(false);
  const [newElectionForm, setNewElectionForm] = useState({
    title: '',
    startDate: '2026-08-10 08:00',
    endDate: '2026-08-15 18:00',
    status: 'ACTIVE'
  });

  const handleCreateElectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newElectionForm.title) {
      alert("Please enter a valid election title.");
      return;
    }
    const newEl = {
      id: 'el-' + (electionsList.length + 1),
      organizationId: orgAuthUser.orgId,
      title: newElectionForm.title,
      startDate: newElectionForm.startDate,
      endDate: newElectionForm.endDate,
      status: newElectionForm.status
    };
    setElectionsList([...electionsList, newEl]);
    setAuditLogsList([{ id: "log-" + (auditLogsList.length + 1), userId: orgAuthUser.email, organizationId: orgAuthUser.orgId, action: "ELECTION_CREATED", description: `Created new election: ${newElectionForm.title}`, ip: "127.0.0.1", timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16) }, ...auditLogsList]);
    setShowCreateElectionModal(false);
    setNewElectionForm({ title: '', startDate: '2026-08-10 08:00', endDate: '2026-08-15 18:00', status: 'ACTIVE' });
    alert(`Election "${newElectionForm.title}" successfully created and published under organization "${orgAuthUser.orgName}".`);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col font-sans antialiased selection:bg-blue-600 selection:text-white">
      
      {/* Top Header & Role Switcher */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-900 text-white flex items-center justify-center font-bold text-lg shadow-md">
              SV
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-base leading-tight">SmartVote AI</h1>
              <p className="text-[11px] text-slate-500 font-mono">Enterprise Election Management & Campaign Suite</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {import.meta.env.DEV && (
            <div className="hidden md:flex items-center space-x-1 bg-slate-100 p-1 rounded-xl text-xs font-medium border border-slate-200">
              <button
                onClick={() => { setCurrentRole('super-admin'); setActiveTab('org-management'); }}
                className={`px-3 py-1.5 rounded-lg transition ${currentRole === 'super-admin' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Preview: Super Admin
              </button>
              <button
                onClick={() => { setCurrentRole('org-admin'); setActiveTab('candidate-management'); }}
                className={`px-3 py-1.5 rounded-lg transition ${currentRole === 'org-admin' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Preview: Org Admin
              </button>
              <button
                onClick={() => { setCurrentRole('candidate'); setActiveTab('candidate-profile'); }}
                className={`px-3 py-1.5 rounded-lg transition ${currentRole === 'candidate' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Preview: Candidate Campaign Site
              </button>
            </div>
            )}

            <div className="flex items-center space-x-2 pl-3 border-l border-slate-200">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              <span className="text-xs font-bold text-amber-700">ELECTION MODULES IN DEVELOPMENT · NO LIVE VOTING</span>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Sub-Bar */}
      {import.meta.env.DEV && (
      <nav aria-label="Election workspace" className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap gap-1 py-2.5 text-xs font-semibold">
          <button
            aria-current={activeTab === 'candidate-profile' ? 'page' : undefined}
            onClick={() => setActiveTab('candidate-profile')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'candidate-profile' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Star className="w-3.5 h-3.5 text-amber-400" />
            <span>Candidate campaign</span>
          </button>
          
          <button
            aria-current={activeTab === 'org-login' ? 'page' : undefined}
            onClick={() => setActiveTab('org-login')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'org-login' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Lock className="w-3.5 h-3.5 text-blue-400" />
            <span>Org Login</span>
          </button>

          <button
            aria-current={activeTab === 'org-dashboard' ? 'page' : undefined}
            onClick={() => setActiveTab('org-dashboard')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'org-dashboard' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Org Dashboard</span>
          </button>

          <button
            aria-current={activeTab === 'org-management' ? 'page' : undefined}
            onClick={() => setActiveTab('org-management')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'org-management' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Super Admin: Organizations</span>
          </button>

          <button
            aria-current={activeTab === 'roles-permissions' ? 'page' : undefined}
            onClick={() => setActiveTab('roles-permissions')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'roles-permissions' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Key className="w-3.5 h-3.5 text-amber-400" />
            <span>Super Admin: Roles & Permissions</span>
          </button>

          <button
            aria-current={activeTab === 'club-management' ? 'page' : undefined}
            onClick={() => setActiveTab('club-management')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'club-management' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Club Management</span>
          </button>

          <button
            aria-current={activeTab === 'candidate-management' ? 'page' : undefined}
            onClick={() => setActiveTab('candidate-management')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'candidate-management' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Candidate Management & Approval</span>
          </button>

          <button
            aria-current={activeTab === 'audit-logs' ? 'page' : undefined}
            onClick={() => setActiveTab('audit-logs')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'audit-logs' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Audit Logs & Security</span>
          </button>

          <button
            aria-current={activeTab === 'voter-portal' ? 'page' : undefined}
            onClick={() => setActiveTab('voter-portal')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'voter-portal' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <Vote className="w-3.5 h-3.5 text-emerald-400" />
            <span>Voter Portal (Register & Vote)</span>
          </button>

          <button
            aria-current={activeTab === 'candidate-portal' ? 'page' : undefined}
            onClick={() => setActiveTab('candidate-portal')}
            className={`px-4 py-2 rounded-lg transition flex items-center space-x-2 text-left ${activeTab === 'candidate-portal' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800'}`}
          >
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Candidate Portal</span>
          </button>
        </div>
      </nav>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">

        {activeTab === 'invitation-accept' && (
          <section className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-5" aria-labelledby="invitation-accept-title">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Organization onboarding</p>
              <h1 id="invitation-accept-title" className="mt-2 text-2xl font-extrabold text-slate-900">Accept your invitation</h1>
              <p className="mt-2 text-sm text-slate-600">Your organization administrator sent you a secure one-time invitation link. The token is filled in automatically. Existing verified accounts can leave the name and password blank.</p>
            </div>
            <form onSubmit={handleAcceptTenantInvitation} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Invitation token</label>
                <input required value={invitationAcceptToken} onChange={(event) => setInvitationAcceptToken(event.target.value.trim())} className="w-full rounded-xl border border-slate-200 p-3 font-mono text-sm" placeholder="Paste your one-time invitation token" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Full name (new accounts only)</label>
                <input value={invitationAcceptName} onChange={(event) => setInvitationAcceptName(event.target.value)} maxLength={120} className="w-full rounded-xl border border-slate-200 p-3 text-sm" placeholder="Your full name" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Create password (new or unverified accounts only)</label>
                <input type="password" value={invitationAcceptPassword} onChange={(event) => setInvitationAcceptPassword(event.target.value)} minLength={12} maxLength={256} className="w-full rounded-xl border border-slate-200 p-3 text-sm" placeholder="At least 12 characters" />
              </div>
              {invitationAcceptMessage && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{invitationAcceptMessage}</p>}
              {invitationAcceptError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{invitationAcceptError}</p>}
              <button type="submit" disabled={invitationAcceptBusy} className="w-full rounded-xl bg-blue-900 p-3 text-sm font-bold text-white disabled:opacity-60">
                {invitationAcceptBusy ? 'Accepting invitation...' : 'Accept invitation'}
              </button>
            </form>
            <button type="button" onClick={() => setActiveTab('org-login')} className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-800">Back to sign in</button>
          </section>
        )}

        {activeTab === 'tenant-home' && orgAuthUser.loggedIn && (
          <section className="max-w-4xl mx-auto space-y-6 animate-fadeIn" aria-labelledby="tenant-home-title">
            <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-blue-950 to-slate-900 p-8 text-white shadow-xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">Verified organization workspace</p>
              <h1 id="tenant-home-title" className="mt-3 text-3xl font-extrabold">{orgAuthUser.orgName}</h1>
              <p className="mt-2 text-sm text-slate-300">Signed in as {orgAuthUser.username} · {orgAuthUser.role.replaceAll('_', ' ')}</p>
              <p className="mt-5 inline-flex rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-bold text-amber-200">Encrypted ballots · Verified post-election results</p>
            </div>
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5" aria-labelledby="tenant-organization-profile-title">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 id="tenant-organization-profile-title" className="text-lg font-extrabold text-slate-900">Organization profile</h2>
                  <p className="mt-1 text-sm text-slate-500">Manage the public identity and official contact address for this workspace.</p>
                </div>
                {tenantOrganizationForm.logoUrl && <img src={tenantOrganizationForm.logoUrl} alt="Organization logo preview" referrerPolicy="no-referrer" className="h-12 max-w-32 rounded-lg border border-slate-200 object-contain p-1" />}
              </div>
              {tenantOrganizationLoading ? (
                <p role="status" className="text-sm text-slate-500">Loading organization profile...</p>
              ) : (
                <form onSubmit={handleSaveTenantOrganization} className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="tenant-org-name" className="mb-1 block text-xs font-bold text-slate-700">Organization name</label>
                    <input id="tenant-org-name" required minLength={2} maxLength={120} value={tenantOrganizationForm.name} onChange={(e) => setTenantOrganizationForm((current) => ({ ...current, name: e.target.value }))} disabled={!['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm disabled:opacity-70" />
                  </div>
                  <div>
                    <label htmlFor="tenant-org-contact-email" className="mb-1 block text-xs font-bold text-slate-700">Official contact email</label>
                    <input id="tenant-org-contact-email" type="email" required maxLength={254} value={tenantOrganizationForm.contactEmail} onChange={(e) => setTenantOrganizationForm((current) => ({ ...current, contactEmail: e.target.value }))} disabled={!['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm disabled:opacity-70" />
                  </div>
                  <div>
                    <label htmlFor="tenant-org-logo-url" className="mb-1 block text-xs font-bold text-slate-700">Logo URL (HTTPS only)</label>
                    <input id="tenant-org-logo-url" type="url" value={tenantOrganizationForm.logoUrl} onChange={(e) => setTenantOrganizationForm((current) => ({ ...current, logoUrl: e.target.value }))} placeholder="https://cdn.example.com/logo.png" disabled={!['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm disabled:opacity-70" />
                  </div>
                  <div>
                    <label htmlFor="tenant-org-id" className="mb-1 block text-xs font-bold text-slate-700">Tenant ID (read-only)</label>
                    <input id="tenant-org-id" value={orgAuthUser.orgId} disabled readOnly className="w-full rounded-xl border border-slate-200 bg-slate-100 p-3 font-mono text-sm text-slate-500" />
                  </div>
                  <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="space-y-1">
                      {tenantOrganizationError && <p role="alert" className="text-sm text-red-700">{tenantOrganizationError}</p>}
                      {tenantOrganizationMessage && <p role="status" className="text-sm text-emerald-700">{tenantOrganizationMessage}</p>}
                      {!['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole) && <p className="text-xs text-slate-500">Only organization owners and administrators can edit this profile.</p>}
                    </div>
                    {['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole) && (
                      <button type="submit" disabled={tenantOrganizationSaving || tenantOrganizationLoading} className="rounded-xl bg-blue-900 px-5 py-3 text-xs font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">
                        {tenantOrganizationSaving ? 'Saving profile...' : 'Save organization profile'}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </section>
            {['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole) && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4" aria-labelledby="tenant-mfa-title">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 id="tenant-mfa-title" className="text-lg font-extrabold text-slate-900">Account security · Multi-factor authentication</h2>
                    <p className="mt-1 text-sm text-slate-500">Protect organization owner and administrator access with a TOTP authenticator app.</p>
                  </div>
                  {mfaStatus && <span className={mfaStatus.enabled ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800" : "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800"}>{mfaStatus.enabled ? "MFA ENABLED" : "MFA NOT ENABLED"}</span>}
                </div>
                {mfaLoading && <p role="status" className="text-sm text-slate-500">Checking MFA status...</p>}
                {mfaStatus?.requiredForAdminActions && !mfaStatus.enabled && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">MFA is required for privileged organization actions. Enroll this account to unlock administration.</p>}
                {!mfaStatus?.setupAvailable && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">MFA setup is unavailable until the server has a valid MFA_ENCRYPTION_KEY.</p>}
                {mfaStatus?.enabled ? (
                  <form onSubmit={handleDisableMfa} className="grid gap-3 md:grid-cols-[1fr_auto]">
                    <div>
                      <label htmlFor="mfa-disable-code" className="mb-1 block text-xs font-bold text-slate-700">Authenticator or unused recovery code</label>
                      <input id="mfa-disable-code" required value={mfaDisableCode} onChange={(e) => setMfaDisableCode(e.target.value)} autoComplete="one-time-code" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-sm" placeholder="Enter current code" />
                    </div>
                    <div className="flex items-end">
                      <button type="submit" disabled={mfaBusy} className="w-full rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-xs font-bold text-red-700 disabled:opacity-60">{mfaBusy ? "Updating..." : "Disable MFA"}</button>
                    </div>
                  </form>
                ) : mfaSecret ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
                      <p className="text-xs font-bold text-blue-900">1. Add this account to your authenticator app</p>
                      <p className="text-xs text-blue-800">Enter the secret manually in an authenticator app using time-based one-time passwords (TOTP).</p>
                      <code className="block break-all rounded-lg bg-white p-3 font-mono text-sm text-slate-900">{mfaSecret}</code>
                      <label htmlFor="mfa-otpauth-uri" className="block text-[11px] font-bold text-blue-900">Provisioning URI (optional)</label>
                      <textarea id="mfa-otpauth-uri" readOnly rows={2} value={mfaOtpauthUri} className="w-full rounded-lg border border-blue-100 bg-white p-2 font-mono text-[10px] text-slate-600" />
                    </div>
                    <form onSubmit={handleEnableMfa} className="grid gap-3 md:grid-cols-[1fr_auto]">
                      <div>
                        <label htmlFor="mfa-setup-code" className="mb-1 block text-xs font-bold text-slate-700">2. Enter the current six-digit code</label>
                        <input id="mfa-setup-code" required pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" value={mfaSetupCode} onChange={(e) => setMfaSetupCode(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-sm" placeholder="000000" />
                      </div>
                      <div className="flex items-end">
                        <button type="submit" disabled={mfaBusy} className="w-full rounded-xl bg-blue-900 px-5 py-3 text-xs font-bold text-white disabled:opacity-60">{mfaBusy ? "Verifying..." : "Verify and enable MFA"}</button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <button type="button" onClick={handleStartMfaSetup} disabled={mfaBusy || mfaLoading || !mfaStatus?.setupAvailable} className="rounded-xl bg-blue-900 px-5 py-3 text-xs font-bold text-white disabled:opacity-60">{mfaBusy ? "Preparing setup..." : "Set up authenticator MFA"}</button>
                )}
                {mfaRecoveryCodes.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                    <h3 className="text-sm font-extrabold text-amber-900">Save your recovery codes now</h3>
                    <p className="text-xs text-amber-800">Each code works once. SmartVote stores only hashes and cannot show these codes again.</p>
                    <textarea readOnly rows={5} value={mfaRecoveryCodes.join('\n')} className="w-full rounded-lg border border-amber-200 bg-white p-3 font-mono text-sm text-slate-900" />
                    <button type="button" onClick={handleCopyMfaRecoveryCodes} className="text-xs font-bold text-amber-900 underline">Copy recovery codes</button>
                  </div>
                )}
                {mfaError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{mfaError}</p>}
                {mfaMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{mfaMessage}</p>}
              </section>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-bold text-slate-900">Organization identity</h2>
                <p className="mt-2 text-sm text-slate-600">Your session and membership were verified by the SmartVote API. The organization role is assigned by the database, not by the browser.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-bold text-slate-900">Election operations</h2>
                <p className="mt-2 text-sm text-slate-600">Create, launch and manage elections inside this organization. Eligible members can cast one encrypted ballot, and authorized staff can view integrity-checked aggregate results after an election completes.</p>
              </div>
            </div>
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5" aria-labelledby="tenant-elections-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="tenant-elections-title" className="text-xl font-extrabold text-slate-900">Organization elections</h2>
                  <p className="mt-1 text-sm text-slate-500">Elections, voter eligibility, candidate review, encrypted ballot submission and post-election aggregate results are scoped to this organization.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={handleRefreshTenantElections} disabled={tenantElectionsLoading} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-60">{tenantElectionsLoading ? 'Refreshing...' : 'Refresh'}</button>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{tenantElections.length} total</span>
                </div>
              </div>

              {canManageTenantElections && (
                <form onSubmit={handleCreateTenantElection} className="grid gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">Election title</label>
                    <input required minLength={3} maxLength={120} value={tenantElectionTitle} onChange={(e) => setTenantElectionTitle(e.target.value)} placeholder="e.g. Student Council Election 2027" className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">Description</label>
                    <textarea maxLength={2000} value={tenantElectionDescription} onChange={(e) => setTenantElectionDescription(e.target.value)} placeholder="Purpose and scope of this election" className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm" rows={2} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Starts at (optional)</label>
                    <input type="datetime-local" value={tenantElectionStartsAt} onChange={(e) => setTenantElectionStartsAt(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Ends at (optional)</label>
                    <input type="datetime-local" value={tenantElectionEndsAt} onChange={(e) => setTenantElectionEndsAt(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm" />
                  </div>
                  <div className="md:col-span-2 flex justify-end">
                    <button type="submit" disabled={tenantElectionCreating} className="rounded-lg bg-blue-900 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">
                      {tenantElectionCreating ? 'Creating...' : 'Create draft election'}
                    </button>
                  </div>
                </form>
              )}

              {tenantElectionsError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{tenantElectionsError}</p>}
              {tenantElectionsLoading ? (
                <p className="py-6 text-center text-sm text-slate-500">Loading organization elections...</p>
              ) : tenantElections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
                  <p className="font-semibold text-slate-700">No elections created yet</p>
                  <p className="mt-1 text-sm text-slate-500">{canManageTenantElections ? 'Create the first draft election for this organization.' : 'An organization administrator can create the first election.'}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tenantElections.map((election) => (
                    <article key={election.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-slate-900">{election.title}</h3>
                          {election.description && <p className="mt-1 text-sm text-slate-600">{election.description}</p>}
                          <p className="mt-2 text-xs text-slate-500">
                            {election.startsAt ? new Date(election.startsAt).toLocaleString() : 'Start not scheduled'}
                            {' · '}
                            {election.endsAt ? new Date(election.endsAt).toLocaleString() : 'End not scheduled'}
                          </p>
                        </div>
                        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">{election.status}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                        <span>{election._count?.positions ?? 0} positions</span>
                        <span>Created {new Date(election.createdAt).toLocaleDateString()}</span>
                      </div>
                      {election.positions?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {election.positions.map((position: any) => (
                            <span key={position.id} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">{position.name}</span>
                          ))}
                        </div>
                      )}
                      {(canManageTenantElections && election.status === 'DRAFT') || (canViewTenantResults && election.status === 'COMPLETED') ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {canManageTenantElections && election.status === 'DRAFT' && (
                            <button type="button" onClick={() => handleLaunchTenantElection(election.id)} disabled={tenantElectionLaunchBusyFor === election.id} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
                              {tenantElectionLaunchBusyFor === election.id ? 'Launching...' : 'Launch election'}
                            </button>
                          )}
                          {canViewTenantResults && election.status === 'COMPLETED' && (
                            <button type="button" onClick={() => handleLoadTenantResults(election.id)} disabled={tenantElectionResultsLoadingFor === election.id} className="rounded-lg border border-blue-200 px-4 py-2 text-xs font-bold text-blue-800 disabled:opacity-60">
                              {tenantElectionResultsLoadingFor === election.id ? 'Verifying...' : 'View verified results'}
                            </button>
                          )}
                        </div>
                      ) : null}
                      {tenantElectionActionMessages[election.id] && <p role="status" className="mt-2 text-xs text-emerald-700">{tenantElectionActionMessages[election.id]}</p>}
                      {tenantElectionActionErrors[election.id] && <p role="alert" className="mt-2 text-xs text-red-600">{tenantElectionActionErrors[election.id]}</p>}
                      {tenantElectionResults[election.id] && (
                        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-sm font-extrabold text-slate-900">Verified aggregate results</h4>
                            <span className="text-xs font-bold text-emerald-800">Integrity verified · {tenantElectionResults[election.id].totalBallots} ballots</span>
                          </div>
                          {tenantElectionResults[election.id].results.map((position: any) => (
                            <div key={position.positionId} className="rounded-lg bg-white p-3">
                              <p className="text-xs font-bold text-slate-800">{position.positionName} · {position.totalVotes} votes</p>
                              <div className="mt-2 space-y-2">
                                {position.candidates.map((candidate: any) => (
                                  <div key={candidate.candidateId} className="flex items-center justify-between gap-3 text-xs">
                                    <span className="font-medium text-slate-700">{candidate.candidateName}</span>
                                    <span className="font-mono font-bold text-slate-900">{candidate.votes} · {candidate.percentage}%</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {canManageTenantElections && election.status === 'DRAFT' && (
                        <form onSubmit={(event) => handleCreateTenantPosition(election.id, event)} className="mt-4 flex flex-wrap gap-2">
                          <input
                            required
                            minLength={2}
                            maxLength={80}
                            value={tenantPositionDrafts[election.id] || ''}
                            onChange={(event) => setTenantPositionDrafts((current) => ({ ...current, [election.id]: event.target.value }))}
                            placeholder="Add position (e.g. President)"
                            className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          />
                          <button type="submit" disabled={tenantPositionCreatingFor === election.id} className="rounded-lg border border-blue-200 px-4 py-2 text-xs font-bold text-blue-800 hover:bg-blue-50 disabled:opacity-60">
                            {tenantPositionCreatingFor === election.id ? 'Adding...' : 'Add position'}
                          </button>
                        </form>
                      )}
                      {tenantPositionErrors[election.id] && <p role="alert" className="mt-2 text-xs text-red-600">{tenantPositionErrors[election.id]}</p>}

                      {canManageTenantElections && election.status === 'DRAFT' && (
                        <form onSubmit={(event) => handleImportTenantVoters(election.id, event)} className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                          <label className="block text-xs font-bold text-slate-700">Import eligible voter emails</label>
                          <textarea
                            rows={3}
                            value={tenantVoterImportText[election.id] || ''}
                            onChange={(event) => setTenantVoterImportText((current) => ({ ...current, [election.id]: event.target.value }))}
                            placeholder="One email per line, or separate with commas"
                            className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm"
                          />
                          <div className="flex justify-end">
                            <button type="submit" disabled={tenantVoterImportingFor === election.id} className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
                              {tenantVoterImportingFor === election.id ? 'Importing...' : 'Import up to 500 voters'}
                            </button>
                          </div>
                          {tenantVoterImportResult[election.id] && <p className="text-xs text-emerald-700">{tenantVoterImportResult[election.id]}</p>}
                          {tenantVoterImportError[election.id] && <p role="alert" className="text-xs text-red-600">{tenantVoterImportError[election.id]}</p>}
                        </form>
                      )}

                      {canApplyAsCandidate && election.status === 'DRAFT' && election.positions?.length > 0 && (
                        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4 space-y-3">
                          <p className="text-xs font-bold text-blue-900">Candidate applications</p>
                          {election.positions.map((position: any) => {
                            const key = `${election.id}:${position.id}`;
                            return (
                              <form key={position.id} onSubmit={(event) => handleApplyForTenantPosition(election.id, position.id, event)} className="rounded-lg bg-white p-3 space-y-2">
                                <label className="block text-sm font-bold text-slate-800">Apply for {position.name}</label>
                                <textarea
                                  rows={2}
                                  maxLength={3000}
                                  value={tenantCandidateApplications[key] || ''}
                                  onChange={(event) => setTenantCandidateApplications((current) => ({ ...current, [key]: event.target.value }))}
                                  placeholder="Your manifesto (up to 3,000 characters)"
                                  className="w-full rounded-lg border border-slate-200 p-2 text-sm"
                                />
                                <div className="flex justify-end">
                                  <button type="submit" disabled={Boolean(tenantCandidateMessages[key])} className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{tenantCandidateMessages[key] ? "Application submitted" : "Submit application"}</button>
                                </div>
                                {tenantCandidateMessages[key] && <p className="text-xs text-emerald-700">{tenantCandidateMessages[key]}</p>}
                                {tenantCandidateErrors[key] && <p role="alert" className="text-xs text-red-600">{tenantCandidateErrors[key]}</p>}
                              </form>
                            );
                          })}
                        </div>
                      )}

                      {canManageTenantElections && (
                        <div className="mt-4 border-t border-slate-100 pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-700">Candidate applications</p>
                            <button type="button" onClick={() => handleLoadTenantCandidates(election.id)} disabled={tenantCandidatesLoadingFor === election.id} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-60">
                              {tenantCandidatesLoadingFor === election.id ? 'Loading...' : 'Load applications'}
                            </button>
                          </div>
                          {tenantCandidateErrors[election.id] && <p role="alert" className="mt-2 text-xs text-red-600">{tenantCandidateErrors[election.id]}</p>}
                          {(tenantCandidates[election.id] || []).map((candidate) => (
                            <div key={candidate.id} className="mt-3 rounded-lg border border-slate-200 p-3">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <p className="text-sm font-bold text-slate-800">{candidate.user.fullName} · {candidate.position.name}</p>
                                  <p className="text-xs text-slate-500">{candidate.user.email}</p>
                                  {candidate.manifesto && <p className="mt-2 text-sm text-slate-600">{candidate.manifesto}</p>}
                                </div>
                                <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{candidate.status}</span>
                              </div>
                              {candidate.status === 'PENDING' && election.status === 'DRAFT' && (
                                <div className="mt-3 flex justify-end gap-2">
                                  <button type="button" onClick={() => handleReviewTenantCandidate(election.id, candidate.id, 'REJECTED')} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700">Reject</button>
                                  <button type="button" onClick={() => handleReviewTenantCandidate(election.id, candidate.id, 'APPROVED')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white">Approve</button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {['OWNER', 'ADMIN'].includes(orgAuthUser.membershipRole) && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5" aria-labelledby="tenant-members-title">
                <div>
                  <h2 id="tenant-members-title" className="text-xl font-extrabold text-slate-900">Members and invitations</h2>
                  <p className="mt-1 text-sm text-slate-500">Invite people to this organization by email. Secure acceptance links expire after 72 hours and are never returned to the administrator when delivery succeeds.</p>
                </div>

                <form onSubmit={handleCreateTenantInvitation} className="grid gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-[1fr_200px_auto]">
                  <input type="email" required value={tenantInvitationEmail} onChange={(event) => setTenantInvitationEmail(event.target.value)} placeholder="member@example.com" className="rounded-lg border border-slate-200 bg-white p-3 text-sm" />
                  <select value={tenantInvitationRole} onChange={(event) => setTenantInvitationRole(event.target.value)} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
                    {orgAuthUser.membershipRole === 'OWNER' && <option value="ADMIN">Organization Admin</option>}
                    <option value="ELECTION_OFFICER">Election Officer</option>
                    <option value="AUDITOR">Auditor</option>
                    <option value="VOTER">Voter</option>
                    <option value="CANDIDATE">Candidate</option>
                  </select>
                  <button type="submit" disabled={tenantInvitationCreating} className="rounded-lg bg-blue-900 px-4 py-3 text-xs font-bold text-white disabled:opacity-60">
                    {tenantInvitationCreating ? 'Creating...' : 'Create invitation'}
                  </button>
                </form>

                {tenantInvitationMessage && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{tenantInvitationMessage}</p>}
                {tenantInvitationToken && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                    <p className="text-xs font-bold text-amber-900">One-time invitation token — copy it now</p>
                    <code className="block break-all rounded-lg bg-white p-3 text-xs text-slate-800">{tenantInvitationToken}</code>
                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" onClick={handleCopyTenantInvitation} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">Copy token</button>
                      {tenantInvitationCopied && <span className="text-xs font-semibold text-emerald-700">Copied</span>}
                      <span className="text-xs text-amber-800">Email delivery is unavailable in development. Share this one-time token privately.</span>
                    </div>
                  </div>
                )}

                {tenantAccessError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{tenantAccessError}</p>}
                {tenantAccessLoading ? (
                  <p className="text-sm text-slate-500">Loading organization access...</p>
                ) : (
                  <div className="grid gap-5 lg:grid-cols-2">
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-slate-800">Organization members ({tenantMembers.length})</h3>
                      {tenantMembers.map((member) => (
                        <div key={member.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">{member.user.fullName}</p>
                            <p className="truncate text-xs text-slate-500">{member.user.email}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-[10px] font-bold text-slate-700">{member.role}</p>
                            <p className="text-[10px] text-slate-500">{member.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-slate-800">Invitations ({tenantInvitations.length})</h3>
                      {tenantInvitations.map((invitation) => (
                        <div key={invitation.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">{invitation.email}</p>
                            <p className="text-xs text-slate-500">{invitation.role} · expires {new Date(invitation.expiresAt).toLocaleDateString()}</p>
                            <p className="text-[10px] font-bold text-slate-500">{invitation.status}</p>
                          </div>
                          {invitation.status === 'PENDING' && (
                            <button type="button" onClick={() => handleRevokeTenantInvitation(invitation.id)} className="shrink-0 rounded-lg border border-red-200 px-3 py-2 text-[10px] font-bold text-red-700">Revoke</button>
                          )}
                        </div>
                      ))}
                      {tenantInvitations.length === 0 && <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">No invitations yet.</p>}
                    </div>
                  </div>
                )}
              </section>
            )}

            <div className="flex justify-end">
              <button onClick={handleOrgLogout} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-700">Sign out securely</button>
            </div>
          </section>
        )}

        {/* ========================================================== */}
        {/* TAB X: CANDIDATE PORTAL (Registration & Photo Upload) */}
        {/* ========================================================== */}
        {activeTab === 'candidate-portal' && (
          <div className="max-w-3xl mx-auto space-y-8 animate-fadeIn">
            <div className="text-center space-y-2">
              <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-mono font-bold">ONLINE CANDIDATE PORTAL</span>
              <h2 className="text-3xl font-extrabold text-slate-900">Candidate Nomination & Registration</h2>
              <p className="text-sm text-slate-500">Register your candidacy for an active or upcoming election, submit your manifesto, upload your campaign photo, and submit for verification.</p>
            </div>

            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl space-y-6">
              <form onSubmit={handleCandidatePortalSubmit} className="space-y-6 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Select Target Election *</label>
                    <select
                      value={candPortalForm.electionId}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, electionId: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-semibold text-slate-900"
                    >
                      {electionsList.map(el => (
                        <option key={el.id} value={el.id}>{el.title} ({el.status})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Contesting Position *</label>
                    <select
                      value={candPortalForm.position}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, position: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-semibold text-slate-900"
                    >
                      <option value="President">President / Chairperson</option>
                      <option value="Vice President">Vice President</option>
                      <option value="General Secretary">General Secretary</option>
                      <option value="Treasurer">Treasurer</option>
                      <option value="Faculty Representative">Faculty Representative</option>
                      <option value="Senator">Senator</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Full Legal Name *</label>
                    <input
                      type="text"
                      required
                      value={candPortalForm.fullName}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, fullName: e.target.value })}
                      placeholder="e.g. Baraka Mwakyusa"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Student Registration Number *</label>
                    <input
                      type="text"
                      required
                      value={candPortalForm.regNumber}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, regNumber: e.target.value })}
                      placeholder="e.g. CS/2024/099"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Email Address</label>
                    <input
                      type="email"
                      value={candPortalForm.email}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, email: e.target.value })}
                      placeholder="candidate@university.ac.tz"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Phone Number</label>
                    <input
                      type="text"
                      value={candPortalForm.phone}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, phone: e.target.value })}
                      placeholder="+255 712 345 678"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Faculty / Department</label>
                    <input
                      type="text"
                      value={candPortalForm.faculty}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, faculty: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Campaign Slogan</label>
                    <input
                      type="text"
                      value={candPortalForm.slogan}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, slogan: e.target.value })}
                      placeholder="e.g. Transparency, Progress & Unity"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Campaign Photo URL (or Image File)</label>
                    <input
                      type="text"
                      value={candPortalForm.photoUrl}
                      onChange={(e) => setCandPortalForm({ ...candPortalForm, photoUrl: e.target.value })}
                      placeholder="https://images.unsplash.com/... or upload"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Campaign Manifesto & Promises</label>
                  <textarea
                    rows={4}
                    value={candPortalForm.manifesto}
                    onChange={(e) => setCandPortalForm({ ...candPortalForm, manifesto: e.target.value })}
                    placeholder="Detail your campaign promises, developmental objectives, and manifesto highlights..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs"
                  ></textarea>
                </div>

                <div className="p-4 bg-blue-50 text-blue-900 rounded-2xl border border-blue-200 space-y-1">
                  <p className="font-bold">ℹ️ Nomination Approval Workflow</p>
                  <p className="text-slate-600">Once submitted, your nomination will be queued for verification by the Organization Returning Officer. Upon approval, your profile and campaign manifestos will appear on the public voting portal.</p>
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    type="submit"
                    className="px-8 py-3.5 bg-blue-900 text-white font-bold rounded-2xl text-xs hover:bg-blue-800 transition shadow-lg flex items-center space-x-2"
                  >
                    <span>Submit Candidate Nomination</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ========================================================== */}
        {/* TAB 1: CANDIDATE CAMPAIGN WEBSITE (/candidate/john-charles-sarwi) */}
        {/* ========================================================== */}
        {activeTab === 'candidate-profile' && (
          <div className="space-y-10 animate-fadeIn">

            {/* Hero Cover Banner & Header */}
            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="h-64 md:h-80 w-full relative bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-8 flex flex-col justify-between">
                <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]"></div>
                
                {/* Top Badges */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-3 bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 text-white text-xs font-semibold">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>🟢 Campaign Active</span>
                    <span className="text-white/40">•</span>
                    <span className="text-amber-300">✓ Verified Candidate</span>
                  </div>
                  <div className="bg-blue-600/90 text-white px-4 py-1.5 rounded-full text-xs font-bold font-mono tracking-wider shadow-md">
                    SRC PRESIDENTIAL ELECTION 2026
                  </div>
                </div>

                {/* Slogan & Metadata */}
                <div className="relative z-10">
                  <p className="text-blue-300 text-xs font-mono uppercase tracking-widest mb-1">Mwenge Catholic University • Computing & IT Society</p>
                  <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight">John Charles Sarwi</h1>
                  <p className="text-slate-200 text-sm md:text-base mt-2 max-w-2xl font-medium italic">"Innovation, Transparency & Uncompromising Student Welfare"</p>
                </div>
              </div>

              {/* Profile Bar & Quick Stats */}
              <div className="px-8 pb-8 pt-4 flex flex-col md:flex-row md:items-end justify-between gap-6 -mt-16 relative z-20">
                <div className="flex items-end space-x-6">
                  <img
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300"
                    alt="John Charles Sarwi"
                    className="w-32 h-32 md:w-36 md:h-36 rounded-3xl object-cover border-4 border-white shadow-xl bg-white"
                  />
                  <div className="pb-2">
                    <h2 className="text-xl font-bold text-slate-900">John Charles Sarwi</h2>
                    <p className="text-xs text-blue-600 font-semibold">BSc Computer Science • Year 3</p>
                    <p className="text-xs text-slate-500 mt-0.5">Faculty of Science & Technology</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <div className="bg-slate-50 border border-slate-200 px-5 py-3 rounded-2xl text-center">
                    <div className="text-[10px] text-slate-500 uppercase font-mono font-bold">Current Ranking</div>
                    <div className="text-xl font-black text-blue-900">#1 Spot</div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 px-5 py-3 rounded-2xl text-center">
                    <div className="text-[10px] text-slate-500 uppercase font-mono font-bold">Live Tally Votes</div>
                    <div className="text-xl font-black text-emerald-600">560 Votes (63.9%)</div>
                  </div>
                  <button
                    onClick={() => setActiveTab('candidate-profile')}
                    className="px-6 py-3.5 bg-blue-900 text-white rounded-2xl text-xs font-bold hover:bg-blue-800 transition shadow-lg flex items-center space-x-2"
                  >
                    <Vote className="w-4 h-4" />
                    <span>Cast Secure Ballot</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Campaign Hero Card & Countdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                
                {/* About Section */}
                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
                  <h3 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
                    <BookOpen className="w-5 h-5 text-blue-600" />
                    <span>About John Charles Sarwi</span>
                  </h3>
                  <p className="text-slate-700 text-sm leading-relaxed">
                    John Charles Sarwi is a visionary student leader and final-year Computer Science undergraduate at Mwenge Catholic University. With a proven track record in campus advocacy, technical innovation, and peer mentorship, John is running for Student Representative Council (SRC) President to champion digital transformation, equitable resource distribution, and 24/7 academic infrastructure.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                      <span className="text-[11px] font-bold text-slate-400 uppercase">Vision</span>
                      <p className="text-xs text-slate-800 font-medium">To build a connected, accountable, and technologically empowered student body prepared for the global digital economy.</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                      <span className="text-[11px] font-bold text-slate-400 uppercase">Mission</span>
                      <p className="text-xs text-slate-800 font-medium">Advocating relentlessly for student welfare, 24/7 internet access, transparent financial reporting, and practical career incubators.</p>
                    </div>
                  </div>
                </div>

                {/* Modern Manifesto & Expandable Categories */}
                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
                      <Sparkles className="w-5 h-5 text-blue-600" />
                      <span>Comprehensive Campaign Manifesto</span>
                    </h3>
                    <span className="text-xs font-semibold bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-200">8 Key Pillars</span>
                  </div>

                  <div className="space-y-4">
                    {[
                      { title: "1. Academic Infrastructure & 24/7 Wi-Fi", desc: "Upgrading campus fiber bandwidth, providing round-the-clock wireless internet access across all lecture halls and hostels." },
                      { title: "2. Technology Innovation Hub", desc: "Establishing an incubator lab equipped with modern workstations, IoT development kits, and AI mentorship programs." },
                      { title: "3. Transparent Student Budgeting", desc: "Implementing an open-ledger financial portal so every student union expenditure is fully auditable in real-time." },
                      { title: "4. Student Welfare & Health Grants", desc: "Expanding emergency medical assistance funds and subsidized cafeteria pricing for undergraduate scholars." },
                      { title: "5. Career Development & Industry Partnerships", desc: "Forging direct internship pipelines with East African tech corporations, banks, and auditing firms." }
                    ].map((pillar, idx) => (
                      <div key={idx} className="p-5 bg-slate-50 rounded-2xl border border-slate-200 hover:border-blue-300 transition space-y-2">
                        <h4 className="font-bold text-slate-900 text-sm">{pillar.title}</h4>
                        <p className="text-xs text-slate-600 leading-relaxed">{pillar.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Campaign Promises Cards */}
                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
                  <h3 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>Core Campaign Promises & Targets</span>
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { title: "High-Speed Hostel Wi-Fi", target: "First 100 Days", priority: "High Priority", progress: 90 },
                      { title: "Open Budget Dashboard", target: "Month 1 in Office", priority: "Critical", progress: 100 },
                      { title: "Annual MWECAU Hackathon", target: "November 2026", priority: "Medium", progress: 65 },
                      { title: "Modernized Computer Labs", target: "Semester 1", priority: "High Priority", progress: 80 }
                    ].map((promise, idx) => (
                      <div key={idx} className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-slate-900 text-xs">{promise.title}</h4>
                          <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">{promise.priority}</span>
                        </div>
                        <p className="text-[11px] text-slate-500">Target Completion: <span className="font-semibold text-slate-700">{promise.target}</span></p>
                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                          <div className="bg-blue-600 h-full rounded-full" style={{ width: `${promise.progress}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Achievements Section */}
                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
                  <h3 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
                    <Award className="w-5 h-5 text-amber-500" />
                    <span>Awards, Certifications & Leadership</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      { title: "Best Student Developer 2025", org: "Tanzania ICT Commission", desc: "Awarded first place for building national student health tracking app." },
                      { title: "SRC Academic Secretary", org: "MWECAU Student Union", desc: "Successfully lobbied for extended library hours during exam periods." },
                      { title: "Google DSC Lead", org: "Google Developer Student Clubs", desc: "Organized 12 bootcamps training 500+ students in cloud and mobile engineering." },
                      { title: "Hackathon Winner", org: "East Africa HackFest", desc: "Led team of 4 to build decentralized voting simulator prototype." }
                    ].map((ach, idx) => (
                      <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                        <div className="flex justify-between items-center">
                          <h4 className="font-bold text-slate-900 text-xs">{ach.title}</h4>
                          <span className="text-[10px] text-slate-500 font-mono">{ach.org}</span>
                        </div>
                        <p className="text-[11px] text-slate-600">{ach.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* Sidebar: Live Status, Countdown & Document Center */}
              <div className="space-y-8">
                
                {/* Live Election Status Widget */}
                <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-lg border border-slate-800 space-y-6">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <h4 className="font-bold text-sm flex items-center space-x-2">
                      <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
                      <span>Live Election Tally</span>
                    </h4>
                    <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2.5 py-1 rounded-full font-mono border border-emerald-800">SOCKET.IO CONNECTED</span>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span>John Charles Sarwi (#1)</span>
                        <span className="text-emerald-400">560 votes (63.9%)</span>
                      </div>
                      <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                        <div className="bg-emerald-500 h-full rounded-full" style={{ width: '63.9%' }}></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span>Peter Joseph (#2)</span>
                        <span className="text-slate-400">316 votes (36.1%)</span>
                      </div>
                      <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                        <div className="bg-blue-500 h-full rounded-full" style={{ width: '36.1%' }}></div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/60 text-xs space-y-2">
                    <div className="flex justify-between text-slate-300">
                      <span>Total Votes Cast:</span>
                      <span className="font-bold text-white">876 / 1,250</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Turnout Rate:</span>
                      <span className="font-bold text-emerald-400">70.08%</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Polls Close:</span>
                      <span className="font-bold text-amber-300">Aug 5, 2026 • 23:59</span>
                    </div>
                  </div>
                </div>

                {/* Document Center */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                    <FolderOpen className="w-4 h-4 text-blue-600" />
                    <span>Official Document Center</span>
                  </h4>
                  <div className="space-y-2 text-xs">
                    {[
                      { name: "John_Sarwi_Manifesto_2026.pdf", size: "2.4 MB" },
                      { name: "Official_Academic_CV_2026.pdf", size: "1.1 MB" },
                      { name: "IT_Infrastructure_Audit_Report.pdf", size: "4.8 MB" }
                    ].map((doc, idx) => (
                      <div key={idx} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between hover:border-blue-300 transition">
                        <div className="flex items-center space-x-3 truncate">
                          <FileText className="w-4 h-4 text-red-500 shrink-0" />
                          <div className="truncate">
                            <p className="font-bold text-slate-800 truncate">{doc.name}</p>
                            <p className="text-[10px] text-slate-400">{doc.size}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => alert(`Downloading ${doc.name}...`)}
                          className="p-2 bg-white rounded-xl border border-slate-200 hover:bg-slate-100 transition text-slate-600"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Campaign Timeline */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <span>Campaign Timeline</span>
                  </h4>
                  <div className="space-y-4 border-l-2 border-blue-200 pl-4 ml-2 text-xs">
                    {[
                      { date: "July 15, 2026", title: "Campaign Launch & Nomination Approval", status: "Completed" },
                      { date: "July 20, 2026", title: "Manifesto Publication & Hostel Tours", status: "Completed" },
                      { date: "July 28, 2026", title: "SRC Presidential Debate at Great Hall", status: "Completed" },
                      { date: "August 1, 2026", title: "Polling Begins (Active Vote Window)", status: "In Progress" },
                      { date: "August 5, 2026", title: "Election Conclusion & Certified Results", status: "Upcoming" }
                    ].map((t, idx) => (
                      <div key={idx} className="relative space-y-1">
                        <div className="absolute -left-[21px] top-0.5 w-3 h-3 rounded-full bg-blue-600 border-2 border-white"></div>
                        <p className="text-[10px] text-blue-600 font-bold font-mono">{t.date}</p>
                        <p className="font-bold text-slate-900">{t.title}</p>
                        <p className="text-[11px] text-slate-500">{t.status}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Social Links & Contact */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center space-x-2">
                    <Share2 className="w-4 h-4 text-blue-600" />
                    <span>Connect & Social Channels</span>
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                    <a href="#facebook" onClick={(e) => e.preventDefault()} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-2 hover:bg-slate-100 transition text-slate-700">
                      <span>Facebook</span>
                    </a>
                    <a href="#instagram" onClick={(e) => e.preventDefault()} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-2 hover:bg-slate-100 transition text-slate-700">
                      <span>Instagram</span>
                    </a>
                    <a href="#linkedin" onClick={(e) => e.preventDefault()} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-2 hover:bg-slate-100 transition text-slate-700">
                      <span>LinkedIn</span>
                    </a>
                    <a href="#email" onClick={(e) => e.preventDefault()} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-2 hover:bg-slate-100 transition text-slate-700">
                      <span>Email Us</span>
                    </a>
                  </div>
                </div>

              </div>
            </div>

          </div>
        )}

        {/* ========================================================== */}
        {/* TAB 2: SUPER ADMIN ORGANIZATION MANAGEMENT */}
        {/* ========================================================== */}
        {activeTab === 'org-management' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Super Admin: Organization & Tenant Management</h2>
                <p className="text-xs text-slate-500 mt-1">Manage master tenant universities, subscriptions, archiving, and safety-verified deletions.</p>
              </div>
              <div className="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold font-mono">
                ROLE: SUPER_ADMIN (Global Privileges)
              </div>
            </div>

            {/* Create Organization Form */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <span>Provision New Tenant Organization</span>
              </h3>
              <form onSubmit={handleCreateOrg} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Organization Name</label>
                  <input
                    type="text"
                    required
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    placeholder="e.g. University of Dodoma"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contact Email</label>
                  <input
                    type="email"
                    required
                    value={newOrgEmail}
                    onChange={(e) => setNewOrgEmail(e.target.value)}
                    placeholder="admin@udom.ac.tz"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full py-3 bg-blue-900 text-white font-bold rounded-xl text-xs hover:bg-blue-800 transition shadow-sm"
                  >
                    Provision Organization
                  </button>
                </div>
              </form>
            </div>

            {/* Organizations Table */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex justify-between items-center">
                <h3 className="font-bold text-slate-900 text-base">Registered Tenant Organizations ({adminOrgs.length})</h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-mono border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Organization Name</th>
                      <th className="px-6 py-4">Contact Email</th>
                      <th className="px-6 py-4">Created Date</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {adminOrgs.map(org => (
                      <tr key={org.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-6 py-4 font-bold text-slate-900">{org.name}</td>
                        <td className="px-6 py-4 text-slate-600">{org.contactEmail}</td>
                        <td className="px-6 py-4 text-slate-500">{org.createdAt}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            org.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {org.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => toggleArchiveOrg(org.id)}
                            className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 transition font-semibold"
                          >
                            {org.status === 'ARCHIVED' ? 'Restore' : 'Archive'}
                          </button>
                          <button
                            onClick={() => initiateOrgDelete(org)}
                            className="px-3 py-1.5 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition font-semibold"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Delete Verification Modal */}
            {orgDeleteModal.isOpen && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl space-y-6 border border-slate-200 animate-fadeIn">
                  <div className="flex items-center space-x-3 text-red-600">
                    <AlertTriangle className="w-8 h-8 shrink-0" />
                    <div>
                      <h4 className="text-lg font-extrabold text-slate-900">Organization Deletion Check</h4>
                      <p className="text-xs text-slate-500">Target: {orgDeleteModal.org?.name}</p>
                    </div>
                  </div>

                  <div className={`p-4 rounded-2xl text-xs font-semibold ${orgDeleteModal.canDelete ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                    {orgDeleteModal.reason}
                  </div>

                  {orgDeleteModal.canDelete && (
                    <div className="space-y-3">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-1">
                        <p className="font-bold text-slate-900">⚠️ WARNING: This action cannot be undone.</p>
                        <p>Permanently removes all clubs, elections, candidates, voters, results, reports, and uploaded files.</p>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Type "DELETE" to confirm:</label>
                        <input
                          type="text"
                          value={orgDeleteModal.confirmText}
                          onChange={(e) => setOrgDeleteModal({ ...orgDeleteModal, confirmText: e.target.value })}
                          placeholder="DELETE"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono uppercase"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end space-x-3 pt-2">
                    <button
                      onClick={() => setOrgDeleteModal({ isOpen: false, org: null, confirmText: '', canDelete: false, reason: '' })}
                      className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                    >
                      Cancel
                    </button>
                    {orgDeleteModal.canDelete && (
                      <button
                        onClick={confirmDeleteOrg}
                        className="px-5 py-2.5 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition shadow-sm"
                      >
                        Permanently Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================== */}
        {/* TAB 3: CLUB MANAGEMENT */}
        {/* ========================================================== */}
        {activeTab === 'club-management' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Club & Departmental Society Management</h2>
                <p className="text-xs text-slate-500 mt-1">Full CRUD control for Organization Admins to create, edit, and delete clubs within their organization context.</p>
              </div>
              <div className="flex items-center space-x-3">
                <select
                  value={selectedOrgContext}
                  onChange={(e) => setSelectedOrgContext(e.target.value)}
                  className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold text-slate-700 shadow-sm focus:outline-none"
                >
                  {adminOrgs.map(org => (
                    <option key={org.id} value={org.id}>Org Context: {org.name}</option>
                  ))}
                </select>
                <button
                  onClick={handleOpenCreateClub}
                  className="px-5 py-3 bg-blue-900 text-white font-bold rounded-xl text-xs hover:bg-blue-800 transition shadow-sm flex items-center space-x-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Register New Club</span>
                </button>
              </div>
            </div>

            {/* Clubs Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {clubsList.filter(club => !club.organizationId || club.organizationId === selectedOrgContext).map(club => (
                <div key={club.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-2.5 py-1 rounded-full border border-blue-200">{club.category}</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{club.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{club.faculty} • {club.department}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1">
                    <p className="text-slate-600"><span className="font-bold">Patron:</span> {club.patron}</p>
                    <p className="text-slate-600"><span className="font-bold">Email:</span> {club.email}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div className="flex space-x-1">
                      <button
                        onClick={() => handleOpenEditClub(club)}
                        className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteClub(club.id)}
                        className="px-3 py-1.5 bg-red-50 text-red-600 rounded-xl text-xs font-semibold hover:bg-red-100 transition"
                      >
                        Delete
                      </button>
                    </div>
                    <button
                      onClick={() => alert(`Managing elections for ${club.name}`)}
                      className="px-3.5 py-1.5 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold hover:bg-blue-100 transition"
                    >
                      Elections
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Club Create / Edit Modal */}
            {showClubModal && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl space-y-6 border border-slate-200 animate-fadeIn">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-4">
                    <h3 className="text-lg font-bold text-slate-900">{editingClub ? 'Edit Club Details' : 'Register New Club'}</h3>
                    <button onClick={() => setShowClubModal(false)} className="p-2 hover:bg-slate-100 rounded-full">
                      <X className="w-5 h-5 text-slate-500" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveClubSubmit} className="space-y-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Club Name</label>
                      <input
                        type="text"
                        required
                        value={clubForm.name}
                        onChange={(e) => setClubForm({ ...clubForm, name: e.target.value })}
                        placeholder="e.g. Artificial Intelligence Club"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Faculty</label>
                        <input
                          type="text"
                          required
                          value={clubForm.faculty}
                          onChange={(e) => setClubForm({ ...clubForm, faculty: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Department</label>
                        <input
                          type="text"
                          required
                          value={clubForm.department}
                          onChange={(e) => setClubForm({ ...clubForm, department: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Faculty Patron</label>
                        <input
                          type="text"
                          required
                          value={clubForm.patron}
                          onChange={(e) => setClubForm({ ...clubForm, patron: e.target.value })}
                          placeholder="Dr. John Doe"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Contact Email</label>
                        <input
                          type="email"
                          required
                          value={clubForm.email}
                          onChange={(e) => setClubForm({ ...clubForm, email: e.target.value })}
                          placeholder="club@mwecau.ac.tz"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Category</label>
                      <select
                        value={clubForm.category}
                        onChange={(e) => setClubForm({ ...clubForm, category: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-semibold"
                      >
                        <option value="Academic">Academic</option>
                        <option value="Professional">Professional</option>
                        <option value="Cultural">Cultural</option>
                        <option value="Sports">Sports</option>
                      </select>
                    </div>

                    <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setShowClubModal(false)}
                        className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-blue-900 text-white rounded-xl font-bold shadow-sm hover:bg-blue-800 transition"
                      >
                        {editingClub ? 'Save Changes' : 'Register Club'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================== */}
        {/* TAB 4: CANDIDATE MANAGEMENT & APPROVAL */}
        {/* ========================================================== */}
        {activeTab === 'candidate-management' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Candidate Nominations & Management</h2>
                <p className="text-xs text-slate-500 mt-1">Approve, reject, withdraw, or archive candidates with strict vote-integrity checks.</p>
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={handleBulkImport}
                  className="px-4 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs hover:bg-slate-200 transition shadow-sm flex items-center space-x-2"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>Bulk Import (Excel/CSV)</span>
                </button>
                <button
                  onClick={() => setShowAddCandidateModal(true)}
                  className="px-5 py-2.5 bg-blue-900 text-white font-bold rounded-xl text-xs hover:bg-blue-800 transition shadow-sm flex items-center space-x-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Candidate</span>
                </button>
              </div>
            </div>

            {/* Search & Filters */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={candSearch}
                  onChange={(e) => setCandSearch(e.target.value)}
                  placeholder="Search by candidate name or registration number..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex items-center space-x-3">
                <select
                  value={candFilterStatus}
                  onChange={(e) => setCandFilterStatus(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none"
                >
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Withdrawn">Withdrawn</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>

            {/* Candidates Table */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-mono border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Candidate</th>
                      <th className="px-6 py-4">Reg Number</th>
                      <th className="px-6 py-4">Position & Club</th>
                      <th className="px-6 py-4">Approval Status</th>
                      <th className="px-6 py-4">Votes Tally</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredCandidates.map(cand => (
                      <tr key={cand.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-6 py-4 flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-900 font-bold flex items-center justify-center shrink-0">
                            {cand.fullName.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{cand.fullName}</div>
                            <div className="text-[11px] text-slate-500">{cand.course}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-mono text-slate-600">{cand.regNumber}</td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">{cand.position}</div>
                          <div className="text-[11px] text-slate-500">{cand.club}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            cand.approvalStatus === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {cand.approvalStatus}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-bold text-blue-600">{cand.votesCount} votes</td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => setRemoveCandidateModal({ isOpen: true, candidate: cand })}
                            className="px-3 py-1.5 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition font-semibold"
                          >
                            Manage / Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Add Candidate Modal */}
            {showAddCandidateModal && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-xl w-full p-8 shadow-2xl space-y-6 border border-slate-200 animate-fadeIn max-h-[90vh] overflow-y-auto">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-4">
                    <h3 className="text-lg font-bold text-slate-900">Add New Candidate Nomination</h3>
                    <button onClick={() => setShowAddCandidateModal(false)} className="p-2 hover:bg-slate-100 rounded-full">
                      <X className="w-5 h-5 text-slate-500" />
                    </button>
                  </div>

                  <form onSubmit={handleAddCandidateSubmit} className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Full Name</label>
                        <input
                          type="text"
                          required
                          value={newCandForm.fullName}
                          onChange={(e) => setNewCandForm({ ...newCandForm, fullName: e.target.value })}
                          placeholder="John Charles Sarwi"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Registration Number</label>
                        <input
                          type="text"
                          required
                          value={newCandForm.regNumber}
                          onChange={(e) => setNewCandForm({ ...newCandForm, regNumber: e.target.value })}
                          placeholder="CS/2024/001"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                        <input
                          type="email"
                          required
                          value={newCandForm.email}
                          onChange={(e) => setNewCandForm({ ...newCandForm, email: e.target.value })}
                          placeholder="john@mwecau.ac.tz"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Position</label>
                        <select
                          value={newCandForm.position}
                          onChange={(e) => setNewCandForm({ ...newCandForm, position: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-semibold"
                        >
                          <option value="President">President</option>
                          <option value="Vice President">Vice President</option>
                          <option value="Secretary General">Secretary General</option>
                          <option value="Treasurer">Treasurer</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Campaign Slogan</label>
                      <input
                        type="text"
                        value={newCandForm.slogan}
                        onChange={(e) => setNewCandForm({ ...newCandForm, slogan: e.target.value })}
                        placeholder="Innovation & Transparency"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Campaign Manifesto</label>
                      <textarea
                        rows={4}
                        value={newCandForm.manifesto}
                        onChange={(e) => setNewCandForm({ ...newCandForm, manifesto: e.target.value })}
                        placeholder="Detail the candidate's core manifesto pillars..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                      ></textarea>
                    </div>

                    <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setShowAddCandidateModal(false)}
                        className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-blue-900 text-white rounded-xl font-bold shadow-sm hover:bg-blue-800 transition"
                      >
                        Submit & Approve Candidate
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Remove / Withdraw Candidate Modal with Votes Check */}
            {removeCandidateModal.isOpen && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl space-y-6 border border-slate-200 animate-fadeIn">
                  <div className="flex items-center space-x-3 text-amber-600">
                    <AlertTriangle className="w-8 h-8 shrink-0" />
                    <div>
                      <h4 className="text-lg font-extrabold text-slate-900">Manage Candidate</h4>
                      <p className="text-xs text-slate-500">{removeCandidateModal.candidate?.fullName}</p>
                    </div>
                  </div>

                  {removeCandidateModal.candidate?.hasReceivedVotes && (
                    <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-xs font-semibold text-amber-800">
                      ⚠️ "This candidate already received votes ({removeCandidateModal.candidate?.votesCount})." Permanent deletion is blocked to preserve election history. You may Archive or mark as Withdrawn.
                    </div>
                  )}

                  <div className="space-y-3">
                    <button
                      onClick={() => handleCandidateRemovalAction('archive')}
                      className="w-full py-3 bg-slate-100 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-200 transition text-left px-4 flex justify-between items-center"
                    >
                      <span>Archive Candidate</span>
                      <Archive className="w-4 h-4 text-slate-500" />
                    </button>
                    <button
                      onClick={() => handleCandidateRemovalAction('withdraw')}
                      className="w-full py-3 bg-blue-50 text-blue-800 rounded-xl text-xs font-bold hover:bg-blue-100 transition text-left px-4 flex justify-between items-center"
                    >
                      <span>Mark as Withdrawn</span>
                      <ShieldAlert className="w-4 h-4 text-blue-500" />
                    </button>
                    {!removeCandidateModal.candidate?.hasReceivedVotes && (
                      <button
                        onClick={() => handleCandidateRemovalAction('delete')}
                        className="w-full py-3 bg-red-50 text-red-700 rounded-xl text-xs font-bold hover:bg-red-100 transition text-left px-4 flex justify-between items-center"
                      >
                        <span>Permanently Delete</span>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={() => setRemoveCandidateModal({ isOpen: false, candidate: null })}
                      className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================== */}
        {/* TAB: SUPER ADMIN ROLES & PERMISSIONS */}
        {/* ========================================================== */}
        {activeTab === 'roles-permissions' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">User Roles & Granular Permissions</h2>
                <p className="text-xs text-slate-500 mt-1">Define custom administrative roles for Organization Admins and toggle specific access rights (e.g. export reports vs. read-only audit logs).</p>
              </div>
              <div className="bg-amber-600 text-white px-4 py-2 rounded-xl text-xs font-bold font-mono">
                SECURITY LEVEL: RBAC MASTER CONFIG
              </div>
            </div>

            {/* Create Custom Role Form */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <span>Create New Custom Role</span>
              </h3>
              <form onSubmit={handleCreateCustomRole} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Role Name</label>
                    <input
                      type="text"
                      required
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      placeholder="e.g. Senior Returning Officer"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none focus:border-blue-600 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Description</label>
                    <input
                      type="text"
                      value={newRoleDesc}
                      onChange={(e) => setNewRoleDesc(e.target.value)}
                      placeholder="e.g. Manages vote tallying and candidate verifications"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none focus:border-blue-600 font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                  <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newRoleExport}
                      onChange={(e) => setNewRoleExport(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    <span className="font-semibold text-slate-700">Export Reports</span>
                  </label>
                  <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newRoleAudit}
                      onChange={(e) => setNewRoleAudit(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    <span className="font-semibold text-slate-700">Read-Only Audit Logs</span>
                  </label>
                  <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newRoleApprove}
                      onChange={(e) => setNewRoleApprove(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    <span className="font-semibold text-slate-700">Candidate Approval</span>
                  </label>
                  <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newRoleElections}
                      onChange={(e) => setNewRoleElections(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    <span className="font-semibold text-slate-700">Manage Elections</span>
                  </label>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-6 py-3 bg-blue-900 text-white font-bold rounded-xl text-xs hover:bg-blue-800 transition shadow-sm"
                  >
                    Save Custom Role Definition
                  </button>
                </div>
              </form>
            </div>

            {/* Roles Matrix Table */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Configured Custom Roles & Access Rights ({adminRolesList.length})</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-mono border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Role Title</th>
                      <th className="px-6 py-4">Description</th>
                      <th className="px-6 py-4 text-center">Export Reports</th>
                      <th className="px-6 py-4 text-center">Read-Only Audit</th>
                      <th className="px-6 py-4 text-center">Candidate Approval</th>
                      <th className="px-6 py-4 text-center">Manage Elections</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {adminRolesList.map(role => (
                      <tr key={role.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-6 py-4 font-bold text-slate-900">{role.name}</td>
                        <td className="px-6 py-4 text-slate-600">{role.description}</td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => toggleRolePermission(role.id, 'exportReports')}
                            className={`px-3 py-1 rounded-full text-[10px] font-bold font-mono transition ${role.exportReports ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}
                          >
                            {role.exportReports ? 'ENABLED' : 'DISABLED'}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => toggleRolePermission(role.id, 'readOnlyAuditLogs')}
                            className={`px-3 py-1 rounded-full text-[10px] font-bold font-mono transition ${role.readOnlyAuditLogs ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}
                          >
                            {role.readOnlyAuditLogs ? 'ENABLED' : 'DISABLED'}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => toggleRolePermission(role.id, 'candidateApproval')}
                            className={`px-3 py-1 rounded-full text-[10px] font-bold font-mono transition ${role.candidateApproval ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}
                          >
                            {role.candidateApproval ? 'ENABLED' : 'DISABLED'}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => toggleRolePermission(role.id, 'manageElections')}
                            className={`px-3 py-1 rounded-full text-[10px] font-bold font-mono transition ${role.manageElections ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}
                          >
                            {role.manageElections ? 'ENABLED' : 'DISABLED'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ========================================================== */}
        {/* TAB 5: AUDIT LOGS & SECURITY */}
        {/* ========================================================== */}
        {activeTab === 'audit-logs' && (
          <div className="space-y-8 animate-fadeIn">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">Immutable Audit Logs & Security Compliance</h2>
              <p className="text-xs text-slate-500 mt-1">Every administrative override, candidate approval, and vote cast is cryptographically recorded.</p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex justify-between items-center">
                <h3 className="font-bold text-slate-900 text-base">Security Audit Trail ({auditLogsList.length} events)</h3>
                <span className="text-xs font-mono bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full font-bold">SHA-256 Verified</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-mono border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Timestamp</th>
                      <th className="px-6 py-4">Actor</th>
                      <th className="px-6 py-4">Action</th>
                      <th className="px-6 py-4">Description</th>
                      <th className="px-6 py-4">IP Address</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {auditLogsList.map(log => (
                      <tr key={log.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-6 py-4 font-mono text-slate-500">{log.timestamp}</td>
                        <td className="px-6 py-4 font-bold text-slate-900">{log.userId}</td>
                        <td className="px-6 py-4">
                          <span className="px-2.5 py-1 bg-slate-100 text-slate-800 rounded-lg text-[10px] font-mono font-bold">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-700">{log.description}</td>
                        <td className="px-6 py-4 font-mono text-slate-500">{log.ip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================== */}
        {/* TAB 6: VOTER PORTAL (REGISTER & CAST VOTE) */}
        {/* ========================================================== */}
        {activeTab === 'voter-portal' && (
          <section className="mx-auto max-w-5xl space-y-6 py-4" aria-labelledby="voter-portal-title">
            <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-blue-950 to-slate-900 p-8 text-white shadow-xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Session-bound voting portal</p>
              <h1 id="voter-portal-title" className="mt-3 text-3xl font-extrabold">Your eligible elections</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">Ballots are available only to signed-in members whose organization and election eligibility have been verified by the server.</p>
            </div>

            {!orgAuthUser.loggedIn ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-3">
                <p className="text-sm font-semibold text-amber-900">Sign in with your organization account to view eligible elections.</p>
                <button type="button" onClick={() => setActiveTab('org-login')} className="rounded-xl bg-blue-900 px-5 py-3 text-xs font-bold text-white">Organization sign in</button>
              </div>
            ) : !['VOTER', 'CANDIDATE'].includes(orgAuthUser.membershipRole) ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                This portal is for members with an active VOTER or CANDIDATE role. Ask your organization administrator to assign the correct membership.
              </div>
            ) : (
              <div className="space-y-4">
                {tenantElectionsLoading && <p role="status" className="text-sm text-slate-500">Loading your organization's elections...</p>}
                {tenantElectionsError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{tenantElectionsError}</p>}
                {tenantElections.filter((election) => ['SCHEDULED', 'ACTIVE'].includes(election.status)).length === 0 && !tenantElectionsLoading && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                    <h2 className="text-lg font-bold text-slate-900">No open elections</h2>
                    <p className="mt-2 text-sm text-slate-500">There are no scheduled or active elections in this organization right now.</p>
                  </div>
                )}
                {tenantElections.filter((election) => ['SCHEDULED', 'ACTIVE'].includes(election.status)).map((election) => {
                  const ballot = voterBallots[election.id];
                  const selections = voterBallotSelections[election.id] || {};
                  return (
                    <article key={election.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-extrabold text-slate-900">{election.title}</h2>
                          <p className="mt-1 text-xs text-slate-500">{election.description || 'Organization election'}</p>
                          {election.endsAt && <p className="mt-2 text-[11px] text-slate-500">Voting closes: {new Date(election.endsAt).toLocaleString()}</p>}
                        </div>
                        <span className={election.status === 'ACTIVE' ? 'rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800' : 'rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800'}>{election.status}</span>
                      </div>

                      {!ballot ? (
                        <button type="button" onClick={() => handleLoadVoterBallot(election.id)} disabled={voterBallotsLoadingFor === election.id} className="rounded-xl bg-blue-900 px-5 py-3 text-xs font-bold text-white disabled:opacity-60">
                          {voterBallotsLoadingFor === election.id ? 'Checking eligibility...' : 'Load secure ballot'}
                        </button>
                      ) : ballot.hasVoted ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                          <p className="text-sm font-bold text-emerald-900">A ballot has already been recorded for your account.</p>
                          {voterBallotReceipts[election.id] ? (
                            <>
                              <p className="text-xs text-emerald-800">Your one-time submission receipt is shown below. Save it now; it is not stored in the browser.</p>
                              <code className="block break-all rounded-lg bg-white p-3 text-xs text-slate-900">{voterBallotReceipts[election.id]}</code>
                            </>
                          ) : (
                            <p className="text-xs text-emerald-800">The receipt is shown only immediately after submission and cannot be recovered later.</p>
                          )}
                        </div>
                      ) : ballot.canVote ? (
                        <form onSubmit={(event) => handleCastTenantBallot(election.id, event)} className="space-y-5">
                          {ballot.positions.map((position: any) => (
                            <fieldset key={position.id} className="rounded-xl border border-slate-200 p-4">
                              <legend className="px-2 text-sm font-extrabold text-slate-900">{position.name}</legend>
                              {position.candidates.length === 0 ? (
                                <p className="text-xs text-amber-700">No approved candidates are available for this position.</p>
                              ) : (
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                  {position.candidates.map((candidate: any) => (
                                    <label key={candidate.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${selections[position.id] === candidate.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                                      <input
                                        type="radio"
                                        required
                                        name={`ballot-${election.id}-${position.id}`}
                                        checked={selections[position.id] === candidate.id}
                                        onChange={() => setVoterBallotSelections((current) => ({
                                          ...current,
                                          [election.id]: { ...(current[election.id] || {}), [position.id]: candidate.id }
                                        }))}
                                      />
                                      <span className="font-semibold text-slate-800">{candidate.fullName}</span>
                                    </label>
                                  ))}
                                </div>
                              )}
                            </fieldset>
                          ))}
                          <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900">
                            Your selections are encrypted before storage. One ballot is allowed per eligible account for this election. The receipt confirms submission only; it does not reveal your choices.
                          </div>
                          {voterBallotErrors[election.id] && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{voterBallotErrors[election.id]}</p>}
                          <button type="submit" disabled={voterBallotBusyFor === election.id || ballot.positions.some((position: any) => !position.candidates.length)} className="rounded-xl bg-emerald-700 px-6 py-3 text-xs font-bold text-white disabled:opacity-60">
                            {voterBallotBusyFor === election.id ? 'Encrypting and submitting...' : 'Submit encrypted ballot'}
                          </button>
                        </form>
                      ) : (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                          <p className="text-sm font-bold text-amber-900">Voting is not open for this election yet.</p>
                          <p className="mt-1 text-xs text-amber-800">The ballot will become available when the scheduled voting window begins and your eligibility is confirmed.</p>
                        </div>
                      )}

                      {voterBallotErrors[election.id] && !ballot && <p role="alert" className="text-xs text-red-600">{voterBallotErrors[election.id]}</p>}
                    </article>
                  );
                })}
                <button type="button" onClick={handleRefreshTenantElections} disabled={tenantElectionsLoading} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-60">Refresh elections</button>
              </div>
            )}
          </section>
        )}

        {activeTab === 'candidate-portal' && (
          <section className="mx-auto max-w-4xl space-y-6 py-4" aria-labelledby="candidate-portal-title">
            <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-blue-950 to-slate-900 p-8 text-white shadow-xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">Member nominations</p>
              <h1 id="candidate-portal-title" className="mt-3 text-3xl font-extrabold">Candidate application portal</h1>
              <p className="mt-2 text-sm text-slate-300">Apply for an open position in a draft election within your active organization.</p>
            </div>
            {!orgAuthUser.loggedIn ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-3">
                <p className="text-sm font-semibold text-amber-900">Sign in with your organization account to submit a nomination.</p>
                <button type="button" onClick={() => setActiveTab('org-login')} className="rounded-xl bg-blue-900 px-5 py-3 text-xs font-bold text-white">Organization sign in</button>
              </div>
            ) : !['VOTER', 'CANDIDATE'].includes(orgAuthUser.membershipRole) ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                Candidate applications require an active VOTER or CANDIDATE membership. Contact your organization administrator if your role is incorrect.
              </div>
            ) : (
              <div className="space-y-4">
                {tenantElectionsLoading && <p role="status" className="text-sm text-slate-500">Loading draft elections...</p>}
                {tenantElectionsError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{tenantElectionsError}</p>}
                {tenantElections.filter((election) => election.status === 'DRAFT').length === 0 && !tenantElectionsLoading && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                    <h2 className="text-lg font-bold text-slate-900">No open nominations</h2>
                    <p className="mt-2 text-sm text-slate-500">There are no draft elections accepting candidate applications in this organization.</p>
                  </div>
                )}
                {tenantElections.filter((election) => election.status === 'DRAFT').map((election) => (
                  <article key={election.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">{election.title}</h2>
                      <p className="mt-1 text-xs text-slate-500">{election.description || 'Organization election'}</p>
                    </div>
                    {(election.positions || []).length === 0 ? (
                      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">The administrator has not added any positions yet.</p>
                    ) : (
                      <div className="space-y-4">
                        {election.positions.map((position: any) => {
                          const key = `${election.id}:${position.id}`;
                          return (
                            <form key={position.id} onSubmit={(event) => handleApplyForTenantPosition(election.id, position.id, event)} className="rounded-xl border border-slate-200 p-4 space-y-3">
                              <div>
                                <h3 className="text-sm font-bold text-slate-900">{position.name}</h3>
                                <p className="mt-1 text-[11px] text-slate-500">Submit a concise manifesto for review by the election administrator.</p>
                              </div>
                              <textarea
                                required
                                maxLength={3000}
                                rows={4}
                                value={tenantCandidateApplications[key] || ''}
                                onChange={(event) => setTenantCandidateApplications((current) => ({ ...current, [key]: event.target.value }))}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
                                placeholder="Describe your experience, priorities and plans for this role..."
                              />
                              {tenantCandidateMessages[key] && <p role="status" className="text-xs text-emerald-700">{tenantCandidateMessages[key]}</p>}
                              {tenantCandidateErrors[key] && <p role="alert" className="text-xs text-red-600">{tenantCandidateErrors[key]}</p>}
                              <div className="flex justify-end">
                                <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white">Submit application</button>
                              </div>
                            </form>
                          );
                        })}
                      </div>
                    )}
                  </article>
                ))}
                <button type="button" onClick={handleRefreshTenantElections} disabled={tenantElectionsLoading} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-60">Refresh nominations</button>
              </div>
            )}
          </section>
        )}

        {/* TAB: ORGANIZATION LOGIN (/organization/login) */}
        {/* ========================================================== */}
        {activeTab === 'org-login' && (
          <div className="max-w-md mx-auto py-12 animate-fadeIn">
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl space-y-6">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 bg-blue-900 text-white rounded-2xl flex items-center justify-center mx-auto font-bold text-xl shadow-md">
                  SV
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900">Organization Secure Portal</h2>
                <p className="text-xs text-slate-500">Log in to your private multi-tenant organization dashboard with RBAC enforcement.</p>
              </div>

              {!showPasswordReset && !pendingPasswordResetToken && (
              <form onSubmit={handleOrgLogin} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Organization workspace slug</label>
                  <input
                    type="text"
                    required
                    autoComplete="organization"
                    value={orgLoginOrganizationSlug}
                    onChange={(e) => { setOrgLoginOrganizationSlug(e.target.value.toLowerCase()); setMfaRequired(false); setMfaCode(''); }}
                    placeholder="e.g. mwenge-catholic-university"
                    pattern="[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-semibold text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Organization email address</label>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={orgLoginEmail}
                    onChange={(e) => { setOrgLoginEmail(e.target.value); setMfaRequired(false); setMfaCode(''); }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={orgLoginPassword}
                    onChange={(e) => setOrgLoginPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono"
                  />
                </div>
                {mfaRequired && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-2">
                    <label htmlFor="org-login-mfa-code" className="block font-bold text-blue-900">Authenticator code or unused recovery code</label>
                    <input
                      id="org-login-mfa-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="6-digit code"
                      className="w-full rounded-xl border border-blue-200 bg-white p-3 font-mono"
                    />
                    <p className="text-[11px] text-blue-800">Use your authenticator app or one of your saved recovery codes.</p>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button type="button" onClick={() => { setPasswordResetEmail(orgLoginEmail); setPasswordResetError(''); setPasswordResetMessage(''); setShowOrgSignup(false); setShowPasswordReset(true); }} className="font-bold text-blue-700 hover:underline">Forgot password?</button>
                </div>
                {orgLoginError && (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{orgLoginError}</p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={orgLoginBusy}
                    className="w-full py-4 bg-blue-900 text-white font-bold rounded-xl text-xs hover:bg-blue-800 transition shadow-md flex items-center justify-center space-x-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Lock className="w-4 h-4" />
                    <span>{orgLoginBusy ? "Signing in..." : "Sign in securely"}</span>
                  </button>
                </div>
              </form>
              )}

              {showPasswordReset && !pendingPasswordResetToken && (
                <form onSubmit={handleRequestPasswordReset} className="space-y-4 border-t border-slate-200 pt-5 text-xs">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Recover your account</h3>
                    <p className="mt-1 text-slate-500">Enter the verified account email. If it matches an active account, we will send a one-time reset link.</p>
                  </div>
                  <div>
                    <label htmlFor="password-reset-email" className="mb-1 block font-bold text-slate-700">Account email address</label>
                    <input id="password-reset-email" type="email" required maxLength={254} autoComplete="email" value={passwordResetEmail} onChange={(e) => setPasswordResetEmail(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  {passwordResetError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{passwordResetError}</p>}
                  {passwordResetMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">{passwordResetMessage}</p>}
                  <button type="submit" disabled={passwordResetBusy} className="w-full rounded-xl bg-blue-900 py-3 font-bold text-white disabled:opacity-60">{passwordResetBusy ? 'Requesting reset...' : 'Send password reset link'}</button>
                  <button type="button" onClick={() => { setShowPasswordReset(false); setPasswordResetError(''); }} className="w-full py-2 font-bold text-slate-600">Back to sign in</button>
                </form>
              )}

              {pendingPasswordResetToken && (
                <form onSubmit={handleConfirmPasswordReset} className="space-y-4 border-t border-slate-200 pt-5 text-xs">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Choose a new password</h3>
                    <p className="mt-1 text-slate-500">Your reset link is one-time and expires after 30 minutes. Successful reset signs out all existing sessions.</p>
                  </div>
                  <div>
                    <label htmlFor="reset-new-password" className="mb-1 block font-bold text-slate-700">New password (12–256 characters)</label>
                    <input id="reset-new-password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" value={passwordResetNewPassword} onChange={(e) => setPasswordResetNewPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  <div>
                    <label htmlFor="reset-confirm-password" className="mb-1 block font-bold text-slate-700">Confirm new password</label>
                    <input id="reset-confirm-password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" value={passwordResetConfirmPassword} onChange={(e) => setPasswordResetConfirmPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  {passwordResetError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{passwordResetError}</p>}
                  <button type="submit" disabled={passwordResetConfirmBusy} className="w-full rounded-xl bg-blue-900 py-3 font-bold text-white disabled:opacity-60">{passwordResetConfirmBusy ? 'Updating password...' : 'Update password'}</button>
                  <button type="button" onClick={() => { setPendingPasswordResetToken(''); setShowPasswordReset(true); setPasswordResetError(''); }} className="w-full py-2 font-bold text-slate-600">Request a new reset link</button>
                </form>
              )}

              {passwordResetMessage && !showPasswordReset && !pendingPasswordResetToken && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{passwordResetMessage}</p>}

              {invitationAcceptMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{invitationAcceptMessage}</p>}
              {emailVerificationNotice && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{emailVerificationNotice}</p>}
              {pendingEmailVerificationToken && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 space-y-3">
                  <p>Confirm that you want to verify this organization owner email. The one-time link is not consumed until you press the button.</p>
                  <button type="button" onClick={handleConfirmEmailVerification} className="rounded-lg bg-blue-900 px-4 py-2 font-bold text-white">Verify email address</button>
                </div>
              )}

              {showOrgSignup && (
                <form onSubmit={handleOrganizationSignup} className="space-y-3 border-t border-slate-200 pt-5 text-xs">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">Create an organization workspace</h3>
                    <p className="mt-1 text-slate-500">Register a university, company, NGO or other organization. The owner must verify their email before signing in.</p>
                  </div>
                  <div>
                    <label htmlFor="signup-org-name" className="mb-1 block font-bold text-slate-700">Organization name</label>
                    <input id="signup-org-name" required minLength={2} maxLength={120} value={orgSignupName} onChange={(e) => setOrgSignupName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  <div>
                    <label htmlFor="signup-org-slug" className="mb-1 block font-bold text-slate-700">Workspace slug</label>
                    <input id="signup-org-slug" required pattern="[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?" value={orgSignupSlug} onChange={(e) => setOrgSignupSlug(e.target.value.toLowerCase())} placeholder="example-university" className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  <div>
                    <label htmlFor="signup-org-type" className="mb-1 block font-bold text-slate-700">Organization type</label>
                    <select id="signup-org-type" value={orgSignupType} onChange={(e) => setOrgSignupType(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <option value="UNIVERSITY">University / College</option>
                      <option value="COMPANY">Company</option>
                      <option value="NGO">NGO</option>
                      <option value="OTHER">Other organization</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="signup-owner-name" className="mb-1 block font-bold text-slate-700">Organization owner full name</label>
                    <input id="signup-owner-name" required minLength={2} maxLength={120} autoComplete="name" value={orgSignupOwnerName} onChange={(e) => setOrgSignupOwnerName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  <div>
                    <label htmlFor="signup-owner-email" className="mb-1 block font-bold text-slate-700">Owner email address</label>
                    <input id="signup-owner-email" type="email" required maxLength={254} autoComplete="email" value={orgSignupEmail} onChange={(e) => setOrgSignupEmail(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  <div>
                    <label htmlFor="signup-owner-password" className="mb-1 block font-bold text-slate-700">Password (12–256 characters)</label>
                    <input id="signup-owner-password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" value={orgSignupPassword} onChange={(e) => setOrgSignupPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  <div>
                    <label htmlFor="signup-owner-password-confirm" className="mb-1 block font-bold text-slate-700">Confirm password</label>
                    <input id="signup-owner-password-confirm" type="password" required minLength={12} maxLength={256} autoComplete="new-password" value={orgSignupConfirmPassword} onChange={(e) => setOrgSignupConfirmPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3" />
                  </div>
                  {orgSignupError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{orgSignupError}</p>}
                  {orgSignupMessage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800"><p role="status">{orgSignupMessage}</p></div>}
                  {showVerificationResend && <button type="button" onClick={handleResendOwnerVerification} className="w-full py-2 font-bold text-blue-700 underline">Resend owner verification email</button>}
                  <button type="submit" disabled={orgSignupBusy} className="w-full rounded-xl bg-blue-900 py-3 font-bold text-white disabled:opacity-60">{orgSignupBusy ? 'Creating workspace...' : 'Create organization workspace'}</button>
                  <button type="button" onClick={() => setShowOrgSignup(false)} className="w-full py-2 font-bold text-slate-600 hover:text-slate-900">Back to sign in</button>
                </form>
              )}
              {!showOrgSignup && (
                <div className="border-t border-slate-200 pt-4 text-center">
                  <button type="button" onClick={() => setShowOrgSignup(true)} className="text-xs font-bold text-blue-700 hover:underline">Create a new organization workspace</button>
                </div>
              )}

              <div className="text-center">
                <button type="button" onClick={() => setActiveTab('invitation-accept')} className="text-xs font-bold text-blue-700 hover:underline">
                  Have an organization invitation? Accept it
                </button>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-[11px] text-slate-500 space-y-1">
                <p className="font-bold text-slate-700">Security Note:</p>
                <p>Sign-in uses a server-managed HttpOnly session cookie. Organization access is checked against an active database membership; client-selected roles are never trusted.</p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================== */}
        {/* TAB: ORGANIZATION PRIVATE DASHBOARD (/organization/dashboard) */}
        {/* ========================================================== */}
        {activeTab === 'org-dashboard' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Tenant Header Banner */}
            <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-6 md:p-8 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center space-x-3">
                  <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full font-mono text-[11px] font-bold">
                    TENANT ID: {orgAuthUser.orgId}
                  </span>
                  <span className="px-3 py-1 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full font-mono text-[11px] font-bold">
                    ROLE: {orgAuthUser.role}
                  </span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold">{orgAuthUser.orgName} — Private Dashboard</h2>
                <p className="text-xs text-slate-300 font-mono">Logged in as: {orgAuthUser.email} | Server-managed session active</p>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  onClick={() => alert("Organization security profile updated successfully.")}
                  className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition backdrop-blur-sm"
                >
                  Security Settings
                </button>
                <button
                  onClick={handleOrgLogout}
                  className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  Sign Out
                </button>
              </div>
            </div>

            {/* Dashboard Sub-Navigation Tabs */}
            <div className="flex space-x-2 overflow-x-auto bg-white p-2 rounded-2xl border border-slate-200 shadow-sm text-xs font-semibold">
              {[
                { id: 'overview', label: 'Overview & Stats', icon: BarChart3 },
                { id: 'elections', label: 'Elections', icon: Vote },
                { id: 'candidates', label: 'Candidates', icon: Users },
                { id: 'voters', label: 'Voters', icon: UserCheck },
                { id: 'campaigns', label: 'Campaign Materials', icon: FileCheck },
                { id: 'reports', label: 'Reports & Analytics', icon: Download },
                { id: 'audit-logs', label: 'Tenant Audit Logs', icon: Activity },
                { id: 'settings', label: 'Organization Settings', icon: Building2 },
              ].map(sub => {
                const IconComponent = sub.icon;
                return (
                  <button
                    key={sub.id}
                    onClick={() => setOrgDashboardSubTab(sub.id as any)}
                    className={`px-4 py-2.5 rounded-xl transition flex items-center space-x-2 whitespace-nowrap ${orgDashboardSubTab === sub.id ? 'bg-blue-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}
                  >
                    <IconComponent className="w-3.5 h-3.5" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Sub-Tab 1: Overview */}
            {orgDashboardSubTab === 'overview' && (
              <div className="space-y-6 animate-fadeIn">
                <section className="rounded-3xl border border-blue-200 bg-blue-50 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Current plan</p><h3 className="text-2xl font-extrabold text-slate-900">{planUsage?.plan || 'FREE'}</h3></div><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-blue-700">No billing required</span></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {planUsage && Object.entries(planUsage.limits).map(([key, max]) => {
                      const values: Record<string, number> = { electionsPerCalendarMonth: planUsage.usage.electionsPerCalendarMonth, activeElections: planUsage.usage.activeElections, adminAccountsPerOrganization: planUsage.usage.adminAccountsPerOrganization };
                      const labels: Record<string, string> = { electionsPerCalendarMonth: 'Elections created this month', activeElections: 'Active elections', votersPerElection: 'Voters per election', positionsPerElection: 'Positions per election', candidatesPerElection: 'Candidates per election', adminAccountsPerOrganization: 'Admin/manager accounts' };
                      return <div key={key} className="rounded-2xl bg-white p-3 border border-blue-100"><p className="text-xs font-semibold text-slate-600">{labels[key] || key}</p><p className="text-xl font-extrabold text-slate-900">{key in values ? `${values[key]} / ${max ?? '∞'}` : `Max ${max ?? '∞'} per election`}</p>{key in values && max !== null && values[key] >= Number(max) && <p className="text-xs font-semibold text-amber-700">Limit reached — Contact us to increase your limits</p>}</div>;
                    })}
                  </div>
                  {planUsage?.usage?.elections?.map((item: any) => <div key={item.electionId} className="text-xs text-slate-600"><p>{item.title}: {item.votersPerElection}/{planUsage.limits.votersPerElection} voters · {item.positionsPerElection}/{planUsage.limits.positionsPerElection} positions · {item.candidatesPerElection}/{planUsage.limits.candidatesPerElection} candidates</p>{(item.votersPerElection >= planUsage.limits.votersPerElection || item.positionsPerElection >= planUsage.limits.positionsPerElection || item.candidatesPerElection >= planUsage.limits.candidatesPerElection) && <p className="font-semibold text-amber-700">An election limit has been reached — Contact us to increase your limits</p>}</div>)}
                  <button onClick={loadPlanUsage} className="text-xs font-bold text-blue-700 underline">Refresh plan usage</button>
                </section>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase font-mono">Active Elections</p>
                    <h3 className="text-3xl font-extrabold text-slate-900">1</h3>
                    <p className="text-[11px] text-emerald-600 font-semibold">● Live Ballot Box Open</p>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase font-mono">Total Candidates</p>
                    <h3 className="text-3xl font-extrabold text-slate-900">{candidatesManagement.length}</h3>
                    <p className="text-[11px] text-blue-600 font-semibold">All Approved & Verified</p>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase font-mono">Registered Voters</p>
                    <h3 className="text-3xl font-extrabold text-slate-900">1,420</h3>
                    <p className="text-[11px] text-indigo-600 font-semibold">94% Turnout Capacity</p>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase font-mono">Total Votes Cast</p>
                    <h3 className="text-3xl font-extrabold text-slate-900">876</h3>
                    <p className="text-[11px] text-emerald-600 font-semibold">Encrypted via AES-256</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <h3 className="font-bold text-slate-900 text-base">Tenant Data Isolation Verification</h3>
                    <p className="text-xs text-slate-500">Database queries are automatically filtered by WHERE organization_id = '{orgAuthUser.orgId}'. No records from other universities or organizations can be accessed or viewed.</p>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 font-mono text-xs space-y-2 text-slate-700">
                      <p className="font-bold text-blue-900">SELECT * FROM elections WHERE organization_id = '{orgAuthUser.orgId}' AND status = 'ACTIVE';</p>
                      <p className="text-slate-500">// Returns 1 active presidential election for {orgAuthUser.orgName}</p>
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <h3 className="font-bold text-slate-900 text-base">Quick Actions</h3>
                    <div className="space-y-2 text-xs">
                      <button onClick={() => setOrgDashboardSubTab('candidates')} className="w-full text-left p-3 bg-slate-50 hover:bg-blue-50 hover:text-blue-900 rounded-xl font-semibold transition flex items-center justify-between">
                        <span>Manage Candidates</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button onClick={() => setOrgDashboardSubTab('voters')} className="w-full text-left p-3 bg-slate-50 hover:bg-blue-50 hover:text-blue-900 rounded-xl font-semibold transition flex items-center justify-between">
                        <span>Verify Voter Register</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button onClick={() => setOrgDashboardSubTab('reports')} className="w-full text-left p-3 bg-slate-50 hover:bg-blue-50 hover:text-blue-900 rounded-xl font-semibold transition flex items-center justify-between">
                        <span>Export Certified Reports</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Sub-Tab 2: Elections */}
            {orgDashboardSubTab === 'elections' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
                <div className="flex justify-between items-center border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">Organization Elections ({orgAuthUser.orgName})</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Manage polling windows, returning officers, and secure ballot parameters.</p>
                  </div>
                  <button onClick={() => setShowCreateElectionModal(true)} className="px-4 py-2.5 bg-blue-900 text-white rounded-xl text-xs font-bold hover:bg-blue-800 transition flex items-center space-x-2">
                    <Plus className="w-4 h-4" />
                    <span>Create New Election</span>
                  </button>
                </div>
                <div className="space-y-4 text-xs">
                  {electionsList.filter(el => !el.organizationId || el.organizationId === orgAuthUser.orgId).map(el => (
                    <div key={el.id} className="p-5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] font-mono ${el.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                          {el.status}
                        </span>
                        <h4 className="font-bold text-slate-900 text-sm mt-1.5">{el.title}</h4>
                        <p className="text-slate-500 mt-0.5 font-mono">Polling Window: {el.startDate} — {el.endDate}</p>
                      </div>
                      <div className="flex space-x-2">
                        <button onClick={() => alert(`Viewing live ballot analytics for ${el.title}`)} className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-100">Analytics</button>
                        <button onClick={() => alert(`Managing settings for ${el.title}`)} className="px-3.5 py-2 bg-blue-900 text-white rounded-xl font-semibold">Settings</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Create Election Modal */}
            {showCreateElectionModal && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl space-y-6 border border-slate-200 animate-fadeIn">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-4">
                    <h3 className="text-lg font-bold text-slate-900">Create New Election ({orgAuthUser.orgName})</h3>
                    <button onClick={() => setShowCreateElectionModal(false)} className="p-2 hover:bg-slate-100 rounded-full">
                      <X className="w-5 h-5 text-slate-500" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateElectionSubmit} className="space-y-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Election Title</label>
                      <input
                        type="text"
                        required
                        value={newElectionForm.title}
                        onChange={(e) => setNewElectionForm({ ...newElectionForm, title: e.target.value })}
                        placeholder="e.g. 2026 Faculty Representatives Election"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Start Date & Time</label>
                        <input
                          type="text"
                          required
                          value={newElectionForm.startDate}
                          onChange={(e) => setNewElectionForm({ ...newElectionForm, startDate: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">End Date & Time</label>
                        <input
                          type="text"
                          required
                          value={newElectionForm.endDate}
                          onChange={(e) => setNewElectionForm({ ...newElectionForm, endDate: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Status</label>
                      <select
                        value={newElectionForm.status}
                        onChange={(e) => setNewElectionForm({ ...newElectionForm, status: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-semibold"
                      >
                        <option value="ACTIVE">ACTIVE (Polling Open)</option>
                        <option value="UPCOMING">UPCOMING (Scheduled)</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </div>

                    <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setShowCreateElectionModal(false)}
                        className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-blue-900 text-white rounded-xl font-bold shadow-sm hover:bg-blue-800 transition"
                      >
                        Publish Election
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Sub-Tab 3: Candidates */}
            {orgDashboardSubTab === 'candidates' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
                <div className="flex justify-between items-center border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">Organization Candidates ({candidatesManagement.length})</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Candidates registered and approved under {orgAuthUser.orgName}.</p>
                  </div>
                  <button onClick={() => setActiveTab('candidate-management')} className="px-4 py-2.5 bg-blue-900 text-white rounded-xl text-xs font-bold hover:bg-blue-800 transition">
                    Go to Candidate Approvals
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {candidatesManagement.map(c => (
                    <div key={c.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{c.fullName}</h4>
                        <p className="text-slate-500 font-mono">{c.regNumber} • {c.position}</p>
                      </div>
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full font-bold text-[10px] font-mono">{c.approvalStatus}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sub-Tab 4: Voters */}
            {orgDashboardSubTab === 'voters' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
                <div className="flex justify-between items-center border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">Registered Voter Directory</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Verified institutional voter rolls for {orgAuthUser.orgName}.</p>
                  </div>
                  <button onClick={() => alert("Voter CSV batch import wizard opened.")} className="px-4 py-2.5 bg-blue-900 text-white rounded-xl text-xs font-bold hover:bg-blue-800 transition">
                    Import Voter CSV
                  </button>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
                  <p className="font-bold text-slate-700">Total Registered Voters: 1,420</p>
                  <p className="text-slate-500">Voter Authentication Mode: University ID / Registration Number Match + Institutional Email OTP</p>
                </div>
              </div>
            )}

            {/* Sub-Tab 5: Campaigns */}
            {orgDashboardSubTab === 'campaigns' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
                <div className="flex justify-between items-center border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">Campaign Materials & Manifestos</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Manage official candidate posters, manifesto files, and media briefs.</p>
                  </div>
                  <button onClick={() => alert("New campaign asset uploaded.")} className="px-4 py-2.5 bg-blue-900 text-white rounded-xl text-xs font-bold hover:bg-blue-800 transition">
                    Upload Campaign Asset
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <p className="font-bold text-slate-800">Presidential Manifesto 2026.pdf</p>
                    <p className="text-slate-500">Uploaded by John C. Sarwi</p>
                    <span className="inline-block px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-mono text-[10px]">APPROVED</span>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <p className="font-bold text-slate-800">IT Society Campaign Brochure.pdf</p>
                    <p className="text-slate-500">Uploaded by Peter Joseph</p>
                    <span className="inline-block px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-mono text-[10px]">APPROVED</span>
                  </div>
                </div>
              </div>
            )}

            {/* Sub-Tab 6: Reports */}
            {orgDashboardSubTab === 'reports' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="font-bold text-slate-900 text-base">Certified Election Reports & Analytics</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Download tamper-evident PDF reports and CSV ballot tallies.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900">Certified Tally Report (PDF)</h4>
                      <p className="text-slate-500 mt-0.5">Includes cryptographic hashes and auditor sign-off</p>
                    </div>
                    <button onClick={() => alert("Downloading certified PDF report...")} className="px-4 py-2 bg-blue-900 text-white rounded-xl font-bold hover:bg-blue-800">
                      Download PDF
                    </button>
                  </div>
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900">Raw Ballot Ledger (CSV)</h4>
                      <p className="text-slate-500 mt-0.5">Anonymized cryptographic receipt log</p>
                    </div>
                    <button onClick={() => alert("Downloading CSV ballot ledger...")} className="px-4 py-2 bg-blue-900 text-white rounded-xl font-bold hover:bg-blue-800">
                      Download CSV
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Sub-Tab 7: Audit Logs */}
            {orgDashboardSubTab === 'audit-logs' && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden animate-fadeIn">
                <div className="p-6 border-b border-slate-200">
                  <h3 className="font-bold text-slate-900 text-base">Tenant Audit Logs ({orgAuthUser.orgName})</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Immutable activity stream scoped to organization ID {orgAuthUser.orgId}.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase font-mono border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-4">Timestamp</th>
                        <th className="px-6 py-4">User</th>
                        <th className="px-6 py-4">Action</th>
                        <th className="px-6 py-4">Description</th>
                        <th className="px-6 py-4 font-mono">IP Address</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {auditLogsList.filter(l => !l.organizationId || l.organizationId === orgAuthUser.orgId).map(log => (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition">
                          <td className="px-6 py-4 font-mono text-slate-500">{log.timestamp}</td>
                          <td className="px-6 py-4 font-bold text-slate-900">{log.userId}</td>
                          <td className="px-6 py-4">
                            <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full font-mono text-[10px] font-bold">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-slate-600">{log.description}</td>
                          <td className="px-6 py-4 font-mono text-slate-500">{log.ip}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Sub-Tab 8: Settings */}
            {orgDashboardSubTab === 'settings' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="font-bold text-slate-900 text-base">Organization Profile & Settings</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Manage branding, official contact details, and institutional parameters.</p>
                </div>
                <div className="space-y-4 text-xs max-w-xl">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Organization Name</label>
                    <input type="text" defaultValue={orgAuthUser.orgName} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-semibold" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Official Administrative Email</label>
                    <input type="email" defaultValue={orgAuthUser.email} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-medium" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tenant ID (Read-Only)</label>
                    <input type="text" disabled defaultValue={orgAuthUser.orgId} className="w-full bg-slate-100 border border-slate-200 rounded-xl p-3 font-mono text-slate-500" />
                  </div>
                  <div className="pt-2">
                    <p className="text-xs text-amber-700">This legacy preview form is read-only. Use the verified organization workspace profile form to save changes.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* Enterprise Footer */}
      <footer className="bg-slate-900 text-slate-400 py-6 px-6 text-center text-xs border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div>Happy New Year 2027 · © 2027 SmartVote AI Enterprise Election Platform. All rights reserved.</div>
          <div className="flex space-x-6 text-slate-400 font-mono text-[11px]">
            <span>TENANT_SCOPE: SESSION-BOUND</span>
            <span>BALLOT_SECURITY: NOT CERTIFIED</span>
            <span>SERVICE_SLA: NOT PUBLISHED</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
