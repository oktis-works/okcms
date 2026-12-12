import { Hono } from 'hono';
import type { ContextVariableMap } from 'hono';

/**
 * Tipos para rotas públicas de autenticação de cliente.
 * Plugins podem registrar rotas aqui para autenticação de clientes
 * no tema público (login, register, refresh, logout, password reset),
 * sem precisar do middleware de auth do admin.
 */

export interface CustomerUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  locale: string;
  timezone: string;
  roles: string[];
  permissions: string[];
}

/**
 * Contexto de rotas públicas - expõe o cliente autenticado (se houver).
 */
declare module 'hono' {
  interface ContextVariableMap {
    customer: CustomerUser | null;
    requestId: string;
  }
}

/**
 * Registro de rotas públicas. Plugins chamam registerPublicRoute
 * para adicionar rotas autenticadas de cliente no tema público.
 */
export interface PublicRouteDefinition {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  handler: (c: any) => any;
  middlewares?: Array<any>;
}

const publicRoutes: PublicRouteDefinition[] = [];

/**
 * Registra uma rota pública de cliente. Chamado por plugins durante onLoad.
 */
export function registerPublicRoute(route: PublicRouteDefinition) {
  publicRoutes.push(route);
}

/**
 * Retorna todas as rotas públicas registradas.
 */
export function getPublicRoutes(): PublicRouteDefinition[] {
  return [...publicRoutes];
}

/**
 * Middleware opcional que popula c.get('customer') a partir do token de sessão.
 * Plugins de auth de cliente podem usar isso ou seu próprio middleware.
 */
export async function customerAuthMiddleware(c: any, next: () => Promise<void>) {
  // Implementação simples: tenta ler o cookie de access_token e validar
  const { getCookie } = await import('../utils/cookies');
  const { verifyAccessToken } = await import('../utils/jwt');
  const { db } = await import('../db');
  const { users, sessions } = await import('../db/schema');
  const { eq } = await import('drizzle-orm');

  const token = getCookie(c.req, 'access_token');
  if (!token) {
    c.set('customer', null);
    return next();
  }

  try {
    const payload = await verifyAccessToken(token);
    if (!payload) {
      c.set('customer', null);
      return next();
    }

    const session = await db.query.sessions.findFirst({
      where: eq(sessions.token, getCookie(c.req, 'refresh_token') || ''),
    });

    if (!session || session.expiresAt < new Date() || session.type !== 'customer') {
      c.set('customer', null);
      return next();
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.sub),
    });

    if (!user || user.status !== 'ACTIVE') {
      c.set('customer', null);
      return next();
    }

    c.set('customer', {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      locale: user.locale,
      timezone: user.timezone,
      roles: payload.roles || ['customer'],
      permissions: payload.permissions || ['content:read'],
    });
  } catch {
    c.set('customer', null);
  }

  return next();
}
