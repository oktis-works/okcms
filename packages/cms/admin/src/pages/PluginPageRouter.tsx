import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { loadPluginAdminBundle } from '@/lib/component-registry';
import { registerNamespace } from '@/hooks/translation-context';
import { api } from '@/lib/api';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface AdminPagesMap {
  [pageSlug: string]: React.ComponentType<any>;
}

interface PluginBundleGlobal {
  adminPages?: AdminPagesMap;
}

export function PluginPageRouter() {
  const params = useParams();
  const slug = params.slug as string;
  const rest = Object.keys(params).filter(k => k !== 'slug').map(k => params[k]).join('/');
  const pageSlug = rest || 'dashboard';
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { t } = useTranslation();
  const [Component, setComponent] = useState<React.ComponentType<any> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const hasPermission = (permission?: string) => {
    if (!permission) return true;
    return user?.permissions?.includes(permission) ?? false;
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }

    let mounted = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        // 1. Load the plugin admin bundle (injects <script>)
        await loadPluginAdminBundle(slug);

        // 2. Read adminPages from the global
        const globalName = `${slug.replace(/[^a-zA-Z0-9_$]/g, '_')}Admin`;
        // @ts-ignore - global injected by bundle
        const bundleGlobal: PluginBundleGlobal = window[globalName];

        if (!bundleGlobal?.adminPages) {
          throw new Error('Plugin bundle does not export adminPages');
        }

        const component = bundleGlobal.adminPages[pageSlug];
        if (!component) {
          throw new Error('PAGE_NOT_FOUND');
        }

        // 3. Permission check - fetch manifest for page-specific permission
        const manifestResponse = await api.get(`/api/v1/plugins/${slug}`);
        const pluginPayload = manifestResponse.data.data ?? manifestResponse.data;
        const manifest = pluginPayload.manifest;
        registerNamespace(manifest?.i18nNamespace?.trim() || `plugin.${slug}`);
        const pageConfig = manifest?.admin?.sidebar?.pages?.find((p: any) => p.slug === pageSlug);

        if (pageConfig?.permission && !hasPermission(pageConfig.permission)) {
          throw new Error('PERMISSION_DENIED');
        }

        if (mounted) setComponent(component);
      } catch (err) {
        if (!mounted) return;
        const message = (err as Error).message;
        if (message === 'PAGE_NOT_FOUND') {
          setError('PAGE_NOT_FOUND');
        } else if (message === 'PERMISSION_DENIED') {
          navigate('/', { replace: true });
        } else {
          setError(message);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();

    return () => { mounted = false; };
  }, [slug, pageSlug, isAuthenticated, navigate, user, hasPermission]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error === 'PAGE_NOT_FOUND') {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-8">
            <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">{t('cms.plugin.pageNotFound')}</h2>
            <p className="text-muted-foreground mb-6">
              {t('cms.plugin.pageNotFoundDesc', { page: pageSlug, plugin: slug })}
            </p>
            <Button variant="outline" onClick={() => navigate(-1)}>
              {t('cms.common.back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-8">
            <AlertCircle className="h-12 w-12 mx-auto text-destructive mb-4" />
            <h2 className="text-xl font-semibold mb-2">{t('cms.plugin.loadError')}</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              {t('cms.plugin.reload')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!Component) {
    return null;
  }

  return <Component />;
}