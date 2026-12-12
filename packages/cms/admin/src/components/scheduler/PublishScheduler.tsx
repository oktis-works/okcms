'use client';

import { useState, useEffect } from 'react';
import { Calendar, Clock, RotateCcw, Trash2, RefreshCw, AlertCircle, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { cn, formatDate } from '@/lib/utils';
import { useScheduling, ScheduleConfig, ScheduledAction } from '@/hooks/useScheduling';

interface PublishSchedulerProps {
  contentId: string;
  currentStatus: 'DRAFT' | 'PUBLISHED' | 'TRASHED' | 'PENDING';
  onScheduleChange?: (config: ScheduleConfig | null) => void;
}

export function PublishScheduler({ contentId, currentStatus, onScheduleChange }: PublishSchedulerProps) {
  const { schedules, createSchedule, cancelSchedule, retrySchedule, isLoading, isCreating, isCancelling, isRetrying, refetch } = useScheduling(contentId);
  const [activeTab, setActiveTab] = useState<'config' | 'list'>('config');
  const [config, setConfig] = useState<ScheduleConfig>({
    mode: 'single',
    publishAt: '',
    unpublishAt: '',
    recurrence: undefined,
  });
  const [showRecurrence, setShowRecurrence] = useState(false);

  // Notify parent of config changes
  useEffect(() => {
    onScheduleChange?.(config.mode === 'single' && !config.publishAt ? null : config);
  }, [config, onScheduleChange]);

  // Default publishAt to tomorrow 9am if empty
  useEffect(() => {
    if (!config.publishAt && config.mode !== 'recurring') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      setConfig(prev => ({ ...prev, publishAt: tomorrow.toISOString().slice(0, 16) }));
    }
  }, [config.mode]);

  const handlePublishAtChange = (value: string) => {
    setConfig(prev => ({ ...prev, publishAt: value }));
  };

  const handleUnpublishAtChange = (value: string) => {
    setConfig(prev => ({ ...prev, unpublishAt: value }));
  };

  const handleModeChange = (mode: ScheduleConfig['mode']) => {
    setConfig(prev => ({ ...prev, mode }));
    if (mode === 'recurring') {
      setShowRecurrence(true);
    }
  };

  const handleRecurrenceChange = (field: keyof NonNullable<ScheduleConfig['recurrence']>, value: unknown) => {
    setConfig(prev => ({
      ...prev,
      recurrence: { ...prev.recurrence, [field]: value },
    }));
  };

  const handleDaysOfWeekChange = (day: number) => {
    const current = config.recurrence?.daysOfWeek || [];
    const updated = current.includes(day) ? current.filter(d => d !== day) : [...current, day];
    handleRecurrenceChange('daysOfWeek', updated);
  };

  const isFormValid = () => {
    if (config.mode === 'recurring') {
      return !!config.recurrence?.frequency && !!config.recurrence?.interval;
    }
    return !!config.publishAt;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid()) return;
    createSchedule(config, contentId);
    // Reset form after successful creation
    setConfig(prev => ({ ...prev, publishAt: '', unpublishAt: '', recurrence: undefined }));
    setActiveTab('list');
  };

  const getStatusBadge = (status: ScheduledAction['status']) => {
    const variants = {
      pending: 'bg-yellow-100 text-yellow-800',
      processing: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      failed: 'bg-red-100 text-red-800',
      cancelled: 'bg-gray-100 text-gray-800',
    };
    const labels = {
      pending: 'Pendente',
      processing: 'Processando',
      completed: 'Concluído',
      failed: 'Falhou',
      cancelled: 'Cancelado',
    };
    return (
      <Badge className={variants[status]}>
        {labels[status]}
      </Badge>
    );
  };

  const getActionIcon = (action: ScheduledAction['action']) => {
    return action === 'publish' ? (
      <CheckCircle className="h-4 w-4 text-green-600" />
    ) : (
      <XCircle className="h-4 w-4 text-red-600" />
    );
  };

  const formatScheduledAt = (dateStr: string) => {
    try {
      return formatDate(new Date(dateStr), 'DD/MM/YYYY HH:mm');
    } catch {
      return dateStr;
    }
  };

  const pendingSchedules = schedules.filter(s => s.status === 'pending' || s.status === 'processing');
  const completedSchedules = schedules.filter(s => s.status === 'completed');
  const failedSchedules = schedules.filter(s => s.status === 'failed');
  const cancelledSchedules = schedules.filter(s => s.status === 'cancelled');

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Publicação Programada
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'config' | 'list')} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="config">
              <Calendar className="h-4 w-4 mr-2" />
              Configurar
            </TabsTrigger>
            <TabsTrigger value="list">
              <RotateCcw className="h-4 w-4 mr-2" />
              Agendados ({schedules.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="pt-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Mode Selector */}
              <div className="space-y-2">
                <Label className="font-medium">Modo de agendamento</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'single', label: 'Publicar uma vez', desc: 'Data/hora única' },
                    { value: 'range', label: 'Intervalo', desc: 'Publicar + Despublicar' },
                    { value: 'recurring', label: 'Recorrente', desc: 'Repetir periodicamente' },
                  ].map(({ value, label, desc }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => handleModeChange(value as ScheduleConfig['mode'])}
                      className={cn(
                        'p-3 rounded-lg border-2 text-left transition-all',
                        config.mode === value
                          ? 'border-primary bg-primary/5'
                          : 'border-input hover:border-primary/50'
                      )}
                    >
                      <div className="font-medium">{label}</div>
                      <div className="text-xs text-muted-foreground">{desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Single / Range Mode */}
              {(config.mode === 'single' || config.mode === 'range') && (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="publishAt">Publicar em *</Label>
                    <Input
                      id="publishAt"
                      type="datetime-local"
                      value={config.publishAt}
                      onChange={e => handlePublishAtChange(e.target.value)}
                      required
                      min={new Date().toISOString().slice(0, 16)}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      O conteúdo será publicado automaticamente nesta data/hora
                    </p>
                  </div>

                  {config.mode === 'range' && (
                    <div className="pt-2 border-t">
                      <Label htmlFor="unpublishAt">Despublicar automaticamente em</Label>
                      <Input
                        id="unpublishAt"
                        type="datetime-local"
                        value={config.unpublishAt}
                        onChange={e => handleUnpublishAtChange(e.target.value)}
                        min={config.publishAt}
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Opcional: o conteúdo voltará ao status de rascunho nesta data/hora
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Recurring Mode */}
              {config.mode === 'recurring' && (
                <div className="space-y-4 border-t pt-4">
                  <Label className="font-medium">Configuração de recorrência</Label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="frequency">Frequência</Label>
                      <Select
                        value={config.recurrence?.frequency || 'weekly'}
                        onValueChange={v => handleRecurrenceChange('frequency', v as 'daily' | 'weekly' | 'monthly')}
                      >
                        <SelectTrigger id="frequency">
                          <SelectValue placeholder="Selecionar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">Diária</SelectItem>
                          <SelectItem value="weekly">Semanal</SelectItem>
                          <SelectItem value="monthly">Mensal</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="interval">Intervalo</Label>
                      <Input
                        id="interval"
                        type="number"
                        min="1"
                        max="365"
                        value={config.recurrence?.interval || 1}
                        onChange={e => handleRecurrenceChange('interval', parseInt(e.target.value) || 1)}
                      />
                      <p className="text-xs text-muted-foreground">A cada N {config.recurrence?.frequency === 'daily' ? 'dias' : config.recurrence?.frequency === 'weekly' ? 'semanas' : 'meses'}</p>
                    </div>
                  </div>

                  {config.recurrence?.frequency === 'weekly' && (
                    <div className="space-y-2">
                      <Label>Dias da semana</Label>
                      <div className="flex gap-2 flex-wrap">
                        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day, idx) => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => handleDaysOfWeekChange(idx)}
                            className={cn(
                              'px-3 py-1.5 rounded border text-sm transition-colors',
                              config.recurrence?.daysOfWeek?.includes(idx)
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'border-input hover:bg-accent'
                            )}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {config.recurrence?.frequency === 'monthly' && (
                    <div>
                      <Label htmlFor="dayOfMonth">Dia do mês</Label>
                      <Input
                        id="dayOfMonth"
                        type="number"
                        min="1"
                        max="31"
                        value={config.recurrence?.dayOfMonth || 1}
                        onChange={e => handleRecurrenceChange('dayOfMonth', parseInt(e.target.value) || 1)}
                      />
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="endDate">Data de fim (opcional)</Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={config.recurrence?.endDate || ''}
                        onChange={e => handleRecurrenceChange('endDate', e.target.value || undefined)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="maxOccurrences">Máx. ocorrências (opcional)</Label>
                      <Input
                        id="maxOccurrences"
                        type="number"
                        min="1"
                        max="1000"
                        value={config.recurrence?.maxOccurrences || ''}
                        onChange={e => handleRecurrenceChange('maxOccurrences', parseInt(e.target.value) || undefined)}
                      />
                    </div>
                  </div>

                  <div className="p-3 bg-muted rounded-lg text-sm text-muted-foreground">
                    <p className="font-medium mb-1">Pré-visualização:</p>
                    <p>
                      {config.recurrence?.frequency === 'daily' && `Todos os dias`}
                      {config.recurrence?.frequency === 'weekly' && config.recurrence.daysOfWeek?.length
                        ? `Todas as ${config.recurrence.daysOfWeek.map(d => ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][d]).join(', ')}`
                        : config.recurrence?.frequency === 'weekly'
                        ? 'Todas as semanas (selecione dias)'
                        : config.recurrence?.frequency === 'monthly'
                        ? `Dia ${config.recurrence.dayOfMonth} de cada mês`
                        : 'Configure a frequência'}
                      {config.recurrence?.interval && config.recurrence.interval > 1 && `, a cada ${config.recurrence.interval}`}
                      {config.recurrence?.endDate && ` até ${formatDate(new Date(config.recurrence.endDate), 'DD/MM/YYYY')}`}
                      {config.recurrence?.maxOccurrences && ` (máx. ${config.recurrence.maxOccurrences}x)`}
                    </p>
                  </div>
                </div>
              )}

              {/* Submit */}
              <div className="flex gap-2 pt-2">
                <Button type="submit" disabled={isCreating || !isFormValid()} className="flex-1">
                  {isCreating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Calendar className="h-4 w-4 mr-2" />}
                  Agendar
                </Button>
                <Button type="button" variant="outline" onClick={() => { setConfig({ mode: 'single', publishAt: '', unpublishAt: '', recurrence: undefined }); setActiveTab('list'); }}>
                  <XCircle className="h-4 w-4 mr-2" />
                  Cancelar
                </Button>
              </div>
            </form>
          </TabsContent>

          <TabsContent value="list" className="pt-4">
            {isLoading ? (
              <div className="text-center py-8">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
                <p className="text-muted-foreground mt-2">Carregando agendamentos...</p>
              </div>
            ) : schedules.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 mx-auto text-muted-foreground/50" />
                <p className="text-muted-foreground mt-2">Nenhum agendamento configurado</p>
                <p className="text-sm text-muted-foreground/70 mt-1">Use a aba "Configurar" para criar um novo agendamento</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingSchedules.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Próximas execuções</h4>
                    {pendingSchedules.map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-yellow-50 dark:bg-yellow-900/10">
                        <div className="flex items-center gap-3">
                          {getActionIcon(schedule.action)}
                          <div>
                            <p className="font-medium">
                              {schedule.action === 'publish' ? 'Publicar' : 'Despublicar'}
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {formatScheduledAt(schedule.scheduledAt)}
                              {schedule.recurrence && <span className="ml-2">· Recorrente</span>}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {getStatusBadge(schedule.status)}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => cancelSchedule(schedule.id)}
                            disabled={isCancelling}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {completedSchedules.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Concluídos</h4>
                    {completedSchedules.slice(0, 10).map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-green-50 dark:bg-green-900/10">
                        <div className="flex items-center gap-3">
                          {getActionIcon(schedule.action)}
                          <div>
                            <p className="font-medium">
                              {schedule.action === 'publish' ? 'Publicado' : 'Despublicado'}
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Executado em {formatScheduledAt(schedule.lastAttemptAt || schedule.updatedAt)}
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-green-100 text-green-800">Concluído</Badge>
                      </div>
                    ))}
                    {completedSchedules.length > 10 && (
                      <p className="text-sm text-muted-foreground text-center py-2">
                        +{completedSchedules.length - 10} mais...
                      </p>
                    )}
                  </div>
                )}

                {failedSchedules.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Falhou</h4>
                    {failedSchedules.map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-red-50 dark:bg-red-900/10">
                        <div className="flex items-center gap-3">
                          <AlertCircle className="h-5 w-5 text-red-600" />
                          <div>
                            <p className="font-medium">
                              {schedule.action === 'publish' ? 'Publicar' : 'Despublicar'} falhou
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {schedule.errorMessage || 'Erro desconhecido'}
                              <span className="ml-2">· Tentativas: {schedule.attempts}</span>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className="bg-red-100 text-red-800">Falhou</Badge>
                          {(schedule.attempts || 0) < 3 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => retrySchedule(schedule.id)}
                              disabled={isRetrying}
                              className="text-blue-600 hover:text-blue-700"
                              title="Tentar novamente"
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => cancelSchedule(schedule.id)}
                            disabled={isCancelling}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {cancelledSchedules.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Cancelados</h4>
                    {cancelledSchedules.slice(0, 5).map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50 dark:bg-gray-900/10">
                        <div className="flex items-center gap-3">
                          {getActionIcon(schedule.action)}
                          <div>
                            <p className="font-medium text-muted-foreground">
                              {schedule.action === 'publish' ? 'Publicar' : 'Despublicar'} (cancelado)
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Agendado para {formatScheduledAt(schedule.scheduledAt)}
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-gray-100 text-gray-800">Cancelado</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}