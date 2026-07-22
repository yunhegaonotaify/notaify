import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockVaultFileSystem } from "../test/MockVaultFileSystem";
import { VaultProvider, useVault } from "./VaultContext";

vi.mock("./vaultPreferences", () => ({
  getLastVaultPath: vi.fn().mockResolvedValue(null),
  setLastVaultPath: vi.fn().mockResolvedValue(undefined),
}));

import { getLastVaultPath, setLastVaultPath } from "./vaultPreferences";

function Harness() {
  const vault = useVault();
  return (
    <div>
      <div data-testid="vault-root">{vault.vaultRoot ?? "none"}</div>
      <div data-testid="active-file-path">{vault.activeFile?.path ?? "none"}</div>
      <div data-testid="active-file-dirty">{String(vault.activeFile?.isDirty ?? false)}</div>
      <button onClick={() => void vault.openVaultPicker()}>open</button>
      <button onClick={() => void vault.restoreLastVault()}>restore</button>
      <button onClick={() => void vault.openFile("/vault/note.md")}>open-file</button>
      <button onClick={() => vault.updateActiveFileContent("new content")}>edit</button>
      <button onClick={() => void vault.closeActiveFile()}>close-file</button>
    </div>
  );
}

describe("VaultContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  it("opens a vault via the picker and persists the chosen path", async () => {
    const fs = createMockVaultFileSystem();
    fs.pickVaultFolder = vi.fn().mockResolvedValue("/vault");
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("open").click();
    });

    expect(fs.setVaultRoot).toHaveBeenCalledWith("/vault");
    expect(setLastVaultPath).toHaveBeenCalledWith("/vault");
    expect(screen.getByTestId("vault-root")).toHaveTextContent("/vault");
  });

  it("does not change vault state when the picker is cancelled", async () => {
    const fs = createMockVaultFileSystem();
    fs.pickVaultFolder = vi.fn().mockResolvedValue(null);
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("open").click();
    });

    expect(fs.setVaultRoot).not.toHaveBeenCalled();
    expect(screen.getByTestId("vault-root")).toHaveTextContent("none");
  });

  it("restores the last-opened vault on restoreLastVault", async () => {
    vi.mocked(getLastVaultPath).mockResolvedValue("/previous-vault");
    const fs = createMockVaultFileSystem();
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("restore").click();
    });

    expect(fs.setVaultRoot).toHaveBeenCalledWith("/previous-vault");
    expect(screen.getByTestId("vault-root")).toHaveTextContent("/previous-vault");
  });

  it("falls back to the picker when the persisted vault path no longer exists", async () => {
    vi.mocked(getLastVaultPath).mockResolvedValue("/stale-vault");
    const fs = createMockVaultFileSystem();
    fs.listDirectory = vi.fn().mockImplementation((path: string) => {
      if (path === "/stale-vault") return Promise.reject(new Error("path not found"));
      return Promise.resolve([]);
    });
    fs.pickVaultFolder = vi.fn().mockResolvedValue("/replacement-vault");
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("restore").click();
    });

    expect(fs.pickVaultFolder).toHaveBeenCalled();
    expect(screen.getByTestId("vault-root")).toHaveTextContent("/replacement-vault");
  });

  it("restoreLastVault is a no-op when there is no persisted vault", async () => {
    vi.mocked(getLastVaultPath).mockResolvedValue(null);
    const fs = createMockVaultFileSystem();
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("restore").click();
    });

    expect(fs.setVaultRoot).not.toHaveBeenCalled();
  });

  it("opens a file and loads its content", async () => {
    const fs = createMockVaultFileSystem();
    fs.readFile = vi.fn().mockResolvedValue("# Hello");
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("open-file").click();
    });

    expect(fs.readFile).toHaveBeenCalledWith("/vault/note.md");
    expect(screen.getByTestId("active-file-path")).toHaveTextContent("/vault/note.md");
  });

  it("marks the active file dirty immediately on edit, then autosaves after the debounce window", async () => {
    const fs = createMockVaultFileSystem();
    fs.readFile = vi.fn().mockResolvedValue("# Hello");
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("open-file").click();
    });

    act(() => {
      screen.getByText("edit").click();
    });

    expect(screen.getByTestId("active-file-dirty")).toHaveTextContent("true");
    expect(fs.writeFile).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(fs.writeFile).toHaveBeenCalledWith("/vault/note.md", "new content");
    expect(screen.getByTestId("active-file-dirty")).toHaveTextContent("false");
  });

  it("flushes a pending autosave immediately when the active file is closed", async () => {
    const fs = createMockVaultFileSystem();
    fs.readFile = vi.fn().mockResolvedValue("# Hello");
    render(
      <VaultProvider fs={fs}>
        <Harness />
      </VaultProvider>,
    );

    await act(async () => {
      screen.getByText("open-file").click();
    });
    act(() => {
      screen.getByText("edit").click();
    });

    await act(async () => {
      screen.getByText("close-file").click();
    });

    expect(fs.writeFile).toHaveBeenCalledWith("/vault/note.md", "new content");
    expect(screen.getByTestId("active-file-path")).toHaveTextContent("none");
  });
});
