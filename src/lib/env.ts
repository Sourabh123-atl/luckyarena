export interface IntegrationStatus {
  supabase: boolean;
  youtube: boolean;
  metaInstagram: boolean;
  clashOfClans: boolean;
  discordBot: boolean;
  discordOAuth: boolean;
  discordWebhook: boolean;
  appUrl: string;
}

export function getIntegrationStatus(): IntegrationStatus {
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const resolvedAppUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");

  return {
    supabase: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    youtube: Boolean(process.env.YOUTUBE_API_KEY),
    metaInstagram: Boolean(
      (process.env.META_APP_ID && process.env.META_APP_SECRET) ||
        (process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET)
    ),
    clashOfClans: Boolean(process.env.COC_API_TOKEN),
    discordBot: Boolean(process.env.DISCORD_BOT_TOKEN),
    discordOAuth: Boolean(
      process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET
    ),
    discordWebhook: Boolean(process.env.DISCORD_WEBHOOK_URL),
    appUrl: resolvedAppUrl,
  };
}
