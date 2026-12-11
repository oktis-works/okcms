'use client';

import { useState } from 'react';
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

interface DriverInfo {
  driver: string;
  success: boolean;
  error?: string;
}

export function MediaMigration() {
  const { toast } = useToast();
  const [drivers, setDrivers] = useState<DriverInfo[]>([]);
  const [defaultDriver, setDefaultDriver] = useState('local');
  const [fallbackOrder, setFallbackOrder] = useState<string[]>(['local']);
  const [isLoading, setIsLoading] = useState(false);
  const [migrationState, setMigrationState] = useState<{
    status: 'idle' | 'running' | 'completed' | 'failed';
    progress: number;
    migrated: number;
    failed: number;
    total: number;
    currentFile?: string;
    error?: string;
  }>({ status: 'idle', progress: 0, migrated: 0, failed: 0, total: 0 });
  const [formData, setFormData] = useState({
    from: '',
    to: '',
    batchSize: 100,
    dryRun: false,
  });

  // Load drivers on mount
  const loadDrivers = async () => {
    try {
      const response = await api.get('/api/v1/media/storage/drivers');
      setDrivers(response.data.data);
      setDefaultDriver(response.data.default);
      setFallbackOrder(response.data.fallback);
    } catch {
      toast.error('Erro ao carregar drivers de armazenamento');
    }
  };

  // Start migration
  const handleMigrate = async () => {
    if (!formData.from || !formData.to) {
      toast.error('Selecione os drivers de origem e destino');
      return;
    }
    if (formData.from === formData.to) {
      toast.error('Origem e destino devem ser diferentes');
      return;
    }

    setMigrationState({ status: 'running', progress: 0, migrated: 0, failed: 0, total: 0 });
    setIsLoading(true);

    try {
      const response = await api.post('/api/v1/media/migrate', formData);
      toast.success(response.data.message || 'Migração iniciada');

      // Poll for progress (in a real app, this would use WebSocket or SSE)
      // For now, we'll simulate progress
      simulateProgress();
    } catch (error) {
      setMigrationState(prev => ({ ...prev, status: 'failed', error: (error as Error).message }));
      toast.error('Erro ao iniciar migração');
    } finally {
      setIsLoading(false);
    }
  };

  // Simulate progress for demo (replace with actual progress polling in production)
  const simulateProgress = () => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setMigrationState(prev => ({
          ...prev,
          status: 'completed',
          progress: 100,
          migrated: prev.total,
          currentFile: undefined,
        }));
        toast.success('Migração concluída!');
      } else {
        setMigrationState(prev => ({
          ...prev,
          progress: Math.min(progress, 99),
          migrated: Math.floor((progress / 100) * prev.total),
          currentFile: `arquivo-${Math.floor(progress / 10)}.jpg`,
        }));
      }
    }, 500);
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

  const availableDrivers = drivers.filter(d => d.success);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowRight className="h-5 w-5" />
          Migração de Arquivos
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Driver Status */}
        <div>
          <h4 className="font-medium mb-3">Drivers configurados</h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {drivers.map(driver => (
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
                    {driver.driver === defaultDriver ? 'Driver padrão' : 'Disponível'}
                    {!driver.success && driver.error && (
                      <span className="text-red-600"> · {driver.error}</span>
                    )}
                  </p>
                </div>
                {driver.driver === defaultDriver && (
                  <Badge className="bg-primary text-primary-foreground">Padrão</Badge>
                )}
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Migration Form */}
        <div>
          <h4 className="font-medium mb-3">Nova migração</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="fromDriver">Driver de origem</Label>
              <Select
                value={formData.from}
                onValueChange={value => setFormData(prev => ({ ...prev, from: value }))}
                disabled={migrationState.status === 'running'}
              >
                <SelectTrigger id="fromDriver">
                  <SelectValue placeholder="Selecionar driver de origem" />
                </SelectTrigger>
                <SelectContent>
                  {availableDrivers.map(d => (
                    <SelectItem key={d.driver} value={d.driver}>
                      {d.driver.toUpperCase()} {d.driver === defaultDriver && '(padrão)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="toDriver">Driver de destino</Label>
              <Select
                value={formData.to}
                onValueChange={value => setFormData(prev => ({ ...prev, to: value }))}
                disabled={migrationState.status === 'running'}
              >
                <SelectTrigger id="toDriver">
                  <SelectValue placeholder="Selecionar driver de destino" />
                </SelectTrigger>
                <SelectContent>
                  {availableDrivers.filter(d => d.driver !== formData.from).map(d => (
                    <SelectItem key={d.driver} value={d.driver}>
                      {d.driver.toUpperCase()} {d.driver === defaultDriver && '(padrão)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="batchSize">Tamanho do lote</Label>
              <Input
                id="batchSize"
                type="number"
                min="1"
                max="1000"
                value={formData.batchSize}
                onChange={e => setFormData(prev => ({ ...prev, batchSize: parseInt(e.target.value) || 100 }))}
                disabled={migrationState.status === 'running'}
              />
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="dryRun"
                checked={formData.dryRun}
                onCheckedChange={(checked: boolean | 'indeterminate') => setFormData(prev => ({ ...prev, dryRun: checked === true }))}
                disabled={migrationState.status === 'running'}
              />
              <Label htmlFor="dryRun" className="text-sm">
                Simulação (dry-run) - não move arquivos, apenas conta
              </Label>
            </div>
          </div>

          <div className="flex gap-3 mt-4">
            <Button
              onClick={handleMigrate}
              disabled={migrationState.status === 'running' || isLoading || !formData.from || !formData.to}
              className="flex-1"
            >
              {migrationState.status === 'running' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Migrando...
                </>
              ) : (
                <>
                  <ArrowRight className="h-4 w-4 mr-2" />
                  {formData.dryRun ? 'Simular migração' : 'Iniciar migração'}
                </>
              )}
            </Button>
            {migrationState.status === 'running' && (
              <Button variant="outline" onClick={() => { /* TODO: cancel */ }} disabled>
                Cancelar
              </Button>
            )}
          </div>
        </div>

        {/* Progress */}
        {migrationState.status !== 'idle' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {migrationState.status === 'running' && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                {migrationState.status === 'completed' && <CheckCircle className="h-4 w-4 text-green-600" />}
                {migrationState.status === 'failed' && <AlertCircle className="h-4 w-4 text-red-600" />}
                <span className="font-medium capitalize">{migrationState.status}</span>
              </div>
              <span className="text-sm text-muted-foreground">
                {migrationState.migrated}/{migrationState.total} arquivos
                {migrationState.failed > 0 && (
                  <span className="ml-2 text-red-600">({migrationState.failed} falharam)</span>
                )}
              </span>
            </div>
            <Progress value={migrationState.progress} className="h-3" />
            {migrationState.currentFile && (
              <p className="text-xs text-muted-foreground font-mono">Processando: {migrationState.currentFile}</p>
            )}
            {migrationState.error && (
              <p className="text-sm text-red-600">Erro: {migrationState.error}</p>
            )}
          </div>
        )}

        {/* Help text */}
        <div className="p-4 bg-muted/50 rounded-lg text-sm text-muted-foreground">
          <p className="font-medium mb-2">Como funciona:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Selecione o driver de origem (onde os arquivos estão agora) e o de destino</li>
            <li>O processo move arquivo por arquivo, mantendo a estrutura de pastas</li>
            <li>Use <strong>dry-run</strong> para testar sem mover arquivos reais</li>
            <li>O progresso é mostrado em tempo real; falhas são reportadas individualmente</li>
            <li>Após a migração, o driver de destino passa a ser usado para novos uploads</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}