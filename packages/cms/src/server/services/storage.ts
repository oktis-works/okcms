import { logger } from '../utils/logger';
import { context as otelContext, SpanKind, trace as otelTrace } from '@opentelemetry/api';
import { recordSpanError, startSpan, withSpan } from '../tracing';
import { promises as fs } from 'fs';
import { join, resolve, dirname } from 'path';
import { Readable } from 'stream';
import mime from 'mime-types';

// ============================================
// Storage Driver Interface
// ============================================

export interface StorageDriver {
  put(key: string, body: ReadableStream | Buffer, options: PutOptions): Promise<PutResult>;
  get(key: string): Promise<ReadableStream | null>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  url(key: string, options?: UrlOptions): string;
  list(prefix: string): AsyncIterable<FileInfo>;
  test?(): Promise<{ success: boolean; error?: string }>;
}

export interface PutOptions {
  contentType?: string;
  metadata?: Record<string, string>;
  acl?: 'private' | 'public-read';
}

export interface PutResult {
  success: boolean;
  key: string;
  url: string;
  size: number;
  etag?: string;
  driver: string;
  error?: string;
}

export interface UrlOptions {
  expiresIn?: number; // seconds
  download?: boolean;
}

export interface FileInfo {
  key: string;
  size: number;
  lastModified: Date;
  contentType: string;
  metadata?: Record<string, string>;
}

async function toBuffer(body: ReadableStream | Buffer): Promise<Buffer> {
  if (body instanceof Buffer) return Promise.resolve(body);
  const chunks: Uint8Array[] = [];
  for await (const chunk of body) {
    chunks.push(chunk);
  }
  return Promise.resolve(Buffer.concat(chunks));
}

// ============================================
// Local Storage Driver
// ============================================

export class LocalStorageDriver implements StorageDriver {
  private basePath: string;
  private publicUrl: string;

  constructor(config: { path: string; url: string }) {
    this.basePath = resolve(config.path);
    this.publicUrl = (config.url || '').replace(/\/$/, '');
    // Garante que o diretório base exista desde a inicialização, evitando
    // ENOENT quando o driver é testado ou usado pela primeira vez.
    void fs.mkdir(this.basePath, { recursive: true });
  }

  async put(key: string, body: ReadableStream | Buffer, _options: PutOptions): Promise<PutResult> {
    try {
      const filePath = join(this.basePath, key);
      await fs.mkdir(dirname(filePath), { recursive: true });
      const buffer = await toBuffer(body);
      await fs.writeFile(filePath, buffer);
      return { success: true, key, url: this.url(key), size: buffer.length, driver: 'local' };
    } catch (error) {
      logger.error('storage.local.put', 'Failed to put file', error as Error, { key });
      return { success: false, key, url: '', size: 0, driver: 'local', error: (error as Error).message };
    }
  }

