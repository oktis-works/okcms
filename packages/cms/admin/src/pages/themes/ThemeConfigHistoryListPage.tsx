import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

import { ArrowLeft, Palette, History } from 'lucide-react';

interface ThemeInfo {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export function ThemeConfigHistoryListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [themes, setThemes] = useState<ThemeInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/v1/themes');
      setThemes(response.data.data);
    } catch (err) {
      setError(t('cms.themes.failedToLoad'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card>
          <CardContent className="p-8 text-center">
            <History className="h-8 w-8 text-muted-foreground mx-auto mb-4" />
            <CardTitle>{error}</CardTitle>
            <Button onClick={() => navigate('/themes')} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" /> {t('cms.common.back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <CardHeader>
          <CardTitle>{t('cms.themes.configHistory')}</CardTitle>
          <CardDescription>{t('cms.themes.selectForHistory')}</CardDescription>
        </CardHeader>
        <Button
          onClick={() => navigate('/themes')}
          variant="outline"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> {t('cms.themes.backToThemes')}
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg">
          {error}
        </div>
      )}

      <Card>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('cms.themes.theme')}</TableHead>
                  <TableHead>{t('cms.themes.slug')}</TableHead>
                  <TableHead>{t('cms.common.status')}</TableHead>
                  <TableHead className="text-right">{t('cms.common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {themes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      {t('cms.themes.noneFound')}
                    </TableCell>
                  </TableRow>
                ) : (
                  themes.map((theme) => (
                    <TableRow key={theme.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Palette className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{theme.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {theme.slug}
                      </TableCell>
                      <TableCell>
                        <Badge variant={theme.status === 'ACTIVE' ? 'default' : 'outline'}>
                          {theme.status === 'ACTIVE' ? 'Active' : 'Instalado'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          onClick={() => navigate(`/themes/${theme.id}/history`)}
                          variant="ghost"
                          size="sm"
                        >
                          {t('cms.themes.viewHistory')}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}