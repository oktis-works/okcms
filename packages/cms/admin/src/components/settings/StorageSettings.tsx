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

const driverLabels: Record<DriverName, string> = {
  local: 'Local (disco)',
  s3: 'Amazon S3',
  r2: 'Cloudflare R2',
  minio: 'MinIO',
  spaces: 'DigitalOcean Spaces',
  wasabi: 'Wasabi',
  b2: 'Backblaze B2',
  gcs: 'Google Cloud Storage',
  azure: 'Azure Blob Storage',
};

const fieldsByDriver: Record<DriverName, Array<{ key: string; label: string; secret?: boolean }>> = {
  local: [
    { key: 'path', label: 'Directory' },
    { key: 'url', label: 'Public URL' },
  ],
  s3: [
    { key: 'bucket', label: 'Bucket' },
    { key: 'region', label: 'Region' },
    { key: 'access_key_id', label: 'Access Key ID' },
    { key: 'secret_access_key', label: 'Secret Access Key', secret: true },
    { key: 'url', label: 'Public URL' },
  ],
  r2: [
    { key: 'endpoint', label: 'Endpoint (https://<account>.r2.cloudflarestorage.com)' },
    { key: 'bucket', label: 'Bucket' },
    { key: 'access_key_id', label: 'Access Key ID' },
    { key: 'secret_access_key', label: 'Secret Access Key', secret: true },
    { key: 'url', label: 'Public URL' },
  ],
  minio: [
    { key: 'endpoint', label: 'Endpoint' },
    { key: 'bucket', label: 'Bucket' },
    { key: 'access_key_id', label: 'Access Key' },
    { key: 'secret_access_key', label: 'Secret Key', secret: true },
    { key: 'url', label: 'Public URL' },
  ],
  spaces: [
    { key: 'endpoint', label: 'Endpoint' },
    { key: 'region', label: 'Region' },
    { key: 'bucket', label: 'Bucket' },
    { key: 'access_key_id', label: 'Access Key' },
    { key: 'secret_access_key', label: 'Secret Key', secret: true },
    { key: 'url', label: 'Public URL (CDN)' },
  ],
  wasabi: [
    { key: 'endpoint', label: 'Endpoint' },
    { key: 'region', label: 'Region' },
    { key: 'bucket', label: 'Bucket' },
    { key: 'access_key_id', label: 'Access Key' },
    { key: 'secret_access_key', label: 'Secret Key', secret: true },
    { key: 'url', label: 'Public URL' },
  ],
  b2: [
    { key: 'endpoint', label: 'Endpoint S3' },
    { key: 'bucket', label: 'Bucket' },
    { key: 'access_key_id', label: 'Key ID' },
    { key: 'secret_access_key', label: 'Application Key', secret: true },
    { key: 'url', label: 'Public URL' },
  ],
  gcs: [
    { key: 'project_id', label: 'Project ID' },
    { key: 'bucket', label: 'Bucket' },
    { key: 'credentials_json', label: 'Service Account JSON', secret: true },
    { key: 'url', label: 'Public URL' },
  ],
  azure: [
    { key: 'account_name', label: 'Account Name' },
    { key: 'account_key', label: 'Account Key', secret: true },
    { key: 'container', label: 'Container' },
    { key: 'url', label: 'Public URL' },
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
      toast.success(t('storage.saved'));
    },
    onError: () => toast.error(t('storage.failedToSave')),
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post('/api/v1/media/storage/test', { driver: config.driver });
      return response.data as { success: boolean; error?: string };
    },
    onSuccess: (result) => {
      if (result.success) toast.success(`Driver "${config.driver}" conectado`);
      else toast.error(`Driver failure "${config.driver}": ${result.error ?? 'unknown error'}`);
    },
    onError: () => toast.error(t('storage.couldNotTestDriver')),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Image className="h-4 w-4" />
          {t('storage.mediaStorage')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>{t('storage.activeDriver')}</Label>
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
                  {driverLabels[driver]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        <div className="grid gap-4 md:grid-cols-2">
          {fields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={`storage-${field.key}`}>{field.label}</Label>
              <Input
                id={`storage-${field.key}`}
                type={field.secret ? 'password' : 'text'}
                value={current[field.key] ?? ''}
                onChange={(event) => updateField(field.key, event.target.value)}
                placeholder={field.secret ? '••••••••' : undefined}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-2">
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || isLoading}>
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? t('storage.saving') : t('storage.save')}
          </Button>
          <Button variant="outline" onClick={() => testMutation.mutate()} disabled={testMutation.isPending}>
            <Plug className="h-4 w-4 mr-2" />
            {testMutation.isPending ? t('storage.testing') : t('storage.testConnection')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
