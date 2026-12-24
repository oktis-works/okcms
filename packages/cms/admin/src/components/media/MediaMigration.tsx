'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, ArrowRight, CheckCircle, AlertCircle, HardDrive, Cloud, Database, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/useTranslation';

interface DriverInfo {
  driver: string;
  success: boolean;
  error?: string;
}

type MigrationStatus = 'idle' | 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

interface MigrationState {
  status: MigrationStatus;
  migrated: number;
  failed: number;
  total: number;
  error?: string;
}

interface MigrationJobResponse {
  data: {
    jobId: string;
    state: 'created' | 'retry' | 'active' | 'completed' | 'cancelled' | 'failed';
    output: {
      migrated?: number;
      failed?: number;
      total?: number;
      dryRun?: boolean;
    };
    startedOn?: string;
    completedOn?: string | null;
  };
}

const initialState: MigrationState = {
  status: 'idle',
  migrated: 0,
  failed: 0,
  total: 0,
};

export function MediaMigration() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [drivers, setDrivers] = useState<DriverInfo[]>([]);
  const [defaultDriver, setDefaultDriver] = useState('local');
  const [fallbackOrder, setFallbackOrder] = useState<string[]>(['local']);
  const [isStarting, setIsStarting] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [migrationState, setMigrationState] = useState<MigrationState>(initialState);
  const [formData, setFormData] = useState({
    from: '',
    to: '',
    batchSize: 100,
    dryRun: false,
  });

  // Load configured storage drivers
  const loadDrivers = useCallback(async () => {
    try {
      const response = await api.get('/api/v1/media/storage/drivers');
      setDrivers(response.data.data);
      setDefaultDriver(response.data.default);
      setFallbackOrder(response.data.fallback);
    } catch {
      toast.error(t('cms.migration.failedToLoadDrivers'));
    }
  }, [toast]);

  useEffect(() => {
    void loadDrivers();
  }, [loadDrivers]);

  // Poll the queued pg-boss job until it finishes
  useEffect(() => {
    if (!jobId) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const response = await api.get(`/api/v1/media/migrate/${jobId}`);
        if (cancelled) return;

        const job = (response.data as MigrationJobResponse).data;
        const migrated = Number(job.output?.migrated ?? 0);
        const failed = Number(job.output?.failed ?? 0);
        const total = Number(job.output?.total ?? migrated + failed);

        if (job.state === 'completed') {
          setMigrationState({ status: 'completed', migrated, failed, total });
          setJobId(null);
          toast.success(t('cms.migration.completed'));
        } else if (job.state === 'cancelled') {
          setMigrationState({ status: 'cancelled', migrated, failed, total });
          setJobId(null);
        } else if (job.state === 'failed') {
          setMigrationState({ status: 'failed', migrated, failed, total, error: t('cms.migration.jobFailed') });
          setJobId(null);
        } else {
          setMigrationState({
            status: job.state === 'active' || job.state === 'retry' ? 'running' : 'queued',
            migrated,
            failed,
            total,
          });
        }
      } catch {
        if (cancelled) return;
        setMigrationState((prev) => ({
          ...prev,
          status: 'failed',
          error: t('cms.migration.couldNotCheckStatus'),
        }));
        setJobId(null);
      }
    };

    void poll();
    const timer = setInterval(() => void poll(), 1500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [jobId, toast]);

  const handleMigrate = async () => {
    if (!formData.from || !formData.to) {
      toast.error(t('cms.migration.selectSourceDest'));
      return;
    }
    if (formData.from === formData.to) {
      toast.error(t('cms.migration.sourceDestDifferent'));
      return;
    }

    setIsStarting(true);
    setMigrationState({ status: 'queued', migrated: 0, failed: 0, total: 0 });

    try {
      const response = await api.post('/api/v1/media/migrate', formData);
      const startedJobId = response.data.jobId as string | null;

      if (!startedJobId) {
        setMigrationState({
          status: 'failed',
          migrated: 0,
          failed: 0,
          total: 0,
          error: t('cms.migration.schedulerInactive'),
        });
        toast.error(t('cms.migration.schedulerInactive'));
        return;
      }

      setJobId(startedJobId);
      toast.success(response.data.message || t('cms.migration.queued'));
    } catch {
      setMigrationState({
        status: 'failed',
        migrated: 0,
        failed: 0,
        total: 0,
        error: t('cms.migration.errorStarting'),
      });
      toast.error(t('cms.migration.errorStarting'));
    } finally {
      setIsStarting(false);
    }
  };

  const handleCancelMigration = async () => {
    if (!jobId) return;

    try {
      await api.delete(`/api/v1/media/migrate/${jobId}`);
      setMigrationState((prev) => ({ ...prev, status: 'cancelled' }));
      setJobId(null);
      toast.info(t('cms.migration.cancelled'));
    } catch {
      toast.error(t('cms.migration.failedToCancel'));
    }
  };

  const getDriverIcon = (driver: string) => {
    switch (driver) {
      case 'local': return <HardDrive className="h-4 w-4" />;
      case 's3': return <Cloud className="h-4 w-4" />;
      case 'r2': return <Cloud className="h-4 w-4" />;
      case 'minio': return <Database className="h-4 w-4" />;
      case 'gcs': return <Cloud className="h-4 w-4" />;
      case 'azure': return <Cloud className="h-4 w-4" />;
      default: return <Zap className="h-4 w-4" />;
    }
  };

  // Lista todos os drivers configurados (independentemente do teste de conexão)
  // para que o usuário possa escolher origem/destino mesmo quando um driver
  // falha na conexão (ex: diretório ainda não criado). O status de sucesso/falha
  // já é exibido nos cards acima.
  const allDrivers = drivers;
  const isRunning = migrationState.status === 'queued' || migrationState.status === 'running';
  const processed = migrationState.migrated + migrationState.failed;
  const progress = migrationState.total > 0
    ? Math.round((processed / migrationState.total) * 100)
    : isRunning
      ? 5
      : 0;

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowRight className="h-5 w-5" />
          {t('cms.migration.fileMigration')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Driver Status */}
        <div>
          <h4 className="font-medium mb-3">{t('cms.migration.driversConfigured')}</h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {drivers.map((driver) => (
              <div
                key={driver.driver}
                className={cn(
                  'p-3 border rounded-lg flex items-center gap-3',
                  driver.driver === defaultDriver && 'border-primary/50 bg-primary/5',
                  !driver.success && 'border-red-200 bg-red-50'
                )}
              >
                <div className={cn('p-2 rounded', driver.success ? 'bg-green-100' : 'bg-red-100')}>
                  {getDriverIcon(driver.driver)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium capitalize">{driver.driver}</p>
                  <p className="text-sm text-muted-foreground">
                    {driver.driver === defaultDriver ? t('cms.migration.defaultDriver') : t('cms.migration.available')}
                    {!driver.success && driver.error && (
                      <span className="text-red-600"> · {driver.error}</span>
                    )}
                  </p>
                </div>
                {driver.driver === defaultDriver && (
                  <Badge className="bg-primary text-primary-foreground">{t('cms.migration.defaultDriver')}</Badge>
                )}
              </div>
            ))}
          </div>
          {fallbackOrder.length > 1 && (
            <p className="text-xs text-muted-foreground mt-2">
              {t('migration.fallbackOrder', { order: fallbackOrder.join(' → ') })}
            </p>
          )}
        </div>

        <Separator />

        {/* Migration Form */}
        <div>
          <h4 className="font-medium mb-3">{t('cms.migration.new')}</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="fromDriver">{t('cms.migration.sourceDriver')}</Label>
              <Select
                value={formData.from}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, from: value }))}
                disabled={isRunning}
              >
                <SelectTrigger id="fromDriver">
                  <SelectValue placeholder={t('cms.migration.selectSourceDriver')} />
                </SelectTrigger>
                <SelectContent>
                  {allDrivers.map((driver) => (
                    <SelectItem key={driver.driver} value={driver.driver}>
                      {driver.driver.toUpperCase()} {driver.driver === defaultDriver && '(default)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="toDriver">{t('cms.migration.destDriver')}</Label>
              <Select
                value={formData.to}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, to: value }))}
                disabled={isRunning}
              >
                <SelectTrigger id="toDriver">
                  <SelectValue placeholder={t('cms.migration.selectDestDriver')} />
                </SelectTrigger>
                <SelectContent>
                  {allDrivers.filter((driver) => driver.driver !== formData.from).map((driver) => (
                    <SelectItem key={driver.driver} value={driver.driver}>
                      {driver.driver.toUpperCase()} {driver.driver === defaultDriver && '(default)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="batchSize">{t('cms.migration.batchSize')}</Label>
              <Input
                id="batchSize"
                type="number"
                min="1"
                max="1000"
                value={formData.batchSize}
                onChange={(event) =>
                  setFormData((prev) => ({ ...prev, batchSize: parseInt(event.target.value) || 100 }))
                }
                disabled={isRunning}
              />
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="dryRun"
                checked={formData.dryRun}
                onCheckedChange={(checked: boolean | 'indeterminate') =>
                  setFormData((prev) => ({ ...prev, dryRun: checked === true }))
                }
                disabled={isRunning}
              />
              <Label htmlFor="dryRun" className="text-sm">
                {t('cms.migration.simulationDescription')}
              </Label>
            </div>
          </div>

          <div className="flex gap-3 mt-4">
            <Button
              onClick={handleMigrate}
              disabled={isRunning || isStarting || !formData.from || !formData.to}
              className="flex-1"
            >
              {isRunning || isStarting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  {migrationState.status === 'queued' ? t('cms.migration.queued') : t('cms.migration.running')}
                </>
              ) : (
                <>
                  <ArrowRight className="h-4 w-4 mr-2" />
                  {formData.dryRun ? t('cms.migration.simulate') : t('cms.migration.start')}
                </>
              )}
            </Button>
            {isRunning && (
              <Button variant="outline" onClick={handleCancelMigration}>
                {t('cms.common.cancel')}
              </Button>
            )}
          </div>
        </div>

        {/* Progress */}
        {migrationState.status !== 'idle' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isRunning && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                {migrationState.status === 'completed' && <CheckCircle className="h-4 w-4 text-green-600" />}
                {(migrationState.status === 'failed' || migrationState.status === 'cancelled') && (
                  <AlertCircle className="h-4 w-4 text-red-600" />
                )}
                <span className="font-medium capitalize">{migrationState.status}</span>
              </div>
              <span className="text-sm text-muted-foreground">
                {migrationState.total > 0
                  ? t('migration.progress', { processed, total: migrationState.total })
                  : t('cms.migration.calculating')}
                {migrationState.failed > 0 && (
                  <span className="ml-2 text-red-600">{t('migration.failedCount', { count: migrationState.failed })}</span>
                )}
              </span>
            </div>
            <Progress value={progress} className="h-3" />
            {migrationState.error && (
              <p className="text-sm text-red-600">{t('cms.migration.errorPrefix')}: {migrationState.error}</p>
            )}
          </div>
        )}

        {/* Help text */}
        <div className="p-4 bg-muted/50 rounded-lg text-sm text-muted-foreground">
          <p className="font-medium mb-2">{t('cms.translations.howItWorks')}</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Select the source driver (where files are now) and the destination</li>
            <li>{t('cms.migration.preservesStructure')}</li>
            <li>{t('cms.common.use')} <strong>{t('cms.migration.dryRun')}</strong> {t('cms.migration.dryRunDescription')}</li>
            <li>{t('cms.migration.progressFromServer')}</li>
            <li>{t('cms.migration.destDriverForNewUploads')}</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
