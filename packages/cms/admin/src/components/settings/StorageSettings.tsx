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
  local: 'storageDriver.local',
  s3: 'storageDriver.s3',
  r2: 'storageDriver.r2',
  minio: 'storageDriver.minio',
  spaces: 'storageDriver.spaces',
  wasabi: 'storageDriver.wasabi',
  b2: 'storageDriver.b2',
  gcs: 'storageDriver.gcs',
  azure: 'storageDriver.azure',
};

const fieldsByDriver: Record<DriverName, Array<{ key: string; label: string; secret?: boolean }>> = {
  local: [
    { key: 'path', label: 'storageField.directory' },
    { key: 'url', label: 'storageField.publicUrl' },
  ],
  s3: [
    { key: 'bucket', label: 'storageField.bucket' },
    { key: 'region', label: 'storageField.region' },
    { key: 'access_key_id', label: 'storageField.accessKeyId' },
    { key: 'secret_access_key', label: 'storageField.secretAccessKey', secret: true },
    { key: 'url', label: 'storageField.publicUrl' },
  ],
  r2: [
    { key: 'endpoint', label: 'storageField.endpointR2' },
    { key: 'bucket', label: 'storageField.bucket' },
    { key: 'access_key_id', label: 'storageField.accessKeyId' },
    { key: 'secret_access_key', label: 'storageField.secretAccessKey', secret: true },
    { key: 'url', label: 'storageField.publicUrl' },
  ],
  minio: [
    { key: 'endpoint', label: 'storageField.endpoint' },
    { key: 'bucket', label: 'storageField.bucket' },
    { key: 'access_key_id', label: 'storageField.accessKey' },
    { key: 'secret_access_key', label: 'storageField.secretKey', secret: true },
    { key: 'url', label: 'storageField.publicUrl' },
  ],
  spaces: [
    { key: 'endpoint', label: 'storageField.endpoint' },
    { key: 'region', label: 'storageField.region' },
    { key: 'bucket', label: 'storageField.bucket' },
    { key: 'access_key_id', label: 'storageField.accessKey' },
    { key: 'secret_access_key', label: 'storageField.secretKey', secret: true },
    { key: 'url', label: 'storageField.publicUrlCdn' },
  ],
  wasabi: [
    { key: 'endpoint', label: 'storageField.endpoint' },
    { key: 'region', label: 'storageField.region' },
    { key: 'bucket', label: 'storageField.bucket' },
    { key: 'access_key_id', label: 'storageField.accessKey' },
    { key: 'secret_access_key', label: 'storageField.secretKey', secret: true },
    { key: 'url', label: 'storageField.publicUrl' },
  ],
  b2: [
    { key: 'endpoint', label: 'storageField.endpointS3' },
    { key: 'bucket', label: 'storageField.bucket' },
    { key: 'access_key_id', label: 'storageField.keyId' },
    { key: 'secret_access_key', label: 'storageField.applicationKey', secret: true },
    { key: 'url', label: 'storageField.publicUrl' },
  ],
  gcs: [
    { key: 'project_id', label: 'storageField.projectId' },
    { key: 'bucket', label: 'storageField.bucket' },
    { key: 'credentials_json', label: 'storageField.credentialsJson', secret: true },
    { key: 'url', label: 'storageField.publicUrl' },
  ],
  azure: [
    { key: 'account_name', label: 'storageField.accountName' },
    { key: 'account_key', label: 'storageField.accountKey', secret: true },
    { key: 'container', label: 'storageField.container' },
    { key: 'url', label: 'storageField.publicUrl' },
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
                  {t(driverLabels[driver])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        <div className="grid gap-4 md:grid-cols-2">
          {fields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={`storage-${field.key}`}>{t(field.label)}</Label>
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
