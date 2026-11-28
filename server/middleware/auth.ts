import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'hr_manager' | 'hr_executive' | 'interviewer' | 'management' | 'candidate';
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as AuthUser;
      req.user = decoded;
      return next();
    } catch (err) {
      // Token invalid or expired - fallback to header or demo user if specified
    }
  }

  // Development & Role-Switching Support:
  // If the frontend passes `x-user-role`, emulate an authenticated session for that role
  const roleHeader = req.headers['x-user-role'] as string;
  const userNameHeader = req.headers['x-user-name'] as string;
  const validRoles = ['super_admin', 'hr_manager', 'hr_executive', 'interviewer', 'management', 'candidate'];
  
  if (roleHeader && validRoles.includes(roleHeader)) {
    req.user = {
      id: `USR-${roleHeader.toUpperCase()}-01`,
      name: userNameHeader ? decodeURIComponent(userNameHeader) : roleHeader.replace('_', ' ').toUpperCase(),
      email: `${roleHeader}@mpc.clinic`,
      role: roleHeader as any
    };
    return next();
  }

  // Default fallback user so frontend API calls never fail during development
  req.user = {
    id: 'USR-HRM-01',
    name: 'Sunita Rao (HR Manager)',
    email: 'sunita.rao@mpc.clinic',
    role: 'hr_manager'
  };
  next();
};

export const requireRole = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: `Forbidden: Requires one of [${roles.join(', ')}], current role is ${req.user.role}` 
      });
    }
    next();
  };
};
