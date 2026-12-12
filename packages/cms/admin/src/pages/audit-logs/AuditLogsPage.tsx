import { useState, type ComponentType } from 'react';
import { Search, MoreHorizontal, Calendar, Clock, Shield, Eye, TrendingUp, BarChart2, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/useTranslation';
import { formatDate, formatRelativeTime } from '@/lib/utils';

const STAT_CARD_COLORS = {
  blue: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  green: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  purple: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  orange: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
} as const;

function StatCard({ title, value, icon: Icon, color }: {
  title: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  color: keyof typeof STAT_CARD_COLORS;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`p-2 rounded-lg ${STAT_CARD_COLORS[color]}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string } | null;
}

interface AuditLogListResponse {
  data: AuditLog[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface AuditStats {
  total: number;
  last24h: number;
  lastWeek: number;
  lastMonth: number;
  byAction: Array<{ action: string; count: number }>;
  byEntity: Array<{ entityType: string; count: number }>;
  topUsers: Array<{ userId: string; count: number; user: { name: string | null; email: string } }>;
}

export function AuditLogsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activeTab, setActiveTab] = useState<'logs' | 'stats'>('logs');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, search, entityType, action, startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '50' });
      if (search) params.append('search', search);
      if (entityType) params.append('entityType', entityType);
      if (action) params.append('action', action);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      const response = await api.get(`/api/v1/audit-logs?${params}`);
      return response.data as AuditLogListResponse;
    },
  });

  const { data: statsData } = useQuery({
    queryKey: ['audit-stats'],
    queryFn: async () => {
      const response = await api.get('/api/v1/audit-logs/stats/summary');
      return response.data as AuditStats;
    },
  });

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Logs de Auditoria</h1>
          <p className="text-muted-foreground">Monitore todas as atividades do sistema</p>
        </div>
      </div>

      {/* Stats Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'stats' | 'logs')} className="mb-6">
        <TabsList>
          <TabsTrigger value="stats">
            <BarChart2 className="h-4 w-4 mr-2" />
            Estatísticas
          </TabsTrigger>
          <TabsTrigger value="logs">
            <Shield className="h-4 w-4 mr-2" />
            Logs
          </TabsTrigger>
        </TabsList>

        {/* Stats Tab */}
        <TabsContent value="stats" className="space-y-6">
          {statsData && (
            <>
              {/* Summary Cards */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard title="Total de Logs" value={statsData.total.toLocaleString()} icon={Shield} color="blue" />
                <StatCard title="Últimas 24h" value={statsData.last24h.toLocaleString()} icon={Clock} color="green" />
                <StatCard title="Última Semana" value={statsData.lastWeek.toLocaleString()} icon={Calendar} color="purple" />
                <StatCard title="Último Mês" value={statsData.lastMonth.toLocaleString()} icon={TrendingUp} color="orange" />
              </div>

              {/* Charts */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>{t('common.actions')} Mais Frequentes</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {statsData.byAction.slice(0, 10).map((item, index) => (
                        <div key={item.action} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-muted-foreground w-8">{index + 1}.</span>
                            <code className="text-sm">{item.action}</code>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-muted rounded overflow-hidden">
                              <div className="h-full bg-primary rounded" style={{ width: `${(item.count / statsData.byAction[0]?.count) * 100}%` }} />
                            </div>
                            <span className="text-sm font-medium w-16 text-right">{item.count}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Entidades Mais Afetadas</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {statsData.byEntity.slice(0, 10).map((item, index) => (
                        <div key={item.entityType} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-muted-foreground w-8">{index + 1}.</span>
                            <Badge variant="secondary">{item.entityType}</Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-muted rounded overflow-hidden">
                              <div className="h-full bg-green-500 rounded" style={{ width: `${(item.count / statsData.byEntity[0]?.count) * 100}%` }} />
                            </div>
                            <span className="text-sm font-medium w-16 text-right">{item.count}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Usuários Mais Ativos</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {statsData.topUsers.slice(0, 10).map((item, index) => (
                        <div key={item.userId} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-muted-foreground w-8">{index + 1}.</span>
                            <div>
                              <p className="text-sm font-medium">{item.user.name || 'Sistema'}</p>
                              <p className="text-xs text-muted-foreground">{item.user.email}</p>
                            </div>
                          </div>
                          <span className="text-sm font-medium">{item.count} ações</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        {/* Logs Tab */}
        <TabsContent value="logs">
          {/* Filters */}
          <Card className="mb-6">
            <CardContent className="pt-4">
              <div className="flex flex-wrap gap-4">
                <div className="relative flex-1 min-w-[250px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar logs..."
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    onKeyDown={(e) => e.key === 'Enter' && setPage(1)}
                    className="pl-10"
                  />
                </div>
                <Select value={entityType} onValueChange={setEntityType}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Entidade" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todas</SelectItem>
                    <SelectItem value="content">{t('nav.content')}</SelectItem>
                    <SelectItem value="user">Usuário</SelectItem>
                    <SelectItem value="media">Mídia</SelectItem>
                    <SelectItem value="settings">Configurações</SelectItem>
                    <SelectItem value="theme">Temas</SelectItem>
                    <SelectItem value="plugin">Plugins</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={action} onValueChange={setAction}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Ação" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todas</SelectItem>
                    <SelectItem value="POST">Criar</SelectItem>
                    <SelectItem value="PUT">Atualizar</SelectItem>
                    <SelectItem value="DELETE">{t('common.delete')}</SelectItem>
                    <SelectItem value="PATCH">Publicar/Despublicar</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex gap-2">
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} placeholder={t('common.publishedAt')} className="w-[160px]" />
                  <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} placeholder={t('common.publishedAt')} className="w-[160px]" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Logs Table */}
          {isLoading ? (
            <Card>
              <CardContent className="p-0">
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
                  <p className="mt-4 text-muted-foreground">{t('common.loading')}</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">{t('common.number')}</TableHead>
                        <TableHead>Ação</TableHead>
                        <TableHead>Entidade</TableHead>
                        <TableHead className="hidden md:table-cell">ID</TableHead>
                        <TableHead>Usuário</TableHead>
                        <TableHead className="hidden lg:table-cell">IP</TableHead>
                        <TableHead>{t('common.publishedAt')}</TableHead>
                        <TableHead className="w-[100px]">Detalhes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data?.data.map((log, index) => (
                        <TableRow key={log.id}>
                          <TableCell className="text-muted-foreground">
                            {(page - 1) * 50 + index + 1}
                          </TableCell>
                          <TableCell>
                            <Badge variant={
                              log.action.startsWith('POST') ? 'default' :
                              log.action.startsWith('PUT') ? 'secondary' :
                              log.action.startsWith('DELETE') ? 'destructive' :
                              'outline'
                            }>
                              {log.action}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{log.entityType}</Badge>
                          </TableCell>
                          <TableCell className="hidden md:table-cell font-mono text-sm">{log.entityId || '—'}</TableCell>
                          <TableCell>
                            {log.user ? (
                              <div>
                                <p className="text-sm font-medium">{log.user.name || log.user.email}</p>
                                <p className="text-xs text-muted-foreground">{log.user.email}</p>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">Sistema</span>
                            )}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-muted-foreground font-mono text-xs">
                            {log.ipAddress || '—'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {formatRelativeTime(log.createdAt)}
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setSelectedLog(log)}>
                                  <Eye className="h-4 w-4 mr-2" />
                                  {t('common.view')}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {/* Pagination */}
                  <div className={`flex items-center justify-between p-4 border-t ${data && data.pagination.totalPages > 1 ? '' : 'hidden'}`}>
                    <p className="text-sm text-muted-foreground">
                      Mostrando {(page - 1) * 50 + 1} a {Math.min(page * 50, data?.pagination?.total || 0)} de {data?.pagination?.total || 0}
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                        {t('common.previous')}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data!.pagination.totalPages, p + 1))} disabled={page === data?.pagination?.totalPages}>
                        {t('common.next')}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-3xl rounded-lg bg-background p-6 shadow-xl max-h-[80vh] overflow-auto">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold">{t('common.view')} Log de Auditoria</h2>
                <p className="text-sm text-muted-foreground">ID: {selectedLog.id}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedLog(null)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">{t('common.action')}</label>
                  <p className="font-mono text-sm">{selectedLog.action}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">{t('common.entityType')}</label>
                  <p className="font-mono text-sm">{selectedLog.entityType}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">{t('common.entityId')}</label>
                  <p className="font-mono text-sm">{selectedLog.entityId || '—'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">{t('common.user')}</label>
                  <p>{selectedLog.user?.name || selectedLog.user?.email || 'Sistema'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">IP</label>
                  <p className="font-mono text-sm">{selectedLog.ipAddress || '—'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">{t('common.createdAt')}</label>
                  <p>{formatDate(selectedLog.createdAt)}</p>
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-muted-foreground">Request ID</label>
                  <p className="font-mono text-xs break-all">{selectedLog.requestId || '—'}</p>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">Metadados</label>
                <pre className="mt-2 p-4 bg-muted/50 rounded-lg text-xs overflow-auto max-h-64">
                  {JSON.stringify(selectedLog.metadata, null, 2) || '{}'}
                </pre>
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">User Agent</label>
                <pre className="mt-2 p-4 bg-muted/50 rounded-lg text-xs overflow-auto max-h-32">
                  {selectedLog.userAgent || '—'}
                </pre>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={() => setSelectedLog(null)}>
                {t('common.close')}
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}