import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Users, FileText, Image as ImageIcon, MessageSquare, Zap, ClipboardList, ArrowRight, AlertTriangle, Clock, CheckCircle } from 'lucide-react';
import { cn, formatRelativeTime } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { renderDashboardWidgets } from '@/lib/component-registry.tsx';
import { useTranslation } from '@/hooks/useTranslation';

interface DashboardStats {
  users: number;
  posts: number;
  published: number;
  drafts: number;
  media: number;
  comments: number;
  pendingComments: number;
  scheduled: number;
  recentContent: Array<{
    id: string;
    title: string;
    slug: string;
    status: string;
    updatedAt: string;
  }>;
  recentMedia: Array<{
    id: string;
    originalFilename: string;
    url: string;
    createdAt: string;
  }>;
  changes: {
    users: string;
    posts: string;
    published: string;
    drafts: string;
    media: string;
    comments: string;
    pending: string;
    scheduled: string;
  };
  changeTypes: {
    users: 'up' | 'down' | 'neutral';
    posts: 'up' | 'down' | 'neutral';
    published: 'up' | 'down' | 'neutral';
    drafts: 'up' | 'down' | 'neutral';
    media: 'up' | 'down' | 'neutral';
    comments: 'up' | 'down' | 'neutral';
    pending: 'up' | 'down' | 'neutral';
    scheduled: 'up' | 'down' | 'neutral';
  };
}

interface DashboardActivity {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
  user: { name: string | null; email: string; avatarUrl: string | null } | null;
}

