export type UserRole = "user" | "organizer" | "admin";

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  email: string;
  passwordHash?: string;
  avatarUrl?: string;
  bio?: string;
  role: UserRole;
  isVerified: boolean;
  isSuspended?: boolean;
  planTier: "free" | "organizer_pro" | "esports_studio";
  createdAt: string;
}

export interface TeamRecord {
  id: string;
  captainUsername: string;
  name: string;
  tag: string;
  game: string;
  inviteCode: string;
  members: string[];
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  status: "open" | "reviewed";
  createdAt: string;
}

export interface ConnectedAccount {
  id: string;
  userId: string;
  platform:
  | "youtube"
  | "instagram"
  | "facebook"
  | "discord"
  | "google"
  | "supercell";
  platformAccountId?: string;
  handle: string;
  accountType: string;
  verificationStatus?: "verified_oauth" | "self_reported" | "unavailable" | "revoked";
  verificationSource?: string;
  verifiedAt?: string;
  connectedAt: string;
  status: "connected" | "requires_reauth";
}

export type VerificationLevelRequired =
  | "none"
  | "basic"
  | "standard"
  | "high_security"
  | "high_value";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface GiveawayRuleConfig {
  verificationLevel: VerificationLevelRequired;
  minAccountAgeHours: number;
  onePerSocialAccount: boolean;
  onePerUserAccount: boolean;
  onePerVerifiedParticipant: boolean;
  allowMultipleEntries: boolean;
  highValueManualReview: boolean;
  autoLaunchProfilePopup: boolean;
}

export interface GiveawayCampaign {
  id: string;
  title: string;
  platform: GiveawayPlatform;
  prizeTitle: string;
  sourceUrl?: string;
  hostUsername: string;
  status: "active" | "held" | "completed";
  rules: GiveawayRuleConfig;
  createdAt: string;
}

