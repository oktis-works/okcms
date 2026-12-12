import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, AlertCircle, Mail } from 'lucide-react';

import { tr } from '@/lib/translate';
const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email'),
});

type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordForm) => {
    setIsSubmitting(true);
    try {
      await forgotPassword(data.email);
      setEmailSent(true);
      toast({ title: 'Email enviado', description: 'Verifique sua caixa de entrada', variant: 'success' });
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (emailSent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
              <Mail className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle className="text-2xl font-bold">{tr('Email Enviado')}</CardTitle>
            <CardDescription>
              {tr('We sent a recovery link to your email. Check your inbox.')}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              {tr('If you do not receive it within a few minutes, check your spam folder.')}
            </p>
            <Button variant="outline" onClick={() => setEmailSent(false)} className="w-full">
              {tr('Send novamente')}
            </Button>
          </CardContent>
          <CardFooter className="text-center">
            <a href="/admin/login" className="text-primary hover:underline">{tr('Back ao login')}</a>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">{tr('Recuperar Password')}</CardTitle>
          <CardDescription>{tr('Enter your email to receive a recovery link')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Input
                  id="email"
                  type="email"
                  placeholder={tr('seu@email.com')}
                  {...register('email')}
                  disabled={isSubmitting}
                />
                {errors.email && (
                  <AlertCircle className="absolute right-3 top-10 text-red-500 h-4 w-4" />
                )}
              </div>
              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting} size="lg">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {tr('Enviando...')}
                </>
              ) : (
                'Send recovery link'
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="text-center">
          <a href="/admin/login" className="text-primary hover:underline">{tr('Back ao login')}</a>
        </CardFooter>
      </Card>
    </div>
  );
}