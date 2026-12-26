import jwt from 'jsonwebtoken';
import { dbConnect } from '@/server/db';
import User from '@/server/models/userSchema';
import Student from '@/server/models/studentSchema';

const getBusStreamsMap = () => {
  if (!globalThis.__edumanageBusSseStreams) {
    globalThis.__edumanageBusSseStreams = new Map();
  }
  return globalThis.__edumanageBusSseStreams;
};

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await dbConnect();
    const authHeader = request.headers.get('authorization') || '';
    const queryToken = request.nextUrl.searchParams.get('token') || '';
    const rawToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : queryToken;

    if (!rawToken) {
      return new Response('Unauthorized', { status: 401 });
    }

    const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || user.role !== 'Student') {
      return new Response('Forbidden', { status: 403 });
    }

    const student = await Student.findOne({ user: user._id }).select('bus');
    if (!student?.bus) {
      return new Response('Bus not assigned', { status: 404 });
    }

    const busId = String(student.bus);
    const encoder = new TextEncoder();
    const streamsMap = getBusStreamsMap();

    let cleanupRef = null;
    const stream = new ReadableStream({
      start(controller) {
        const pushChunk = (payload) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          } catch {
            // Stream closed
          }
        };

        pushChunk({ connected: true });

        if (!streamsMap.has(busId)) {
          streamsMap.set(busId, new Set());
        }
        streamsMap.get(busId).add(pushChunk);

        const pingInterval = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(': ping\n\n'));
          } catch {
            clearInterval(pingInterval);
          }
        }, 25000);

        cleanupRef = () => {
          clearInterval(pingInterval);
          const set = streamsMap.get(busId);
          if (set) set.delete(pushChunk);
        };
      },
      cancel() {
        if (cleanupRef) cleanupRef();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch {
    return new Response('Stream error', { status: 500 });
  }
}
