import { useCallback, useEffect, useState } from "react";
import { useVault } from "../vault/VaultContext";
import type { VaultEntry } from "../vault/VaultFileSystem";

interface TreeNodeState {
  entry: VaultEntry;
  isExpanded: boolean;
  children: VaultEntry[] | null;
}

function isMarkdownFile(entry: VaultEntry): boolean {
  return !entry.isDirectory && entry.name.endsWith(".md");
}

function stripMarkdownExtension(name: string): string {
  return name.endsWith(".md") ? name.slice(0, -3) : name;
}

interface ContextMenuState {
  x: number;
  y: number;
  entry: VaultEntry;
}

export function FileTree({ vaultRoot }: { vaultRoot: string }) {
  const { listDirectory, openFile, createFile, createDirectory, renameEntry, moveEntry, deleteEntry, activeFile } =
    useVault();
  const [rootEntries, setRootEntries] = useState<VaultEntry[]>([]);
  const [nodeState, setNodeState] = useState<Record<string, TreeNodeState>>({});
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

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

  const handleCreateFile = useCallback(
    async (parentPath: string) => {
      const name = window.prompt("New file name (e.g. notes.md)");
      if (!name) return;
      await createFile(parentPath, name);
      await refreshDirectory(parentPath);
    },
    [createFile, refreshDirectory],
  );

  const handleCreateDirectory = useCallback(
    async (parentPath: string) => {
      const name = window.prompt("New folder name");
      if (!name) return;
      await createDirectory(parentPath, name);
      await refreshDirectory(parentPath);
    },
    [createDirectory, refreshDirectory],
  );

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

  const renderEntry = (entry: VaultEntry, depth: number) => {
    const state = nodeState[entry.path];
    const isRenaming = renamingPath === entry.path;
    const isActive = activeFile?.path === entry.path;
    return (
      <div key={entry.path}>
        <div
          className={`tree-row${isActive ? " tree-row--active" : ""}`}
          style={{ paddingLeft: depth * 16 }}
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
          <span className="tree-row__icon">
            {entry.isDirectory ? (state?.isExpanded ? "▾" : "▸") : "📄"}
          </span>{" "}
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
            <span>{entry.isDirectory ? entry.name : stripMarkdownExtension(entry.name)}</span>
          )}
        </div>
        {entry.isDirectory && state?.isExpanded && state.children
          ? state.children.map((child) => renderEntry(child, depth + 1))
          : null}
      </div>
    );
  };

  return (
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
      {contextMenu ? (
        <ul
          className="context-menu"
          style={{ position: "fixed", top: contextMenu.y, left: contextMenu.x }}
        >
          {contextMenu.entry.isDirectory ? (
            <>
              <li onClick={() => void handleCreateFile(contextMenu.entry.path)}>New file</li>
              <li onClick={() => void handleCreateDirectory(contextMenu.entry.path)}>New folder</li>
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
  );
}
