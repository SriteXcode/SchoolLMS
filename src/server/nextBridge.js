import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { dbConnect } from './db';
import User from './models/userSchema';

export async function resolveAuthUser(request, { required = false } = {}) {
  const authHeader = request.headers.get('authorization') || '';
  const queryToken = request.nextUrl?.searchParams?.get('token') || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : authHeader.trim() || queryToken;

  if (!token) {
    if (required) {
      return { error: NextResponse.json({ error: 'Please authenticate.' }, { status: 401 }) };
    }
    return { user: null, token: null };
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      if (required) {
        return { error: NextResponse.json({ error: 'Please authenticate.' }, { status: 401 }) };
      }
      return { user: null, token: null };
    }
    return { user, token };
  } catch {
    if (required) {
      return { error: NextResponse.json({ error: 'Please authenticate.' }, { status: 401 }) };
    }
    return { user: null, token: null };
  }
}

export function checkAuthorizedRole(user, roles = []) {
  if (!roles || roles.length === 0) return true;
  if (!user) return false;
  return roles.includes(user.role) || (user.schoolCell && roles.includes(user.schoolCell));
}

export function withApiHandler(
  handler,
  { auth = false, optionalAuth = false, roles = null, extraParams = {} } = {}
) {
  return async function routeHandler(request, context) {
    try {
      await dbConnect();

      let currentUser = null;
      let currentToken = null;

      if (auth || optionalAuth) {
        const authResult = await resolveAuthUser(request, { required: auth });
        if (authResult.error) return authResult.error;
        currentUser = authResult.user;
        currentToken = authResult.token;
      }

      if (auth && Array.isArray(roles) && roles.length > 0) {
        if (!checkAuthorizedRole(currentUser, roles)) {
          return NextResponse.json(
            { error: `Access denied. Required roles: ${roles.join(', ')}` },
            { status: 403 }
          );
        }
      }

      const resolvedParams = context?.params ? await context.params : {};
      const params = { ...resolvedParams, ...extraParams };
      const query = Object.fromEntries(request.nextUrl.searchParams.entries());

      let body = {};
      if (!['GET', 'HEAD'].includes(request.method)) {
        const contentType = request.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          body = await request.json().catch(() => ({}));
        }
      }

      const expressReq = {
        method: request.method,
        body,
        params,
        query,
        user: currentUser,
        token: currentToken,
        header: (name) => request.headers.get(name),
        headers: Object.fromEntries(request.headers.entries()),
        on: () => {},
      };

      let statusCode = 200;
      let responsePayload;
      let isRawText = false;

      const expressRes = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(data) {
          responsePayload = data;
          return this;
        },
        send(data) {
          responsePayload = data;
          if (typeof data === 'string') isRawText = true;
          return this;
        },
        end() {
          return this;
        },
      };

      await handler(expressReq, expressRes);

      if (isRawText) {
        return new NextResponse(responsePayload, { status: statusCode });
      }
      return NextResponse.json(responsePayload ?? {}, { status: statusCode });
    } catch (err) {
      console.error('Next API Handler Error:', err);
      return NextResponse.json(
        { message: err?.message || 'Internal Server Error' },
        { status: 500 }
      );
    }
  };
}
