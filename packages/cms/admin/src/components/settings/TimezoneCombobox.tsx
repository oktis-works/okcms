'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';

import {
  Command,
  CommandList,
  CommandEmpty,
  CommandItem,
  CommandInput,
} from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';

interface TimezoneComboboxProps {
  value: string;
  onChange: (timezone: string) => void;
  placeholder?: string;
}

/**
 * Searchable timezone picker over Intl.supportedValuesOf('timeZone').
 * UTC is always offered first. Fully controlled via value/onChange.
 */
export function TimezoneCombobox({
  value,
  onChange,
  placeholder = 'Search timezones',
}: TimezoneComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Close the popover when clicking outside the component
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, []);

  const allTimezones = useMemo(
    () =>
      ['UTC', ...((Intl as unknown as { supportedValuesOf: (type: string) => string[] }).supportedValuesOf('timeZone'))].sort(
        (a, b) => a.localeCompare(b),
      ),
    [],
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return allTimezones;
    return allTimezones.filter((tz) => tz.toLowerCase().includes(q));
  }, [query, allTimezones]);

  const handleSelect = useCallback(
    (tz: string) => {
      onChange(tz);
      setQuery('');
      setOpen(false);
    },
    [onChange],
  );

  return (
    <div
      ref={containerRef}
      className="relative inline-block w-full"
      onClick={() => setOpen((prev) => !prev)}
    >
      <div className="flex items-center gap-2">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <Input
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && filtered[0]) {
              handleSelect(filtered[0]);
            }
          }}
        />
      </div>

      {open && filtered.length > 0 && (
        <Command className="absolute z-50 mt-1 w-full rounded-md border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
          <CommandEmpty>No timezones found</CommandEmpty>
          <CommandList>
            {filtered.map((tz) => (
              <CommandItem
                key={tz}
                className={value === tz ? 'font-bold text-primary-foreground bg-primary/10' : undefined}
                onSelect={() => handleSelect(tz)}
              >
                {tz}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      )}
    </div>
  );
}
