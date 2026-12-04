/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // legacy/ holds the previous static demo. It is not part of the Next.js build.
  eslint: { dirs: ["app", "components", "lib", "config", "scripts"] },
};

export default nextConfig;
