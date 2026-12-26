import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { dbConnect } from '@/server/db';
import { resolveAuthUser } from '@/server/nextBridge';

export async function POST(request) {
  try {
    await dbConnect();
    const authResult = await resolveAuthUser(request, { required: true });
    if (authResult.error) return authResult.error;

    const formData = await request.formData();
    const file = formData.get('image');
    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ message: 'No file uploaded' }, { status: 400 });
    }

    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      return NextResponse.json(
        { message: 'Cloudinary is not configured on the server. Please add your keys to .env.' },
        { status: 503 }
      );
    }

    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'school_management',
          resource_type: 'auto',
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(buffer);
    });

    return NextResponse.json(
      {
        url: uploaded.secure_url,
        public_id: uploaded.public_id,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json({ message: err?.message || 'Upload failed' }, { status: 500 });
  }
}
