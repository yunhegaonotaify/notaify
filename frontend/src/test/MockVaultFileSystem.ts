import { vi } from "vitest";
import type { VaultFileSystem } from "../vault/VaultFileSystem";

export function createMockVaultFileSystem(): VaultFileSystem {
  return {
    pickVaultFolder: vi.fn(),
    setVaultRoot: vi.fn(),
    listDirectory: vi.fn().mockResolvedValue([]),
    readFile: vi.fn().mockResolvedValue(""),
    writeFile: vi.fn().mockResolvedValue(undefined),
    createFile: vi.fn().mockResolvedValue(""),
    createDirectory: vi.fn().mockResolvedValue(""),
    rename: vi.fn().mockResolvedValue(""),
    move: vi.fn().mockResolvedValue(""),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}
