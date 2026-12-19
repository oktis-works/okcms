import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { useTranslation } from '@/hooks/useTranslation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Eye, EyeOff } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';

const registerSchema = z.object({
  name: z.string().min(2, { message: 'cms.auth.nameMinLength' }),
  email: z.string().email({ message: 'cms.auth.invalidEmail' }),
  password: z.string().min(8, { message: 'cms.auth.passwordMinLength' }),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'cms.auth.passwordsDontMatch',
  path: ['confirmPassword'],
});

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { t } = useTranslation();
  const { register: registerUser } = useAuth();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    setIsSubmitting(true);
    try {
      await registerUser({ name: data.name, email: data.email, password: data.password });
      toast({ title: t('cms.common.success'), description: t('cms.auth.accountCreated'), variant: 'success' });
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
          <CardTitle className="text-2xl font-bold">{t('cms.auth.createAccount')}</CardTitle>
          <CardDescription>{t('cms.auth.registerToAccess')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t('cms.common.name')}</Label>
              <Input
                id="name"
                type="text"
                placeholder={t('cms.auth.yourName')}
                {...register('name')}
                disabled={isSubmitting}
              />
              {errors.name && <p className="text-sm text-red-500">{t(errors.name.message || '')}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">{t('cms.auth.email')}</Label>
              <Input
                id="email"
                type="email"
                placeholder={t('cms.auth.emailPlaceholder')}
                {...register('email')}
                disabled={isSubmitting}
              />
              {errors.email && <p className="text-sm text-red-500">{t(errors.email.message || '')}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t('cms.auth.password')}</Label>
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
              {errors.password && <p className="text-sm text-red-500">{t(errors.password.message || '')}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t('cms.auth.confirmPassword')}</Label>
              <Input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                {...register('confirmPassword')}
                disabled={isSubmitting}
              />
              {errors.confirmPassword && <p className="text-sm text-red-500">{t(errors.confirmPassword.message || '')}</p>}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting} size="lg">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('cms.auth.creatingAccount')}
                </>
              ) : (
                'Create account'
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="text-center">
          <p className="text-sm text-muted-foreground">
            {t('cms.auth.alreadyHaveAccount')} <a href="/admin/login" className="text-primary hover:underline ml-1">{t('cms.auth.signIn')}</a>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}