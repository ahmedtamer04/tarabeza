/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // libSQL ships native bindings for local-file mode; keep it out of the bundle.
  agentRules: false,
  serverExternalPackages: ['@libsql/client', 'libsql', 'bcryptjs'],
};
export default nextConfig;
