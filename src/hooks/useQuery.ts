import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { getErrorMessage } from '../utils/format';

interface QueryState<T> { data: T | null; loading: boolean; error: string | null }

/**
 * Загрузка данных для экрана.
 * key — от чего зависят данные (клиника, дата…): при его смене старые данные сразу очищаются.
 * Ответ устаревшего запроса игнорируется. При возврате на экран данные обновляются.
 * key = null — запрос не нужен.
 */
export function useQuery<T>(key: string | null, fn: () => Promise<T>) {
  const [state, setState] = useState<QueryState<T>>({ data: null, loading: key !== null, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const keyRef = useRef(key);
  const reqId = useRef(0);

  const run = useCallback(async (reset: boolean) => {
    const id = ++reqId.current;
    if (keyRef.current === null) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    setState((s) => ({ data: reset ? null : s.data, loading: true, error: null }));
    try {
      const data = await fnRef.current();
      if (id === reqId.current) setState({ data, loading: false, error: null });
    } catch (e) {
      if (id === reqId.current) setState((s) => ({ data: s.data, loading: false, error: getErrorMessage(e) }));
    }
  }, []);

  useEffect(() => {
    keyRef.current = key;
    void run(true);
  }, [key, run]);

  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      void run(false);
    }, [run]),
  );

  const reload = useCallback(() => run(false), [run]);
  return { ...state, reload };
}
