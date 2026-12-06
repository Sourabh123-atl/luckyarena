"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trophy,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/auth/auth-context";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Skeleton,
  ToggleSwitch,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatShortDate } from "@/lib/utils";
import type {
  FraudDetectionEvent,
  FraudReviewCase,
  FraudReviewEvidence,
  GiveawayRuleConfig,
  SecurityAuditLog,
  VerificationLevelRequired,
  WinnerVerificationRecord,
} from "@/lib/types";

interface FraudMetrics {
  totalParticipants: number;
  verifiedParticipants: number;
  unverifiedParticipants: number;
  duplicateSocialAccounts: number;
  duplicateEntries: number;
  suspiciousRegistrations: number;
  botActivityAlerts: number;
  accountsPendingVerification: number;
  entriesOnHold: number;
  confirmedViolations: number;
}

interface AdminUserSummary {
  id: string;
  username: string;
  displayName: string;
  role: string;
  isVerified: boolean;
  isSuspended: boolean;
  createdAt: string;
}

export default function AdminFraudDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [metrics, setMetrics] = React.useState<FraudMetrics | null>(null);
  const [rules, setRules] = React.useState<GiveawayRuleConfig | null>(null);
  const [reviewCases, setReviewCases] = React.useState<FraudReviewCase[]>([]);
  const [evidence, setEvidence] = React.useState<FraudReviewEvidence[]>([]);
  const [events, setEvents] = React.useState<FraudDetectionEvent[]>([]);
  const [winnerVerifications, setWinnerVerifications] = React.useState<
    WinnerVerificationRecord[]
  >([]);
  const [auditLogs, setAuditLogs] = React.useState<SecurityAuditLog[]>([]);
  const [users, setUsers] = React.useState<AdminUserSummary[]>([]);
  const [selectedCaseId, setSelectedCaseId] = React.useState<string | null>(
    null
  );
  const [decisionReason, setDecisionReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const loadDashboard = React.useCallback(async () => {
    try {
      const res = await fetch("/api/security/admin", { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      setMetrics(d.metrics || null);
      setRules(d.defaultRules || null);
      setReviewCases(d.reviewCases || []);
      setEvidence(d.evidence || []);
      setEvents(d.events || []);
      setWinnerVerifications(d.winnerVerifications || []);
      setAuditLogs(d.securityAuditLogs || []);
      setUsers(d.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const sendAdminAction = async (
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusy(true);
    try {
      const res = await fetch("/api/security/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({
          title: "Security action failed",
          description: d.error,
          type: "error",
        });
        return;
      }
      toast({ title: successMsg, type: "success" });
      setDecisionReason("");
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  };

  if (!user || (user.role !== "admin" && user.role !== "organizer")) {
    return (
      <AppShell
        title="Anti-Fraud Security Center"
        subtitle="Role-protected multi-signal fraud detection, evidence investigation, and winner verification"
      >
        <Card className="p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-[#A78BFA]" />
          <h2 className="font-display mt-4 text-xl font-bold text-[#F5F5FF]">
            Administrator or Organizer Sign-In Required
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs text-[#A5A4C4]">
            Sign in with an administrator (`admin@luckyarena.gg`) or organizer (`organizer@luckyarena.gg`) account to review risk cases, appeals, and winner verification logs.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex h-9 items-center rounded-lg bg-[#6366F1] px-4 text-xs font-semibold text-[#F5F5FF] hover:bg-[#5558E6]"
          >
            Sign In
          </Link>
        </Card>
      </AppShell>
    );
  }

  const selectedCase = reviewCases.find((c) => c.id === selectedCaseId);
  const caseEvidence = selectedCase
    ? evidence.filter((e) => e.caseId === selectedCase.id)
    : [];

  return (
    <AppShell
      title="Anti-Fraud Security Dashboard"
      subtitle="Multi-signal giveaway fraud prevention, device & network risk review, appeals, and winner protection"
    >
      {loading || !metrics ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <div className="space-y-6">
          {/* 10 Anti-Fraud KPI Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Total Participants", val: metrics.totalParticipants },
              { label: "Verified Participants", val: metrics.verifiedParticipants },
              { label: "Unverified Participants", val: metrics.unverifiedParticipants },
              { label: "Duplicate Social IDs", val: metrics.duplicateSocialAccounts },
              { label: "Duplicate Entries", val: metrics.duplicateEntries },
              { label: "Suspicious Signups", val: metrics.suspiciousRegistrations },
              { label: "Bot Activity Alerts", val: metrics.botActivityAlerts },
              { label: "Pending Verification", val: metrics.accountsPendingVerification },
              { label: "Entries on Hold", val: metrics.entriesOnHold },
              { label: "Confirmed Violations", val: metrics.confirmedViolations },
            ].map((item) => (
              <Card key={item.label} className="p-4">
                <p className="text-[11px] font-medium text-[#A5A4C4]">
                  {item.label}
                </p>
                <p className="font-display mt-1 text-2xl font-bold tabular-nums text-[#F5F5FF]">
                  {item.val}
                </p>
              </Card>
            ))}
          </div>

          {/* Giveaway Entry Rule Engine */}
          {rules && (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                    <Sliders className="h-4.5 w-4.5 text-[#A78BFA]" />
                    Global Giveaway Entry Rule Engine
                  </h2>
                  <p className="mt-1 text-xs text-[#A5A4C4]">
                    Enforced server-side before giveaway entry and again before winner confirmation.
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    sendAdminAction(
                      { action: "update_rules", rules },
                      "Default giveaway security rules updated"
                    )
                  }
                >
                  Save Default Rules
                </Button>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs text-[#A5A4C4]">
                    Required Verification Level
                  </label>
                  <Select
                    value={rules.verificationLevel}
                    onChange={(e) =>
                      setRules({
                        ...rules,
                        verificationLevel: e.target
                          .value as VerificationLevelRequired,
                      })
                    }
                  >
                    <option value="none">None (Open)</option>
                    <option value="basic">Basic (Email Verified)</option>
                    <option value="standard">Standard (Email + CAPTCHA)</option>
                    <option value="high_security">
                      High Security (Email + Phone OTP)
                    </option>
                    <option value="high_value">
                      High-Value (Manual Review + OTP)
                    </option>
                  </Select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#A5A4C4]">
                    Account Age Waiting Period (hours)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={720}
                    value={rules.minAccountAgeHours}
                    onChange={(e) =>
                      setRules({
                        ...rules,
                        minAccountAgeHours: Number(e.target.value || 0),
                      })
                    }
                  />
                </div>

                <div className="space-y-2 sm:col-span-2 lg:col-span-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ToggleSwitch
                      id="cfg-soc"
                      checked={rules.onePerSocialAccount}
                      onChange={(val) =>
                        setRules({ ...rules, onePerSocialAccount: val })
                      }
                      label="1 entry per social account"
                    />
                    <ToggleSwitch
                      id="cfg-usr"
                      checked={rules.onePerUserAccount}
                      onChange={(val) =>
                        setRules({ ...rules, onePerUserAccount: val })
                      }
                      label="1 entry per LuckyArena user"
                    />
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Investigation Queue & Evidence */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="p-5 sm:p-6 lg:col-span-7">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                <ShieldAlert className="h-4.5 w-4.5 text-[#A78BFA]" />
                Fraud Investigation Cases &amp; Appeals ({reviewCases.length})
              </h2>
              <div className="mt-4 space-y-2.5">
                {reviewCases.length === 0 ? (
                  <p className="rounded-lg border border-[#302D55] bg-[#100F26] p-4 text-xs text-[#A5A4C4]">
                    No flagged participants or open appeals right now.
                  </p>
                ) : (
                  reviewCases.map((rc) => (
                    <div
                      key={rc.id}
                      className={`rounded-xl border p-4 transition-colors ${
                        selectedCaseId === rc.id
                          ? "border-[#6366F1] bg-[#26234A]/60"
                          : "border-[#302D55] bg-[#100F26]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#F5F5FF]">
                              @{rc.handle || rc.userId || "participant"}
                            </span>
                            <Badge
                              variant={
                                rc.riskLevel === "CRITICAL"
                                  ? "danger"
                                  : rc.riskLevel === "HIGH"
                                  ? "warning"
                                  : "neutral"
                              }
                            >
                              {rc.riskLevel} · {rc.riskScore}/100
                            </Badge>
                            <Badge variant="primary">
                              {rc.status.replace(/_/g, " ")}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-[#A5A4C4]">
                            {rc.summary}
                          </p>
                          {rc.appealMessage && (
                            <p className="mt-1.5 rounded bg-[#171632] px-2.5 py-1.5 text-[11px] text-[#F5F5FF]">
                              Appeal: &ldquo;{rc.appealMessage}&rdquo;
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedCaseId(rc.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Case Evidence & Decision Drawer */}
            <Card className="p-5 sm:p-6 lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-[#F5F5FF]">
                Evidence &amp; Decision Panel
              </h2>
              {!selectedCase ? (
                <p className="mt-3 text-xs text-[#A5A4C4]">
                  Select any flagged case on the left to inspect evidence signals, verify appeals, release genuine entries, or reject confirmed duplicates.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-[#302D55] bg-[#100F26] p-3.5 text-xs">
                    <p className="font-semibold text-[#F5F5FF]">
                      Case {selectedCase.id} · @{selectedCase.handle}
                    </p>
                    <p className="mt-1 text-[#A5A4C4]">
                      Risk {selectedCase.riskLevel} ({selectedCase.riskScore}/100) ·{" "}
                      {formatShortDate(selectedCase.createdAt)}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#F5F5FF]">
                      Signal Evidence
                    </p>
                    {caseEvidence.length === 0 ? (
                      <p className="text-xs text-[#A5A4C4]">
                        No granular signal records attached.
                      </p>
                    ) : (
                      caseEvidence.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-lg border border-[#302D55] bg-[#100F26] p-2.5 text-xs"
                        >
                          <p className="font-mono text-[11px] text-[#A78BFA]">
                            {ev.label}
                          </p>
                          <p className="mt-0.5 text-[#A5A4C4]">{ev.detail}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-[#A5A4C4]">
                      Documented Admin Decision Reason
                    </label>
                    <Input
                      value={decisionReason}
                      onChange={(e) => setDecisionReason(e.target.value)}
                      placeholder="e.g. Verified genuine shared household Wi-Fi"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        sendAdminAction(
                          {
                            action: "request_verification",
                            caseId: selectedCase.id,
                            reason: decisionReason,
                          },
                          "Requested additional verification"
                        )
                      }
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Request Verification
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        sendAdminAction(
                          {
                            action: "release_entry",
                            caseId: selectedCase.id,
                            reason: decisionReason,
                          },
                          "Entry released to eligible pool"
                        )
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Release Entry
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() =>
                        sendAdminAction(
                          {
                            action: "reject_entry",
                            caseId: selectedCase.id,
                            reason:
                              decisionReason ||
                              "Confirmed duplicate multi-account abuse",
                          },
                          "Confirmed duplicate entry rejected"
                        )
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject Duplicate
                    </Button>
                    {selectedCase.status === "appealed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          sendAdminAction(
                            {
                              action: "resolve_appeal",
                              caseId: selectedCase.id,
                              approve: true,
                              reason:
                                decisionReason ||
                                "Appeal approved after human verification",
                            },
                            "Appeal approved & eligibility restored"
                          )
                        }
                      >
                        Approve Appeal
                      </Button>
                    )}
                  </div>

                  {selectedCase.userId && user.role === "admin" && (
                    <div className="flex gap-2 border-t border-[#302D55] pt-3">
                      <Button
                        size="sm"
                        variant="danger"
                        className="w-full"
                        disabled={busy}
                        onClick={() =>
                          sendAdminAction(
                            {
                              action: "suspend_account",
                              userId: selectedCase.userId,
                              reason:
                                decisionReason ||
                                "Confirmed multi-account giveaway fraud after review",
                            },
                            "Account suspended with audit trail"
                          )
                        }
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Suspend Account (Confirmed Abuse)
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>

          {/* Winner Protection Queue & User Moderation */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                <Trophy className="h-4.5 w-4.5 text-[#A78BFA]" />
                Winner Verification Queue ({winnerVerifications.length})
              </h2>
              <div className="mt-4 space-y-2.5">
                {winnerVerifications.length === 0 ? (
                  <p className="text-xs text-[#A5A4C4]">
                    Winner post-selection verifications appear after protected draws.
                  </p>
                ) : (
                  winnerVerifications.slice(0, 8).map((wv) => (
                    <div
                      key={wv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#302D55] bg-[#100F26] p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#F5F5FF]">
                          {wv.handle}{" "}
                          <span className="font-normal text-[#A5A4C4]">
                            · {wv.socialOwnershipStatus.replace("_", " ")}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#A5A4C4]">
                          {wv.notes}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            wv.status === "verified"
                              ? "success"
                              : wv.status === "disqualified"
                              ? "danger"
                              : "warning"
                          }
                        >
                          {wv.status.replace("_", " ")}
                        </Badge>
                        {wv.status === "pending_review" && (
                          <>
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                sendAdminAction(
                                  {
                                    action: "verify_winner",
                                    winnerVerificationId: wv.id,
                                    reason:
                                      "Confirmed winner ownership & rules",
                                  },
                                  "Winner confirmed"
                                )
                              }
                            >
                              Confirm
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={busy}
                              onClick={() =>
                                sendAdminAction(
                                  {
                                    action: "disqualify_winner",
                                    winnerVerificationId: wv.id,
                                    reason: "Failed post-draw eligibility check",
                                  },
                                  "Winner disqualified"
                                )
                              }
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5F5FF]">
                <Users className="h-4.5 w-4.5 text-[#A78BFA]" />
                Participant Accounts &amp; Immutable Audit Logs
              </h2>
              <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1 text-xs">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between rounded-lg border border-[#302D55] bg-[#100F26] px-3 py-2"
                  >
                    <div>
                      <p className="font-medium text-[#F5F5FF]">
                        {u.displayName} (@{u.username})
                      </p>
                      <p className="text-[11px] text-[#A5A4C4]">
                        {u.role} · {u.isVerified ? "Verified" : "Unverified"}
                      </p>
                    </div>
                    {u.isSuspended && user.role === "admin" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          sendAdminAction(
                            {
                              action: "restore_account",
                              userId: u.id,
                              reason: "Admin restored account after review",
                            },
                            "Account restored"
                          )
                        }
                      >
                        Restore
                      </Button>
                    ) : (
                      <Badge variant={u.isSuspended ? "danger" : "neutral"}>
                        {u.isSuspended ? "Suspended" : "Active"}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-4 border-t border-[#302D55] pt-3">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#F5F5FF]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#A78BFA]" />
                  Recent Security Audit Events ({auditLogs.length} · Signals:{" "}
                  {events.length})
                </p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto text-[11px] text-[#A5A4C4]">
                  {auditLogs.slice(0, 10).map((log) => (
                    <div
                      key={log.id}
                      className="rounded border border-[#302D55] bg-[#100F26] px-2.5 py-1.5"
                    >
                      <span className="font-mono text-[#A78BFA]">
                        {log.action}
                      </span>{" "}
                      by <strong className="text-[#F5F5FF]">{log.actorUsername}</strong>{" "}
                      {log.reason ? `— ${log.reason}` : ""}
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
