export interface IntegrationStatus {
  supabase: boolean;
  youtube: boolean;
  metaInstagram: boolean;
  clashOfClans: boolean;
  appUrl: string;
}

export function getIntegrationStatus(): IntegrationStatus {
  return {
    supabase: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    youtube: Boolean(process.env.YOUTUBE_API_KEY),
    metaInstagram: Boolean(
      process.env.META_APP_ID && process.env.META_APP_SECRET
    ),
    clashOfClans: Boolean(process.env.COC_API_TOKEN),
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  };
}
