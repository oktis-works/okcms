#!/usr/bin/env bun
// OpenAPI/Swagger Documentation Generator for OkCMS API

import { resolve } from 'path';
import { writeFileSync, mkdirSync } from 'fs';

interface OpenAPISpec {
  openapi: string;
  info: {
    title: string;
    version: string;
    description: string;
    contact: { name: string; url: string; email: string };
    license: { name: string; url: string };
  };
  servers: Array<{ url: string; description: string }>;
  security: Array<Record<string, string[]>>;
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey'; in: 'cookie'; name: 'access_token' };
      csrfAuth: { type: 'apiKey'; in: 'header'; name: 'X-CSRF-Token' };
    };
    schemas: Record<string, any>;
    responses: Record<string, any>;
    parameters: Record<string, any>;
  };
  paths: Record<string, any>;
}

const BASE_PATH = '/api/v1';

const schemas: Record<string, any> = {
  // Common
  Error: {
    type: 'object',
    properties: {
      error: { type: 'string', example: 'Error message' },
    },
  },
  Success: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: true },
    },
  },
  Pagination: {
    type: 'object',
    properties: {
      page: { type: 'integer', example: 1 },
      limit: { type: 'integer', example: 20 },
      total: { type: 'integer', example: 100 },
      totalPages: { type: 'integer', example: 5 },
    },
  },

  // Auth
  LoginRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email', example: 'admin@okcms.local' },
      password: { type: 'string', format: 'password', example: 'admin123' },
      rememberMe: { type: 'boolean', example: false },
    },
  },
  LoginResponse: {
    type: 'object',
    properties: {
      user: { $ref: '#/components/schemas/User' },
    },
  },
  RefreshTokenRequest: {
    type: 'object',
    properties: {},
  },
  RegisterRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string', format: 'password', minLength: 8 },
      name: { type: 'string', example: 'John Doe' },
    },
  },
  ForgotPasswordRequest: {
    type: 'object',
    required: ['email'],
    properties: { email: { type: 'string', format: 'email' } },
  },
  ResetPasswordRequest: {
    type: 'object',
    required: ['token', 'password'],
    properties: {
      token: { type: 'string' },
      password: { type: 'string', format: 'password', minLength: 8 },
    },
  },

  // User
  User: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      email: { type: 'string', format: 'email' },
      name: { type: 'string', nullable: true },
      avatarUrl: { type: 'string', format: 'uri', nullable: true },
      status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] },
      locale: { type: 'string', example: 'pt-BR' },
      timezone: { type: 'string', example: 'UTC' },
      lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      roles: { type: 'array', items: { type: 'string' } },
      permissions: { type: 'array', items: { type: 'string' } },
    },
  },
  CreateUserRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string', format: 'password', minLength: 8 },
      name: { type: 'string' },
      status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
      locale: { type: 'string', default: 'pt-BR' },
      timezone: { type: 'string', default: 'UTC' },
      roleIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
    },
  },
  UpdateUserRequest: {
    type: 'object',
    properties: {
      email: { type: 'string', format: 'email' },
      name: { type: 'string' },
      status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] },
      locale: { type: 'string' },
      timezone: { type: 'string' },
      roleIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
    },
  },
  ChangePasswordRequest: {
    type: 'object',
    required: ['currentPassword', 'newPassword'],
    properties: {
      currentPassword: { type: 'string', format: 'password' },
      newPassword: { type: 'string', format: 'password', minLength: 8 },
    },
  },

  // Role
  Role: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      description: { type: 'string', nullable: true },
      isSystem: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      permissions: {
        type: 'array',
        items: { $ref: '#/components/schemas/Permission' },
      },
    },
  },
  Permission: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      resource: { type: 'string' },
      action: { type: 'string' },
      description: { type: 'string' },
    },
  },
  CreateRoleRequest: {
    type: 'object',
    required: ['name', 'slug'],
    properties: {
      name: { type: 'string' },
      slug: { type: 'string' },
      description: { type: 'string' },
      permissionIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
    },
  },
  UpdateRoleRequest: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      slug: { type: 'string' },
      description: { type: 'string' },
      permissionIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
    },
  },

  // Content
  ContentType: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      pluralLabel: { type: 'string' },
      singularLabel: { type: 'string' },
      hasArchive: { type: 'boolean' },
      singleton: { type: 'boolean' },
      supports: { type: 'object' },
      defaultFields: { type: 'object' },
      meta: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  Content: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      contentTypeId: { type: 'string', format: 'uuid' },
      authorId: { type: 'string', format: 'uuid' },
      parentId: { type: 'string', format: 'uuid', nullable: true },
      translationOf: { type: 'string', format: 'uuid', nullable: true },
      locale: { type: 'string', example: 'pt-BR' },
      title: { type: 'string' },
      slug: { type: 'string' },
      excerpt: { type: 'string', nullable: true },
      body: { type: 'object' },
      status: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING'] },
      seo: { type: 'object' },
      featuredImageId: { type: 'string', format: 'uuid', nullable: true },
      publishedAt: { type: 'string', format: 'date-time', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      contentType: { $ref: '#/components/schemas/ContentType' },
      author: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', nullable: true },
          email: { type: 'string', format: 'email' },
          avatarUrl: { type: 'string', format: 'uri', nullable: true },
        },
      },
      featuredImage: {
        type: 'object',
        nullable: true,
        properties: {
          id: { type: 'string', format: 'uuid' },
          url: { type: 'string', format: 'uri' },
          altText: { type: 'string', nullable: true },
          caption: { type: 'string', nullable: true },
        },
      },
      terms: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            slug: { type: 'string' },
            taxonomy: {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid' },
                name: { type: 'string' },
                slug: { type: 'string' },
              },
            },
          },
        },
      },
      fields: { type: 'object' },
    },
  },
  ContentListResponse: {
    type: 'object',
    properties: {
      data: { type: 'array', items: { $ref: '#/components/schemas/Content' } },
      pagination: { $ref: '#/components/schemas/Pagination' },
    },
  },
  CreateContentRequest: {
    type: 'object',
    required: ['contentTypeId', 'title'],
    properties: {
      contentTypeId: { type: 'string', format: 'uuid' },
      title: { type: 'string', minLength: 1, maxLength: 500 },
      slug: { type: 'string', maxLength: 500 },
      excerpt: { type: 'string' },
      body: { type: 'object', default: {} },
      status: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING'], default: 'DRAFT' },
      seo: { type: 'object', default: {} },
      featuredImageId: { type: 'string', format: 'uuid' },
      parentId: { type: 'string', format: 'uuid' },
      locale: { type: 'string', default: 'pt-BR' },
      meta: { type: 'object', default: {} },
    },
  },
  UpdateContentRequest: {
    type: 'object',
    properties: {
      contentTypeId: { type: 'string', format: 'uuid' },
      title: { type: 'string', minLength: 1, maxLength: 500 },
      slug: { type: 'string', maxLength: 500 },
      excerpt: { type: 'string' },
      body: { type: 'object' },
      status: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING'] },
      seo: { type: 'object' },
      featuredImageId: { type: 'string', format: 'uuid' },
      parentId: { type: 'string', format: 'uuid' },
      locale: { type: 'string' },
      meta: { type: 'object' },
    },
  },

  // Media
  Media: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      uploadedBy: { type: 'string', format: 'uuid' },
      filename: { type: 'string' },
      originalFilename: { type: 'string' },
      mimeType: { type: 'string' },
      sizeBytes: { type: 'integer' },
      filePath: { type: 'string' },
      url: { type: 'string', format: 'uri' },
      title: { type: 'string', nullable: true },
      altText: { type: 'string', nullable: true },
      caption: { type: 'string', nullable: true },
      description: { type: 'string', nullable: true },
      metadata: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      uploader: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', nullable: true },
          email: { type: 'string', format: 'email' },
        },
      },
    },
  },
  MediaListResponse: {
    type: 'object',
    properties: {
      data: { type: 'array', items: { $ref: '#/components/schemas/Media' } },
      pagination: { $ref: '#/components/schemas/Pagination' },
    },
  },
  UpdateMediaRequest: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      altText: { type: 'string' },
      caption: { type: 'string' },
      description: { type: 'string' },
      meta: { type: 'object' },
    },
  },

  // Taxonomy
  Taxonomy: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      hierarchical: { type: 'boolean' },
      labels: { type: 'object' },
      meta: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      _count: {
        type: 'object',
        properties: { terms: { type: 'integer' } },
      },
    },
  },
  TaxonomyTerm: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      taxonomyId: { type: 'string', format: 'uuid' },
      parentId: { type: 'string', format: 'uuid', nullable: true },
      name: { type: 'string' },
      slug: { type: 'string' },
      description: { type: 'string', nullable: true },
      sortOrder: { type: 'integer' },
      meta: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  CreateTaxonomyRequest: {
    type: 'object',
    required: ['name', 'slug'],
    properties: {
      name: { type: 'string' },
      slug: { type: 'string' },
      hierarchical: { type: 'boolean', default: false },
      labels: { type: 'object', default: {} },
      meta: { type: 'object', default: {} },
    },
  },
  CreateTermRequest: {
    type: 'object',
    required: ['taxonomyId', 'name', 'slug'],
    properties: {
      taxonomyId: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      description: { type: 'string' },
      parentId: { type: 'string', format: 'uuid' },
      sortOrder: { type: 'integer', default: 0 },
      meta: { type: 'object', default: {} },
    },
  },

  // Menu
  Menu: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      location: { type: 'string', nullable: true },
      settings: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      _count: { type: 'object', properties: { items: { type: 'integer' } } },
    },
  },
  MenuItem: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      menuId: { type: 'string', format: 'uuid' },
      label: { type: 'string' },
      url: { type: 'string', nullable: true },
      itemType: { type: 'string', enum: ['custom', 'home', 'page', 'post', 'content', 'archive', 'taxonomy'] },
      contentId: { type: 'string', format: 'uuid', nullable: true },
      orderPosition: { type: 'integer' },
      parentId: { type: 'string', format: 'uuid', nullable: true },
      meta: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      content: {
        type: 'object',
        nullable: true,
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          slug: { type: 'string' },
        },
      },
      children: { type: 'array', items: { $ref: '#/components/schemas/MenuItem' } },
    },
  },
  CreateMenuRequest: {
    type: 'object',
    required: ['name', 'slug'],
    properties: {
      name: { type: 'string' },
      slug: { type: 'string' },
      location: { type: 'string' },
      settings: { type: 'object', default: {} },
    },
  },
  CreateMenuItemRequest: {
    type: 'object',
    required: ['menuId', 'label', 'itemType'],
    properties: {
      menuId: { type: 'string', format: 'uuid' },
      label: { type: 'string' },
      url: { type: 'string' },
      itemType: { type: 'string', enum: ['custom', 'home', 'page', 'post', 'content', 'archive', 'taxonomy'] },
      contentId: { type: 'string', format: 'uuid' },
      orderPosition: { type: 'integer', default: 0 },
      parentId: { type: 'string', format: 'uuid' },
      meta: { type: 'object', default: {} },
    },
  },
  ReorderMenuItemsRequest: {
    type: 'object',
    required: ['items'],
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'orderPosition'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            parentId: { type: 'string', format: 'uuid', nullable: true },
            orderPosition: { type: 'integer' },
          },
        },
      },
    },
  },

  // Theme
  Theme: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      status: { type: 'string', enum: ['INSTALLED', 'ACTIVE', 'INACTIVE'] },
      engine: { type: 'string', default: 'react' },
      config: { type: 'object' },
      manifest: { type: 'object' },
      build: { type: 'object' },
      activatedAt: { type: 'string', format: 'date-time', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  ThemeConfigRequest: {
    type: 'object',
    required: ['config'],
    properties: { config: { type: 'object' } },
  },

  // Plugin
  Plugin: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      version: { type: 'string' },
      status: { type: 'string', enum: ['INSTALLED', 'ACTIVE', 'INACTIVE'] },
      enabled: { type: 'boolean' },
      manifest: { type: 'object' },
      compatibility: { type: 'object' },
      meta: { type: 'object' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  InstallPluginRequest: {
    type: 'object',
    required: ['source'],
    properties: {
      source: { type: 'string' },
      version: { type: 'string' },
    },
  },

  // Webhook
  Webhook: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      url: { type: 'string', format: 'uri' },
      events: { type: 'array', items: { type: 'string' } },
      authType: { type: 'string', enum: ['none', 'bearer', 'basic', 'api_key', 'hmac_sha256'] },
      authConfig: { type: 'object' },
      active: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  WebhookLog: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      webhookId: { type: 'string', format: 'uuid' },
      event: { type: 'string' },
      statusCode: { type: 'integer', nullable: true },
      responseBody: { type: 'string', nullable: true },
      errorMessage: { type: 'string', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  CreateWebhookRequest: {
    type: 'object',
    required: ['name', 'url'],
    properties: {
      name: { type: 'string' },
      url: { type: 'string', format: 'uri' },
      events: { type: 'array', items: { type: 'string' }, default: [] },
      authType: { type: 'string', enum: ['none', 'bearer', 'basic', 'api_key', 'hmac_sha256'], default: 'none' },
      authConfig: { type: 'object', default: {} },
    },
  },

  // API Key
  ApiKey: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      userId: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      keyPrefix: { type: 'string' },
      oneTime: { type: 'boolean' },
      expiresAt: { type: 'string', format: 'date-time', nullable: true },
      useCount: { type: 'integer' },
      lastUsedAt: { type: 'string', format: 'date-time', nullable: true },
      revokedAt: { type: 'string', format: 'date-time', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      user: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', nullable: true },
          email: { type: 'string', format: 'email' },
        },
      },
    },
  },
  CreateApiKeyRequest: {
    type: 'object',
    required: ['name'],
    properties: {
      name: { type: 'string' },
      expiresAt: { type: 'string', format: 'date-time' },
      oneTime: { type: 'boolean', default: false },
    },
  },

  // Comment
  Comment: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      contentId: { type: 'string', format: 'uuid' },
      authorId: { type: 'string', format: 'uuid', nullable: true },
      authorName: { type: 'string' },
      authorEmail: { type: 'string', format: 'email' },
      content: { type: 'string' },
      status: { type: 'string', enum: ['PENDING', 'APPROVED', 'SPAM', 'TRASHED'] },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      content: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          slug: { type: 'string' },
        },
      },
      author: {
        type: 'object',
        nullable: true,
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', nullable: true },
          email: { type: 'string', format: 'email' },
          avatarUrl: { type: 'string', format: 'uri', nullable: true },
        },
      },
    },
  },

  // Audit Log
  AuditLog: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      userId: { type: 'string', format: 'uuid', nullable: true },
      action: { type: 'string' },
      entityType: { type: 'string' },
      entityId: { type: 'string', nullable: true },
      metadata: { type: 'object' },
      ipAddress: { type: 'string', nullable: true },
      userAgent: { type: 'string', nullable: true },
      requestId: { type: 'string', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      user: {
        type: 'object',
        nullable: true,
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', nullable: true },
          email: { type: 'string', format: 'email' },
        },
      },
    },
  },
  AuditStats: {
    type: 'object',
    properties: {
      total: { type: 'integer' },
      last24h: { type: 'integer' },
      lastWeek: { type: 'integer' },
      lastMonth: { type: 'integer' },
      byAction: { type: 'array', items: { type: 'object', properties: { action: { type: 'string' }, count: { type: 'integer' } } } },
      byEntity: { type: 'array', items: { type: 'object', properties: { entityType: { type: 'string' }, count: { type: 'integer' } } } },
      topUsers: { type: 'array', items: { type: 'object', properties: { userId: { type: 'string' }, count: { type: 'integer' }, user: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' } } } } } },
    },
  },

  // Settings
  Option: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      optionKey: { type: 'string' },
      optionValue: { type: 'object' },
      group: { type: 'string' },
      type: { type: 'string', enum: ['string', 'number', 'boolean', 'json', 'secret'] },
      visibility: { type: 'string', enum: ['public', 'admin', 'internal', 'secret'] },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  CreateOptionRequest: {
    type: 'object',
    required: ['optionKey', 'optionValue'],
    properties: {
      optionKey: { type: 'string' },
      optionValue: { type: 'object' },
      group: { type: 'string', default: 'general' },
      type: { type: 'string', enum: ['string', 'number', 'boolean', 'json', 'secret'], default: 'string' },
      visibility: { type: 'string', enum: ['public', 'admin', 'internal', 'secret'], default: 'admin' },
    },
  },
  UpdateOptionRequest: {
    type: 'object',
    properties: {
      optionValue: { type: 'object' },
      group: { type: 'string' },
      type: { type: 'string', enum: ['string', 'number', 'boolean', 'json', 'secret'] },
      visibility: { type: 'string', enum: ['public', 'admin', 'internal', 'secret'] },
    },
  },
  BulkUpdateOptionsRequest: {
    type: 'object',
    required: ['options'],
    properties: {
      options: {
        type: 'array',
        items: {
          type: 'object',
          required: ['optionKey', 'optionValue'],
          properties: {
            optionKey: { type: 'string' },
            optionValue: { type: 'object' },
          },
        },
      },
    },
  },

  // SEO
  SeoConfig: {
    type: 'object',
    properties: {
      enabled: { type: 'boolean', default: true },
      includeLocaleInUrl: { type: 'boolean', default: true },
      defaultChangefreq: { type: 'string', enum: ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'], default: 'weekly' },
      defaultPriority: { type: 'number', minimum: 0, maximum: 1, default: 0.5 },
      excludedContentTypes: { type: 'array', items: { type: 'string' }, default: [] },
      excludedTaxonomies: { type: 'array', items: { type: 'string' }, default: [] },
      maxUrlsPerSitemap: { type: 'integer', default: 50000 },
      pingSearchEngines: { type: 'boolean', default: true },
    },
  },
  RobotsConfig: {
    type: 'object',
    properties: {
      rules: {
        type: 'array',
        items: {
          type: 'object',
          required: ['userAgent'],
          properties: {
            userAgent: { type: 'string' },
            allow: { type: 'array', items: { type: 'string' } },
            disallow: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      sitemap: { type: 'string', format: 'uri' },
    },
  },

  // Scheduling
  ContentSchedule: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      contentId: { type: 'string', format: 'uuid' },
      action: { type: 'string', enum: ['publish', 'unpublish'] },
      scheduledAt: { type: 'string', format: 'date-time' },
      recurrence: { type: 'object', nullable: true },
      status: { type: 'string', enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'] },
      attempts: { type: 'integer' },
      lastAttemptAt: { type: 'string', format: 'date-time', nullable: true },
      errorMessage: { type: 'string', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
      content: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          slug: { type: 'string' },
          status: { type: 'string' },
        },
      },
    },
  },
  ScheduleListResponse: {
    type: 'object',
    properties: {
      data: { type: 'array', items: { $ref: '#/components/schemas/ContentSchedule' } },
      pagination: { $ref: '#/components/schemas/Pagination' },
    },
  },
  CreateScheduleRequest: {
    type: 'object',
    required: ['contentId', 'action', 'scheduledAt'],
    properties: {
      contentId: { type: 'string', format: 'uuid' },
      action: { type: 'string', enum: ['publish', 'unpublish'] },
      scheduledAt: { type: 'string', format: 'date-time' },
      recurrence: {
        type: 'object',
        properties: {
          frequency: { type: 'string', enum: ['daily', 'weekly', 'monthly'] },
          interval: { type: 'integer', minimum: 1, maximum: 365, default: 1 },
          endDate: { type: 'string', format: 'date-time' },
          daysOfWeek: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 } },
          dayOfMonth: { type: 'integer', minimum: 1, maximum: 31 },
        },
      },
    },
  },
  ScheduleStats: {
    type: 'object',
    properties: {
      total: {
        type: 'object',
        properties: {
          pending: { type: 'integer' },
          processing: { type: 'integer' },
          completed: { type: 'integer' },
          failed: { type: 'integer' },
          cancelled: { type: 'integer' },
          overdue: { type: 'integer' },
        },
      },
      byAction: { type: 'object', additionalProperties: { type: 'integer' } },
    },
  },

  // Revisions
  ContentRevision: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      contentId: { type: 'string', format: 'uuid' },
      authorId: { type: 'string', format: 'uuid' },
      title: { type: 'string', nullable: true },
      body: { type: 'object' },
      meta: { type: 'object' },
      seo: { type: 'object' },
      status: { type: 'string' },
      changeSummary: { type: 'string', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
      author: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', nullable: true },
          email: { type: 'string', format: 'email' },
        },
      },
      content: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          slug: { type: 'string' },
          status: { type: 'string' },
        },
      },
    },
  },
  RevisionDiff: {
    type: 'object',
    properties: {
      title: { type: 'object', nullable: true },
      status: { type: 'object', nullable: true },
      body: { type: 'object', nullable: true },
      meta: { type: 'object', nullable: true },
      seo: { type: 'object', nullable: true },
    },
  },

  // Preview Token
  PreviewToken: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      token: { type: 'string' },
      contentId: { type: 'string', format: 'uuid', nullable: true },
      themeId: { type: 'string', format: 'uuid', nullable: true },
      userId: { type: 'string', format: 'uuid', nullable: true },
      type: { type: 'string', enum: ['preview', 'draft'] },
      expiresAt: { type: 'string', format: 'date-time' },
      usedAt: { type: 'string', format: 'date-time', nullable: true },
      isMultiUse: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  CreatePreviewTokenRequest: {
    type: 'object',
    properties: {
      contentId: { type: 'string', format: 'uuid' },
      expiresInMinutes: { type: 'integer', default: 30 },
      isMultiUse: { type: 'boolean', default: false },
    },
  },
  PreviewTokenResponse: {
    type: 'object',
    properties: {
      token: { type: 'string' },
      url: { type: 'string', format: 'uri' },
      expiresAt: { type: 'string', format: 'date-time' },
      isMultiUse: { type: 'boolean' },
    },
  },

  // Plugin System
  PluginManifest: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      slug: { type: 'string' },
      version: { type: 'string' },
      description: { type: 'string' },
      author: { type: 'string' },
      type: { type: 'string', enum: ['plugin', 'theme'] },
      compatibility: { type: 'object', properties: { cms: { type: 'string' } } },
      permissions: { type: 'array', items: { type: 'string' } },
      entrypoints: {
        type: 'object',
        required: ['server', 'admin'],
        properties: { server: { type: 'string' }, admin: { type: 'string' } },
      },
      fieldTypes: { type: 'array' },
      admin: { type: 'object' },
      hooks: { type: 'object' },
      jobs: { type: 'array' },
      webhooks: { type: 'object' },
      dependencies: { type: 'array' },
      locales: { type: 'array', items: { type: 'string' } },
    },
  },
};

