const DEV_JWT_SECRET = 'dev-insecure-secret';

/** En produccion el secreto es obligatorio, distinto del de desarrollo y de al menos 32 caracteres. */
function resolveJwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!s || s === DEV_JWT_SECRET || s.startsWith('change-me') || s.length < 32) {
      throw new Error('JWT_SECRET debe definirse en produccion (minimo 32 caracteres, no el valor de ejemplo).');
    }
    return s;
  }
  return s ?? DEV_JWT_SECRET;
}

export function getConfig() {
  return {
    jwtSecret: resolveJwtSecret(),
    accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN ?? '15m',
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:4200',
    publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000',
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
      apiKey: process.env.CLOUDINARY_API_KEY ?? '',
      apiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
    },
    spotify: {
      clientId: process.env.SPOTIFY_CLIENT_ID ?? '',
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET ?? '',
    },
    mail: {
      brevoApiKey: process.env.BREVO_API_KEY ?? '',
      fromEmail: process.env.MAIL_FROM_EMAIL ?? '',
      fromName: process.env.MAIL_FROM_NAME ?? 'Riffo Music',
      storeWhatsapp: process.env.STORE_WHATSAPP ?? '',
    },
    isProd: process.env.NODE_ENV === 'production',
  };
}
