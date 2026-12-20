'use client';

import { useState, useEffect } from 'react';
import { Calendar, RotateCcw, Trash2, RefreshCw, AlertCircle, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn, formatDate, formatDateTime } from '@/lib/utils';
import { getDateTimeSettings, zonedWallTimeToUtc, utcToZonedWallTime } from '@/lib/datetime';
import { useScheduling, ScheduleConfig, ScheduledAction } from '@/hooks/useScheduling';
import { useTranslation } from '@/hooks/useTranslation';

interface PublishSchedulerProps {
  contentId: string;
  currentStatus: 'DRAFT' | 'PUBLISHED' | 'TRASHED' | 'PENDING';
}

const weekdayLabels = Array.from({ length: 7 }, (_, index) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(2024, 0, 7 + index))
);

export function PublishScheduler({ contentId, currentStatus }: PublishSchedulerProps) {
  const { t } = useTranslation();
  const { schedules, createSchedule, cancelSchedule, retrySchedule, isLoading, isCreating, isCancelling, isRetrying } = useScheduling(contentId);
  const [activeTab, setActiveTab] = useState<'config' | 'list'>('config');
  const [config, setConfig] = useState<ScheduleConfig>({
    mode: 'single',
    publishAt: '',
    unpublishAt: '',
    recurrence: undefined,
  });

  // Default publishAt to tomorrow 9am in the configured timezone
  useEffect(() => {
    if (!config.publishAt && config.mode !== 'recurring') {
      const { timezone } = getDateTimeSettings();
      const nowWall = utcToZonedWallTime(new Date(), timezone);
      const [datePart, timePart] = nowWall.split('T');
      const tomorrow = new Date(datePart + 'T' + timePart);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      setConfig(prev => ({ ...prev, publishAt: utcToZonedWallTime(tomorrow, timezone) }));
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
    if (currentStatus === 'TRASHED') return false;
    if (config.mode === 'recurring') {
      return !!config.recurrence?.frequency && !!config.recurrence?.interval;
    }
    return !!config.publishAt;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid()) return;
    const { timezone } = getDateTimeSettings();
    // Convert wall time (naive, in configured tz) to UTC ISO before sending.
    const utcConfig: ScheduleConfig = { ...config };
    if (config.publishAt) {
      utcConfig.publishAt = zonedWallTimeToUtc(config.publishAt, timezone).toISOString();
    }
    if (config.unpublishAt) {
      utcConfig.unpublishAt = zonedWallTimeToUtc(config.unpublishAt, timezone).toISOString();
    }
    createSchedule(utcConfig, contentId);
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
      pending: 'Pending',
      processing: 'Processando',
      completed: 'Completed',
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
      // Second argument of formatDate is a locale, not a date pattern.
      return formatDateTime(new Date(dateStr));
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
          {t('cms.scheduler.title')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'config' | 'list')} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="config">
              <Calendar className="h-4 w-4 mr-2" />
              {t('cms.scheduler.configure')}
            </TabsTrigger>
            <TabsTrigger value="list">
              <RotateCcw className="h-4 w-4 mr-2" />
              {t('scheduling.scheduled', { count: schedules.length })}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="pt-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Mode Selector */}
              <div className="space-y-2">
                <Label className="font-medium">{t('cms.scheduler.mode')}</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'single', label: t('cms.scheduling.mode.single'), desc: t('cms.scheduling.mode.single.desc') },
                    { value: 'range', label: t('cms.scheduling.mode.range'), desc: t('cms.scheduling.mode.range.desc') },
                    { value: 'recurring', label: t('cms.scheduling.mode.recurring'), desc: t('cms.scheduling.mode.recurring.desc') },
                  ].map(({ value, label, desc }) => (
                    <Button
                      key={value}
                      type="button"
                      variant={config.mode === value ? 'default' : 'outline'}
                      onClick={() => handleModeChange(value as ScheduleConfig['mode'])}
                      className="h-auto p-3 flex-col items-start justify-start text-left whitespace-normal"
                    >
                      <div className="font-medium">{label}</div>
                      <div className={cn('text-xs', config.mode === value ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{desc}</div>
                    </Button>
                  ))}
                </div>
              </div>

              {/* Single / Range Mode */}
              {(config.mode === 'single' || config.mode === 'range') && (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="publishAt">{t('cms.scheduler.publishAt')}</Label>
                    <Input
                      id="publishAt"
                      type="datetime-local"
                      value={config.publishAt}
                      onChange={e => handlePublishAtChange(e.target.value)}
                      required
                      min={utcToZonedWallTime(new Date(), getDateTimeSettings().timezone)}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {t('cms.scheduler.publishAuto')}
                    </p>
                  </div>

                  {config.mode === 'range' && (
                    <div className="pt-2 border-t">
                      <Label htmlFor="unpublishAt">{t('cms.scheduler.unpublishAt')}</Label>
                      <Input
                        id="unpublishAt"
                        type="datetime-local"
                        value={config.unpublishAt}
                        onChange={e => handleUnpublishAtChange(e.target.value)}
                        min={config.publishAt}
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        {t('cms.scheduler.optionalReturnToDraft')}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Recurring Mode */}
              {config.mode === 'recurring' && (
                <div className="space-y-4 border-t pt-4">
                  <Label className="font-medium">{t('cms.scheduler.recurrenceSettings')}</Label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="frequency">{t('cms.scheduling.frequency')}</Label>
                      <Select
                        value={config.recurrence?.frequency || 'weekly'}
                        onValueChange={v => handleRecurrenceChange('frequency', v as 'daily' | 'weekly' | 'monthly')}
                      >
                        <SelectTrigger id="frequency">
                          <SelectValue placeholder={t('cms.common.select')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">{t('cms.scheduling.frequency.daily')}</SelectItem>
                          <SelectItem value="weekly">{t('cms.scheduling.frequency.weekly')}</SelectItem>
                          <SelectItem value="monthly">{t('cms.scheduling.frequency.monthly')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="interval">{t('cms.scheduling.interval')}</Label>
                      <Input
                        id="interval"
                        type="number"
                        min="1"
                        max="365"
                        value={config.recurrence?.interval || 1}
                        onChange={e => handleRecurrenceChange('interval', parseInt(e.target.value) || 1)}
                      />
                      <p className="text-xs text-muted-foreground">
                        {t('scheduling.intervalLabel', { n: config.recurrence?.interval || 1, unit: config.recurrence?.frequency === 'daily' ? t('cms.scheduling.unit.days') : config.recurrence?.frequency === 'weekly' ? t('cms.scheduling.unit.weeks') : t('cms.scheduling.unit.months') })}
                      </p>
                    </div>
                  </div>

                  {config.recurrence?.frequency === 'weekly' && (
                    <div className="space-y-2">
                      <Label>{t('cms.scheduler.daysOfWeek')}</Label>
                      <div className="flex gap-2 flex-wrap">
                        {weekdayLabels.map((day, idx) => (
                          <Button
                            key={day}
                            type="button"
                            size="sm"
                            variant={config.recurrence?.daysOfWeek?.includes(idx) ? 'default' : 'outline'}
                            onClick={() => handleDaysOfWeekChange(idx)}
                          >
                            {day}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {config.recurrence?.frequency === 'monthly' && (
                    <div>
                      <Label htmlFor="dayOfMonth">{t('cms.scheduler.dayOfMonth')}</Label>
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
                      <Label htmlFor="endDate">{t('cms.scheduling.endDate')}</Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={config.recurrence?.endDate || ''}
                        onChange={e => handleRecurrenceChange('endDate', e.target.value || undefined)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="maxOccurrences">{t('cms.scheduling.maxOccurrences')}</Label>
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
                    <p className="font-medium mb-1">{t('cms.scheduler.preview')}</p>
                    <p>
                      {config.recurrence?.frequency === 'daily' && t('cms.scheduling.preview.daily')}
                      {config.recurrence?.frequency === 'weekly' && config.recurrence.daysOfWeek?.length
                        ? t('scheduling.preview.weekly', { days: config.recurrence.daysOfWeek.map(d => weekdayLabels[d]).join(', ') })
                        : config.recurrence?.frequency === 'weekly'
                        ? t('cms.scheduling.preview.weeklySelect')
                        : config.recurrence?.frequency === 'monthly'
                        ? t('scheduling.preview.monthly', { day: config.recurrence.dayOfMonth ?? 1 })
                        : t('cms.scheduling.preview.configure')}
                      {config.recurrence?.interval && config.recurrence.interval > 1 && t('scheduling.preview.everyN', { n: config.recurrence.interval ?? 1 })}
                      {config.recurrence?.endDate && t('scheduling.preview.until', { date: formatDate(new Date(config.recurrence.endDate)) })}
                      {config.recurrence?.maxOccurrences && t('scheduling.preview.max', { count: config.recurrence.maxOccurrences ?? 0 })}
                    </p>
                  </div>
                </div>
              )}

              {/* Submit */}
              <div className="flex gap-2 pt-2">
                <Button type="submit" disabled={isCreating || !isFormValid()} className="flex-1">
                  {isCreating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Calendar className="h-4 w-4 mr-2" />}
                  {t('cms.scheduling.addNew')}
                </Button>
                <Button type="button" variant="outline" onClick={() => { setConfig({ mode: 'single', publishAt: '', unpublishAt: '', recurrence: undefined }); setActiveTab('list'); }}>
                  <XCircle className="h-4 w-4 mr-2" />
                  {t('cms.common.cancel')}
                </Button>
              </div>
            </form>
          </TabsContent>

          <TabsContent value="list" className="pt-4">
            {isLoading ? (
              <div className="text-center py-8">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
                <p className="text-muted-foreground mt-2">{t('cms.scheduler.loading')}</p>
              </div>
            ) : schedules.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 mx-auto text-muted-foreground/50" />
                <p className="text-muted-foreground mt-2">{t('cms.scheduler.noneConfigured')}</p>
                <p className="text-sm text-muted-foreground/70 mt-1">{t('cms.scheduler.useConfigureTab')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingSchedules.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">{t('cms.scheduler.upcomingRuns')}</h4>
                    {pendingSchedules.map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-yellow-50 dark:bg-yellow-900/10">
                        <div className="flex items-center gap-3">
                          {getActionIcon(schedule.action)}
                          <div>
                            <p className="font-medium">
                              {schedule.action === 'publish' ? 'Publish' : 'Unpublish'}
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {formatScheduledAt(schedule.scheduledAt)}
                              {schedule.recurrence && <span className="ml-2">{t('cms.scheduler.recurring')}</span>}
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
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">{t('cms.scheduling.status.completed')}</h4>
                    {completedSchedules.slice(0, 10).map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-green-50 dark:bg-green-900/10">
                        <div className="flex items-center gap-3">
                          {getActionIcon(schedule.action)}
                          <div>
                            <p className="font-medium">
                              {schedule.action === 'publish' ? t('cms.scheduling.action.publish') : t('cms.scheduling.action.unpublish')}
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {t('scheduling.executedAt', { date: formatScheduledAt(schedule.lastAttemptAt || schedule.updatedAt) })}
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-green-100 text-green-800">{t('cms.scheduling.status.completed')}</Badge>
                      </div>
                    ))}
                    {completedSchedules.length > 10 && (
                      <p className="text-sm text-muted-foreground text-center py-2">
                        {t('scheduling.more', { count: completedSchedules.length - 10 })}
                      </p>
                    )}
                  </div>
                )}

                {failedSchedules.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">{t('cms.scheduling.status.failed')}</h4>
                    {failedSchedules.map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-red-50 dark:bg-red-900/10">
                        <div className="flex items-center gap-3">
                          <AlertCircle className="h-5 w-5 text-red-600" />
                          <div>
                            <p className="font-medium">
                              {schedule.action === 'publish' ? t('cms.scheduling.action.publish') : t('cms.scheduling.action.unpublish')} {t('cms.scheduling.failedShort')}
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {schedule.errorMessage || t('cms.scheduling.unknownError')}
                              <span className="ml-2">· {t('scheduling.attemptsLabel', { count: schedule.attempts })}</span>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className="bg-red-100 text-red-800">{t('cms.scheduling.status.failed')}</Badge>
                          {(schedule.attempts || 0) < 3 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => retrySchedule(schedule.id)}
                              disabled={isRetrying}
                              className="text-primary hover:text-primary/80"
                              title={t('cms.common.retry')}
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
                    <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">{t('cms.scheduling.status.cancelled')}</h4>
                    {cancelledSchedules.slice(0, 5).map(schedule => (
                      <div key={schedule.id} className="flex items-center justify-between p-3 border rounded-lg bg-muted/50">
                        <div className="flex items-center gap-3">
                          {getActionIcon(schedule.action)}
                          <div>
                            <p className="font-medium text-muted-foreground">
                              {schedule.action === 'publish' ? t('cms.scheduling.action.publish') : t('cms.scheduling.action.unpublish')} {t('cms.scheduling.cancelledShort')}
                              {schedule.content && <span className="ml-2 text-sm text-muted-foreground">"{schedule.content.title}"</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {t('scheduling.scheduledFor', { date: formatScheduledAt(schedule.scheduledAt) })}
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-gray-100 text-gray-800">{t('cms.scheduling.status.cancelled')}</Badge>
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