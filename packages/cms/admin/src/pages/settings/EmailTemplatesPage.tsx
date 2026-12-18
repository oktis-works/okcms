'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { useConfirm } from '@/hooks/useConfirm';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Edit2, Trash2, FileText, Plus } from 'lucide-react';

interface EmailTemplate {
  name: string;
}

interface TemplateEditor {
  name: string;
  source: string;
  isNew: boolean;
}

const DEFAULT_TEMPLATE = `<!doctype html>
<html>
  <body>
    <h1>{{title}}</h1>
    <p>{{message}}</p>
  </body>
</html>
`;

export function EmailTemplatesPage() {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<TemplateEditor | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    void loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/api/v1/email-templates');
      setTemplates(response.data.data);
    } catch (err) {
      setError(t('cms.emailTemplates.failedToLoad'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openNewTemplate = () => {
    setEditor({ name: '', source: DEFAULT_TEMPLATE, isNew: true });
  };

  const openTemplate = async (name: string) => {
    try {
      setError(null);
      const response = await api.get(`/api/v1/email-templates/${name}`);
      setEditor({ name: response.data.data.name, source: response.data.data.source, isNew: false });
    } catch (err) {
      setError(`Failed to load template "${name}"`);
      console.error(err);
    }
  };

  const saveTemplate = async () => {
    if (!editor || !editor.name.trim() || !editor.source.trim()) return;

    try {
      setIsSaving(true);
      setError(null);
      await api.put(`/api/v1/email-templates/${editor.name.trim()}`, { source: editor.source });
      setEditor(null);
      await loadTemplates();
    } catch (err) {
      setError(`Failed to save template "${editor.name}"`);
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const deleteTemplate = (name: string) => {
    confirm({
      title: t('cms.emailTemplates.deleteTitle'),
      description: t('emailTemplates.deleteConfirm', { name }),
      variant: 'destructive',
      onConfirm: () => {
        void (async () => {
          try {
            setError(null);
            await api.delete(`/api/v1/email-templates/${name}`);
            await loadTemplates();
          } catch (err) {
            setError(`Failed to delete template "${name}"`);
            console.error(err);
          }
        })();
      },
    });
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error && templates.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <FileText className="h-8 w-8 text-muted-foreground mx-auto" />
            <CardTitle>{error}</CardTitle>
            <Button variant="outline" onClick={() => void loadTemplates()}>
              {t('cms.common.retry')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{t('cms.emailTemplates.title')}</h1>
          <p className="text-muted-foreground">
            Manage transactional email templates (password reset, welcome, notifications)
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={openNewTemplate}>
          <Plus className="h-4 w-4 mr-1" />
          {t('cms.emailTemplates.addNew')}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('cms.emailTemplates.available')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead className="text-right">{t('cms.common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                      {t('cms.emailTemplates.noneFound')}
                    </TableCell>
                  </TableRow>
                ) : (
                  templates.map((template) => (
                    <TableRow key={template.name}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{template.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs text-muted-foreground">{template.name}.hbs</code>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => void openTemplate(template.name)}
                            className="text-primary"
                            title={t('cms.common.edit')}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteTemplate(template.name)}
                            className="text-destructive"
                            title={t('cms.common.delete')}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!editor} onOpenChange={(open) => { if (!open && !isSaving) setEditor(null); }}>
        {editor && (
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{editor.isNew ? 'New Template' : `Edit ${editor.name}`}</DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="template-name">{t('cms.emailTemplates.fileName')}</Label>
                <Input
                  id="template-name"
                  value={editor.name}
                  disabled={!editor.isNew}
                  placeholder={t('cms.emailTemplates.exampleName')}
                  onChange={(event) => setEditor({ ...editor, name: event.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  {t('cms.emailTemplates.savedAs')} <code>{editor.name || 'nome'}.hbs</code>
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="template-source">{t('cms.emailTemplates.contentHandlebars')}</Label>
                <Textarea
                  id="template-source"
                  value={editor.source}
                  onChange={(event) => setEditor({ ...editor, source: event.target.value })}
                  rows={16}
                  spellCheck={false}
                  className="font-mono text-sm max-h-[50vh] overflow-y-auto"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setEditor(null)} disabled={isSaving}>
                {t('cms.common.cancel')}
              </Button>
              <Button
                onClick={() => void saveTemplate()}
                disabled={isSaving || !editor.name.trim() || !editor.source.trim()}
              >
                {isSaving ? t('cms.common.saving') : t('cms.common.save')}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
