import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, FileText, Image as ImageIcon, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { renderDashboardWidgets } from '@/lib/component-registry.tsx';
import { useTranslation } from '@/hooks/useTranslation';

import { tr } from '@/lib/translate';
interface DashboardStats {
  users: number;
  posts: number;
  media: number;
  comments: number;
}

export function DashboardPage() {
  const { t } = useTranslation();
  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/api/v1/dashboard/stats');
      return response.data as DashboardStats;
    },
  });

  const statsCards = [
    { name: 'Users', value: stats?.users || 0, icon: Users, color: 'bg-blue-500', change: '+12%', changeType: 'up' },
    { name: 'Posts', value: stats?.posts || 0, icon: FileText, color: 'bg-green-500', change: '+5%', changeType: 'up' },
    { name: 'Media', value: stats?.media || 0, icon: ImageIcon, color: 'bg-purple-500', change: '+23%', changeType: 'up' },
    { name: 'Comments', value: stats?.comments || 0, icon: MessageSquare, color: 'bg-orange-500', change: '-3%', changeType: 'down' },
  ];

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">{tr('Overview of your site')}</p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {statsCards.map((stat) => (
          <Card key={stat.name} className={cn('relative', stat.changeType === 'up' && 'border-l-4 border-green-500', stat.changeType === 'down' && 'border-l-4 border-red-500')}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.name}</CardTitle>
              <div className={cn('p-2 rounded-lg', stat.color)}>
                <stat.icon className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value.toLocaleString()}</div>
              <p className={cn('text-xs mt-1', stat.changeType === 'up' ? 'text-green-600' : 'text-red-600')}>
                {stat.change} vs previous month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="p-1 rounded bg-primary/10 text-primary">⚡</span>
              {t('common.actions')} Rápidas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <a href="/content/create" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <span>{tr('New Post')}</span>
            </a>
            <a href="/content/create?type=page" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <span>{tr('New Page')}</span>
            </a>
            <a href="/media" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <ImageIcon className="h-5 w-5 text-muted-foreground" />
              <span>{tr('Upload Media')}</span>
            </a>
            <Link to="/users" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <Users className="h-5 w-5 text-muted-foreground" />
              <span>{tr('New User')}</span>
            </Link>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="p-1 rounded bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">📋</span>
              {tr('Atividade Recente')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <ActivityItem action="Post publicado" item='&quot;Como create um blog com OkCMS&quot;' user="Admin" time="5 min atr&aacute;s" />
              <ActivityItem action="New usu&aacute;rio cadastrado" item="Jo&atilde;o Silva" user="Sistema" time="1 hora atr&aacute;s" />
              <ActivityItem action="Coment&aacute;rio aprovado" item='&quot;Excelente artigo!&quot;' user="Editor" time="2 horas atr&aacute;s" />
              <ActivityItem action="M&iacute;dia enviada" item="hero-image.jpg" user="Admin" time="3 horas atr&aacute;s" />
              <ActivityItem action="Plugin ativado" item="SEO Optimizer" user="Admin" time="1 dia atr&aacute;s" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Plugin Dashboard Widgets */}
      <div className="mt-6">
        {renderDashboardWidgets().map((widget, index) => (
          <div key={`plugin-widget-${index}`} className="mb-6">
            {widget}
          </div>
        ))}
      </div>
    </div>
  );
}

function ActivityItem({ action, item, user, time }: { action: string; item: string; user: string; time: string }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-accent transition-colors">
      <div className="p-2 rounded-full bg-primary/10 text-primary">
        <span className="text-xs">→</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{action}</p>
        <p className="text-sm text-muted-foreground truncate">{item}</p>
        <p className="text-xs text-muted-foreground">Por {user} • {time}</p>
      </div>
    </div>
  );
}