/**
 * Deep merge utilities
 */

/**
 * Check if a value is a plain object
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === null || proto === Object.prototype;
}

/**
 * Assign a property as an own data property. A plain `obj[key] = value` with
 * key "__proto__" would replace the object's prototype instead.
 */
function setOwn(obj: Record<string, unknown>, key: string, value: unknown): void {
  if (key === '__proto__') {
    Object.defineProperty(obj, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  } else {
    obj[key] = value;
  }
}

/**
 * Deep merge two objects
 * Source properties override target properties
 */
export function deepMerge<T extends object, S extends object = Partial<T>>(
  target: T,
  source: S
): T & S {
  const result = { ...target } as Record<string, unknown>;
  const src = source as Record<string, unknown>;
  const tgt = target as Record<string, unknown>;

  for (const key of Object.keys(source)) {
    const sourceValue = src[key];
    const targetValue = tgt[key];

    const ownTarget = Object.prototype.hasOwnProperty.call(target, key);
    if (isPlainObject(sourceValue) && ownTarget && isPlainObject(targetValue)) {
      setOwn(result, key, deepMerge(targetValue, sourceValue));
    } else if (sourceValue !== undefined) {
      setOwn(result, key, sourceValue);
    }
  }

  return result as T & S;
}

/**
 * Deep merge multiple objects
 * Later objects override earlier ones
 */
export function deepMergeAll<T extends object = Record<string, unknown>>(...objects: object[]): T {
  return objects.reduce<object>((acc, obj) => deepMerge(acc, obj), {}) as T;
}

/**
 * Shallow merge with explicit undefined handling
 * undefined values in source are ignored
 */
export function shallowMerge<T extends object, S extends object = Partial<T>>(
  target: T,
  source: S
): T & S {
  const result = { ...target } as Record<string, unknown>;

  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined) {
      setOwn(result, key, value);
    }
  }

  return result as T & S;
}

/**
 * Clone an object deeply
 */
export function deepClone<T>(obj: T): T {
  return cloneValue(obj, new WeakMap()) as T;
}

function cloneValue(obj: unknown, seen: WeakMap<object, unknown>): unknown {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  // Cycles and shared references map to the same clone
  const existing = seen.get(obj);
  if (existing !== undefined) {
    return existing;
  }

  if (Array.isArray(obj)) {
    const arr: unknown[] = new Array(obj.length);
    seen.set(obj, arr);
    for (let i = 0; i < obj.length; i++) {
      if (i in obj) arr[i] = cloneValue(obj[i], seen);
    }
    return arr;
  }

  if (obj instanceof Date) {
    return new Date(obj.getTime());
  }

  if (obj instanceof RegExp) {
    return new RegExp(obj.source, obj.flags);
  }

  if (obj instanceof Map) {
    const map = new Map();
    seen.set(obj, map);
    for (const [k, v] of obj) {
      map.set(k, cloneValue(v, seen));
    }
    return map;
  }

  if (obj instanceof Set) {
    const set = new Set();
    seen.set(obj, set);
    for (const v of obj) {
      set.add(cloneValue(v, seen));
    }
    return set;
  }

  const result = Object.create(Object.getPrototypeOf(obj) as object | null) as Record<
    string,
    unknown
  >;
  seen.set(obj, result);
  for (const key of Object.keys(obj)) {
    setOwn(result, key, cloneValue((obj as Record<string, unknown>)[key], seen));
  }

  return result;
}

/**
 * Pick specific keys from an object
 */
export function pick<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: K[]
): Pick<T, K> {
  const result = {} as Pick<T, K>;

  for (const key of keys) {
    if (key in obj) {
      result[key] = obj[key];
    }
  }

  return result;
}

/**
 * Omit specific keys from an object
 */
export function omit<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: K[]
): Omit<T, K> {
  const result = { ...obj };

  for (const key of keys) {
    delete result[key];
  }

  return result;
}
