import { LazyStore } from "@tauri-apps/plugin-store";

const PREFERENCES_STORE_FILE = "vault-preferences.json";
const LAST_VAULT_KEY = "lastVaultPath";

const store = new LazyStore(PREFERENCES_STORE_FILE);

export async function getLastVaultPath(): Promise<string | null> {
  const value = await store.get<string>(LAST_VAULT_KEY);
  return value ?? null;
}

export async function setLastVaultPath(path: string): Promise<void> {
  await store.set(LAST_VAULT_KEY, path);
  await store.save();
}
