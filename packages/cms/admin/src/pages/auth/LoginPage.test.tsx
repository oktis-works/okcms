import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LoginPage } from './LoginPage';

const login = vi.fn();
const toast = vi.fn();

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ login, isLoading: false, isAuthenticated: false }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast }),
}));

vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'en',
    translations: {},
    setLocale: vi.fn(),
    loadTranslations: vi.fn(),
    isLoading: false,
  }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    login.mockReset().mockResolvedValue(undefined);
    toast.mockReset();
  });

  it('renders the sign-in form', () => {
    render(<LoginPage />);
    expect(screen.getByText('cms.auth.signInTitle')).toBeTruthy();
    expect(screen.getByLabelText('cms.auth.email')).toBeTruthy();
    expect(screen.getByLabelText('cms.auth.password')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'cms.auth.signIn' })).toBeTruthy();
  });

  it('shows validation errors when submitting an empty form', async () => {
    render(<LoginPage />);
    fireEvent.click(screen.getByRole('button', { name: 'cms.auth.signIn' }));
    expect(await screen.findByText('cms.auth.invalidEmail')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it('submits valid credentials to login and toasts success', async () => {
    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText('cms.auth.email'), {
      target: { value: 'editor@example.com' },
    });
    fireEvent.change(screen.getByLabelText('cms.auth.password'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'cms.auth.signIn' }));

    // The signing-in label is transient with a resolving mock, so assert on
    // the calls the submit triggers instead of the intermediate UI state.
    await vi.waitFor(() => expect(login).toHaveBeenCalledWith('editor@example.com', 'secret123', false));
    await vi.waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0]).toMatchObject({ title: 'cms.common.success' });
  });

  it('toasts a destructive message when login fails', async () => {
    login.mockRejectedValueOnce(new Error('Invalid credentials'));
    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText('cms.auth.email'), {
      target: { value: 'editor@example.com' },
    });
    fireEvent.change(screen.getByLabelText('cms.auth.password'), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'cms.auth.signIn' }));

    await vi.waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0]).toMatchObject({
      title: 'cms.common.error',
      description: 'Invalid credentials',
    });
  });
});
