// Локальное хранение того, чего нет в API (разрешено организатором)
import AsyncStorage from '@react-native-async-storage/async-storage';

const k = (key: string) => `mydoc:${key}`;

export async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(k(key));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    // Повреждённое значение не должно блокировать запуск
    await AsyncStorage.removeItem(k(key)).catch(() => undefined);
    return fallback;
  }
}
export const save = (key: string, value: unknown) => AsyncStorage.setItem(k(key), JSON.stringify(value));
export const drop = (key: string) => AsyncStorage.removeItem(k(key));
