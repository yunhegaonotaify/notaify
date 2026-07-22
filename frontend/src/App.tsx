import { useEffect, useRef, useState } from "react";
import "./App.css";
import { EditorPane } from "./components/EditorPane";
import { FileTree } from "./components/FileTree";
import { TauriVaultFileSystem } from "./vault/TauriVaultFileSystem";
import { VaultProvider, useVault } from "./vault/VaultContext";

function VaultWorkspace() {
  const { vaultRoot, isLoadingVault, openVaultPicker, restoreLastVault, closeActiveFile } = useVault();
  const hasAttemptedRestore = useRef(false);

  useEffect(() => {
    if (hasAttemptedRestore.current) return;
    hasAttemptedRestore.current = true;
    void restoreLastVault();
  }, [restoreLastVault]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void (async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      unlisten = await getCurrentWindow().onCloseRequested(async () => {
        await closeActiveFile();
      });
    })();
    return () => unlisten?.();
  }, [closeActiveFile]);

  if (isLoadingVault) {
    return (
      <main className="vault-app">
        <p>Loading vault…</p>
      </main>
    );
  }

  if (!vaultRoot) {
    return (
      <main className="vault-app vault-app--empty">
        <h1>notaify</h1>
        <p>Open a folder to start managing your markdown vault.</p>
        <button onClick={() => void openVaultPicker()}>Open Vault…</button>
      </main>
    );
  }

  return (
    <main className="vault-app">
      <aside className="vault-sidebar">
        <div className="vault-sidebar__header">
          <span title={vaultRoot}>{vaultRoot.split("/").pop()}</span>
          <button onClick={() => void openVaultPicker()}>Switch…</button>
        </div>
        <FileTree vaultRoot={vaultRoot} />
      </aside>
      <EditorPane />
    </main>
  );
}

function App() {
  const [fs] = useState(() => new TauriVaultFileSystem());
  return (
    <VaultProvider fs={fs}>
      <VaultWorkspace />
    </VaultProvider>
  );
}

export default App;
