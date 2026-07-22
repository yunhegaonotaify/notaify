import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { VaultEntry, VaultFileSystem } from "./VaultFileSystem";
import { getLastVaultPath, setLastVaultPath } from "./vaultPreferences";

const AUTOSAVE_DEBOUNCE_MS = 1000;

export interface ActiveFile {
  path: string;
  content: string;
  isDirty: boolean;
}

export interface VaultContextValue {
  fs: VaultFileSystem;
  vaultRoot: string | null;
  activeFile: ActiveFile | null;
  isLoadingVault: boolean;
  /** Opens the OS folder picker and switches the vault to the chosen folder. */
  openVaultPicker: () => Promise<void>;
  /** Restores the last-opened vault path on launch, if any. */
  restoreLastVault: () => Promise<void>;
  listDirectory: (path: string) => Promise<VaultEntry[]>;
  openFile: (path: string) => Promise<void>;
  updateActiveFileContent: (content: string) => void;
  closeActiveFile: () => Promise<void>;
  createFile: (parentPath: string, name: string) => Promise<string>;
  createDirectory: (parentPath: string, name: string) => Promise<string>;
  renameEntry: (path: string, newName: string) => Promise<string>;
  moveEntry: (path: string, newParentPath: string) => Promise<string>;
  deleteEntry: (path: string) => Promise<void>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({
  fs,
  children,
}: {
  fs: VaultFileSystem;
  children: ReactNode;
}) {
  const [vaultRoot, setVaultRoot] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<ActiveFile | null>(null);
  const [isLoadingVault, setIsLoadingVault] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{ path: string; content: string } | null>(null);

  const flushPendingSave = useCallback(async () => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    await fs.writeFile(pending.path, pending.content);
    setActiveFile((current) =>
      current && current.path === pending.path ? { ...current, isDirty: false } : current,
    );
  }, [fs]);

  /** Returns true if the vault was opened; false if the path no longer exists/is accessible. */
  const openVault = useCallback(
    async (path: string): Promise<boolean> => {
      setIsLoadingVault(true);
      try {
        fs.setVaultRoot(path);
        try {
          await fs.listDirectory(path);
        } catch {
          return false;
        }
        setVaultRoot(path);
        setActiveFile(null);
        await setLastVaultPath(path);
        return true;
      } finally {
        setIsLoadingVault(false);
      }
    },
    [fs],
  );

  const openVaultPicker = useCallback(async () => {
    const picked = await fs.pickVaultFolder();
    if (picked) {
      await openVault(picked);
    }
  }, [fs, openVault]);

  const restoreLastVault = useCallback(async () => {
    const lastPath = await getLastVaultPath();
    if (!lastPath) return;
    const opened = await openVault(lastPath);
    if (!opened) {
      await openVaultPicker();
    }
  }, [openVault, openVaultPicker]);

  const listDirectory = useCallback((path: string) => fs.listDirectory(path), [fs]);

  const openFile = useCallback(
    async (path: string) => {
      await flushPendingSave();
      const content = await fs.readFile(path);
      setActiveFile({ path, content, isDirty: false });
    },
    [fs, flushPendingSave],
  );

  const updateActiveFileContent = useCallback(
    (content: string) => {
      setActiveFile((current) => {
        if (!current) return current;
        return { ...current, content, isDirty: true };
      });
      const path = activeFile?.path;
      if (!path) return;
      pendingSaveRef.current = { path, content };
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void flushPendingSave();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [activeFile?.path, flushPendingSave],
  );

  const closeActiveFile = useCallback(async () => {
    await flushPendingSave();
    setActiveFile(null);
  }, [flushPendingSave]);

  const createFile = useCallback(
    (parentPath: string, name: string) => fs.createFile(parentPath, name),
    [fs],
  );

  const createDirectory = useCallback(
    (parentPath: string, name: string) => fs.createDirectory(parentPath, name),
    [fs],
  );

  const renameEntry = useCallback(
    async (path: string, newName: string) => {
      const newPath = await fs.rename(path, newName);
      if (activeFile?.path === path) {
        setActiveFile((current) => (current ? { ...current, path: newPath } : current));
      }
      return newPath;
    },
    [fs, activeFile?.path],
  );

  const moveEntry = useCallback(
    async (path: string, newParentPath: string) => {
      const newPath = await fs.move(path, newParentPath);
      if (activeFile?.path === path) {
        setActiveFile((current) => (current ? { ...current, path: newPath } : current));
      }
      return newPath;
    },
    [fs, activeFile?.path],
  );

  const deleteEntry = useCallback(
    async (path: string) => {
      await fs.delete(path);
      if (activeFile?.path === path) {
        pendingSaveRef.current = null;
        setActiveFile(null);
      }
    },
    [fs, activeFile?.path],
  );

  const value = useMemo<VaultContextValue>(
    () => ({
      fs,
      vaultRoot,
      activeFile,
      isLoadingVault,
      openVaultPicker,
      restoreLastVault,
      listDirectory,
      openFile,
      updateActiveFileContent,
      closeActiveFile,
      createFile,
      createDirectory,
      renameEntry,
      moveEntry,
      deleteEntry,
    }),
    [
      fs,
      vaultRoot,
      activeFile,
      isLoadingVault,
      openVaultPicker,
      restoreLastVault,
      listDirectory,
      openFile,
      updateActiveFileContent,
      closeActiveFile,
      createFile,
      createDirectory,
      renameEntry,
      moveEntry,
      deleteEntry,
    ],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return ctx;
}
