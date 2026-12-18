import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProfilePage } from './ProfilePage';

const refreshUser = vi.fn();

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      locale: 'en',
      timezone: 'UTC',
      roles: ['admin'],
    },
    refreshUser,
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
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

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('ProfilePage', () => {
  beforeEach(() => {
    refreshUser.mockReset();
  });

  it('renders the profile form prefilled with the current user', () => {
    render(<ProfilePage />);
    expect(screen.getByText('cms.profile.title')).toBeTruthy();
    expect((screen.getByLabelText('cms.profile.name') as HTMLInputElement).value).toBe('Ada Lovelace');
    expect((screen.getByLabelText('cms.profile.email') as HTMLInputElement).value).toBe('ada@example.com');
    expect(screen.getByText('admin')).toBeTruthy();
  });

  it('renders the password change section', () => {
    render(<ProfilePage />);
    // The label text is shared by the card title and the submit button.
    expect(screen.getAllByText('cms.profile.password')).toHaveLength(2);
    expect(screen.getByLabelText('cms.profile.currentPassword')).toBeTruthy();
    expect(screen.getByLabelText('cms.profile.newPassword')).toBeTruthy();
    expect(screen.getByLabelText('cms.profile.confirmPassword')).toBeTruthy();
  });
});
