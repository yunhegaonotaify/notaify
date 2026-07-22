export interface VaultEntry {
  name: string;
  path: string;
  isDirectory: boolean;
}

/**
 * Abstraction over vault storage per plans/phase-1-markdown-vault-manager-design.md §5.
 * UI code must call through this interface, never a concrete backend's APIs directly,
 * so an HTTP-backed implementation can replace TauriVaultFileSystem later without
 * touching call sites.
 */
export interface VaultFileSystem {
  pickVaultFolder(): Promise<string | null>;
  /** Binds the currently open vault root; must be called before any other method. */
  setVaultRoot(vaultRoot: string): void;
  listDirectory(path: string): Promise<VaultEntry[]>;
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  createFile(parentPath: string, name: string): Promise<string>;
  createDirectory(parentPath: string, name: string): Promise<string>;
  rename(path: string, newName: string): Promise<string>;
  move(path: string, newParentPath: string): Promise<string>;
  delete(path: string): Promise<void>;
}
