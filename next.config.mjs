/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Dev-server access from the LAN (e.g. phone camera demo via
  // http://192.168.100.8:3000). Entries are hostnames (no scheme/port).
  // Add any other LAN IP here if this machine's address changes.
  allowedDevOrigins: ["192.168.100.8"],
  images: {
    // Document previews are data URLs / Supabase signed URLs served as blobs.
    unoptimized: true,
  },
};

export default nextConfig;
