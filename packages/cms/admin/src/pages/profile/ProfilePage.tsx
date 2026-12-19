import { useEffect, useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';

export function ProfilePage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [locale, setLocale] = useState('en');
  const [timezone, setTimezone] = useState('UTC');
  const [isSaving, setIsSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? '');
    setAvatarUrl(user.avatarUrl ?? '');
    setLocale(user.locale || 'en');
    setTimezone(user.timezone || 'UTC');
  }, [user]);

  const saveProfile = async () => {
    setIsSaving(true);
    try {
      await api.patch('/api/v1/auth/me', {
        name: name.trim() || undefined,
        avatarUrl: avatarUrl.trim() || null,
        locale,
        timezone,
      });
      await refreshUser();
      toast.success(t('cms.profile.saved'));
    } catch {
      toast.error(t('cms.profile.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  const changePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error(t('cms.profile.passwordMismatch'));
      return;
    }

    setIsChangingPassword(true);
    try {
      await api.post('/api/v1/auth/me/password', { currentPassword, newPassword });
      toast.success(t('cms.profile.passwordChanged'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      toast.error(t('cms.profile.passwordError'));
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (!user) return null;

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t('cms.profile.title')}</h1>
        <p className="text-muted-foreground">{t('cms.profile.subtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('cms.profile.account')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-name">{t('cms.profile.name')}</Label>
              <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-email">{t('cms.profile.email')}</Label>
              <Input id="profile-email" value={user.email} disabled />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-avatar">{t('cms.profile.avatarUrl')}</Label>
              <Input id="profile-avatar" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-locale">{t('cms.profile.locale')}</Label>
              <Input id="profile-locale" value={locale} onChange={(e) => setLocale(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-timezone">{t('cms.profile.timezone')}</Label>
              <Input id="profile-timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t('cms.profile.roles')}</Label>
              <div className="flex flex-wrap gap-2 pt-2">
                {user.roles.map((role) => (
                  <Badge key={role} variant="secondary">{role}</Badge>
                ))}
              </div>
            </div>
          </div>

          <Button onClick={() => void saveProfile()} disabled={isSaving}>
            <Save className="h-4 w-4 mr-2" />
            {t('cms.profile.save')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('cms.profile.password')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="profile-current-password">{t('cms.profile.currentPassword')}</Label>
              <Input
                id="profile-current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-new-password">{t('cms.profile.newPassword')}</Label>
              <Input
                id="profile-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-confirm-password">{t('cms.profile.confirmPassword')}</Label>
              <Input
                id="profile-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          <Button
            onClick={() => void changePassword()}
            disabled={isChangingPassword || !currentPassword || !newPassword}
          >
            <KeyRound className="h-4 w-4 mr-2" />
            {t('cms.profile.password')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
