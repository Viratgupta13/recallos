import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import type { AuthedRequest } from './auth.js';

// Counts are kept in memory, so each server instance counts separately.
const shared = { standardHeaders: 'draft-8', legacyHeaders: false } as const;

// Slows down password guessing: only failed logins count.
export const loginLimiter = rateLimit({
  ...shared,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { message: 'Too many failed sign-in attempts. Try again in 15 minutes.' },
});

export const registerLimiter = rateLimit({
  ...shared,
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: { message: 'Too many accounts created from this network. Try again later.' },
});

// Routes that may call Gemini: protects the free quota. Mount after requireAuth.
export const aiLimiter = rateLimit({
  ...shared,
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => (req as AuthedRequest).userId ?? ipKeyGenerator(req.ip ?? ''),
  message: { message: 'Too many requests. Wait a minute and try again.' },
});
