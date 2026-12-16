import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../db';
import { users, roles, userRoles, permissions, rolePermissions } from '../db/schema';
import { eq, desc, asc, like, or, and, count, inArray, sql, gte, lte } from 'drizzle-orm';
import { hashPassword, verifyPassword } from '../utils/password';
import { logger } from '../utils/logger';
import { fireWebhookEvent } from '../utils/webhook-events';
import { requirePermission } from '../middleware/auth';

const userQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  role: z.string().optional(),
  createdFrom: z.string().datetime().optional(),
  createdTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'email', 'name', 'lastLoginAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const userCreateSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(255).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  locale: z.string().default('pt-BR'),
  timezone: z.string().default('UTC'),
  roleIds: z.array(z.string().uuid()).optional(),
});

const userUpdateSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(1).max(255).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  locale: z.string().optional(),
  timezone: z.string().optional(),
  roleIds: z.array(z.string().uuid()).optional(),
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const userBulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  action: z.enum(['activate', 'deactivate', 'delete']),
});

export const usersRoutes = new Hono()

  // GET /api/v1/users - List users
  .get('/', requirePermission('users:read'), zValidator('query', userQuerySchema), async (c) => {
    const { page, limit, search, status, role, createdFrom, createdTo, sortBy, sortOrder } = c.req.valid('query');
    const offset = (page - 1) * limit;

    const conditions = [];

    if (search) {
      conditions.push(or(
        like(users.email, `%${search}%`),
        like(users.name || '', `%${search}%`)
      ));
    }

    if (status) {
      conditions.push(eq(users.status, status));
    }

    if (createdFrom) conditions.push(gte(users.createdAt, new Date(createdFrom)));
    if (createdTo) conditions.push(lte(users.createdAt, new Date(createdTo)));

    let whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Handle role filter
    let userIdsWithRole: string[] | null = null;
    if (role) {
      const roleUsers = await db.select({ userId: userRoles.userId })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(eq(roles.slug, role));
      userIdsWithRole = roleUsers.map(r => r.userId);
      
      if (userIdsWithRole.length === 0) {
        return c.json({ data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
      }
      
      whereClause = whereClause 
        ? and(whereClause, inArray(users.id, userIdsWithRole))
        : inArray(users.id, userIdsWithRole);
    }

    const [items, totalResult] = await Promise.all([
      db.select({
        id: users.id,
        email: users.email,
        name: users.name,
        avatarUrl: users.avatarUrl,
        status: users.status,
        locale: users.locale,
        timezone: users.timezone,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(whereClause)
      .orderBy(sortOrder === 'asc' ? asc(users[sortBy]) : desc(users[sortBy]))
      .limit(limit)
      .offset(offset),

      db.select({ count: count() }).from(users).where(whereClause),
    ]);

    const total = totalResult[0]?.count || 0;

    // Fetch roles for each user
    const userIds = items.map(u => u.id);
    const userRolesData = userIds.length > 0
      ? await db.select({
          userId: userRoles.userId,
          role: {
            id: roles.id,
            name: roles.name,
            slug: roles.slug,
          },
        })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(inArray(userRoles.userId, userIds))
      : [];

    const rolesByUser = new Map<string, typeof userRolesData>();
    for (const ur of userRolesData) {
      const existing = rolesByUser.get(ur.userId) || [];
      existing.push(ur);
      rolesByUser.set(ur.userId, existing);
    }

    const data = items.map(user => ({
      ...user,
      roles: rolesByUser.get(user.id)?.map(r => r.role) || [],
    }));

    return c.json({
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/users/:id - Get single user
  .get('/:id', requirePermission('users:read'), async (c) => {
    const id = c.req.param('id');

    const user = await db.query.users.findFirst({
      where: eq(users.id, id),
      with: {
        userRoles: {
          with: {
            role: {
              with: {
                rolePermissions: {
                  with: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    const roles = user.userRoles.map(ur => ur.role);
    const permissionSet = new Set<string>();
    for (const ur of user.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permissionSet.add(`${rp.permission.resource}:${rp.permission.action}`);
      }
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;
    return c.json({
      data: {
        ...safeUser,
        roles,
        permissions: Array.from(permissionSet),
      },
    });
  })

  // PATCH /api/v1/users/bulk - Activate, deactivate, or delete users in one request
  .patch('/bulk', requirePermission('users:write'), zValidator('json', userBulkSchema), async (c) => {
    const { ids, action } = c.req.valid('json');
    const currentUser = c.get('user');
    const safeIds = ids.filter((id) => id !== currentUser.id);
    if (safeIds.length === 0) return c.json({ error: 'No eligible users selected' }, 400);

    if (action === 'delete') {
      const deleted = await db.delete(users).where(inArray(users.id, safeIds)).returning({ id: users.id });
      for (const user of deleted) await fireWebhookEvent('user.deleted', { userId: user.id });
      return c.json({ success: true, updated: deleted.length });
    }

    const status = action === 'activate' ? 'ACTIVE' : 'INACTIVE';
    const updated = await db.update(users)
      .set({ status, updatedAt: new Date() })
      .where(inArray(users.id, safeIds))
      .returning({ id: users.id });
    return c.json({ success: true, updated: updated.length });
  })

  // POST /api/v1/users - Create user
  .post('/', requirePermission('users:write'), zValidator('json', userCreateSchema), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.users.findFirst({
      where: eq(users.email, data.email),
    });

    if (existing) {
      return c.json({ error: 'Email already registered' }, 409);
    }

    const passwordHash = await hashPassword(data.password);
    const { roleIds, ...userData } = data;

    const [newUser] = await db.insert(users).values({
      ...userData,
      passwordHash,
    }).returning();

    // Assign roles
    if (roleIds && roleIds.length > 0) {
      await db.insert(userRoles).values(
        roleIds.map(roleId => ({ userId: newUser.id, roleId }))
      );
    }

    await fireWebhookEvent('user.created', { userId: newUser.id, email: newUser.email });
    logger.info('user.created', 'User created', { userId: newUser.id, requestId });

    const { passwordHash: _, ...safeUser } = newUser;
    return c.json({ data: safeUser }, 201);
  })

  // PUT /api/v1/users/:id - Update user
  .put('/:id', requirePermission('users:write'), zValidator('json', userUpdateSchema), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.users.findFirst({
      where: eq(users.id, id),
    });

    if (!existing) {
      return c.json({ error: 'User not found' }, 404);
    }

    // Check email uniqueness
    if (data.email && data.email !== existing.email) {
      const emailConflict = await db.query.users.findFirst({
        where: and(eq(users.email, data.email), sql`${users.id} != ${id}`),
      });

      if (emailConflict) {
        return c.json({ error: 'Email already in use' }, 409);
      }
    }

    const { roleIds, ...userData } = data;
    const updateData = { ...userData, updatedAt: new Date() };

    const [updated] = await db.update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();

    // Update roles if provided
    if (roleIds !== undefined) {
      await db.delete(userRoles).where(eq(userRoles.userId, id));
      if (roleIds.length > 0) {
        await db.insert(userRoles).values(
          roleIds.map(roleId => ({ userId: id, roleId }))
        );
      }
    }

    await fireWebhookEvent('user.updated', { userId: id, email: updated.email });
    logger.info('user.updated', 'User updated', { userId: id, requestId });

    const { passwordHash: _, ...safeUser } = updated;
    return c.json({ data: safeUser });
  })

  // DELETE /api/v1/users/:id - Delete user
  .delete('/:id', requirePermission('users:delete'), async (c) => {
    const id = c.req.param('id');
    const currentUser = c.get('user');
    const requestId = c.get('requestId');

    if (id === currentUser.id) {
      return c.json({ error: 'Cannot delete yourself' }, 400);
    }

    const existing = await db.query.users.findFirst({
      where: eq(users.id, id),
    });

    if (!existing) {
      return c.json({ error: 'User not found' }, 404);
    }

    await db.delete(users).where(eq(users.id, id));

    await fireWebhookEvent('user.deleted', { userId: id });
    logger.info('user.deleted', 'User deleted', { userId: id, requestId });

    return c.json({ success: true });
  })

  // POST /api/v1/users/:id/password - Change password
  .post('/:id/password', requirePermission('users:write'), zValidator('json', passwordChangeSchema), async (c) => {
    const id = c.req.param('id');
    const { currentPassword, newPassword } = c.req.valid('json');
    const requestId = c.get('requestId');

    const user = await db.query.users.findFirst({
      where: eq(users.id, id),
    });

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    // If changing own password, verify current password
    const currentUser = c.get('user');
    if (id === currentUser.id) {
      const valid = await verifyPassword(currentPassword, user.passwordHash);
      if (!valid) {
        return c.json({ error: 'Current password is incorrect' }, 401);
      }
    }

    const passwordHash = await hashPassword(newPassword);

    await db.update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id));

    logger.info('user.password_changed', 'Password changed', { userId: id, requestId });

    return c.json({ success: true });
  })

  // GET /api/v1/users/roles - List roles
  .get('/roles/list', requirePermission('users:read'), async (c) => {
    const page = c.req.query('page') ? Number(c.req.query('page')) : 1;
    const limit = c.req.query('limit') ? Number(c.req.query('limit')) : 20;
    const offset = (page - 1) * limit;
    const search = c.req.query('search')?.trim();

    const whereClause = search
      ? or(like(roles.name, `%${search}%`), like(roles.slug, `%${search}%`))
      : undefined;

    const [rolesList, totalResult] = await Promise.all([
      db.select().from(roles).where(whereClause).orderBy(asc(roles.name)).limit(limit).offset(offset),
      db.select({ count: count() }).from(roles).where(whereClause),
    ]);

    const total = Number(totalResult[0]?.count || 0);

    // Attach each role's permissions so the admin UI can show and edit them.
    const roleIds = rolesList.map((role) => role.id);
    const rolePermissionRows = roleIds.length > 0
      ? await db.select({
          roleId: rolePermissions.roleId,
          id: permissions.id,
          name: permissions.name,
          slug: permissions.slug,
          resource: permissions.resource,
          action: permissions.action,
        })
        .from(rolePermissions)
        .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(inArray(rolePermissions.roleId, roleIds))
      : [];

    const permissionsByRole = new Map<string, Array<{ id: string; name: string; slug: string; resource: string; action: string }>>();
    for (const row of rolePermissionRows) {
      const list = permissionsByRole.get(row.roleId) || [];
      list.push({ id: row.id, name: row.name, slug: row.slug, resource: row.resource, action: row.action });
      permissionsByRole.set(row.roleId, list);
    }

    return c.json({
      data: rolesList.map((role) => ({
        ...role,
        permissions: permissionsByRole.get(role.id) || [],
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  })

  // GET /api/v1/users/permissions - List permissions
  .get('/permissions/list', requirePermission('users:read'), async (c) => {
    const permissionsList = await db.select().from(permissions).orderBy(asc(permissions.resource), asc(permissions.action));
    return c.json({ data: permissionsList });
  })

  // POST /api/v1/users/roles - Create role
  .post('/roles', requirePermission('users:write'), zValidator('json', z.object({
    name: z.string().min(1).max(100),
    slug: z.string().min(1).max(100),
    description: z.string().optional(),
    permissionIds: z.array(z.string().uuid()).optional(),
  })), async (c) => {
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.roles.findFirst({
      where: or(eq(roles.name, data.name), eq(roles.slug, data.slug)),
    });

    if (existing) {
      return c.json({ error: 'Role with this name or slug already exists' }, 409);
    }

    const [newRole] = await db.insert(roles).values({
      name: data.name,
      slug: data.slug,
      description: data.description,
    }).returning();

    if (data.permissionIds && data.permissionIds.length > 0) {
      await db.insert(rolePermissions).values(
        data.permissionIds.map(permissionId => ({ roleId: newRole.id, permissionId }))
      );
    }

    logger.info('role.created', 'Role created', { roleId: newRole.id, requestId });

    return c.json({ data: newRole }, 201);
  })

  // PUT /api/v1/users/roles/:id - Update role
  .put('/roles/:id', requirePermission('users:write'), zValidator('json', z.object({
    name: z.string().min(1).max(100).optional(),
    slug: z.string().min(1).max(100).optional(),
    description: z.string().optional(),
    permissionIds: z.array(z.string().uuid()).optional(),
  })), async (c) => {
    const id = c.req.param('id');
    const data = c.req.valid('json');
    const requestId = c.get('requestId');

    const existing = await db.query.roles.findFirst({
      where: eq(roles.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Role not found' }, 404);
    }

    if (existing.isSystem) {
      return c.json({ error: 'Cannot modify system role' }, 403);
    }

    const { permissionIds, ...roleData } = data;
    const updateData = { ...roleData, updatedAt: new Date() };

    const [updated] = await db.update(roles)
      .set(updateData)
      .where(eq(roles.id, id))
      .returning();

    if (permissionIds !== undefined) {
      await db.delete(rolePermissions).where(eq(rolePermissions.roleId, id));
      if (permissionIds.length > 0) {
        await db.insert(rolePermissions).values(
          permissionIds.map(permissionId => ({ roleId: id, permissionId }))
        );
      }
    }

    logger.info('role.updated', 'Role updated', { roleId: id, requestId });

    return c.json({ data: updated });
  })

  // DELETE /api/v1/users/roles/:id - Delete role
  .delete('/roles/:id', requirePermission('users:delete'), async (c) => {
    const id = c.req.param('id');
    const requestId = c.get('requestId');

    const existing = await db.query.roles.findFirst({
      where: eq(roles.id, id),
    });

    if (!existing) {
      return c.json({ error: 'Role not found' }, 404);
    }

    if (existing.isSystem) {
      return c.json({ error: 'Cannot delete system role' }, 403);
    }

    await db.delete(roles).where(eq(roles.id, id));

    logger.info('role.deleted', 'Role deleted', { roleId: id, requestId });

    return c.json({ success: true });
  });
