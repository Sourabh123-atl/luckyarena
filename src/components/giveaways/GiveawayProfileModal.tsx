"use client";

import React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { Button, Badge, Input, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type {
  ConnectedAccount,
  FraudReviewCase,
  FraudRiskScoreRecord,
  GiveawayPlatform,
  GiveawayRuleConfig,
  ParticipantVerification,
  UserProfile,
} from "@/lib/types";

interface ProfileVerifyResponse {
  authenticated: boolean;
  user: (UserProfile & { accountAgeHours?: number }) | null;
  verification: ParticipantVerification | null;
  connectedAccounts: ConnectedAccount[];
  openCases?: FraudReviewCase[];
  latestRiskScore?: FraudRiskScoreRecord | null;
  rules: GiveawayRuleConfig;
  eligibility: { eligible: boolean; reasons: string[] };
  providers: {
    emailConfigured: boolean;
    smsConfigured: boolean;
    captchaProvider: string;
  };
}

interface CaptchaChallengeState {
  challengeId: string;
  prompt: string;
  challengeToken: string;
}

export interface GiveawayProfileModalProps {
  open: boolean;
  onClose: () => void;
  giveawayId?: string;
  giveawayTitle?: string;
  prizeTitle?: string;
  platform?: GiveawayPlatform;
  rulesOverride?: GiveawayRuleConfig;
  showEntryAction?: boolean;
  onEntrySubmitted?: () => void;
}

export function GiveawayProfileModal({
  open,
  onClose,
  giveawayId = "gw-yt-001",
  giveawayTitle = "LuckyArena Verified Giveaway",
  prizeTitle = "Grand Giveaway Prize",
  platform = "youtube",
  rulesOverride,
  showEntryAction = false,
  onEntrySubmitted,
}: GiveawayProfileModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [data, setData] = React.useState<ProfileVerifyResponse | null>(null);
  const [challenge, setChallenge] =
    React.useState<CaptchaChallengeState | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = React.useState("");
  const [emailCode, setEmailCode] = React.useState("");
  const [devPreviewCode, setDevPreviewCode] = React.useState<string | null>(null);
  const [phoneInput, setPhoneInput] = React.useState("");
  const [phoneOtp, setPhoneOtp] = React.useState("");
  const [entryHandle, setEntryHandle] = React.useState("");
  const [entryComment, setEntryComment] = React.useState("");
  const [appealText, setAppealText] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const loadProfileAndChallenge = React.useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, cRes] = await Promise.all([
        fetch("/api/security/verify", { cache: "no-store" }).then((r) =>
          r.json()
        ),
        fetch("/api/security/captcha", { cache: "no-store" }).then((r) =>
          r.json()
        ),
      ]);
      setData(vRes);
      if (vRes?.user?.username && !entryHandle) {
        setEntryHandle(`@${vRes.user.username}`);
      }
      if (cRes?.challenge) setChallenge(cRes.challenge);
    } finally {
      setLoading(false);
    }
  }, [entryHandle]);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void loadProfileAndChallenge();
    });
    return () => {
      active = false;
    };
  }, [open, loadProfileAndChallenge]);

  const activeRules = rulesOverride || data?.rules;

  const refreshCaptcha = async () => {
    const res = await fetch("/api/security/captcha", { cache: "no-store" });
    const d = await res.json();
    if (d?.challenge) {
      setChallenge(d.challenge);
      setCaptchaAnswer("");
    }
  };

  const handleSolveCaptcha = async () => {
    if (!challenge || !captchaAnswer.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/security/captcha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken: challenge.challengeToken,
          answer: captchaAnswer,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "CAPTCHA failed", description: d.error, type: "error" });
        await refreshCaptcha();
        return;
      }
      toast({
        title: "CAPTCHA verified",
        description: "Human verification recorded cleanly.",
        type: "success",
      });
      setCaptchaAnswer("");
      await loadProfileAndChallenge();
    } finally {
      setBusy(false);
    }
  };

  const handleRequestEmailCode = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/security/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request_email_code" }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({
          title: "Email delivery unavailable",
          description: d.error,
          type: "error",
        });
        return;
      }
      if (d.devPreviewCode) setDevPreviewCode(d.devPreviewCode);
      toast({
        title: "Verification code issued",
        description: d.message,
        type: "info",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmEmailCode = async () => {
    if (!emailCode.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/security/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_email_code", code: emailCode }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Code mismatch", description: d.error, type: "error" });
        return;
      }
      setDevPreviewCode(null);
      setEmailCode("");
      toast({ title: "Email verified (Basic unlocked)", type: "success" });
      await loadProfileAndChallenge();
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPhoneOtp = async () => {
    if (!phoneInput.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/security/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_phone_otp",
          phone: phoneInput,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({
          title: "Phone OTP unavailable",
          description: d.error,
          type: "error",
        });
        return;
      }
      toast({ title: "OTP Sent", description: d.message, type: "success" });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPhoneOtp = async () => {
    if (!phoneOtp.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/security/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_phone_otp", code: phoneOtp }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Invalid OTP", description: d.error, type: "error" });
        return;
      }
      setPhoneOtp("");
      toast({ title: "Phone OTP verified (High Security)", type: "success" });
      await loadProfileAndChallenge();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitEntry = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/security/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "enter_giveaway",
          giveawayId,
          platform,
          handle: entryHandle,
          commentText: entryComment || `Verified giveaway entry for ${giveawayTitle}`,
          captchaToken: captchaAnswer.trim() ? challenge?.challengeToken : undefined,
          captchaAnswer: captchaAnswer.trim() || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({
          title: "Entry blocked",
          description: d.error,
          type: "error",
        });
        await loadProfileAndChallenge();
        return;
      }
      toast({
        title:
          d.entry?.status === "held"
            ? "Entry on security hold"
            : "Verified giveaway entry recorded",
        description: d.userMessage,
        type: d.entry?.status === "held" ? "info" : "success",
      });
      onEntrySubmitted?.();
      await loadProfileAndChallenge();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAppeal = async (caseId: string) => {
    if (appealText.trim().length < 10) return;
    setBusy(true);
    try {
      const res = await fetch("/api/security/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "appeal",
          caseId,
          appealMessage: appealText,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Appeal error", description: d.error, type: "error" });
        return;
      }
      toast({
        title: "Appeal submitted",
        description: "Administrators will review your evidence.",
        type: "success",
      });
      setAppealText("");
      await loadProfileAndChallenge();
    } finally {
      setBusy(false);
    }
  };

  const levelLabel = (lvl?: string) => {
    if (lvl === "high_security") return "High Security (Email + Phone OTP)";
    if (lvl === "high_value") return "High-Value Review";
    if (lvl === "standard") return "Standard (Email + CAPTCHA)";
    if (lvl === "basic") return "Basic (Verified Email)";
    return "Unverified";
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090818]/80 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="giveaway-profile-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#302D55] bg-[#171632] shadow-2xl"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#302D55] bg-[#171632]/95 px-5 py-4 backdrop-blur">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#6366F1]/50 bg-[#1D1B3B] font-display text-sm font-bold text-[#A78BFA]">
                  {data?.user
                    ? data.user.displayName.slice(0, 2).toUpperCase()
                    : "LA"}
                </div>
                <div>
                  <h2
                    id="giveaway-profile-modal-title"
                    className="font-display text-base font-bold text-[#F5F5FF] sm:text-lg"
                  >
                    Participant Profile &amp; Security Check
                  </h2>
                  <p className="text-xs text-[#A5A4C4]">
                    {giveawayTitle} · {prizeTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile popup"
                className="rounded-lg border border-[#302D55] bg-[#1D1B3B] p-1.5 text-[#A5A4C4] hover:border-[#6366F1] hover:text-[#F5F5FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {loading && !data ? (
                <p className="py-8 text-center text-xs text-[#A5A4C4]">
                  Checking account verification and anti-fraud eligibility...
                </p>
              ) : !data?.authenticated || !data.user ? (
                <div className="space-y-4 rounded-xl border border-[#302D55] bg-[#1D1B3B] p-5 text-center">
                  <Lock className="mx-auto h-8 w-8 text-[#A78BFA]" />
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F5F5FF]">
                      Sign In Required for Verified Entry
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-xs text-[#A5A4C4]">
                      Anti-fake protection checks email verification, account age, and unique social ownership on your profile before entering giveaways.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <Link
                      href="/login"
                      className="inline-flex h-9 items-center rounded-lg bg-[#6366F1] px-4 text-xs font-semibold text-[#F5F5FF] hover:bg-[#5558E6]"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/signup"
                      className="inline-flex h-9 items-center rounded-lg border border-[#302D55] bg-[#100F26] px-4 text-xs font-semibold text-[#A78BFA] hover:border-[#6366F1]"
                    >
                      Create Verified Account
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {/* User Identity Card */}
                  <div className="rounded-xl border border-[#302D55] bg-[#1D1B3B] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <User className="h-4.5 w-4.5 text-[#A78BFA]" />
                        <div>
                          <p className="text-sm font-semibold text-[#F5F5FF]">
                            {data.user.displayName}{" "}
                            <span className="font-normal text-[#A5A4C4]">
                              @{data.user.username}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#A5A4C4]">
                            {data.user.email} · Account Age:{" "}
                            {data.user.accountAgeHours ?? 0}h
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            data.verification?.emailVerified
                              ? "success"
                              : "warning"
                          }
                        >
                          {levelLabel(data.verification?.level)}
                        </Badge>
                        {data.latestRiskScore && (
                          <Badge
                            variant={
                              data.latestRiskScore.riskLevel === "LOW"
                                ? "success"
                                : data.latestRiskScore.riskLevel === "MEDIUM"
                                ? "warning"
                                : "danger"
                            }
                          >
                            Risk: {data.latestRiskScore.riskLevel}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Connected Social Accounts */}
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-[#302D55] pt-3">
                      {data.connectedAccounts.length === 0 ? (
                        <span className="text-[11px] text-[#A5A4C4]">
                          No social channels linked yet.
                        </span>
                      ) : (
                        data.connectedAccounts.map((acc) => (
                          <span
                            key={acc.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#302D55] bg-[#100F26] px-2.5 py-1 text-[11px] text-[#F5F5FF]"
                          >
                            <span className="font-semibold uppercase text-[#A78BFA]">
                              {acc.platform}
                            </span>
                            <span>{acc.handle}</span>
                            <span className="text-[#A5A4C4]">
                              (
                              {acc.verificationStatus === "verified_oauth"
                                ? "OAuth Verified"
                                : acc.verificationStatus === "self_reported"
                                ? "Unverified OAuth"
                                : "Linked"}
                              )
                            </span>
                          </span>
                        ))
                      )}
                      <Link
                        href="/profile"
                        className="ml-auto text-[11px] font-medium text-[#A78BFA] hover:underline"
                      >
                        Manage Socials &amp; Sessions →
                      </Link>
                    </div>
                  </div>

                  {/* Published Entry Rules */}
                  {activeRules && (
                    <div className="rounded-xl border border-[#302D55] bg-[#100F26] p-4">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F5FF]">
                        <ShieldCheck className="h-4 w-4 text-[#A78BFA]" />
                        Published Giveaway Fairness Rules
                      </p>
                      <ul className="mt-2 grid gap-1.5 text-[11px] text-[#A5A4C4] sm:grid-cols-2">
                        <li>
                          • Verification:{" "}
                          <strong className="text-[#F5F5FF]">
                            {levelLabel(activeRules.verificationLevel)}
                          </strong>
                        </li>
                        <li>
                          • Account Age Waiting Period:{" "}
                          <strong className="text-[#F5F5FF]">
                            {activeRules.minAccountAgeHours}h minimum
                          </strong>
                        </li>
                        <li>
                          • One entry per verified social account:{" "}
                          <strong className="text-[#F5F5FF]">
                            {activeRules.onePerSocialAccount ? "Yes" : "No"}
                          </strong>
                        </li>
                        <li>
                          • One entry per LuckyArena account:{" "}
                          <strong className="text-[#F5F5FF]">
                            {activeRules.onePerUserAccount ? "Yes" : "No"}
                          </strong>
                        </li>
                      </ul>
                    </div>
                  )}

                  {/* Flagged Case Notice & Appeal (Strict Privacy: no suspected cross-account leaks) */}
                  {data.openCases && data.openCases.length > 0 && (
                    <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <div>
                          <p className="font-semibold text-[#F5F5FF]">
                            Your giveaway entry requires additional verification.
                            This helps us maintain fair participation for
                            everyone.
                          </p>
                          <p className="mt-1 text-[#A5A4C4]">
                            Status: {data.openCases[0].status.replace(/_/g, " ")}{" "}
                            · Shared Wi-Fi or shared devices never cause an automatic permanent ban.
                          </p>
                        </div>
                      </div>
                      {data.openCases[0].status !== "appealed" && (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Textarea
                            rows={2}
                            value={appealText}
                            onChange={(e) => setAppealText(e.target.value)}
                            placeholder="Explain if this is a genuine shared family Wi-Fi or device..."
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || appealText.trim().length < 10}
                            onClick={() =>
                              handleSubmitAppeal(data.openCases![0].id)
                            }
                          >
                            Submit Appeal
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step-up Verifications: Email / CAPTCHA / Phone OTP */}
                  <div className="space-y-3 rounded-xl border border-[#302D55] bg-[#1D1B3B] p-4">
                    <p className="text-xs font-semibold text-[#F5F5FF]">
                      Verification Progress
                    </p>

                    {/* 1. Email Verification */}
                    <div className="flex flex-col gap-2 rounded-lg border border-[#302D55] bg-[#100F26] p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 font-medium text-[#F5F5FF]">
                          <Mail className="h-3.5 w-3.5 text-[#A78BFA]" />
                          Basic: Verified Email
                        </span>
                        {data.verification?.emailVerified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={handleRequestEmailCode}
                          >
                            Send Email Code
                          </Button>
                        )}
                      </div>
                      {!data.verification?.emailVerified && (
                        <div className="space-y-2">
                          {devPreviewCode && (
                            <p className="rounded bg-[#1D1B3B] px-2.5 py-1 text-[11px] text-[#A78BFA]">
                              Dev Sandbox Code (no RESEND_API_KEY configured):{" "}
                              <strong className="font-mono text-[#F5F5FF]">
                                {devPreviewCode}
                              </strong>
                            </p>
                          )}
                          <div className="flex gap-2">
                            <Input
                              value={emailCode}
                              onChange={(e) => setEmailCode(e.target.value)}
                              placeholder="Enter 6-digit email code"
                            />
                            <Button
                              size="sm"
                              disabled={busy || !emailCode.trim()}
                              onClick={handleConfirmEmailCode}
                            >
                              Verify Email
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2. Standard CAPTCHA */}
                    <div className="flex flex-col gap-2 rounded-lg border border-[#302D55] bg-[#100F26] p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 font-medium text-[#F5F5FF]">
                          <ShieldAlert className="h-3.5 w-3.5 text-[#A78BFA]" />
                          Standard: Anti-Bot CAPTCHA
                        </span>
                        {data.verification?.captchaVerifiedAt ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Solved
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={refreshCaptcha}
                            className="inline-flex items-center gap-1 text-[11px] text-[#A78BFA] hover:underline"
                          >
                            <RefreshCw className="h-3 w-3" /> New Challenge
                          </button>
                        )}
                      </div>
                      {challenge && (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Input
                            value={captchaAnswer}
                            onChange={(e) => setCaptchaAnswer(e.target.value)}
                            placeholder={challenge.prompt}
                          />
                          <Button
                            size="sm"
                            disabled={busy || !captchaAnswer.trim()}
                            onClick={handleSolveCaptcha}
                          >
                            Verify CAPTCHA
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* 3. High Security Phone OTP */}
                    {(activeRules?.verificationLevel === "high_security" ||
                      activeRules?.verificationLevel === "high_value") && (
                      <div className="flex flex-col gap-2 rounded-lg border border-[#302D55] bg-[#100F26] p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 font-medium text-[#F5F5FF]">
                            <Phone className="h-3.5 w-3.5 text-[#A78BFA]" />
                            High Security: Phone OTP
                          </span>
                          {data.verification?.phoneVerified ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                              {data.verification.phoneMasked}
                            </span>
                          ) : !data.providers.smsConfigured ? (
                            <Badge variant="warning">SMS Provider Unconfigured</Badge>
                          ) : null}
                        </div>
                        {!data.verification?.phoneVerified && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            <div className="flex gap-2">
                              <Input
                                value={phoneInput}
                                onChange={(e) => setPhoneInput(e.target.value)}
                                placeholder="+919876543210"
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy || !phoneInput.trim()}
                                onClick={handleRequestPhoneOtp}
                              >
                                Send OTP
                              </Button>
                            </div>
                            <div className="flex gap-2">
                              <Input
                                value={phoneOtp}
                                onChange={(e) => setPhoneOtp(e.target.value)}
                                placeholder="6-digit OTP"
                              />
                              <Button
                                size="sm"
                                disabled={busy || !phoneOtp.trim()}
                                onClick={handleConfirmPhoneOtp}
                              >
                                Verify OTP
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Optional Direct Verified Campaign Entry */}
                  {showEntryAction && (
                    <div className="space-y-3 rounded-xl border border-[#6366F1]/40 bg-[#1D1B3B] p-4">
                      <p className="text-xs font-semibold text-[#F5F5FF]">
                        Submit Verified Giveaway Entry
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          value={entryHandle}
                          onChange={(e) => setEntryHandle(e.target.value)}
                          placeholder="@your_channel_or_handle"
                        />
                        <Input
                          value={entryComment}
                          onChange={(e) => setEntryComment(e.target.value)}
                          placeholder="Giveaway entry note"
                        />
                      </div>
                      <Button
                        className="w-full"
                        disabled={busy || !entryHandle.trim()}
                        onClick={handleSubmitEntry}
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Confirm Verified Entry
                      </Button>
                    </div>
                  )}

                  {/* Footer Status */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#302D55] pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#A5A4C4]">
                      <Clock className="h-3.5 w-3.5 text-[#A78BFA]" />
                      {data.eligibility.eligible
                        ? "Eligible to participate under current giveaway rules"
                        : data.eligibility.reasons[0]}
                    </span>
                    <Button size="sm" variant="outline" onClick={onClose}>
                      Continue to Giveaway
                    </Button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
