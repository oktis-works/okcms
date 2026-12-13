'use client';

// The auth context lives in `@/hooks/useAuth`. This module only re-exports it
// so the provider in `main.tsx` and the hooks used by pages share one context;
// a second copy makes `useAuth` throw "must be used within an AuthProvider".

export { AuthProvider, useAuth, useCurrentUser } from '@/hooks/useAuth';
export type { User } from '@/hooks/useAuth';
