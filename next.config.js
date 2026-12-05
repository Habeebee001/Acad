/** @type {import('next').NextConfig} */
module.exports = {
  images: { unoptimized: true },
  poweredByHeader: false,
  outputFileTracingIncludes: { "/*": ["./migrations/**/*.sql"] },
  serverExternalPackages: ["@libsql/client"],
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self'" },
    ] }];
  },
};
