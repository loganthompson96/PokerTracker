import { z } from 'zod';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export const isLocalUrl = (url) => LOCAL_HOSTS.includes(new URL(url).hostname);

const databaseSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Only for a database whose certificate is not publicly trusted. Neon's is.
  DATABASE_SSL_CA: z.string().optional(),
});

const serverSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
});

function parseEnv(schema, env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export function databaseConfig(env = process.env) {
  const { DATABASE_URL, DATABASE_SSL_CA } = parseEnv(databaseSchema, env);
  const url = new URL(DATABASE_URL);
  const local = isLocalUrl(DATABASE_URL);
  // pg reads sslmode from the URL in ways that can weaken or override the
  // settings below, and it ignores channel_binding there, so handle both here.
  const channelBinding = url.searchParams.get('channel_binding') === 'require';
  url.searchParams.delete('sslmode');
  url.searchParams.delete('channel_binding');
  return {
    connectionString: url.toString(),
    // Hosted databases always use TLS with a verified certificate.
    ssl: local ? false : DATABASE_SSL_CA ? { ca: DATABASE_SSL_CA.replaceAll('\\n', '\n') } : true,
    ...(channelBinding && { enableChannelBinding: true }),
  };
}

export function serverConfig(env = process.env) {
  const { NODE_ENV, PORT, SESSION_SECRET } = parseEnv(serverSchema, env);
  return { isProduction: NODE_ENV === 'production', port: PORT, sessionSecret: SESSION_SECRET };
}
