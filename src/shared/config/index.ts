export function getConfig() {
  return {
    jwtSecret: process.env.JWT_SECRET ?? 'dev-insecure-secret',
    accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN ?? '15m',
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
    corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:4200',
    publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000',
    isProd: process.env.NODE_ENV === 'production',
  };
}
