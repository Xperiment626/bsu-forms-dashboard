/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Sitecore loads this app inside a sandboxed iframe in the Cloud Portal.
  // The legacy X-Frame-Options header cannot express "allow these origins", so we
  // rely on CSP frame-ancestors and must NOT emit X-Frame-Options: DENY/SAMEORIGIN.
  async headers() {
    const frameAncestors = [
      "'self'",
      'https://*.sitecorecloud.io',
      'https://*.sitecore-staging.cloud',
      'https://*.sitecore.com',
    ].join(' ');

    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: `frame-ancestors ${frameAncestors};`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
