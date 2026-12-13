import type { DataMode } from './types';

declare const process: { env: Record<string, string | undefined> };

// Токен берётся из .env (в git не добавлять)
const TOKEN = process.env.EXPO_PUBLIC_MYDOC_TOKEN ?? '';
export const HAS_LIVE = !!TOKEN;

let mode: DataMode = HAS_LIVE ? 'live' : 'demo';
export const isDemo = () => mode === 'demo';
export const getMode = () => mode;
export function setMode(next: DataMode) {
  mode = HAS_LIVE ? next : 'demo';
  cache.clear();
}

const BASE = 'https://api.my-doc.kz/api';
// Документация: не чаще 1 запроса в 2 секунды. Тестовому токену лимит увеличен,
// поэтому начинаем с короткой паузы и замедляемся, если сервер ответил 429.
let gapMs = 400;
const SLOW_GAP_MS = 2000;

let queue: Promise<unknown> = Promise.resolve();
let lastAt = 0;
const cache = new Map<string, { at: number; value: unknown }>();
export const clearCache = () => cache.clear();

type Query = Record<string, string | number | undefined>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function request<T = any>(method: 'GET' | 'POST' | 'DELETE', path: string, query: Query = {}, body?: object): Promise<T> {
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  const url = `${BASE}${path}${qs ? `?${qs}` : ''}`;
  const hit = method === 'GET' ? cache.get(url) : undefined;
  if (hit && Date.now() - hit.at < 60_000) return hit.value as T;

  const send = async (): Promise<{ status: number; json: any }> => {
    const wait = lastAt + gapMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastAt = Date.now();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 20_000);
    try {
      const res = await fetch(url, {
        method,
        headers: { Authorization: TOKEN, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: abort.signal,
      });
      return { status: res.status, json: await res.json().catch(() => null) };
    } catch (e: any) {
      if (e?.name === 'AbortError' || e instanceof TypeError) throw new Error('Нет связи с сервером MyDoc');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  };

  const run = async (): Promise<T> => {
    let { status, json } = await send();
    if (status === 429) {
      gapMs = SLOW_GAP_MS;
      await sleep(SLOW_GAP_MS);
      ({ status, json } = await send());
    }
    if (status === 401 || status === 403) throw new Error('Нет доступа к API MyDoc (проверьте токен)');
    if (status === 429) throw new Error('Сервер MyDoc просит подождать. Повторите через пару секунд');
    if (status >= 400 || !json || json.IsSuccess === false) {
      throw new Error(json?.Error || `Ошибка сервера MyDoc (${status})`);
    }
    if (method === 'GET') cache.set(url, { at: Date.now(), value: json.Data });
    else cache.clear();
    return json.Data as T;
  };

  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}
