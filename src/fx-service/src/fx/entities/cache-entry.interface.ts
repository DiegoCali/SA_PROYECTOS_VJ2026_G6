export interface CacheEntry {
  base: string;
  target: string;
  rate: number;
  ts: number;
}

export interface CacheLookupResult extends CacheEntry {
  cached: boolean;
  isBackup: boolean;
}