export function DashboardPage() {
  const { t, isLoading: translationsLoading } = useTranslation();
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/api/v1/dashboard/stats');
      return response.data as DashboardStats;
    },
  });
  const { data: activity, isLoading: activityLoading } = useQuery({
    queryKey: ['dashboard-activity'],
    queryFn: async () => {
      const response = await api.get('/api/v1/dashboard/activity');
      return response.data.data as DashboardActivity[];
    },
  });

  const statsCards = [
    // All values are now real data from the API
    { name: t('cms.dashboard.stats.users'), value: stats?.users || 0, icon: Users, color: 'bg-[#8C681A]', change: stats?.changes?.users || '0%', changeType: (stats?.changeTypes?.users as 'up' | 'down' | 'neutral') || 'neutral' },
    { name: t('cms.dashboard.stats.posts'), value: stats?.posts || 0, icon: FileText, color: 'bg-[#B48C33]', change: stats?.changes?.posts || '0%', changeType: (stats?.changeTypes?.posts as 'up' | 'down' | 'neutral') || 'neutral' },
    { name: t('cms.dashboard.stats.published'), value: stats?.published || 0, icon: CheckCircle, color: 'bg-emerald-600', change: stats?.changes?.published || '0%', changeType: (stats?.changeTypes?.published as 'up' | 'down' | 'neutral') || 'neutral' },
    { name: t('cms.dashboard.stats.drafts'), value: stats?.drafts || 0, icon: FileText, color: 'bg-yellow-500', change: stats?.changes?.drafts || '0%', changeType: (stats?.changeTypes?.drafts as 'up' | 'down' | 'neutral') || 'neutral' },
    { name: t('cms.dashboard.stats.media'), value: stats?.media || 0, icon: ImageIcon, color: 'bg-[#D0A445]', change: stats?.changes?.media || '0%', changeType: (stats?.changeTypes?.media as 'up' | 'down' | 'neutral') || 'neutral' },
    { name: t('cms.dashboard.stats.comments'), value: stats?.comments || 0, icon: MessageSquare, color: 'bg-[#C9A24A]', change: stats?.changes?.comments || '0%', changeType: (stats?.changeTypes?.comments as 'up' | 'down' | 'neutral') || 'neutral' },
    { name: t('cms.dashboard.stats.pending'), value: stats?.pendingComments || 0, icon: AlertTriangle, color: 'bg-red-500', change: stats?.changes?.pending || '0%', changeType: (stats?.changeTypes?.pending as 'up' | 'down' | 'neutral') || 'neutral' },
    { name: t('cms.dashboard.stats.scheduled'), value: stats?.scheduled || 0, icon: Clock, color: 'bg-[#E0C079]', change: stats?.changes?.scheduled || '0%', changeType: (stats?.changeTypes?.scheduled as 'up' | 'down' | 'neutral') || 'neutral' },
  ];

  if (translationsLoading) {
    return (
      <div className="container mx-auto px-4 py-6">
        <div className="mb-8">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-1/4 mt-2" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  <Skeleton className="h-4 w-24" />
                </CardTitle>
                <Skeleton className="h-8 w-8 rounded-lg" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-40" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="grid gap-6 lg:grid-cols-2 mt-6">
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-40" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-36" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (statsLoading) {
    return (
      <div className="container mx-auto px-4 py-6">
        <div className="mb-8">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-1/4 mt-2" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font medium text-muted-foreground">
                  <Skeleton className="h-4 w-24" />
                </CardTitle>
                <Skeleton className="h-8 w-8 rounded-lg" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-40" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="grid gap-6 lg:grid-cols-2 mt-6">
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-40" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
          <Card className="animate-pulse">
            <CardHeader>
              <Skeleton className="h-6 w-36" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">{t('cms.dashboard.overview')}</p>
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
              <p className={cn('text-xs mt-1', stat.changeType === 'up' ? 'text-green-600' : stat.changeType === 'down' ? 'text-red-600' : 'text-muted-foreground')}>
                {stat.change} vs previous month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions & Recent Content */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 p-1 rounded bg-primary/10 text-primary" aria-hidden="true" />
              {t('cms.dashboard.quick')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link to="/content/create" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <span>{t('cms.dashboard.newPost')}</span>
            </Link>
            <Link to="/content/create?type=page" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <span>{t('cms.dashboard.newPage')}</span>
            </Link>
            <Link to="/media" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <ImageIcon className="h-5 w-5 text-muted-foreground" />
              <span>{t('cms.dashboard.uploadMedia')}</span>
            </Link>
            <Link to="/users" className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors">
              <Users className="h-5 w-5 text-muted-foreground" />
              <span>{t('cms.dashboard.newUser')}</span>
            </Link>
          </CardContent>
        </Card>

        {/* Recent Content */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 p-1 rounded bg-primary/10 text-primary" aria-hidden="true" />
              {t('cms.dashboard.recentContent')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.recentContent && stats.recentContent.length > 0 ? (
              <div className="space-y-3">
                {stats.recentContent.slice(0, 5).map((item) => (
                  <RecentContentItem key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">{t('cms.dashboard.noRecentContent')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Recent Media */}
      <div className="grid gap-6 lg:grid-cols-2 mt-6">
        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 p-1 rounded bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" aria-hidden="true" />
              {t('cms.dashboard.recentActivity')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activityLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse flex items-start gap-3 p-3 rounded-lg">
                    <div className="p-2 rounded-full bg-primary/10"><div className="h-4 w-4 bg-muted rounded" /></div>
                    <div className="flex-1"><div className="h-4 bg-muted rounded w-3/4 mb-2" /><div className="h-3 bg-muted rounded w-1/2" /><div className="h-3 bg-muted rounded w-1/3 mt-1" /></div>
                  </div>
                ))}
              </div>
            ) : activity && activity.length > 0 ? (
              <div className="space-y-3">
                {activity.slice(0, 10).map((item) => (
                  <ActivityItem key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">{t('cms.dashboard.noRecentActivity')}</p>
            )}
          </CardContent>
        </Card>

        {/* Recent Media */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 p-1 rounded bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400" aria-hidden="true" />
              {t('cms.dashboard.recentMedia')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.recentMedia && stats.recentMedia.length > 0 ? (
              <div className="space-y-3">
                {stats.recentMedia.slice(0, 5).map((item) => (
                  <RecentMediaItem key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">{t('cms.dashboard.noRecentMedia')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Plugin Dashboard Widgets */}
      <DashboardWidgets />
    </div>
  );
}

/**
 * Plugin widgets use hooks, so they need their own component. Calling
 * `renderDashboardWidgets()` in DashboardPage changed the hook order between
 * the loading and the loaded render.
 */
function DashboardWidgets() {
  return (
    <div className="mt-6">
      {renderDashboardWidgets().map((widget, index) => (
        <div key={`plugin-widget-${index}`} className="mb-6">
          {widget}
        </div>
      ))}
    </div>
  );
}

function ActivityItem({ item }: { item: DashboardActivity }) {
  const userName = item.user?.name || item.user?.email || 'Sistema';
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-accent transition-colors">
      <div className="p-2 rounded-full bg-primary/10 text-primary">
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{item.action}</p>
        {item.entityId && (
          <p className="text-sm text-muted-foreground truncate">{item.entityType}: {item.entityId}</p>
        )}
        <div className="flex items-center gap-2 mt-1">
          <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium">
            {userInitial}
          </div>
          <p className="text-xs text-muted-foreground">{userName} • {formatRelativeTime(item.createdAt)}</p>
        </div>
      </div>
    </div>
  );
}

function RecentContentItem({ item }: { item: { id: string; title: string; slug: string; status: string; updatedAt: string } }) {
  const statusColors: Record<string, string> = {
    PUBLISHED: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    DRAFT: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    TRASHED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    PENDING: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  };

  return (
    <Link to={`/content/edit/${item.id}`} className="flex items-center justify-between p-3 rounded-lg hover:bg-accent transition-colors">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{item.title}</p>
        <p className="text-xs text-muted-foreground truncate">/{item.slug}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className={`px-2 py-0.5 text-xs rounded-full ${statusColors[item.status] || 'bg-gray-100 text-gray-700'}`}>
          {item.status}
        </span>
      </div>
    </Link>
  );
}

function RecentMediaItem({ item }: { item: { id: string; originalFilename: string; url: string; createdAt: string } }) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-accent transition-colors">
      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
        <ImageIcon className="h-5 w-5 text-primary" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{item.originalFilename}</p>
        <p className="text-xs text-muted-foreground">{formatDate(item.createdAt)}</p>
      </div>
    </div>
  );
}