// مفتاح محفوظ له نسخة في الذاكرة تبقى لو تعذر الحفظ (التخزين مقفول أو ممتلئ).
import { read, write, type StorageKey, type StorageShapes } from './storage';

function localState<K extends StorageKey>(key: K) {
  let memory: StorageShapes[K] | null = null;
  let unsaved = false;

  const readable = (): boolean => {
    try {
      localStorage.getItem(`sa:${key}`);
      return true;
    } catch {
      return false;
    }
  };

  return {
    // المحفوظ هو المرجع (قد يغيّره تبويب آخر أو «مسح تقدمي»)، إلا إن تعذر الحفظ
    load(): StorageShapes[K] | null {
      if (!unsaved && readable()) memory = read(key);
      return memory;
    },
    save(value: StorageShapes[K]): void {
      memory = value;
      unsaved = !write(key, value);
    },
    /** بعد «مسح تقدمي»: تُنسى نسخة الذاكرة أيضًا. */
    forget(): void {
      memory = null;
      unsaved = false;
    },
  };
}

export const adhkarState = localState('adhkar');
export const khatmaState = localState('khatma');
export const wirdState = localState('wird');
