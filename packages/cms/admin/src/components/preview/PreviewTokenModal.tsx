'use client';

import { useState, useEffect } from 'react';
import { Copy, ExternalLink, Clock, AlertCircle, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { usePreview, PreviewToken } from '@/hooks/usePreview';
import { useTranslation } from '@/hooks/useTranslation';

interface PreviewTokenModalProps {
  contentId: string;
  contentTitle: string;
  isOpen: boolean;
  onClose: () => void;
  onOpenPreview: (url: string) => void;
}

export function PreviewTokenModal({ contentId, contentTitle, isOpen, onClose, onOpenPreview }: PreviewTokenModalProps) {
  const { t } = useTranslation();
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
    if (confirm('Are you sure you want to revoke este token?')) {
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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl p-0 gap-0">
        <DialogHeader className="p-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <ExternalLink className="h-5 w-5" />
            {t('cms.preview.content')}
          </DialogTitle>
        </DialogHeader>

        <div className="p-4 max-h-[70vh] overflow-y-auto">
          {generatedUrl && (
            <Alert variant="success" className="mb-4">
              <Check className="h-4 w-4" />
              <AlertTitle>{t('cms.preview.tokenGenerated')}</AlertTitle>
              <div className="flex gap-2 mt-2">
                <Input
                  value={generatedUrl}
                  readOnly
                  className="flex-1 bg-background"
                  onClick={e => { (e.target as HTMLInputElement).select(); handleCopyUrl(generatedUrl); }}
                />
                <Button variant="outline" size="sm" onClick={() => handleCopyUrl(generatedUrl)}>
                  <Copy className="h-4 w-4 mr-1" />
                  {t('cms.common.copy')}
                </Button>
                <Button size="sm" onClick={() => { onOpenPreview(generatedUrl); onClose(); }}>
                  <ExternalLink className="h-4 w-4 mr-1" />
                  {t('cms.common.open')}
                </Button>
              </div>
              <AlertDescription className="mt-2">
                {t('cms.preview.copyInstructions')}
              </AlertDescription>
            </Alert>
          )}

          {!showNewTokenForm && tokens.length === 0 ? (
            <div className="text-center py-8">
              <ExternalLink className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <h3 className="mt-4 font-medium">{t('cms.preview.noTokens')}</h3>
              <p className="text-muted-foreground text-sm mt-1">{t('cms.preview.createTokenDescription')}</p>
              <Button className="mt-4" onClick={() => setShowNewTokenForm(true)}>
                <ExternalLink className="h-4 w-4 mr-2" />
                {t('cms.preview.generateToken')}
              </Button>
            </div>
          ) : !showNewTokenForm ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">{t('cms.preview.activeTokens')}</h3>
                <Button variant="outline" size="sm" onClick={() => setShowNewTokenForm(true)}>
                  <ExternalLink className="h-4 w-4 mr-1" />
                  {t('cms.preview.newToken')}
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
                      {token.isMultiUse && <span className="px-2 py-0.5 bg-secondary text-secondary-foreground text-xs rounded">{t('cms.preview.multiUse')}</span>}
                    </div>
                    <div className="flex gap-2 mt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { handleCopyUrl(token.url); }}
                        className="flex-1"
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        {t('cms.preview.copyUrl')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { onOpenPreview(token.url); onClose(); }}
                        className="flex-1"
                      >
                        <ExternalLink className="h-4 w-4 mr-1" />
                        {t('cms.common.open')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRevokeToken(token.id)}
                        disabled={isRevoking}
                        className="text-red-600 hover:text-red-700"
                      >
                        {t('cms.preview.revoke')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{t('cms.preview.newPreviewToken')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {t('cms.preview.generateToken')} <strong>"{contentTitle}"</strong> {t('cms.preview.publicSiteAccess')}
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
                  <p className="text-xs text-muted-foreground">Default: 30 minutes. Maximum: 7 days (10080 min).</p>
                </div>

                <div className="flex items-center gap-2">
                  <Checkbox
                    id="isMultiUse"
                    checked={isMultiUse}
                    onCheckedChange={(checked: boolean | 'indeterminate') => setIsMultiUse(checked === true)}
                  />
                  <Label htmlFor="isMultiUse" className="text-sm">
                    Allow multiple uses (does not expire on first access)
                  </Label>
                </div>

                <Separator />

                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setShowNewTokenForm(false)}>
                    {t('cms.common.cancel')}
                  </Button>
                  <Button onClick={handleCreateToken} disabled={isCreating} className="flex-1">
                    {isCreating ? t('cms.preview.generating') : t('cms.preview.generateToken')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}