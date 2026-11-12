import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import prisma from '../prisma.js';

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  status?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required. No token provided.' });
    }

    const token = authHeader.split(' ')[1];

    // 1. Handle Demo Personas
    if (token.startsWith('demo_')) {
      let email = 'priya.sharma@example.com';
      let defaultId = 'usr-returner-priya';
      let role = 'RETURNER';

      if (token.includes('employer')) {
        email = 'recruiter.sarah@innovatetech.com';
        defaultId = 'usr-employer-sarah';
        role = 'EMPLOYER';
      } else if (token.includes('admin')) {
        email = 'admin.elena@careerbridge.org';
        defaultId = 'usr-admin-elena';
        role = 'ADMIN';
      } else if (token.includes('pregnant')) {
        email = 'ananya.rao@example.com';
        defaultId = 'usr-cat1-ananya';
        role = 'RETURNER';
      } else if (token.includes('maternity_return')) {
        email = 'ritu.return@example.com';
        defaultId = 'usr-cat4-ritu';
        role = 'RETURNER';
      } else if (token.includes('maternity')) {
        email = 'meera.patel@example.com';
        defaultId = 'usr-cat2-meera';
        role = 'RETURNER';
      }

      try {
        let user = await prisma.user.findFirst({
          where: { email },
          select: { id: true, email: true, role: true },
        });

        if (!user) {
          user = await prisma.user.upsert({
            where: { email },
            update: {},
            create: {
              id: defaultId,
              email,
              password: '[DEMO_ACCOUNT]',
              role,
            },
            select: { id: true, email: true, role: true },
          });
        }

        req.user = user;
        return next();
      } catch {
        req.user = { id: defaultId, email, role };
        return next();
      }
    }

    // 2. Try verifying as local backend JWT
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as AuthUser;
      if (decoded && decoded.id) {
        let user = await prisma.user.findUnique({
          where: { id: decoded.id },
          select: { id: true, email: true, role: true, status: true },
        });

        if (!user && decoded.email) {
          user = await prisma.user.findUnique({
            where: { email: decoded.email.toLowerCase() },
            select: { id: true, email: true, role: true, status: true },
          });
        }

        if (user) {
          if (user.status === 'DELETED') {
            return res.status(401).json({ error: 'This account has been deleted. Access denied.' });
          }
          if (user.status === 'SUSPENDED') {
            return res.status(403).json({ error: 'This account has been suspended by administration. Access denied.' });
          }
          if (user.status === 'DEACTIVATED') {
            return res.status(403).json({ error: 'This account has been deactivated. Access denied.' });
          }
          if (user.status && user.status !== 'ACTIVE') {
            return res.status(403).json({ error: 'Account is not active. Access denied.' });
          }

          req.user = user;
          return next();
        }
      }
    } catch {
      // Invalid or expired JWT
    }

    return res.status(401).json({ error: 'Invalid or expired authentication token. Please sign in again.' });
  } catch (error: any) {
    console.error('Unhandled authentication middleware error:', error);
    return res.status(401).json({ error: 'Authentication failed. Please sign in again.' });
  }
};

export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Requires one of roles: ${allowedRoles.join(', ')}. Current role: ${req.user.role}`
      });
    }
    next();
  };
};
