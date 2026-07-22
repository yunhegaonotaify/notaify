import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { VaultEntry, VaultFileSystem } from "./VaultFileSystem";

export class TauriVaultFileSystem implements VaultFileSystem {
  private vaultRoot: string | null = null;

  setVaultRoot(vaultRoot: string): void {
    this.vaultRoot = vaultRoot;
  }

  private requireVaultRoot(): string {
    if (!this.vaultRoot) {
      throw new Error("setVaultRoot must be called before using the vault file system");
    }
    return this.vaultRoot;
  }

  async pickVaultFolder(): Promise<string | null> {
    const selected = await open({ directory: true, multiple: false });
    return selected ?? null;
  }

  listDirectory(path: string): Promise<VaultEntry[]> {
    return invoke("list_directory", { vaultRoot: this.requireVaultRoot(), path });
  }

  readFile(path: string): Promise<string> {
    return invoke("read_file", { vaultRoot: this.requireVaultRoot(), path });
  }

  writeFile(path: string, content: string): Promise<void> {
    return invoke("write_file", { vaultRoot: this.requireVaultRoot(), path, content });
  }

  createFile(parentPath: string, name: string): Promise<string> {
    return invoke("create_file", { vaultRoot: this.requireVaultRoot(), parentPath, name });
  }

  createDirectory(parentPath: string, name: string): Promise<string> {
    return invoke("create_directory", { vaultRoot: this.requireVaultRoot(), parentPath, name });
  }

  rename(path: string, newName: string): Promise<string> {
    return invoke("rename", { vaultRoot: this.requireVaultRoot(), path, newName });
  }

  move(path: string, newParentPath: string): Promise<string> {
    return invoke("move_entry", { vaultRoot: this.requireVaultRoot(), path, newParentPath });
  }

  delete(path: string): Promise<void> {
    return invoke("delete_entry", { vaultRoot: this.requireVaultRoot(), path });
  }
}
