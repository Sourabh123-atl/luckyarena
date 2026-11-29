"use client";

import React from "react";
import {
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/auth/auth-context";
import {
  Badge,
  Button,
  Card,
  ConfigNoticeBanner,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatShortDate } from "@/lib/utils";
import type {
  AuditLogEntry,
  CocClan,
  CocDispute,
  CocPlayer,
  UserProfile,
  UserRole,
} from "@/lib/types";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [users, setUsers] = React.useState<UserProfile[]>([]);
  const [clans, setClans] = React.useState<CocClan[]>([]);
  const [players, setPlayers] = React.useState<CocPlayer[]>([]);
  const [disputes, setDisputes] = React.useState<CocDispute[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogEntry[]>([]);

  const loadAdmin = React.useCallback(() => {
    fetch("/api/admin")
      .then((r) => r.json())
      .then((d) => {
        setUsers(d.users || []);
        setClans(d.clans || []);
        setPlayers(d.players || []);
        setDisputes(d.disputes || []);
        setAuditLogs(d.auditLogs || []);
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const adminPatch = async (
    payload: Record<string, unknown>,
    message: string
  ) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast({ title: message, type: "success" });
      loadAdmin();
    } else {
      toast({ title: "Admin update failed", type: "error" });
    }
  };

  if (!user || (user.role !== "admin" && user.role !== "organizer")) {
    return (
      <AppShell
        title="Admin Panel"
        subtitle="Role-protected governance and dispute adjudication"
      >
        <Card className="p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#D4AF72]" />
          <h2 className="font-display mt-4 text-2xl font-semibold text-[#F5F0E8]">
            Admin or Organizer Access Required
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#929292]">
            Sign in with an administrator or organizer account (`admin@luckyarena.gg` or `organizer@luckyarena.gg`) to manage verifications and disputes.
          </p>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Admin & Integrity Console"
      subtitle="Approve Clash of Clans rosters, adjudicate disputes, manage roles, and inspect audit logs"
    >
      <ConfigNoticeBanner
        tone="compliance"
        title="Audit Trail Active"
        message="Every clan verification, dispute resolution, match override, and giveaway draw is recorded in the immutable audit log."
      />

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-6">
          {/* Clan & Player Approvals */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F0E8]">
                <ShieldCheck className="h-5 w-5 text-[#D4AF72]" />
                CoC Clan Verifications
              </h2>
              <div className="mt-4 space-y-3">
                {clans.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#303030] bg-[#101010] p-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#F5F0E8]">
                        {c.name}{" "}
                        <span className="font-mono text-xs text-[#929292]">
                          {c.clanTag}
                        </span>
                      </p>
                      <Badge
                        variant={
                          c.verificationStatus === "verified"
                            ? "success"
                            : c.verificationStatus === "rejected"
                            ? "danger"
                            : "warning"
                        }
                        className="mt-1"
                      >
                        {c.verificationStatus}
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          adminPatch(
                            { action: "verify_clan", clanId: c.id, status: "verified" },
                            `${c.name} verified`
                          )
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          adminPatch(
                            { action: "verify_clan", clanId: c.id, status: "rejected" },
                            `${c.name} rejected`
                          )
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Disputes */}
            <Card className="p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F0E8]">
                <ShieldAlert className="h-5 w-5 text-[#D4AF72]" />
                Match &amp; War Disputes ({disputes.length})
              </h2>
              <div className="mt-4 space-y-3">
                {disputes.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-[#303030] bg-[#101010] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#D4AF72]">
                        {d.tournamentTitle}
                      </span>
                      <Badge
                        variant={d.status === "resolved" ? "success" : "warning"}
                      >
                        {d.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-[#F5F0E8]">{d.reason}</p>
                    <p className="mt-1 text-[11px] text-[#929292]">
                      Raised by: {d.raisedBy}
                    </p>
                    {d.status === "open" && (
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          onClick={() =>
                            adminPatch(
                              {
                                action: "resolve_dispute",
                                disputeId: d.id,
                                status: "resolved",
                              },
                              "Dispute resolved"
                            )
                          }
                        >
                          Resolve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            adminPatch(
                              {
                                action: "resolve_dispute",
                                disputeId: d.id,
                                status: "dismissed",
                              },
                              "Dispute dismissed"
                            )
                          }
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Player Verification & User Roles */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#F5F0E8]">
                <Users className="h-5 w-5 text-[#D4AF72]" />
                User Permissions &amp; Moderation
              </h2>
              <div className="mt-4 space-y-3">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#303030] bg-[#101010] p-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#F5F0E8]">
                        {u.displayName} (@{u.username})
                      </p>
                      <p className="text-xs text-[#929292]">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        aria-label={`Role for ${u.username}`}
                        value={u.role}
                        onChange={(e) =>
                          adminPatch(
                            {
                              action: "update_user",
                              userId: u.id,
                              role: e.target.value as UserRole,
                            },
                            `Updated ${u.username} role`
                          )
                        }
                        className="h-8 w-32 text-xs"
                      >
                        <option value="user">user</option>
                        <option value="organizer">organizer</option>
                        <option value="admin">admin</option>
                      </Select>
                      <Button
                        size="sm"
                        variant={u.isSuspended ? "outline" : "danger"}
                        onClick={() =>
                          adminPatch(
                            {
                              action: "update_user",
                              userId: u.id,
                              isSuspended: !u.isSuspended,
                            },
                            u.isSuspended ? "User reinstated" : "User suspended"
                          )
                        }
                      >
                        {u.isSuspended ? "Reinstate" : "Suspend"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
                CoC Player Tag Verification
              </h2>
              <div className="mt-4 space-y-2.5">
                {players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-[#303030] bg-[#101010] px-4 py-2.5"
                  >
                    <div>
                      <span className="text-sm font-medium text-[#F5F0E8]">
                        {p.inGameName}
                      </span>
                      <span className="ml-2 font-mono text-xs text-[#929292]">
                        {p.playerTag} · TH{p.townHallLevel}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant={p.isVerified ? "outline" : "gold"}
                      onClick={() =>
                        adminPatch(
                          {
                            action: "verify_player",
                            playerId: p.id,
                            isVerified: !p.isVerified,
                          },
                          `Updated ${p.inGameName}`
                        )
                      }
                    >
                      {p.isVerified ? "Verified" : "Verify Tag"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Audit Logs */}
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold text-[#F5F0E8]">
              System Audit Logs
            </h2>
            <div className="mt-4 max-h-80 overflow-y-auto rounded-lg border border-[#303030]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-[#303030] bg-[#141414] text-[#929292] uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Time
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Actor
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Action
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Summary
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#303030] bg-[#101010]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap text-[#929292]">
                        {formatShortDate(log.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#F5F0E8]">
                        {log.actor}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#D4AF72]">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5 text-[#929292]">
                        {log.summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