export interface ParticipantVerification {
  userId: string;
  level: "none" | "basic" | "standard" | "high_security";
  emailVerified: boolean;
  emailVerifiedAt?: string;
  captchaVerifiedAt?: string;
  phoneMasked?: string;
  phoneVerified: boolean;
  phoneVerifiedAt?: string;
  pendingPhoneOtpHash?: string;
  pendingPhoneOtpExpiresAt?: string;
  pendingEmailCodeHash?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecuritySessionRecord {
  id: string;
  sessionKey: string;
  userId: string;
  userAgentFamily: string;
  createdIpHash: string;
  lastIpHash: string;
  networkBucket: string;
  accountIdsSeen: string[];
  switchedAccountsCount: number;
  isRevoked: boolean;
  revokedAt?: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface ParticipantNetworkEvent {
  id: string;
  userId?: string;
  sessionId?: string;
  ipHash: string;
  networkBucket: string;
  countryCode?: string;
  isVpnOrProxySuspected: boolean;
  intelProviderStatus: "configured" | "unavailable";
  eventType: "register" | "login" | "entry" | "verification" | "api_burst";
  createdAt: string;
}

export interface GiveawayEntryRecord {
  id: string;
  giveawayId: string;
  userId?: string;
  sessionId?: string;
  connectedSocialId?: string;
  platform: GiveawayPlatform;
  platformAccountId?: string;
  externalCommentId?: string;
  handleNormalized: string;
  commentText: string;
  status: "eligible" | "held" | "rejected" | "excluded";
  riskLevel: RiskLevel;
  riskScore: number;
  ruleApplied?: string;
  createdAt: string;
}

export interface ParticipantIdentityLink {
  id: string;
  primaryUserId: string;
  linkedUserId: string;
  linkReason: string;
  confidenceScore: number;
  isConfirmedSamePerson: boolean;
  verifiedBy?: string;
  createdAt: string;
}

export interface FraudDetectionEvent {
  id: string;
  userId?: string;
  giveawayId?: string;
  entryId?: string;
  sessionId?: string;
  ruleId: string;
  signalType: string;
  severity: RiskLevel;
  scoreDelta: number;
  isWeakSignal: boolean;
  explanation: string;
  evidence?: Record<string, unknown>;
  createdAt: string;
}

export interface FraudRiskScoreRecord {
  id: string;
  userId?: string;
  giveawayId?: string;
  entryId?: string;
  totalScore: number;
  riskLevel: RiskLevel;
  signals: Array<{
    ruleId: string;
    signalType: string;
    scoreDelta: number;
    isWeakSignal: boolean;
    explanation: string;
  }>;
  evaluatedAt: string;
}

export interface FraudReviewEvidence {
  id: string;
  caseId: string;
  eventId?: string;
  signalType: string;
  label: string;
  detail: string;
  createdAt: string;
}

export interface FraudReviewCase {
  id: string;
  giveawayId?: string;
  entryId?: string;
  userId?: string;
  handle?: string;
  status:
  | "open"
  | "additional_verification_requested"
  | "released"
  | "rejected"
  | "appealed"
  | "appeal_approved"
  | "appeal_denied";
  riskLevel: RiskLevel;
  riskScore: number;
  summary: string;
  appealMessage?: string;
  appealedAt?: string;
  adminDecision?: string;
  adminReason?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface GiveawayEligibilitySnapshot {
  id: string;
  giveawayId: string;
  drawId: string;
  totalEntries: number;
  eligibleCount: number;
  heldCount: number;
  excludedCount: number;
  duplicateSocialBlocked: number;
  snapshotSha256: string;
  ruleConfig: GiveawayRuleConfig;
  createdAt: string;
}

export interface GiveawayExclusionRecord {
  id: string;
  giveawayId: string;
  snapshotId: string;
  entryId?: string;
  userId?: string;
  handle: string;
  reasonCode: string;
  reasonDetail: string;
  evidenceRef?: string;
  createdAt: string;
}

export interface WinnerVerificationRecord {
  id: string;
  drawId: string;
  winnerId: string;
  userId?: string;
  handle: string;
  preCheckPassed: boolean;
  postCheckPassed: boolean;
  socialOwnershipStatus: "verified_oauth" | "self_reported" | "unavailable" | "mismatch";
  verificationLevel: "none" | "basic" | "standard" | "high_security";
  status: "pending_review" | "verified" | "disqualified" | "appealed";
  notes: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface SecurityAuditLog {
  id: string;
  actorUserId?: string;
  actorUsername: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export type GiveawayPlatform =
  | "youtube"
  | "instagram"
  | "tiktok"
  | "facebook"
  | "discord"
  | "manual";

export interface GiveawayComment {
  id: string;
  externalCommentId?: string;
  authorChannelId?: string;
  platformAccountId?: string;
  directCommentUrl?: string;
  profileUrl?: string;
  userId?: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  commentText: string;
  commentedAt: string;
  likeCount?: number;
  subscriberCount?: number;
  isSubscriber?: boolean;
  subscriptionStatus?:
    | "subscribed"
    | "not_subscribed"
    | "private_subscriptions"
    | "unavailable";
  isReply?: boolean;
  parentCommentId?: string;
}

export interface GiveawayWinnerRecord {
  id: string;
  rank: number;
  username: string;
  platformAccountId?: string;
  externalCommentId?: string;
  directCommentUrl?: string;
  profileUrl?: string;
  avatarUrl?: string;
  winningComment: string;
  prizeTitle?: string;
  isSubstitute?: boolean;
  certificateCode: string;
  claimed: boolean;
}

export interface GiveawayDrawLog {
  id: string;
  giveawayId: string;
  giveawayTitle: string;
  platform: GiveawayPlatform;
  sourceUrl?: string;
  hostChannelId?: string;
  thumbnailUrl?: string;
  hostAvatarUrl?: string;
  prizeTitle: string;
  hostUsername: string;
  totalImported: number;
  eligibleCount: number;
  duplicatesRemoved: number;
  keywordFilter?: string;
  excludedPreviousWinners: boolean;
  snapshotSha256: string;
  rngAlgorithm: string;
  winners: GiveawayWinnerRecord[];
  substitutes?: GiveawayWinnerRecord[];
  drawnAt: string;
  dataSource: "official_api" | "csv_import" | "manual_entry" | "sample_dataset";
}

export type GameSlug =
  | "clash-of-clans"
  | "brawl-stars"
  | "hay-day"
  | "clash-royale"
  | "bgmi"
  | "free-fire"
  | "valorant"
  | "minecraft"
  | "other-games"
  | string;

export type TournamentFormat =
  | "solo"
  | "duo"
  | "squad"
  | "5v5"
  | "clan_war"
  | "1v1";

export type BracketType =
  | "single_elimination"
  | "double_elimination"
  | "round_robin"
  | "league";

export type TournamentStatus =
  | "upcoming"
  | "registration_open"
  | "live"
  | "completed";

export interface TournamentMatch {
  id: string;
  tournamentId: string;
  roundNumber: number;
  matchNumber: number;
  bracketSide: "winners" | "losers" | "finals" | "group";
  participantA: string;
  participantB: string;
  scoreA: number;
  scoreB: number;
  winner?: string;
  scheduledAt: string;
  roomCode?: string;
  status: "scheduled" | "live" | "submitted" | "verified" | "disputed";
  proofNote?: string;
}

export interface TournamentStanding {
  rank: number;
  participantName: string;
  played: number;
  wins: number;
  losses: number;
  kills?: number;
  placementPoints?: number;
  points: number;
}

export interface Tournament {
  id: string;
  slug: string;
  title: string;
  gameSlug: GameSlug;
  gameName: string;
  description: string;
  format: TournamentFormat;
  bracketType: BracketType;
  visibility: "public" | "private";
  maxParticipants: number;
  registeredParticipants: string[];
  registrationDeadline: string;
  startsAt: string;
  prizeInfo: string;
  rulesText: string;
  isFreeEntry: boolean;
  organizerName: string;
  status: TournamentStatus;
  isApproved: boolean;
  matches: TournamentMatch[];
  standings: TournamentStanding[];
  createdAt: string;
}

// Clash of Clans Flagship Types
export interface CocPlayer {
  id: string;
  playerTag: string;
  inGameName: string;
  townHallLevel: number;
  trophies: number;
  warStars: number;
  clanTag?: string;
  clanName?: string;
  isVerified: boolean;
  source: "official_api" | "manual_entry";
}

export interface CocClan {
  id: string;
  clanTag: string;
  name: string;
  description: string;
  clanLevel: number;
  warLeague: string;
  leaderName: string;
  memberCount: number;
  verificationStatus: "pending" | "verified" | "rejected";
  wins: number;
  totalStars: number;
  avgDestruction: number;
  roster: Array<{
    playerTag: string;
    inGameName: string;
    townHallLevel: number;
    role: "leader" | "co_leader" | "elder" | "member";
  }>;
  createdAt: string;
}

export interface CocAttackRecord {
  id: string;
  attackerName: string;
  attackerTag: string;
  defenderName: string;
  side: "A" | "B";
  stars: 0 | 1 | 2 | 3;
  destructionPercent: number;
  verified: boolean;
  createdAt: string;
}

export interface CocDispute {
  id: string;
  fixtureId: string;
  tournamentTitle: string;
  raisedBy: string;
  reason: string;
  evidenceUrl?: string;
  status: "open" | "under_review" | "resolved" | "dismissed";
  resolutionNotes?: string;
  createdAt: string;
}

export interface CocFixture {
  id: string;
  tournamentId: string;
  roundNumber: number;
  matchNumber: number;
  sideAName: string;
  sideATag: string;
  sideBName: string;
  sideBTag: string;
  prepStartsAt: string;
  battleStartsAt: string;
  battleEndsAt: string;
  challengeProtocol: string;
  // Separate raw in-game war result vs verified custom tournament points
  inGameWarResult?: string;
  submittedStarsA: number;
  submittedDestructionA: number;
  submittedStarsB: number;
  submittedDestructionB: number;
  verifiedStarsA?: number;
  verifiedDestructionA?: number;
  verifiedStarsB?: number;
  verifiedDestructionB?: number;
  customPointsA: number;
  customPointsB: number;
  status: "scheduled" | "prep" | "battle" | "submitted" | "verified" | "disputed";
  winnerTag?: string;
  evidenceNotes?: string;
  attacks: CocAttackRecord[];
}

export interface CocTournament {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: "clan_vs_clan" | "individual_1v1";
  format:
  | "5v5"
  | "10v10"
  | "15v15"
  | "30v30"
  | "custom_war"
  | "1v1_bo1"
  | "1v1_bo3"
  | "best_attacker"
  | "best_defender"
  | "clan_league";
  bracketType: BracketType;
  warSize?: number;
  minTownHall: number;
  maxTownHall: number;
  thDivisionLabel: string;
  maxParticipants: number;
  isFreeEntry: true; // Always free per Supercell guidelines & compliance
  sponsorPrizeSummary: string;
  challengeProtocol: string;
  scoringRules: {
    threeStar: number;
    twoStar: number;
    oneStar: number;
    zeroStar: number;
    tiebreaker: "destruction_percent";
  };
  organizerName: string;
  status: TournamentStatus;
  isApproved: boolean;
  registeredSides: Array<{
    id: string;
    name: string;
    tag: string;
    thLevel?: number;
    seed: number;
    verified: boolean;
  }>;
  fixtures: CocFixture[];
  createdAt: string;
}

export interface CocWarChallenge {
  id: string;
  challengerClanName: string;
  challengerClanTag: string;
  warSize: 5 | 10 | 15 | 30;
  minTownHall: number;
  maxTownHall: number;
  proposedTime: string;
  notes: string;
  acceptedByClanName?: string;
  acceptedByClanTag?: string;
  status: "open" | "accepted" | "confirmed" | "completed";
  createdAt: string;
}

export interface CocChampion {
  id: string;
  tournamentTitle: string;
  seasonLabel: string;
  category: "Clan vs Clan" | "Individual 1v1";
  winnerName: string;
  winnerTag: string;
  totalStars: number;
  avgDestruction: number;
  crownedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface SiteAssets {
  heroBannerUrl: string;
  heroHeadline: string;
  heroSubtitle: string;
  gameArtworks: Record<string, string>;
  updatedAt?: string;
}

export interface GameConfig {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  modes: string;
  bannerUrl: string;
  accentColor: string;
  route: string;
  isFlagship?: boolean;
  isTrending?: boolean;
  isCustom?: boolean;
}

export interface NotificationItem {
  id: string;
  userId?: string;
  category: "tournament" | "giveaway" | "discord" | "system" | "match";
  title: string;
  message: string;
  href?: string;
  readByUserIds: string[];
  createdAt: string;
}

export interface AdminPlatformSettings {
  maintenanceBanner?: string;
  discordInviteUrl?: string;
  modules: {
    giveaways: boolean;
    tournaments: boolean;
    discordHub: boolean;
    cocHub: boolean;
    antiFraud: boolean;
  };
}

export interface PlatformStore {
  seededV2?: boolean;
  users: UserProfile[];
  connectedAccounts: ConnectedAccount[];
  teams: TeamRecord[];
  contactMessages: ContactMessage[];
  giveawayDraws: GiveawayDrawLog[];
  tournaments: Tournament[];
  cocClans: CocClan[];
  cocPlayers: CocPlayer[];
  cocTournaments: CocTournament[];
  cocChallenges: CocWarChallenge[];
  cocDisputes: CocDispute[];
  cocChampions: CocChampion[];
  auditLogs: AuditLogEntry[];
  siteAssets?: SiteAssets;
  customGames?: GameConfig[];
  notifications?: NotificationItem[];
  adminSettings?: AdminPlatformSettings;
  // Anti-fraud & verification collections
  defaultGiveawayRules?: GiveawayRuleConfig;
  giveawayCampaigns?: GiveawayCampaign[];
  participantVerifications?: ParticipantVerification[];
  securitySessions?: SecuritySessionRecord[];
  participantNetworkEvents?: ParticipantNetworkEvent[];
  giveawayEntries?: GiveawayEntryRecord[];
  participantIdentityLinks?: ParticipantIdentityLink[];
  fraudDetectionEvents?: FraudDetectionEvent[];
  fraudRiskScores?: FraudRiskScoreRecord[];
  fraudReviewCases?: FraudReviewCase[];
  fraudReviewEvidence?: FraudReviewEvidence[];
  giveawayEligibilitySnapshots?: GiveawayEligibilitySnapshot[];
  giveawayExclusions?: GiveawayExclusionRecord[];
  winnerVerifications?: WinnerVerificationRecord[];
  securityAuditLogs?: SecurityAuditLog[];
}
