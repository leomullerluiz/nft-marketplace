import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import type { z } from 'zod';
import { env } from '@/lib/env';
import { AppError } from './errors';
import { installInterceptors } from './interceptors';

export interface HttpClientOptions {
  baseURL?: string;
  timeout?: number;
  /** Só para testes; a aplicação usa o adaptador padrão do Axios (XHR no navegador). */
  adapter?: AxiosRequestConfig['adapter'];
}

/**
 * Cliente Axios da aplicação. Só `Accept` é fixo: o Axios define
 * `application/json` para corpos de objeto e deixa o navegador montar o
 * `multipart` com boundary para `FormData` (com JSON fixo, o Axios 1.x
 * converteria o FormData do avatar em JSON).
 */
export function createHttpClient(options: HttpClientOptions = {}): AxiosInstance {
  const instance = axios.create({
    baseURL: options.baseURL ?? env.VITE_API_BASE_URL,
    timeout: options.timeout ?? env.VITE_HTTP_TIMEOUT_MS,
    headers: { Accept: 'application/json' },
    adapter: options.adapter,
  });
  installInterceptors(instance);
  return instance;
}

export const http = createHttpClient();

/**
 * Valida a resposta contra o contrato. Divergência é bug (do servidor ou do
 * contrato), não erro do usuário: vira `CONTRACT_MISMATCH` e é logada.
 */
export function parseResponse<T extends z.ZodType>(
  schema: T,
  data: unknown,
  context: string,
): z.output<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  console.error(`[contrato] resposta inválida em ${context}`, result.error.issues);
  throw new AppError({ code: 'CONTRACT_MISMATCH', cause: result.error });
}
