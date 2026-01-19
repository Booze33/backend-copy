import type { Context, Next, MiddlewareHandler } from 'hono';
import jwt from 'jsonwebtoken';
import  prisma from '../config/prisma.ts';


interface DecodedUserToken {
  userId: string;
  iat: number;
  exp: number;
}

interface DecodedToken {
  userId?: string;
  parentId?: string;
  exp?: number;
}

interface DecodedParentToken {
  parentId: string;
  iat: number;
  exp: number;
}



export const authMiddleware: MiddlewareHandler = async (c: Context, next: Next) => {
  try {
    const authHeader = c.req.header('Authorization');
    if (!authHeader) return c.json({ error: 'No authentication token provided' }, 401);

    const token = authHeader.split(' ')[1];
    if (!token) return c.json({ error: 'Invalid authentication token format' }, 401);

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as DecodedToken;

    if (decoded.userId) {
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, name: true, email: true, role: true, schoolId: true },
      });

      if (!user) return c.json({ error: 'User not found' }, 404);

      if (!/^[a-zA-Z0-9_-]+$/.test(user.schoolId)) {
        return c.json({ error: 'Invalid school ID format' }, 400);
      }

      // 👉 Set Postgres session variable for tenant isolation (RLS) - SQL injection safe
      await prisma.$executeRawUnsafe(`SET app.current_tenant = '${user.schoolId}'`);

      // Attach user to context
      c.set('user', user);
      c.set('userType', 'user');
      c.set('userId', user.id);
      c.set('schoolId', user.schoolId);
    }

    // 🔹 Case 2: Parent login
    else if (decoded.parentId) {
      const parent = await prisma.parent.findUnique({
        where: { id: decoded.parentId },
        select: { id: true, name: true, email: true },
      });

      if (!parent) return c.json({ error: 'Parent not found' }, 404);

      if (!/^[a-zA-Z0-9_-]+$/.test(parent.id)) {
        return c.json({ error: 'Invalid parent ID format' }, 400);
      }

      // ✅ Set RLS variable for parent - SQL injection safe
      await prisma.$executeRawUnsafe(`SET app.current_tenant = '${parent.id}'`);

      // Attach parent to context
      c.set('parent', parent);
      c.set('userType', 'parent');
      c.set('parentId', parent.id);
    }

    // 🔹 Invalid token payload
    else {
      return c.json({ error: 'Invalid token payload' }, 401);
    }

    await next();
  } catch (error) {
    console.error('Error in auth middleware:', error);

    if (error instanceof jwt.TokenExpiredError) return c.json({ error: 'Authentication token has expired' }, 401);
    if (error instanceof jwt.JsonWebTokenError) return c.json({ error: 'Invalid authentication token' }, 401);

    return c.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    }, 500);
  }
};



// Optional: Create specific middleware for user-only or parent-only routes
export const userOnlyMiddleware: MiddlewareHandler = async (c: Context, next: Next) => {
  await authMiddleware(c, async () => {
    const userType = c.get('userType');
  
    if (userType !== 'user') {
      c.json({ error: 'Access denied. User authentication required.' }, 403);
      return;  // void return here
    }
  
    await next();
  });
};

export const parentOnlyMiddleware: MiddlewareHandler = async (c: Context, next: Next) => {
  await authMiddleware(c, async () => {
    const userType = c.get('userType');
  
    if (userType !== 'parent') {
      c.json({ error: 'Access denied. Parent authentication required.' }, 403);
      return;  // void return here
    }
  
    await next();
  });
};
