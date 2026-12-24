import { useEffect, useState } from 'react';
import { Image, Plug, Save } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';

type DriverName = 'local' | 's3' | 'r2' | 'minio' | 'spaces' | 'wasabi' | 'b2' | 'gcs' | 'azure';

interface StorageConfig {
  driver: DriverName;
  fallback: string[];
  drivers: Record<string, Record<string, string>>;
}

const driverLabels: Record<DriverName, { key: string; default: string }> = {
  local: { key: 'storageDriver.local', default: 'Local' },
  s3: { key: 'storageDriver.s3', default: 'S3' },
  r2: { key: 'storageDriver.r2', default: 'R2' },
  minio: { key: 'storageDriver.minio', default: 'MinIO' },
  spaces: { key: 'storageDriver.spaces', default: 'Spaces' },
  wasabi: { key: 'storageDriver.wasabi', default: 'Wasabi' },
  b2: { key: 'storageDriver.b2', default: 'Backblaze B2' },
  gcs: { key: 'storageDriver.gcs', default: 'Google Cloud Storage' },
  azure: { key: 'storageDriver.azure', default: 'Azure Blob Storage' },
};

const fieldsByDriver: Record<DriverName, Array<{ key: string; labelKey: string; defaultLabel: string; secret?: boolean }>> = {
  local: [
    { key: 'path', labelKey: 'storageField.directory', defaultLabel: 'Directory' },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
  s3: [
    { key: 'bucket', labelKey: 'storageField.bucket', defaultLabel: 'Bucket' },
    { key: 'region', labelKey: 'storageField.region', defaultLabel: 'Region' },
    { key: 'access_key_id', labelKey: 'storageField.accessKeyId', defaultLabel: 'Access Key ID' },
    { key: 'secret_access_key', labelKey: 'storageField.secretAccessKey', defaultLabel: 'Secret Access Key', secret: true },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
  r2: [
    { key: 'endpoint', labelKey: 'storageField.endpointR2', defaultLabel: 'Endpoint (R2)' },
    { key: 'bucket', labelKey: 'storageField.bucket', defaultLabel: 'Bucket' },
    { key: 'access_key_id', labelKey: 'storageField.accessKeyId', defaultLabel: 'Access Key ID' },
    { key: 'secret_access_key', labelKey: 'storageField.secretAccessKey', defaultLabel: 'Secret Access Key', secret: true },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
  minio: [
    { key: 'endpoint', labelKey: 'storageField.endpoint', defaultLabel: 'Endpoint' },
    { key: 'bucket', labelKey: 'storageField.bucket', defaultLabel: 'Bucket' },
    { key: 'access_key_id', labelKey: 'storageField.accessKey', defaultLabel: 'Access Key' },
    { key: 'secret_access_key', labelKey: 'storageField.secretKey', defaultLabel: 'Secret Key', secret: true },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
  spaces: [
    { key: 'endpoint', labelKey: 'storageField.endpoint', defaultLabel: 'Endpoint' },
    { key: 'region', labelKey: 'storageField.region', defaultLabel: 'Region' },
    { key: 'bucket', labelKey: 'storageField.bucket', defaultLabel: 'Bucket' },
    { key: 'access_key_id', labelKey: 'storageField.accessKey', defaultLabel: 'Access Key' },
    { key: 'secret_access_key', labelKey: 'storageField.secretKey', defaultLabel: 'Secret Key', secret: true },
    { key: 'url', labelKey: 'storageField.publicUrlCdn', defaultLabel: 'Public URL (CDN)' },
  ],
  wasabi: [
    { key: 'endpoint', labelKey: 'storageField.endpoint', defaultLabel: 'Endpoint' },
    { key: 'region', labelKey: 'storageField.region', defaultLabel: 'Region' },
    { key: 'bucket', labelKey: 'storageField.bucket', defaultLabel: 'Bucket' },
    { key: 'access_key_id', labelKey: 'storageField.accessKey', defaultLabel: 'Access Key' },
    { key: 'secret_access_key', labelKey: 'storageField.secretKey', defaultLabel: 'Secret Key', secret: true },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
  b2: [
    { key: 'endpoint', labelKey: 'storageField.endpointS3', defaultLabel: 'Endpoint (S3-compatible)' },
    { key: 'bucket', labelKey: 'storageField.bucket', defaultLabel: 'Bucket' },
    { key: 'access_key_id', labelKey: 'storageField.keyId', defaultLabel: 'Key ID' },
    { key: 'secret_access_key', labelKey: 'storageField.applicationKey', defaultLabel: 'Application Key', secret: true },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
  gcs: [
    { key: 'project_id', labelKey: 'storageField.projectId', defaultLabel: 'Project ID' },
    { key: 'bucket', labelKey: 'storageField.bucket', defaultLabel: 'Bucket' },
    { key: 'credentials_json', labelKey: 'storageField.credentialsJson', defaultLabel: 'Credentials JSON', secret: true },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
  azure: [
    { key: 'account_name', labelKey: 'storageField.accountName', defaultLabel: 'Account Name' },
    { key: 'account_key', labelKey: 'storageField.accountKey', defaultLabel: 'Account Key', secret: true },
    { key: 'container', labelKey: 'storageField.container', defaultLabel: 'Container' },
    { key: 'url', labelKey: 'storageField.publicUrl', defaultLabel: 'Public URL' },
  ],
};

const defaults: StorageConfig = { driver: 'local', fallback: ['local'], drivers: {} };

export function StorageSettings() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [config, setConfig] = useState<StorageConfig>(defaults);

  const { data, isLoading } = useQuery<StorageConfig>({
    queryKey: ['storage-config'],
    queryFn: async () => {
      const response = await api.get('/api/v1/media/storage/config');
      return response.data.data;
    },
  });

  useEffect(() => {
    if (data) {
      setConfig({
        driver: (data.driver as DriverName) || 'local',
        fallback: data.fallback?.length ? data.fallback : ['local'],
        drivers: data.drivers ?? {},
      });
    }
  }, [data]);

  const fields = fieldsByDriver[config.driver];
  const current = config.drivers[config.driver] ?? {};

  const updateField = (key: string, value: string) => {
    setConfig((prev) => ({
      ...prev,
      drivers: {
        ...prev.drivers,
        [prev.driver]: { ...prev.drivers[prev.driver], [key]: value },
      },
    }));
  };

  const saveMutation = useMutation({
    mutationFn: () => api.put('/api/v1/media/storage/config', config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['storage-config'] });
      queryClient.invalidateQueries({ queryKey: ['storage-drivers'] });
      toast.success(t('cms.storage.saved'));
    },
    onError: () => toast.error(t('cms.storage.failedToSave')),
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post('/api/v1/media/storage/test', { driver: config.driver });
      return response.data as { success: boolean; error?: string };
    },
    onSuccess: (result) => {
      if (result.success) toast.success(t('storage.driverConnected', { driver: config.driver }));
        else toast.error(t('storage.driverFailure', { driver: config.driver, error: result.error ?? 'unknown error' }));
    },
    onError: () => toast.error(t('cms.storage.couldNotTestDriver')),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Image className="h-4 w-4" />
          {t('cms.storage.mediaStorage')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>{t('cms.storage.activeDriver')}</Label>
          <Select
            value={config.driver}
            onValueChange={(value) => setConfig((prev) => ({ ...prev, driver: value as DriverName }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(driverLabels) as DriverName[]).map((driver) => (
                <SelectItem key={driver} value={driver}>
                  {t(driverLabels[driver].key, driverLabels[driver].default)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        <div className="grid gap-4 md:grid-cols-2">
          {fields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={`storage-${field.key}`}>{t(field.labelKey, field.defaultLabel)}</Label>
              <Input
                id={`storage-${field.key}`}
                type={field.secret ? 'password' : 'text'}
                value={current[field.key] ?? ''}
                onChange={(event) => updateField(field.key, event.target.value)}
                placeholder={field.secret ? t('cms.storage.secretPlaceholder') : undefined}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-2">
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || isLoading}>
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? t('cms.storage.saving') : t('cms.storage.save')}
          </Button>
          <Button variant="outline" onClick={() => testMutation.mutate()} disabled={testMutation.isPending}>
            <Plug className="h-4 w-4 mr-2" />
            {testMutation.isPending ? t('cms.storage.testing') : t('cms.storage.testConnection')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
