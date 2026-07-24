import { useCallback, useEffect, useState } from "react";
import { useVault } from "../vault/VaultContext";
import type { VaultEntry } from "../vault/VaultFileSystem";
import { stripMarkdownExtension } from "../vault/pathUtils";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CollapseAllIcon,
  NewFileIcon,
  NewFolderIcon,
  SwitchVaultIcon,
} from "./icons";

interface TreeNodeState {
  entry: VaultEntry;
  isExpanded: boolean;
  children: VaultEntry[] | null;
}

function isMarkdownFile(entry: VaultEntry): boolean {
  return !entry.isDirectory && entry.name.endsWith(".md");
}

interface ContextMenuState {
  x: number;
  y: number;
  entry: VaultEntry;
}

interface CreatingState {
  parentPath: string;
  isDirectory: boolean;
}

export function FileTree({ vaultRoot }: { vaultRoot: string }) {
  const {
    listDirectory,
    openFile,
    openVaultPicker,
    createFile,
    createDirectory,
    renameEntry,
    moveEntry,
    deleteEntry,
    activeFile,
  } = useVault();
  const [rootEntries, setRootEntries] = useState<VaultEntry[]>([]);
  const [nodeState, setNodeState] = useState<Record<string, TreeNodeState>>({});
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [creatingState, setCreatingState] = useState<CreatingState | null>(null);
  const [createValue, setCreateValue] = useState("");

  const loadRoot = useCallback(async () => {
    const entries = await listDirectory(vaultRoot);
    setRootEntries(entries);
  }, [listDirectory, vaultRoot]);

  useEffect(() => {
    void loadRoot();
    setNodeState({});
  }, [loadRoot, vaultRoot]);

  const toggleExpand = useCallback(
    async (entry: VaultEntry) => {
      const existing = nodeState[entry.path];
      if (existing?.isExpanded) {
        setNodeState((prev) => ({
          ...prev,
          [entry.path]: { ...existing, isExpanded: false },
        }));
        return;
      }
      const children = existing?.children ?? (await listDirectory(entry.path));
      setNodeState((prev) => ({
        ...prev,
        [entry.path]: { entry, isExpanded: true, children },
      }));
    },
    [listDirectory, nodeState],
  );

  const refreshDirectory = useCallback(
    async (path: string) => {
      if (path === vaultRoot) {
        await loadRoot();
        return;
      }
      const existing = nodeState[path];
      if (!existing) return;
      const children = await listDirectory(path);
      setNodeState((prev) => ({ ...prev, [path]: { ...existing, children } }));
    },
    [listDirectory, loadRoot, nodeState, vaultRoot],
  );

  const parentOf = useCallback(
    (path: string) => {
      const idx = path.lastIndexOf("/");
      return idx <= 0 ? vaultRoot : path.slice(0, idx);
    },
    [vaultRoot],
  );

  const ensureExpanded = useCallback(
    async (parentPath: string) => {
      if (parentPath === vaultRoot) return;
      const existing = nodeState[parentPath];
      if (existing?.isExpanded) return;
      const children = existing?.children ?? (await listDirectory(parentPath));
      setNodeState((prev) => ({
        ...prev,
        [parentPath]: {
          entry: existing?.entry ?? { name: "", path: parentPath, isDirectory: true },
          isExpanded: true,
          children,
        },
      }));
    },
    [listDirectory, nodeState, vaultRoot],
  );

  const startCreateFile = useCallback(
    async (parentPath: string) => {
      await ensureExpanded(parentPath);
      setContextMenu(null);
      setCreateValue("");
      setCreatingState({ parentPath, isDirectory: false });
    },
    [ensureExpanded],
  );

  const startCreateDirectory = useCallback(
    async (parentPath: string) => {
      await ensureExpanded(parentPath);
      setContextMenu(null);
      setCreateValue("");
      setCreatingState({ parentPath, isDirectory: true });
    },
    [ensureExpanded],
  );

  const commitCreate = useCallback(async () => {
    const pending = creatingState;
    if (!pending) return;
    const name = createValue.trim();
    setCreatingState(null);
    if (!name) return;
    if (pending.isDirectory) {
      await createDirectory(pending.parentPath, name);
    } else {
      await createFile(pending.parentPath, name.endsWith(".md") ? name : `${name}.md`);
    }
    await refreshDirectory(pending.parentPath);
  }, [creatingState, createValue, createDirectory, createFile, refreshDirectory]);

  const handleDelete = useCallback(
    async (entry: VaultEntry) => {
      const confirmed = window.confirm(`Delete "${entry.name}"? This cannot be undone.`);
      if (!confirmed) return;
      await deleteEntry(entry.path);
      await refreshDirectory(parentOf(entry.path));
    },
    [deleteEntry, parentOf, refreshDirectory],
  );

  const startRename = useCallback((entry: VaultEntry) => {
    setRenamingPath(entry.path);
    setRenameValue(entry.name);
    setContextMenu(null);
  }, []);

  const commitRename = useCallback(
    async (entry: VaultEntry) => {
      const newName = renameValue.trim();
      setRenamingPath(null);
      if (!newName || newName === entry.name) return;
      await renameEntry(entry.path, newName);
      await refreshDirectory(parentOf(entry.path));
    },
    [parentOf, refreshDirectory, renameEntry, renameValue],
  );

  const handleDrop = useCallback(
    async (draggedPath: string, targetEntry: VaultEntry) => {
      if (!targetEntry.isDirectory || draggedPath === targetEntry.path) return;
      const oldParent = parentOf(draggedPath);
      await moveEntry(draggedPath, targetEntry.path);
      await refreshDirectory(oldParent);
      await refreshDirectory(targetEntry.path);
    },
    [moveEntry, parentOf, refreshDirectory],
  );

  const collapseAll = useCallback(() => {
    setNodeState({});
  }, []);

  const renderCreateRow = (depth: number) => (
    <div className="tree-row tree-row--creating" style={{ paddingLeft: depth * 16 + 8 }}>
      <span className="tree-row__chevron">
        {creatingState?.isDirectory ? <ChevronRightIcon /> : null}
      </span>
      <input
        autoFocus
        placeholder={creatingState?.isDirectory ? "Folder name" : "File name"}
        value={createValue}
        onChange={(e) => setCreateValue(e.target.value)}
        onBlur={() => void commitCreate()}
        onKeyDown={(e) => {
          if (e.key === "Enter") void commitCreate();
          if (e.key === "Escape") setCreatingState(null);
        }}
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );

  const renderEntry = (entry: VaultEntry, depth: number) => {
    const state = nodeState[entry.path];
    const isRenaming = renamingPath === entry.path;
    const isActive = activeFile?.path === entry.path;
    return (
      <div key={entry.path}>
        <div
          className={`tree-row${isActive ? " tree-row--active" : ""}${
            entry.isDirectory ? " tree-row--directory" : ""
          }`}
          style={{ paddingLeft: depth * 16 + 8 }}
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/vault-path", entry.path)}
          onDragOver={(e) => {
            if (entry.isDirectory) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            const draggedPath = e.dataTransfer.getData("text/vault-path");
            if (draggedPath) void handleDrop(draggedPath, entry);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, entry });
          }}
          onClick={() => {
            if (entry.isDirectory) {
              void toggleExpand(entry);
            } else if (isMarkdownFile(entry)) {
              void openFile(entry.path);
            }
          }}
        >
          <span className="tree-row__chevron">
            {entry.isDirectory ? (
              state?.isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />
            ) : null}
          </span>
          {isRenaming ? (
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => void commitRename(entry)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void commitRename(entry);
                if (e.key === "Escape") setRenamingPath(null);
              }}
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className="tree-row__label">
              {entry.isDirectory ? entry.name : stripMarkdownExtension(entry.name)}
            </span>
          )}
        </div>
        {entry.isDirectory && state?.isExpanded && state.children
          ? state.children.map((child) => renderEntry(child, depth + 1))
          : null}
        {entry.isDirectory && creatingState?.parentPath === entry.path
          ? renderCreateRow(depth + 1)
          : null}
      </div>
    );
  };

  return (
    <div className="file-tree-panel">
      <div className="file-tree-toolbar">
        <button
          type="button"
          title="New file"
          onClick={() => void startCreateFile(vaultRoot)}
        >
          <NewFileIcon />
        </button>
        <button
          type="button"
          title="New folder"
          onClick={() => void startCreateDirectory(vaultRoot)}
        >
          <NewFolderIcon />
        </button>
        <button type="button" title="Collapse all" onClick={collapseAll}>
          <CollapseAllIcon />
        </button>
        <button type="button" title="Switch vault" onClick={() => void openVaultPicker()}>
          <SwitchVaultIcon />
        </button>
      </div>
      <div
        className="file-tree"
        onClick={() => setContextMenu(null)}
        onContextMenu={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            setContextMenu({
              x: e.clientX,
              y: e.clientY,
              entry: { name: "", path: vaultRoot, isDirectory: true },
            });
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          const draggedPath = e.dataTransfer.getData("text/vault-path");
          if (draggedPath) void handleDrop(draggedPath, { name: "", path: vaultRoot, isDirectory: true });
        }}
      >
        {rootEntries.map((entry) => renderEntry(entry, 0))}
        {creatingState?.parentPath === vaultRoot ? renderCreateRow(0) : null}
        {contextMenu ? (
          <ul
            className="context-menu"
            style={{ position: "fixed", top: contextMenu.y, left: contextMenu.x }}
          >
            {contextMenu.entry.isDirectory ? (
              <>
                <li onClick={() => void startCreateFile(contextMenu.entry.path)}>New file</li>
                <li onClick={() => void startCreateDirectory(contextMenu.entry.path)}>New folder</li>
              </>
            ) : null}
            {contextMenu.entry.path !== vaultRoot ? (
              <>
                <li onClick={() => startRename(contextMenu.entry)}>Rename</li>
                <li onClick={() => void handleDelete(contextMenu.entry)}>Delete</li>
              </>
            ) : null}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
