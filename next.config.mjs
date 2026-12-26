/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: [
    'mongoose',
    'bcryptjs',
    'jsonwebtoken',
    'cloudinary',
    'qrcode',
    'razorpay',
    'web-push',
  ],
};

export default nextConfig;
