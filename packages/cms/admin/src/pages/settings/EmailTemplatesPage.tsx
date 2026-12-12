'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

import { Edit2, Trash2, FileText, Plus } from 'lucide-react';

interface EmailTemplate {
  id: string;
  name: string;
  template_name: string;
  subject: string;
  updated_at: string;
}

export function EmailTemplatesPage() {
  const { t } = useTranslation();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/v1/email-templates');
      setTemplates(response.data.data);
    } catch (err) {
      setError('Falha ao carregar templates de e-mail');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const editTemplate = (name: string) => {
    // Abrir editor de template (implementação futura)
    alert(`Edição de template "${name}" será implementada em breve.`);
  };

  const deleteTemplate = async (name: string) => {
    if (!window.confirm(`Tem certeza que deseja excluir o template "${name}"?`)) return;
    try {
      await api.put(`/api/v1/email-templates/${name}`, { source: '' });
      await loadTemplates();
    } catch (err) {
      setError('Falha ao excluir template');
      console.error(err);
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
            <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-4" />
            <CardTitle>{error}</CardTitle>
            <Button variant="outline" onClick={() => window.location.reload()}>
              Tentar novamente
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
          <h1 className="text-3xl font-bold">Templates de E-mail</h1>
          <p className="text-muted-foreground">
            Gerencie templates de e-mail transacionais (reset de senha, boas-vindas, notificações)
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => editTemplate('new')}>
          <Plus className="h-4 w-4 mr-1" />
          Novo Template
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive p-4 rounded-lg">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Templates Disponíveis</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="text-center">{t('common.type')}</TableHead>
                  <TableHead className="text-center">Assunto</TableHead>
                  <TableHead className="text-center">Última Atualização</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      Nenhum template encontrado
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
                      <TableCell className="text-center">
                        <Badge variant="outline" className="text-xs">
                          {template.template_name}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        {template.subject || '—'}
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        {template.updated_at
                          ? new Date(template.updated_at).toLocaleDateString('pt-BR')
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => editTemplate(template.name)}
                            className="text-primary hover:text-primary-foreground"
                            title={t('common.edit')}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteTemplate(template.name)}
                            className="text-red-600 hover:text-red-700"
                            title={t('common.delete')}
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
    </div>
  );
}