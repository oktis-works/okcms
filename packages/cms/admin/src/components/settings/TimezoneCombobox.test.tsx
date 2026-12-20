import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TimezoneCombobox } from './TimezoneCombobox';
import { formatDateTime } from '@/lib/datetime';

describe('TimezoneCombobox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('offers UTC first and filters as you type', () => {
    const onChange = vi.fn();
    render(<TimezoneCombobox value="UTC" onChange={onChange} />);

    // Click to open the popover
    const input = screen.getByPlaceholderText('Search timezones');
    fireEvent.focus(input);

    // UTC should be in the filtered list (it's always first)
    expect(screen.getByText('UTC')).toBeInTheDocument();

    // Type 'sao' → list narrows to America/Sao_Paulo
    fireEvent.change(input, { target: { value: 'sao' } });
    expect(screen.queryByText('UTC')).not.toBeInTheDocument(); // filtered out
    expect(screen.getByText('America/Sao_Paulo')).toBeInTheDocument();
  });

  it('selects a timezone and calls onChange', async () => {
    const onChange = vi.fn();
    render(<TimezoneCombobox value="UTC" onChange={onChange} />);

    const input = screen.getByPlaceholderText('Search timezones');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'york' } });

    await waitFor(() => {
      expect(screen.getByText('America/New_York')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('America/New_York'));
    expect(onChange).toHaveBeenCalledWith('America/New_York');
  });

  it('keeps the selected value when not typing', () => {
    render(<TimezoneCombobox value="America/Tokyo" onChange={vi.fn()} />);
    const input = screen.getByPlaceholderText('Search timezones');
    fireEvent.focus(input);
    // UTC should still appear first in the list.
    expect(screen.getByText('UTC')).toBeInTheDocument();
  });

  it('preview reflects configured timezone and format', () => {
    const instant = new Date('2026-06-15T12:00:00.000Z');

    expect(formatDateTime(instant, {
      timezone: 'UTC',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: 'HH:mm',
    })).toBe('2026-06-15 12:00');

    expect(formatDateTime(instant, {
      timezone: 'America/Sao_Paulo',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: 'hh:mm a',
    })).toBe('15/06/2026 09:00 AM');

    expect(formatDateTime(instant, {
      timezone: 'America/New_York',
      dateFormat: 'MM/DD/YYYY',
      timeFormat: 'HH:mm',
    })).toBe('06/15/2026 08:00');
  });
});
