'use client';

import { useState, useEffect } from 'react';
import { X, Copy, ExternalLink, Clock, AlertCircle, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { usePreview, PreviewToken } from '@/hooks/usePreview';

interface PreviewTokenModalProps {
  contentId: string;
  contentTitle: string;
  isOpen: boolean;
  onClose: () => void;
  onOpenPreview: (url: string) => void;
}

export function PreviewTokenModal({ contentId, contentTitle, isOpen, onClose, onOpenPreview }: PreviewTokenModalProps) {
  const { tokens, createToken, revokeToken, isCreating, isRevoking, refetch } = usePreview(contentId);
  const [showNewTokenForm, setShowNewTokenForm] = useState(false);
  const [ttlMinutes, setTtlMinutes] = useState(30);
  const [isMultiUse, setIsMultiUse] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setShowNewTokenForm(false);
      setGeneratedUrl(null);
      refetch();
    }
  }, [isOpen, refetch]);

  const handleCreateToken = () => {
    createToken({ contentId, ttlMinutes, isMultiUse }, {
      onSuccess: (data: { data: PreviewToken }) => {
        setGeneratedUrl(data.data.url);
        setShowNewTokenForm(false);
      },
    });
  };

  const handleRevokeToken = (tokenId: string) => {
    if (confirm('Tem certeza que deseja revogar este token?')) {
      revokeToken(tokenId);
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    // Could add toast here
  };

  const formatExpiry = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = date.getTime() - now.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);

      if (diffMins <= 0) return 'Expirado';
      if (diffMins < 60) return `${diffMins} min`;
      if (diffHours < 24) return `${diffHours}h ${diffMins % 60}min`;
      return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (token: PreviewToken) => {
    const now = new Date();
    const expires = new Date(token.expiresAt);
    const isExpired = expires <= now;

    if (isExpired) {
      return <span className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Expirado</span>;
    }
    if (token.usedAt && !token.isMultiUse) {
      return <span className="text-xs text-gray-600 flex items-center gap-1"><Check className="h-3 w-3" /> Usado</span>;
    }
    return <span className="text-xs text-green-600 flex items-center gap-1"><Clock className="h-3 w-3" /> {formatExpiry(token.expiresAt)}</span>;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-2xl bg-background rounded-lg shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <CardTitle className="flex items-center gap-2">
            <ExternalLink className="h-5 w-5" />
            Preview do Conteúdo
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-4 max-h-[70vh] overflow-y-auto">
          {generatedUrl && (
            <div className="mb-4 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <div className="flex items-center gap-2 text-green-800 dark:text-green-200 mb-2">
                <Check className="h-5 w-5" />
                <span className="font-medium">Token gerado com sucesso!</span>
              </div>
              <div className="flex gap-2">
                <Input
                  value={generatedUrl}
                  readOnly
                  className="flex-1 bg-background"
                  onClick={e => { (e.target as HTMLInputElement).select(); handleCopyUrl(generatedUrl); }}
                />
                <Button variant="outline" size="sm" onClick={() => handleCopyUrl(generatedUrl)}>
                  <Copy className="h-4 w-4 mr-1" />
                  Copiar
                </Button>
                <Button size="sm" onClick={() => { onOpenPreview(generatedUrl); onClose(); }}>
                  <ExternalLink className="h-4 w-4 mr-1" />
                  Abrir
                </Button>
              </div>
              <p className="text-xs text-green-700 dark:text-green-300 mt-2">
                Clique no campo para copiar ou use os botões acima.
              </p>
            </div>
          )}

          {!showNewTokenForm && tokens.length === 0 ? (
            <div className="text-center py-8">
              <ExternalLink className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <h3 className="mt-4 font-medium">Nenhum token de preview</h3>
              <p className="text-muted-foreground text-sm mt-1">Crie um token para visualizar o conteúdo como ele aparecerá no site público</p>
              <Button className="mt-4" onClick={() => setShowNewTokenForm(true)}>
                <ExternalLink className="h-4 w-4 mr-2" />
                Gerar token de preview
              </Button>
            </div>
          ) : !showNewTokenForm ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Tokens ativos</h3>
                <Button variant="outline" size="sm" onClick={() => setShowNewTokenForm(true)}>
                  <ExternalLink className="h-4 w-4 mr-1" />
                  Novo token
                </Button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {tokens.map((token: PreviewToken) => (
                  <div key={token.id} className="p-3 border rounded-lg bg-muted/30">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <ExternalLink className="h-4 w-4 text-muted-foreground" />
                        <span className="font-mono text-sm">{token.token.slice(0, 12)}...</span>
                      </div>
                      {getStatusBadge(token)}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>Expira em: {formatExpiry(token.expiresAt)}</span>
                      {token.isMultiUse && <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded">Múltiplo uso</span>}
                    </div>
                    <div className="flex gap-2 mt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { handleCopyUrl(token.url); }}
                        className="flex-1"
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        Copiar URL
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { onOpenPreview(token.url); onClose(); }}
                        className="flex-1"
                      >
                        <ExternalLink className="h-4 w-4 mr-1" />
                        Abrir
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRevokeToken(token.id)}
                        disabled={isRevoking}
                        className="text-red-600 hover:text-red-700"
                      >
                        Revogar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Novo token de preview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Gere um token para visualizar <strong>"{contentTitle}"</strong> no site público.
                  O token permite acesso ao conteúdo mesmo em status de rascunho.
                </p>

                <div className="space-y-2">
                  <Label htmlFor="ttlMinutes">Validade (minutos)</Label>
                  <Input
                    id="ttlMinutes"
                    type="number"
                    min="5"
                    max="10080"
                    value={ttlMinutes}
                    onChange={e => setTtlMinutes(parseInt(e.target.value) || 30)}
                  />
                  <p className="text-xs text-muted-foreground">Padrão: 30 minutos. Máximo: 7 dias (10080 min).</p>
                </div>

                <div className="flex items-center gap-2">
                  <Checkbox
                    id="isMultiUse"
                    checked={isMultiUse}
                    onCheckedChange={(checked: boolean | 'indeterminate') => setIsMultiUse(checked === true)}
                  />
                  <Label htmlFor="isMultiUse" className="text-sm">
                    Permitir múltiplos usos (não expira no primeiro acesso)
                  </Label>
                </div>

                <Separator />

                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setShowNewTokenForm(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleCreateToken} disabled={isCreating} className="flex-1">
                    {isCreating ? 'Gerando...' : 'Gerar token'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}