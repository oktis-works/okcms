import { useCallback } from 'react';
import type { AxiosRequestConfig } from 'axios';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/useTranslation';

export function useApiClient() {
  const { t: _t } = useTranslation();
  const get = useCallback(async function <T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await api.get<T>(url, config);
    return response.data;
  }, []);

  const post = useCallback(async function <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await api.post<T>(url, data, config);
    return response.data;
  }, []);

  const put = useCallback(async function <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await api.put<T>(url, data, config);
    return response.data;
  }, []);

  const patch = useCallback(async function <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await api.patch<T>(url, data, config);
    return response.data;
  }, []);

  const del = useCallback(async function <T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await api.delete<T>(url, config);
    return response.data;
  }, []);

  return { get, post, put, patch, delete: del };
}
