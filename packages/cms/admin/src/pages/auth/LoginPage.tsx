import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, Loader2, Eye, EyeOff } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';

const loginSchema = z.object({
  email: z.string().email({ message: 'cms.auth.invalidEmail' }),
  password: z.string().min(6, { message: 'cms.auth.passwordMinLengthLogin' }),
  remember: z.boolean().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { remember: false },
  });

  const onSubmit = async (data: LoginForm) => {
    setIsSubmitting(true);
    try {
      await login(data.email, data.password, data.remember);
      toast({ title: t('cms.common.success'), description: t('cms.auth.loginSuccess'), variant: 'success' });
    } catch (error) {
      toast({ title: t('cms.common.error'), description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <BrandMark className="mx-auto mb-4 h-14 w-14" />
          <CardTitle className="text-2xl font-bold">{t('cms.auth.signInTitle')}</CardTitle>
          <CardDescription>{t('cms.auth.signInToAccess')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">{t('cms.auth.email')}</Label>
              <div className="relative">
                <Input
                  id="email"
                  type="email"
                  placeholder={t('cms.auth.emailPlaceholderAdmin')}
                  {...register('email')}
                  disabled={isSubmitting}
                />
                {errors.email && (
                  <AlertCircle className="absolute right-3 top-10 text-red-500 h-4 w-4" />
                )}
              </div>
              {errors.email && (
                <p className="text-sm text-red-500">{t(errors.email.message || '')}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <Label htmlFor="password">{t('cms.auth.password')}</Label>
                <a href="/admin/forgot-password" className="text-sm text-primary hover:underline">
                  {t('cms.auth.forgotPassword')}
                </a>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  {...register('password')}
                  disabled={isSubmitting}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-8 h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {errors.password && (
                <p className="text-sm text-red-500">{t(errors.password.message || '')}</p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={watch('remember')}
                  onCheckedChange={(checked) => setValue('remember', checked === true)}
                />
                <span className="text-sm">{t('cms.auth.rememberMe')}</span>
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting} size="lg">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('cms.auth.signingIn')}
                </>
              ) : (
                t('cms.auth.signIn')
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}