// Generate paths
function generatePaths() {
  const paths: Record<string, any> = {};

  // Auth
  paths['/auth/login'] = {
    post: {
      tags: ['Auth'],
      summary: 'User login',
      requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
      responses: {
        200: { description: 'Login successful', content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginResponse' } } } },
        401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        429: { description: 'Too many requests' },
      },
    },
  };
  paths['/auth/logout'] = {
    post: { tags: ['Auth'], summary: 'User logout', responses: { 200: { description: 'Logged out', content: { 'application/json': { schema: { $ref: '#/components/schemas/Success' } } } } } },
  };
  paths['/auth/refresh'] = {
    post: { tags: ['Auth'], summary: 'Refresh access token', responses: { 200: { description: 'Token refreshed' }, 401: { description: 'Invalid refresh token' } } },
  };
  paths['/auth/me'] = {
    get: { tags: ['Auth'], summary: 'Get current user', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Current user', content: { 'application/json': { schema: { type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } } } }, 401: { description: 'Unauthorized' } } },
  };
  paths['/auth/register'] = {
    post: { tags: ['Auth'], summary: 'Register new user', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } }, responses: { 201: { description: 'User created' }, 409: { description: 'Email already registered' } } },
  };
  paths['/auth/forgot-password'] = {
    post: { tags: ['Auth'], summary: 'Request password reset', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ForgotPasswordRequest' } } } }, responses: { 200: { description: 'Reset email sent' } } },
  };
  paths['/auth/reset-password'] = {
    post: { tags: ['Auth'], summary: 'Reset password', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ResetPasswordRequest' } } } }, responses: { 200: { description: 'Password reset' } } },
  };

  // Users
  paths['/users'] = {
    get: {
      tags: ['Users'],
      summary: 'List users',
      security: [{ cookieAuth: [] }],
      parameters: [
        { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
        { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        { name: 'search', in: 'query', schema: { type: 'string' } },
        { name: 'status', in: 'query', schema: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] } },
        { name: 'role', in: 'query', schema: { type: 'string' } },
      ],
      responses: { 200: { description: 'Users list', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/User' } }, pagination: { $ref: '#/components/schemas/Pagination' } } } } } },
    },
    post: {
      tags: ['Users'],
      summary: 'Create user',
      security: [{ cookieAuth: [] }],
      requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateUserRequest' } } } },
      responses: { 201: { description: 'User created', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/User' } } } } }, 409: { description: 'Email already registered' } },
    },
  };
  paths['/users/{id}'] = {
    get: { tags: ['Users'], summary: 'Get user', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'User details', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/User' } } } } }, 404: { description: 'Not found' } } },
    put: { tags: ['Users'], summary: 'Update user', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateUserRequest' } } } }, responses: { 200: { description: 'User updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Users'], summary: 'Delete user', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'User deleted' }, 404: { description: 'Not found' } } },
  };
  paths['/users/{id}/password'] = {
    post: { tags: ['Users'], summary: 'Change password', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ChangePasswordRequest' } } } }, responses: { 200: { description: 'Password changed' }, 401: { description: 'Current password incorrect' } } },
  };
  paths['/users/roles/list'] = {
    get: { tags: ['Users'], summary: 'List roles', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Roles list', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Role' } } } } } } } },
  };
  paths['/users/permissions/list'] = {
    get: { tags: ['Users'], summary: 'List permissions', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Permissions list', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Permission' } } } } } } } },
  };
  paths['/users/roles'] = {
    post: { tags: ['Users'], summary: 'Create role', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateRoleRequest' } } } }, responses: { 201: { description: 'Role created' }, 409: { description: 'Role exists' } } },
  };
  paths['/users/roles/{id}'] = {
    put: { tags: ['Users'], summary: 'Update role', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateRoleRequest' } } } }, responses: { 200: { description: 'Role updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Users'], summary: 'Delete role', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Role deleted' }, 404: { description: 'Not found' } } },
  };

  // Content
  paths['/content'] = {
    get: {
      tags: ['Content'],
      summary: 'List content',
      security: [{ cookieAuth: [] }],
      parameters: [
        { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
        { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        { name: 'search', in: 'query', schema: { type: 'string' } },
        { name: 'status', in: 'query', schema: { type: 'string', enum: ['DRAFT', 'PUBLISHED', 'TRASHED', 'PENDING'] } },
        { name: 'contentType', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'author', in: 'query', schema: { type: 'string', format: 'uuid' } },
        { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'updatedAt', 'title', 'publishedAt'] }, default: 'createdAt' },
        { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] }, default: 'desc' },
      ],
      responses: { 200: { description: 'Content list', content: { 'application/json': { schema: { $ref: '#/components/schemas/ContentListResponse' } } } } },
    },
    post: {
      tags: ['Content'],
      summary: 'Create content',
      security: [{ cookieAuth: [] }],
      requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateContentRequest' } } } },
      responses: { 201: { description: 'Content created', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Content' } } } } }, 409: { description: 'Slug exists' } },
    },
  };
  paths['/content/{id}'] = {
    get: { tags: ['Content'], summary: 'Get content', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Content details', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Content' } } } } }, 404: { description: 'Not found' } } },
    put: { tags: ['Content'], summary: 'Update content', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateContentRequest' } } } }, responses: { 200: { description: 'Content updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Content'], summary: 'Delete content', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Content deleted' }, 404: { description: 'Not found' } } },
  };
  paths['/content/{id}/publish'] = { post: { tags: ['Content'], summary: 'Publish content', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Content published' }, 404: { description: 'Not found' } } } };
  paths['/content/{id}/unpublish'] = { post: { tags: ['Content'], summary: 'Unpublish content', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Content unpublished' }, 404: { description: 'Not found' } } } };
  paths['/content/types/list'] = { get: { tags: ['Content'], summary: 'List content types', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Content types', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/ContentType' } } } } } } } };
  paths['/content/types/{id}'] = { get: { tags: ['Content'], summary: 'Get content type', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Content type', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/ContentType' } } } } }, 404: { description: 'Not found' } } } };
  paths['/content/types'] = { post: { tags: ['Content'], summary: 'Create content type', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, slug: { type: 'string' }, pluralLabel: { type: 'string' }, singularLabel: { type: 'string' }, hasArchive: { type: 'boolean', default: false }, singleton: { type: 'boolean', default: false }, supports: { type: 'object', default: {} }, defaultFields: { type: 'object', default: {} }, meta: { type: 'object', default: {} } } } } }, responses: { 201: { description: 'Content type created' }, 409: { description: 'Exists' } } } };
  paths['/content/types/{id}'] = { put: { tags: ['Content'], summary: 'Update content type', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, slug: { type: 'string' }, pluralLabel: { type: 'string' }, singularLabel: { type: 'string' }, hasArchive: { type: 'boolean' }, singleton: { type: 'boolean' }, supports: { type: 'object' }, defaultFields: { type: 'object' }, meta: { type: 'object' } } } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } }, delete: { tags: ['Content'], summary: 'Delete content type', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } } };

  // Media
  paths['/media'] = {
    get: { tags: ['Media'], summary: 'List media', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }, { name: 'search', in: 'query', schema: { type: 'string' } }, { name: 'mimeType', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Media list', content: { 'application/json': { schema: { $ref: '#/components/schemas/MediaListResponse' } } } } },
    post: { tags: ['Media'], summary: 'Upload media', security: [{ cookieAuth: [] }], requestBody: { content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } } } }, responses: { 201: { description: 'Uploaded', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Media' } } } } } } },
  };
  paths['/media/{id}'] = {
    get: { tags: ['Media'], summary: 'Get media', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Media details' }, 404: { description: 'Not found' } } },
    put: { tags: ['Media'], summary: 'Update media metadata', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateMediaRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Media'], summary: 'Delete media', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } },
  };
  paths['/media/{id}/file'] = { put: { tags: ['Media'], summary: 'Replace media file', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } } } }, responses: { 200: { description: 'Replaced' }, 404: { description: 'Not found' } } } };

  // Settings
  paths['/settings'] = {
    get: { tags: ['Settings'], summary: 'List settings', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } }, { name: 'group', in: 'query', schema: { type: 'string' } }, { name: 'search', in: 'query', schema: { type: 'string' } }, { name: 'visibility', in: 'query', schema: { type: 'string', enum: ['public', 'admin', 'internal', 'secret'] } }], responses: { 200: { description: 'Settings list' } } },
    post: { tags: ['Settings'], summary: 'Create setting', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateOptionRequest' } } } }, responses: { 201: { description: 'Created' } } },
    patch: { tags: ['Settings'], summary: 'Bulk update settings', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BulkUpdateOptionsRequest' } } } }, responses: { 200: { description: 'Updated' } } },
  };
  paths['/settings/{key}'] = {
    get: { tags: ['Settings'], summary: 'Get setting', security: [{ cookieAuth: [] }], parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Setting' }, 404: { description: 'Not found' } } },
    put: { tags: ['Settings'], summary: 'Update setting', security: [{ cookieAuth: [] }], parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateOptionRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Settings'], summary: 'Delete setting', security: [{ cookieAuth: [] }], parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } },
  };
  paths['/settings/history/{key}'] = { get: { tags: ['Settings'], summary: 'Get setting history', security: [{ cookieAuth: [] }], parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'History' } } } };
  paths['/settings/groups/list'] = { get: { tags: ['Settings'], summary: 'List setting groups', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Groups' } } } };

  // Themes
  paths['/themes'] = {
    get: { tags: ['Themes'], summary: 'List themes', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }], responses: { 200: { description: 'Themes list' } } },
    post: { tags: ['Themes'], summary: 'Sync themes', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Synced' } } },
  };
  paths['/themes/{id}'] = { get: { tags: ['Themes'], summary: 'Get theme', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Theme' }, 404: { description: 'Not found' } } } };
  paths['/themes/{id}/activate'] = { post: { tags: ['Themes'], summary: 'Activate theme', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Activated' }, 404: { description: 'Not found' } } } };
  paths['/themes/{id}/deactivate'] = { post: { tags: ['Themes'], summary: 'Deactivate theme', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deactivated' }, 404: { description: 'Not found' } } } };
  paths['/themes/{id}/config'] = { patch: { tags: ['Themes'], summary: 'Update theme config', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ThemeConfigRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } } };
  paths['/themes/{id}/preview-token'] = { post: { tags: ['Themes'], summary: 'Generate preview token', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { contentId: { type: 'string', format: 'uuid' }, expiresInMinutes: { type: 'integer', default: 30 }, isMultiUse: { type: 'boolean', default: false } } } } } }, responses: { 200: { description: 'Token generated' }, 404: { description: 'Not found' } } } };
  paths['/themes/{id}/config/export'] = { get: { tags: ['Themes'], summary: 'Export theme config', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Config' }, 404: { description: 'Not found' } } } };
  paths['/themes/{id}/config/import'] = { post: { tags: ['Themes'], summary: 'Import theme config', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ThemeConfigRequest' } } } }, responses: { 200: { description: 'Imported' }, 404: { description: 'Not found' } } } };
  paths['/themes/{id}/config/history'] = { get: { tags: ['Themes'], summary: 'Get theme config history', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'History' } } } };

  // Plugins
  paths['/plugins'] = {
    get: { tags: ['Plugins'], summary: 'List plugins', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }], responses: { 200: { description: 'Plugins list' } } },
    post: { tags: ['Plugins'], summary: 'Install plugin', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PluginInstallRequest' } } } }, responses: { 201: { description: 'Installed' } } },
  };
  paths['/plugins/{id}/activate'] = { post: { tags: ['Plugins'], summary: 'Activate plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Activated' }, 404: { description: 'Not found' } } } };
  paths['/plugins/{id}/deactivate'] = { post: { tags: ['Plugins'], summary: 'Deactivate plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deactivated' }, 404: { description: 'Not found' } } } };
  paths['/plugins/{id}/config'] = { get: { tags: ['Plugins'], summary: 'Get plugin config', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Config' }, 404: { description: 'Not found' } } }, put: { tags: ['Plugins'], summary: 'Update plugin config', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { config: { type: 'object' } } } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } } };
  paths['/plugins/{id}/build'] = { post: { tags: ['Plugins'], summary: 'Build plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Build started' }, 404: { description: 'Not found' } } } };
  paths['/plugins/{id}'] = { delete: { tags: ['Plugins'], summary: 'Uninstall plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Uninstalled' }, 404: { description: 'Not found' } } } };

  // Webhooks
  paths['/webhooks'] = {
    get: { tags: ['Webhooks'], summary: 'List webhooks', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }], responses: { 200: { description: 'Webhooks list' } } },
    post: { tags: ['Webhooks'], summary: 'Create webhook', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateWebhookRequest' } } } }, responses: { 201: { description: 'Created' } } },
  };
  paths['/webhooks/{id}'] = {
    get: { tags: ['Webhooks'], summary: 'Get webhook', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Webhook' }, 404: { description: 'Not found' } } },
    put: { tags: ['Webhooks'], summary: 'Update webhook', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, url: { type: 'string', format: 'uri' }, events: { type: 'array', items: { type: 'string' } }, authType: { type: 'string', enum: ['none', 'bearer', 'basic', 'api_key', 'hmac_sha256'] }, authConfig: { type: 'object' } } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Webhooks'], summary: 'Delete webhook', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } },
  };
  paths['/webhooks/{id}/test'] = { post: { tags: ['Webhooks'], summary: 'Test webhook', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Test queued' }, 404: { description: 'Not found' } } } };
  paths['/webhooks/{id}/logs'] = { get: { tags: ['Webhooks'], summary: 'Get webhook logs', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } }], responses: { 200: { description: 'Logs' } } } };
  paths['/webhooks/events/list'] = { get: { tags: ['Webhooks'], summary: 'List webhook events', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Events list' } } } };

  // API Keys
  paths['/api-keys'] = {
    get: { tags: ['API Keys'], summary: 'List API keys', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }], responses: { 200: { description: 'API Keys list' } } },
    post: { tags: ['API Keys'], summary: 'Create API key', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiKeyCreateRequest' } } } }, responses: { 201: { description: 'Created', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/ApiKey' }, key: { type: 'string' } } } } } } },
  };
  paths['/api-keys/{id}'] = {
    get: { tags: ['API Keys'], summary: 'Get API key', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'API Key' }, 404: { description: 'Not found' } } },
    delete: { tags: ['API Keys'], summary: 'Revoke API key', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Revoked' }, 404: { description: 'Not found' } } },
  };
  paths['/api-keys/{id}/logs'] = { get: { tags: ['API Keys'], summary: 'Get API key logs', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } }], responses: { 200: { description: 'Logs' } } } };

  // Comments
  paths['/comments'] = {
    get: { tags: ['Comments'], summary: 'List comments', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }, { name: 'status', in: 'query', schema: { type: 'string', enum: ['PENDING', 'APPROVED', 'SPAM', 'TRASHED'] } }, { name: 'contentId', in: 'query', schema: { type: 'string', format: 'uuid' } }, { name: 'search', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Comments list' } } },
  };
  paths['/comments/{id}'] = {
    get: { tags: ['Comments'], summary: 'Get comment', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Comment' }, 404: { description: 'Not found' } } },
    put: { tags: ['Comments'], summary: 'Update comment', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', enum: ['PENDING', 'APPROVED', 'SPAM', 'TRASHED'] }, content: { type: 'string' } } } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Comments'], summary: 'Delete comment', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } },
  };
  paths['/comments/{id}/approve'] = { post: { tags: ['Comments'], summary: 'Approve comment', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Approved' }, 404: { description: 'Not found' } } } };
  paths['/comments/{id}/spam'] = { post: { tags: ['Comments'], summary: 'Mark as spam', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Marked as spam' }, 404: { description: 'Not found' } } } };

  // Taxonomies
  paths['/taxonomies'] = {
    get: { tags: ['Taxonomies'], summary: 'List taxonomies', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }, { name: 'search', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Taxonomies list' } } },
    post: { tags: ['Taxonomies'], summary: 'Create taxonomy', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateTaxonomyRequest' } } } }, responses: { 201: { description: 'Created' } } },
  };
  paths['/taxonomies/{id}'] = {
    get: { tags: ['Taxonomies'], summary: 'Get taxonomy', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Taxonomy' }, 404: { description: 'Not found' } } },
    put: { tags: ['Taxonomies'], summary: 'Update taxonomy', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateTaxonomyRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } },
    delete: { tags: ['Taxonomies'], summary: 'Delete taxonomy', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } },
  };
  paths['/taxonomies/{id}/content-types'] = { post: { tags: ['Taxonomies'], summary: 'Attach content type', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { contentTypeId: { type: 'string', format: 'uuid' } } } } } }, responses: { 200: { description: 'Attached' } } }, delete: { tags: ['Taxonomies'], summary: 'Detach content type', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'contentTypeId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Detached' } } } };
  paths['/taxonomies/{id}/terms'] = {
    get: { tags: ['Taxonomies'], summary: 'List terms', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } }, { name: 'search', in: 'query', schema: { type: 'string' } }, { name: 'parentId', in: 'query', schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Terms list' } } },
    post: { tags: ['Taxonomies'], summary: 'Create term', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateTermRequest' } } } }, responses: { 201: { description: 'Created' } } },
  };
  paths['/taxonomies/{id}/terms/{termId}'] = { get: { tags: ['Taxonomies'], summary: 'Get term', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'termId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Term' }, 404: { description: 'Not found' } } }, put: { tags: ['Taxonomies'], summary: 'Update term', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'termId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateTermRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } }, delete: { tags: ['Taxonomies'], summary: 'Delete term', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'termId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } } };

  // Menus
  paths['/menus'] = {
    get: { tags: ['Menus'], summary: 'List menus', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }, { name: 'search', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Menus list' } } },
    post: { tags: ['Menus'], summary: 'Create menu', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateMenuRequest' } } } }, responses: { 201: { description: 'Created' } } },
  };
  paths['/menus/{id}'] = { get: { tags: ['Menus'], summary: 'Get menu with items', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Menu' }, 404: { description: 'Not found' } } }, put: { tags: ['Menus'], summary: 'Update menu', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateMenuRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } }, delete: { tags: ['Menus'], summary: 'Delete menu', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } } };
  paths['/menus/location/{location}'] = { get: { tags: ['Menus'], summary: 'Get menu by location', parameters: [{ name: 'location', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Menu' } } } };
  paths['/menus/{id}/items'] = { post: { tags: ['Menus'], summary: 'Create menu item', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateMenuItemRequest' } } } }, responses: { 201: { description: 'Created' } } } };
  paths['/menus/{id}/items/{itemId}'] = { put: { tags: ['Menus'], summary: 'Update menu item', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'itemId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateMenuItemRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } }, delete: { tags: ['Menus'], summary: 'Delete menu item', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'itemId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } } };
  paths['/menus/{id}/reorder'] = { post: { tags: ['Menus'], summary: 'Reorder menu items', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ReorderMenuItemsRequest' } } } }, responses: { 200: { description: 'Reordered' } } } };

  // Field Groups
  paths['/field-groups'] = {
    get: { tags: ['Field Groups'], summary: 'List field groups', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }, { name: 'search', in: 'query', schema: { type: 'string' } }, { name: 'active', in: 'query', schema: { type: 'boolean' } }], responses: { 200: { description: 'Field groups list' } } },
    post: { tags: ['Field Groups'], summary: 'Create field group', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateFieldGroupRequest' } } } }, responses: { 201: { description: 'Created' } } },
  };
  paths['/field-groups/{id}'] = { get: { tags: ['Field Groups'], summary: 'Get field group', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Field group' }, 404: { description: 'Not found' } } }, put: { tags: ['Field Groups'], summary: 'Update field group', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateFieldGroupRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } }, delete: { tags: ['Field Groups'], summary: 'Delete field group', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } } } };
  paths['/field-groups/types/list'] = { get: { tags: ['Field Groups'], summary: 'List field types', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Field types' } } } };
  paths['/field-groups/types/{type}'] = { get: { tags: ['Field Groups'], summary: 'Get field type', security: [{ cookieAuth: [] }], parameters: [{ name: 'type', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Field type' }, 404: { description: 'Not found' } } } };
  paths['/field-groups/types'] = { post: { tags: ['Field Groups'], summary: 'Register field type', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/FieldTypeCreateRequest' } } } }, responses: { 201: { description: 'Registered' } } } };
  paths['/field-groups/resolve/{contentId}'] = { get: { tags: ['Field Groups'], summary: 'Resolve field groups for content', security: [{ cookieAuth: [] }], parameters: [{ name: 'contentId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Resolved field groups' } } } };

  // SEO
  paths['/seo/config'] = { get: { tags: ['SEO'], summary: 'Get SEO config', security: [{ cookieAuth: [] }], responses: { 200: { description: 'SEO config' } } }, put: { tags: ['SEO'], summary: 'Update SEO config', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/SeoConfigSchema' } } } }, responses: { 200: { description: 'Updated' } } } };
  paths['/seo/sitemap/generate'] = { post: { tags: ['SEO'], summary: 'Generate sitemaps', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Generated' } } } };
  paths['/seo/robots'] = { get: { tags: ['SEO'], summary: 'Get robots.txt config', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Robots config' } } }, put: { tags: ['SEO'], summary: 'Update robots.txt config', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { rules: { type: 'array', items: { type: 'object', properties: { userAgent: { type: 'string' }, allow: { type: 'array', items: { type: 'string' } }, disallow: { type: 'array', items: { type: 'string' } } } } }, sitemap: { type: 'string', format: 'uri' } } } } }, responses: { 200: { description: 'Updated' } } } };

  // Scheduling
  paths['/scheduling'] = {
    get: { tags: ['Scheduling'], summary: 'List scheduled actions', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }, { name: 'status', in: 'query', schema: { type: 'string', enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'] } }, { name: 'action', in: 'query', schema: { type: 'string', enum: ['publish', 'unpublish'] } }, { name: 'contentId', in: 'query', schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Scheduled actions list' } } },
    post: { tags: ['Scheduling'], summary: 'Create scheduled action', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ScheduleCreateRequest' } } } }, responses: { 201: { description: 'Created' } } },
  };
  paths['/scheduling/{id}'] = { get: { tags: ['Scheduling'], summary: 'Get scheduled action', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Scheduled action' }, 404: { description: 'Not found' } } }, put: { tags: ['Scheduling'], summary: 'Update scheduled action', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ScheduleUpdateRequest' } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } }, delete: { tags: ['Scheduling'], summary: 'Cancel scheduled action', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Cancelled' }, 404: { description: 'Not found' } } } };
  paths['/scheduling/{id}/retry'] = { post: { tags: ['Scheduling'], summary: 'Retry failed action', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Retry queued' }, 404: { description: 'Not found' } } } };
  paths['/scheduling/stats/overview'] = { get: { tags: ['Scheduling'], summary: 'Get scheduling stats', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Stats' } } } };

  // Revisions
  paths['/revisions/content/{id}/revisions'] = { get: { tags: ['Revisions'], summary: 'List content revisions', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }], responses: { 200: { description: 'Revisions list' } } } };
  paths['/revisions/content/revisions/{id}'] = { get: { tags: ['Revisions'], summary: 'Get revision with diff', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Revision with diff' }, 404: { description: 'Not found' } } } };
  paths['/revisions/content/{id}/revisions/{revisionId}/restore'] = { post: { tags: ['Revisions'], summary: 'Restore revision', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'revisionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RestoreRevisionRequest' } } } }, responses: { 200: { description: 'Restored' }, 404: { description: 'Not found' } } } };
  paths['/revisions/content/{id}/revisions/cleanup'] = { delete: { tags: ['Revisions'], summary: 'Cleanup old revisions', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Cleaned up' } } } };

  // I18n
  paths['/i18n/locales'] = { get: { tags: ['i18n'], summary: 'List locales', responses: { 200: { description: 'Locales list' } } } };
  paths['/i18n/locales/admin'] = { get: { tags: ['i18n'], summary: 'List locales (admin)', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Locales list' } } } };
  paths['/i18n/locales/init'] = { post: { tags: ['i18n'], summary: 'Initialize default locales', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Initialized' } } } };
  paths['/i18n/locales/{code}'] = { get: { tags: ['i18n'], summary: 'Get locale', security: [{ cookieAuth: [] }], parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Locale' }, 404: { description: 'Not found' } } }, put: { tags: ['i18n'], summary: 'Update locale', security: [{ cookieAuth: [] }], parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, nativeName: { type: 'string' }, direction: { type: 'string', enum: ['ltr', 'rtl'] }, dateFormat: { type: 'string' }, timeFormat: { type: 'string' }, numberFormat: { type: 'string' }, currency: { type: 'string', length: 3 }, isActive: { type: 'boolean' }, isRtl: { type: 'boolean' }, pluralRules: { type: 'object' } } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } } };
  paths['/i18n/content/{id}/translations'] = { get: { tags: ['i18n'], summary: 'Get content translations', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Translations' }, 404: { description: 'Not found' } } } };
  paths['/i18n/content/{id}/translate'] = { post: { tags: ['i18n'], summary: 'Create translation', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { locale: { type: 'string' }, copyContent: { type: 'boolean', default: true } } } } } }, responses: { 201: { description: 'Created' }, 404: { description: 'Not found' }, 409: { description: 'Already exists' } } } };

  // Audit Logs
  paths['/audit-logs'] = { get: { tags: ['Audit Logs'], summary: 'List audit logs', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } }, { name: 'userId', in: 'query', schema: { type: 'string', format: 'uuid' } }, { name: 'entityType', in: 'query', schema: { type: 'string' } }, { name: 'entityId', in: 'query', schema: { type: 'string' } }, { name: 'action', in: 'query', schema: { type: 'string' } }, { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date-time' } }, { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date-time' } }], responses: { 200: { description: 'Audit logs' } } } };
  paths['/audit-logs/{id}'] = { get: { tags: ['Audit Logs'], summary: 'Get audit log', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Audit log' }, 404: { description: 'Not found' } } } };
  paths['/audit-logs/stats/summary'] = { get: { tags: ['Audit Logs'], summary: 'Get audit stats', security: [{ cookieAuth: [] }], responses: { 200: { description: 'Stats' } } } };

  // Plugin System
  paths['/plugin-system'] = {
    get: { tags: ['Plugin System'], summary: 'List plugins', security: [{ cookieAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }], responses: { 200: { description: 'Plugins list' } } },
    post: { tags: ['Plugin System'], summary: 'Install plugin', security: [{ cookieAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PluginInstallRequest' } } } }, responses: { 201: { description: 'Installed' } } },
  };
  paths['/plugin-system/{id}/activate'] = { post: { tags: ['Plugin System'], summary: 'Activate plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Activated' }, 404: { description: 'Not found' } } } };
  paths['/plugin-system/{id}/deactivate'] = { post: { tags: ['Plugin System'], summary: 'Deactivate plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Deactivated' }, 404: { description: 'Not found' } } } };
  paths['/plugin-system/{id}/config'] = { get: { tags: ['Plugin System'], summary: 'Get plugin config', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Config' }, 404: { description: 'Not found' } } }, put: { tags: ['Plugin System'], summary: 'Update plugin config', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { config: { type: 'object' } } } } } }, responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } } };
  paths['/plugin-system/{id}/build'] = { post: { tags: ['Plugin System'], summary: 'Build plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Build started' }, 404: { description: 'Not found' } } } };
  paths['/plugin-system/{id}'] = { delete: { tags: ['Plugin System'], summary: 'Uninstall plugin', security: [{ cookieAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Uninstalled' }, 404: { description: 'Not found' } } } };

  // Public SEO endpoints
  paths['/sitemap.xml'] = { get: { tags: ['SEO'], summary: 'Sitemap index', responses: { 200: { description: 'Sitemap XML', content: { 'application/xml': { schema: { type: 'string' } } } } } } };
  paths['/sitemap-{locale}.xml'] = { get: { tags: ['SEO'], summary: 'Locale sitemap', parameters: [{ name: 'locale', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Sitemap XML', content: { 'application/xml': { schema: { type: 'string' } } } } } } };
  paths['/sitemap-{type}.xml'] = { get: { tags: ['SEO'], summary: 'Type sitemap', parameters: [{ name: 'type', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Sitemap XML', content: { 'application/xml': { schema: { type: 'string' } } } } } } };
  paths['/sitemap-{num}.xml'] = { get: { tags: ['SEO'], summary: 'Sitemap part', parameters: [{ name: 'num', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Sitemap XML', content: { 'application/xml': { schema: { type: 'string' } } } } } } };
  paths['/robots.txt'] = { get: { tags: ['SEO'], summary: 'Robots.txt', responses: { 200: { description: 'Robots.txt', content: { 'text/plain': { schema: { type: 'string' } } } } } } };

  // Preview
  paths['/preview/{token}'] = { get: { tags: ['Preview'], summary: 'Preview content', parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Preview HTML', content: { 'text/html': { schema: { type: 'string' } } } }, 404: { description: 'Invalid token' } } } };

  return paths;
}

// Build complete spec
const spec: OpenAPISpec = {
  openapi: '3.0.3',
  info: {
    title: 'OkCMS API',
    version: '1.0.0',
    description: 'OkCMS - Headless CMS with Admin SPA, SSR Themes, Plugins, i18n',
    contact: { name: 'OkCMS Team', url: 'https://okcms.dev', email: 'team@okcms.dev' },
    license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
  },
  servers: [
    { url: 'http://localhost:3000', description: 'Development server' },
    { url: 'https://api.okcms.dev', description: 'Production server' },
  ],
  security: [{ cookieAuth: [] }],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'access_token' },
      csrfAuth: { type: 'apiKey', in: 'header', name: 'X-CSRF-Token' },
    },
    schemas,
    responses: {},
    parameters: {},
  },
  paths: generatePaths(),
};

// Write output
const outputDir = resolve(__dirname, '../docs');
mkdirSync(outputDir, { recursive: true });
writeFileSync(resolve(outputDir, 'openapi.json'), JSON.stringify(spec, null, 2));
writeFileSync(resolve(outputDir, 'openapi.yaml'), JSON.stringify(spec, null, 2).replace(/"([^"]+)":/g, '$1:').replace(/"/g, ''));

console.log('✅ OpenAPI documentation generated at docs/openapi.json and docs/openapi.yaml');