  async get(key: string): Promise<ReadableStream | null> {
    try {
      const filePath = join(this.basePath, key);
      const file = await fs.open(filePath, 'r');
      return file.createReadStream() as unknown as ReadableStream;
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const filePath = join(this.basePath, key);
      await fs.unlink(filePath);
    } catch (error) {
      logger.warn('storage.local.delete', 'Failed to delete file', { key, error: (error as Error).message });
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const filePath = join(this.basePath, key);
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  url(key: string, options?: UrlOptions): string {
    if (options?.expiresIn) {
      return `${this.publicUrl}/${key}?expires=${Math.floor(Date.now() / 1000) + options.expiresIn}`;
    }
    return `${this.publicUrl}/${key}`;
  }

  async *list(prefix: string): AsyncIterable<FileInfo> {
    const dirPath = join(this.basePath, prefix);
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile()) {
          const fullPath = join(dirPath, entry.name);
          const stats = await fs.stat(fullPath);
          yield {
            key: join(prefix, entry.name),
            size: stats.size,
            lastModified: stats.mtime,
            contentType: mime.lookup(entry.name) || 'application/octet-stream',
          };
        }
      }
    } catch {
      // Directory doesn't exist or empty
    }
  }

  async test() {
    try {
      await fs.access(this.basePath);
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
}

// ============================================
// S3-Compatible Storage Driver (AWS S3, R2, MinIO, DO Spaces, Wasabi, B2)
// ============================================

export class S3StorageDriver implements StorageDriver {
  private client: any = null;
  private bucket: string;
  private publicUrl: string;
  private driverName: string;
  private forcePathStyle: boolean;
  private presigner: any = null;
  private config: {
    endpoint: string;
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    url: string;
    forcePathStyle?: boolean;
  };

  constructor(
    config: {
      endpoint: string;
      region: string;
      bucket: string;
      accessKeyId: string;
      secretAccessKey: string;
      url: string;
      forcePathStyle?: boolean;
    },
    driverName = 's3'
  ) {
    this.config = config;
    this.bucket = config.bucket;
    this.publicUrl = (config.url || '').replace(/\/$/, '');
    this.driverName = driverName;
    this.forcePathStyle = config.forcePathStyle ?? true;
  }

  private async getClient() {
    if (this.client) return this.client;

    const { S3Client } = await import('@aws-sdk/client-s3');
    this.client = new S3Client({
      region: this.config.region || 'auto',
      endpoint: this.config.endpoint || undefined,
      forcePathStyle: this.forcePathStyle,
      credentials: {
        accessKeyId: this.config.accessKeyId,
        secretAccessKey: this.config.secretAccessKey,
      },
    });
    return this.client;
  }

  async put(key: string, body: ReadableStream | Buffer, options: PutOptions): Promise<PutResult> {
    try {
      const client = await this.getClient();
      const { PutObjectCommand } = await import('@aws-sdk/client-s3');
      const buffer = await toBuffer(body);

      await client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: options.contentType,
          Metadata: options.metadata,
          ACL: options.acl,
        })
      );

      return {
        success: true,
        key,
        url: this.url(key),
        size: buffer.length,
        driver: this.driverName,
      };
    } catch (error) {
      logger.error(`storage.${this.driverName}.put`, 'Failed to put file', error as Error, { key });
      return { success: false, key, url: '', size: 0, driver: this.driverName, error: (error as Error).message };
    }
  }

  async get(key: string): Promise<ReadableStream | null> {
    try {
      const client = await this.getClient();
      const { GetObjectCommand } = await import('@aws-sdk/client-s3');
      const response = await client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key })
      );
      return response.Body as unknown as ReadableStream;
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const client = await this.getClient();
      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
      await client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    } catch (error) {
      logger.warn(`storage.${this.driverName}.delete`, 'Failed to delete file', { key, error: (error as Error).message });
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const client = await this.getClient();
      const { HeadObjectCommand } = await import('@aws-sdk/client-s3');
      await client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }

  url(key: string, options?: UrlOptions): string {
    if (options?.expiresIn) {
      return `${this.publicUrl}/${key}?expires=${Math.floor(Date.now() / 1000) + options.expiresIn}`;
    }
    return `${this.publicUrl}/${key}`;
  }

  async *list(prefix: string): AsyncIterable<FileInfo> {
    const client = await this.getClient();
    const { ListObjectsV2Command } = await import('@aws-sdk/client-s3');
    let continuationToken: string | undefined;

    do {
      const response = await client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        })
      );

      for (const object of response.Contents ?? []) {
        if (!object.Key) continue;
        yield {
          key: object.Key,
          size: object.Size ?? 0,
          lastModified: object.LastModified ?? new Date(),
          contentType: mime.lookup(object.Key) || 'application/octet-stream',
        };
      }

      continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (continuationToken);
  }

  async presign(key: string, expiresIn = 3600): Promise<string> {
    const client = await this.getClient();
    const { GetObjectCommand } = await import('@aws-sdk/client-s3');
    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
    return getSignedUrl(client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn });
  }

  async test() {
    try {
      const client = await this.getClient();
      const { ListObjectsV2Command } = await import('@aws-sdk/client-s3');
      await client.send(new ListObjectsV2Command({ Bucket: this.bucket, MaxKeys: 1 }));
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
}

// ============================================
// Google Cloud Storage Driver
// ============================================

export class GCSStorageDriver implements StorageDriver {
  private client: any = null;
  private bucketName: string;
  private publicUrl: string;
  private credentialsJson: string;
  private projectId: string;

  constructor(config: { projectId: string; bucket: string; credentialsJson: string; url: string }) {
    this.bucketName = config.bucket;
    this.publicUrl = (config.url || '').replace(/\/$/, '');
    this.credentialsJson = config.credentialsJson;
    this.projectId = config.projectId;
  }

  private async getBucket() {
    if (this.client) return this.client;
    const { Storage } = await import('@google-cloud/storage');
    const storage = new Storage({
      projectId: this.projectId,
      credentials: this.credentialsJson ? JSON.parse(this.credentialsJson) : undefined,
    });
    this.client = storage.bucket(this.bucketName);
    return this.client;
  }

  async put(key: string, body: ReadableStream | Buffer, options: PutOptions): Promise<PutResult> {
    try {
      const bucket = await this.getBucket();
      const buffer = await toBuffer(body);
      const file = bucket.file(key);
      await file.save(buffer, {
        contentType: options.contentType,
        metadata: { metadata: options.metadata },
        resumable: false,
        public: options.acl === 'public-read',
      });
      return { success: true, key, url: this.url(key), size: buffer.length, driver: 'gcs' };
    } catch (error) {
      logger.error('storage.gcs.put', 'Failed to put file', error as Error, { key });
      return { success: false, key, url: '', size: 0, driver: 'gcs', error: (error as Error).message };
    }
  }

  async get(key: string): Promise<ReadableStream | null> {
    try {
      const bucket = await this.getBucket();
      const stream = bucket.file(key).createReadStream();
      return Readable.toWeb(stream) as ReadableStream;
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const bucket = await this.getBucket();
      await bucket.file(key).delete({ ignoreNotFound: true });
    } catch (error) {
      logger.warn('storage.gcs.delete', 'Failed to delete file', { key, error: (error as Error).message });
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const bucket = await this.getBucket();
      const [exists] = await bucket.file(key).exists();
      return exists;
    } catch {
      return false;
    }
  }

  url(key: string, options?: UrlOptions): string {
    if (options?.expiresIn) {
      return `${this.publicUrl}/${key}?expires=${Math.floor(Date.now() / 1000) + options.expiresIn}`;
    }
    return `${this.publicUrl}/${key}`;
  }

  async *list(prefix: string): AsyncIterable<FileInfo> {
    try {
      const bucket = await this.getBucket();
      const [files] = await bucket.getFiles({ prefix });
      for (const file of files) {
        const [metadata] = await file.getMetadata();
        yield {
          key: file.name,
          size: parseInt(metadata.size || '0', 10),
          lastModified: metadata.updated ? new Date(metadata.updated) : new Date(),
          contentType: mime.lookup(file.name) || 'application/octet-stream',
        };
      }
    } catch {
      // Directory doesn't exist or empty
    }
  }

  async test() {
    try {
      const bucket = await this.getBucket();
      const [exists] = await bucket.exists();
      return { success: Boolean(exists), error: exists ? undefined : 'Bucket not found' };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
}

// ============================================
// Azure Blob Storage Driver
// ============================================

export class AzureStorageDriver implements StorageDriver {
  private containerClient: any = null;
  private containerName: string;
  private publicUrl: string;
  private accountName: string;
  private accountKey: string;

  constructor(config: { accountName: string; accountKey: string; container: string; url: string }) {
    this.containerName = config.container;
    this.publicUrl = (config.url || '').replace(/\/$/, '');
    this.accountName = config.accountName;
    this.accountKey = config.accountKey;
  }

  private async getContainer() {
    if (this.containerClient) return this.containerClient;
    const { BlobServiceClient } = await import('@azure/storage-blob');
    const connectionString = `DefaultEndpointsProtocol=https;AccountName=${this.accountName};AccountKey=${this.accountKey};EndpointSuffix=core.windows.net`;
    const service = BlobServiceClient.fromConnectionString(connectionString);
    this.containerClient = service.getContainerClient(this.containerName);
    return this.containerClient;
  }

  async put(key: string, body: ReadableStream | Buffer, options: PutOptions): Promise<PutResult> {
    try {
      const container = await this.getContainer();
      const buffer = await toBuffer(body);
      const blob = container.getBlockBlobClient(key);
      await blob.uploadData(buffer, {
        blobHTTPHeaders: { blobContentType: options.contentType },
        metadata: options.metadata,
      });
      return { success: true, key, url: this.url(key), size: buffer.length, driver: 'azure' };
    } catch (error) {
      logger.error('storage.azure.put', 'Failed to put file', error as Error, { key });
      return { success: false, key, url: '', size: 0, driver: 'azure', error: (error as Error).message };
    }
  }

  async get(key: string): Promise<ReadableStream | null> {
    try {
      const container = await this.getContainer();
      const response = await container.getBlobClient(key).download();
      return response.readableStreamBody as unknown as ReadableStream;
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const container = await this.getContainer();
      await container.getBlobClient(key).deleteIfExists();
    } catch (error) {
      logger.warn('storage.azure.delete', 'Failed to delete file', { key, error: (error as Error).message });
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const container = await this.getContainer();
      const response = await container.getBlobClient(key).exists();
      return response;
    } catch {
      return false;
    }
  }

  url(key: string, options?: UrlOptions): string {
    if (options?.expiresIn) {
      return `${this.publicUrl}/${key}?expires=${Math.floor(Date.now() / 1000) + options.expiresIn}`;
    }
    return `${this.publicUrl}/${key}`;
  }

  async *list(prefix: string): AsyncIterable<FileInfo> {
    try {
      const container = await this.getContainer();
      for await (const blob of container.listBlobsFlat({ prefix })) {
        const properties = await container.getBlobClient(blob.name).getProperties();
        yield {
          key: blob.name,
          size: properties.contentLength ?? 0,
          lastModified: properties.lastModified ?? new Date(),
          contentType: mime.lookup(blob.name) || 'application/octet-stream',
        };
      }
    } catch {
      // Container doesn't exist or empty
    }
  }

  async test() {
    try {
      const container = await this.getContainer();
      const [exists] = await container.exists();
      return { success: Boolean(exists), error: exists ? undefined : 'Container not found' };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
}

// ============================================
// Storage Service
// ============================================

export class StorageService {
  private drivers: Map<string, StorageDriver> = new Map();
  private defaultDriver: string = 'local';
  private fallbackOrder: string[] = [];

  registerDriver(name: string, driver: StorageDriver) {
    this.drivers.set(name, driver);
  }

  getDriver(name: string): StorageDriver | undefined {
    return this.drivers.get(name);
  }

  hasDriver(name: string): boolean {
    return this.drivers.has(name);
  }

  setDefaultDriver(name: string) {
    if (this.drivers.has(name)) {
      this.defaultDriver = name;
    }
  }

  getDefaultDriver(): string {
    return this.defaultDriver;
  }

  setFallbackOrder(drivers: string[]) {
    this.fallbackOrder = drivers.filter(d => this.drivers.has(d));
  }

  getFallbackOrder(): string[] {
    return this.fallbackOrder;
  }

  listDrivers(): string[] {
    return Array.from(this.drivers.keys());
  }

  async testDriver(name: string): Promise<{ success: boolean; error?: string }> {
    return withSpan(
      'storage.test',
      { kind: SpanKind.CLIENT, attributes: { 'okcms.storage.driver': name, 'okcms.storage.operation': 'test' } },
      async () => {
        const driver = this.drivers.get(name);
        if (!driver || !driver.test) return { success: false, error: 'Driver not found or not testable' };
        return driver.test();
      }
    );
  }

  configureFromSettings(settings: { driver?: string; fallback?: string[]; drivers?: Record<string, Record<string, unknown>> }): void {
    const driverConfigs = settings.drivers ?? {};

    // Local storage is always available; its path/url can come from settings
    // or from the MEDIA_UPLOAD_DIR / MEDIA_PUBLIC_URL environment variables.
    const localConfig = (driverConfigs.local ?? {}) as { path?: string; url?: string };
    this.registerDriver('local', new LocalStorageDriver({
      path: localConfig.path || process.env.MEDIA_UPLOAD_DIR || './storage/media',
      url: localConfig.url || process.env.MEDIA_PUBLIC_URL || '/storage/media',
    }));

    // Register cloud drivers that have a complete configuration.
    for (const [name, rawConfig] of Object.entries(driverConfigs)) {
      if (name === 'local' || !rawConfig) continue;
      const config = rawConfig as Record<string, any>;
      if (config.bucket && config.projectId && config.credentialsJson !== undefined) {
        this.registerDriver(name, new GCSStorageDriver({
          projectId: String(config.projectId),
          bucket: String(config.bucket),
          credentialsJson: String(config.credentialsJson),
          url: String(config.url ?? ''),
        }));
      } else if (config.bucket && config.accessKeyId && config.secretAccessKey) {
        this.registerDriver(name, new S3StorageDriver({
          endpoint: String(config.endpoint ?? ''),
          region: String(config.region ?? 'auto'),
          bucket: String(config.bucket),
          accessKeyId: String(config.accessKeyId),
          secretAccessKey: String(config.secretAccessKey),
          url: String(config.url ?? ''),
          forcePathStyle: config.forcePathStyle !== false,
        }, name));
      } else if (config.container && config.accountName && config.accountKey) {
        this.registerDriver(name, new AzureStorageDriver({
          accountName: String(config.accountName),
          accountKey: String(config.accountKey),
          container: String(config.container),
          url: String(config.url ?? ''),
        }));
      }
    }

    if (settings.driver && this.drivers.has(settings.driver)) {
      this.defaultDriver = settings.driver;
    }
    if (settings.fallback) {
      this.setFallbackOrder(settings.fallback);
    } else {
      this.setFallbackOrder(['local']);
    }
  }

  async put(file: { key: string; stream: ReadableStream | Buffer; contentType?: string; metadata?: Record<string, string>; acl?: 'private' | 'public-read' }, driverName?: string): Promise<PutResult> {
    const name = driverName || this.defaultDriver;
    return withSpan(
      'storage.put',
      { kind: SpanKind.CLIENT, attributes: { 'okcms.storage.driver': name, 'okcms.storage.operation': 'put' } },
      async () => {
        const driver = this.getDriver(name);
        if (!driver) throw new Error(`Storage driver not found: ${name}`);
        return driver.put(file.key, file.stream, { contentType: file.contentType, metadata: file.metadata, acl: file.acl });
      }
    );
  }

  async get(key: string, driverName?: string): Promise<ReadableStream | null> {
    const name = driverName || this.defaultDriver;
    return withSpan(
      'storage.get',
      { kind: SpanKind.CLIENT, attributes: { 'okcms.storage.driver': name, 'okcms.storage.operation': 'get' } },
      async () => {
        const driver = this.getDriver(name);
        if (!driver) throw new Error(`Storage driver not found: ${name}`);
        return driver.get(key);
      }
    );
  }

  async delete(key: string, driverName?: string): Promise<void> {
    const name = driverName || this.defaultDriver;
    return withSpan(
      'storage.delete',
      { kind: SpanKind.CLIENT, attributes: { 'okcms.storage.driver': name, 'okcms.storage.operation': 'delete' } },
      async () => {
        const driver = this.getDriver(name);
        if (!driver) throw new Error(`Storage driver not found: ${name}`);
        return driver.delete(key);
      }
    );
  }

  async exists(key: string, driverName?: string): Promise<boolean> {
    const name = driverName || this.defaultDriver;
    return withSpan(
      'storage.exists',
      { kind: SpanKind.CLIENT, attributes: { 'okcms.storage.driver': name, 'okcms.storage.operation': 'exists' } },
      async () => {
        const driver = this.getDriver(name);
        if (!driver) throw new Error(`Storage driver not found: ${name}`);
        return driver.exists(key);
      }
    );
  }

  url(key: string, options?: UrlOptions, driverName?: string): string {
    const driver = this.getDriver(driverName || this.defaultDriver);
    if (!driver) throw new Error(`Storage driver not found: ${driverName || this.defaultDriver}`);
    return driver.url(key, options);
  }

  async *list(prefix: string, driverName?: string): AsyncIterable<FileInfo> {
    const name = driverName || this.defaultDriver;
    const driver = this.getDriver(name);
    if (!driver) throw new Error(`Storage driver not found: ${name}`);

    const span = startSpan('storage.list', {
      kind: SpanKind.CLIENT,
      attributes: { 'okcms.storage.driver': name, 'okcms.storage.operation': 'list' },
    });
    const spanContext = otelTrace.setSpan(otelContext.active(), span);
    const iterator = driver.list(prefix)[Symbol.asyncIterator]();
    try {
      while (true) {
        const next = await otelContext.with(spanContext, () => iterator.next());
        if (next.done) break;
        yield next.value;
      }
    } catch (error) {
      recordSpanError(span, error);
      throw error;
    } finally {
      span.end();
    }
  }
}

export const storageService = new StorageService();
// Register the built-in local driver at boot; applyRuntimeSettings() later
// applies persisted media.storage settings on top of this.
storageService.configureFromSettings({});