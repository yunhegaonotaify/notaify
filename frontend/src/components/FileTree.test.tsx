import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VaultEntry } from "../vault/VaultFileSystem";
import { FileTree } from "./FileTree";

const listDirectory = vi.fn();
const openFile = vi.fn();
const openVaultPicker = vi.fn();
const createFile = vi.fn();
const createDirectory = vi.fn();
const renameEntry = vi.fn();
const moveEntry = vi.fn();
const deleteEntry = vi.fn();

vi.mock("../vault/VaultContext", () => ({
  useVault: () => ({
    listDirectory,
    openFile,
    openVaultPicker,
    createFile,
    createDirectory,
    renameEntry,
    moveEntry,
    deleteEntry,
    activeFile: null,
  }),
}));

const rootEntries: VaultEntry[] = [
  { name: "notes", path: "/vault/notes", isDirectory: true },
  { name: "readme.md", path: "/vault/readme.md", isDirectory: false },
];

describe("FileTree", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listDirectory.mockResolvedValue(rootEntries);
  });

  it("renders root entries with markdown extensions hidden", async () => {
    render(<FileTree vaultRoot="/vault" />);

    expect(await screen.findByText("notes")).toBeInTheDocument();
    expect(screen.getByText("readme")).toBeInTheDocument();
    expect(screen.queryByText("readme.md")).not.toBeInTheDocument();
  });

  it("opens a file when clicked", async () => {
    const user = userEvent.setup();
    render(<FileTree vaultRoot="/vault" />);

    await screen.findByText("readme");
    await user.click(screen.getByText("readme"));

    expect(openFile).toHaveBeenCalledWith("/vault/readme.md");
  });

  it("does not open a non-markdown file when clicked", async () => {
    const user = userEvent.setup();
    listDirectory.mockResolvedValue([
      { name: "image.png", path: "/vault/image.png", isDirectory: false },
    ]);
    render(<FileTree vaultRoot="/vault" />);

    await screen.findByText("image.png");
    await user.click(screen.getByText("image.png"));

    expect(openFile).not.toHaveBeenCalled();
  });

  it("lazily loads a directory's children on expand", async () => {
    const user = userEvent.setup();
    listDirectory.mockImplementation((path: string) =>
      path === "/vault"
        ? Promise.resolve(rootEntries)
        : Promise.resolve([{ name: "child.md", path: "/vault/notes/child.md", isDirectory: false }]),
    );
    render(<FileTree vaultRoot="/vault" />);

    await screen.findByText("notes");
    expect(listDirectory).toHaveBeenCalledTimes(1);

    await user.click(screen.getByText("notes"));

    await screen.findByText("child");
    expect(listDirectory).toHaveBeenCalledWith("/vault/notes");
  });

  it("creates a new file via the folder context menu", async () => {
    const user = userEvent.setup();
    listDirectory.mockImplementation((path: string) =>
      path === "/vault" ? Promise.resolve(rootEntries) : Promise.resolve([]),
    );
    createFile.mockResolvedValue("/vault/notes/new-note.md");
    render(<FileTree vaultRoot="/vault" />);

    await screen.findByText("notes");
    await user.pointer({ keys: "[MouseRight]", target: screen.getByText("notes") });
    await user.click(await screen.findByText("New file"));

    const input = await screen.findByPlaceholderText("File name");
    await user.type(input, "new-note.md");
    await user.keyboard("{Enter}");

    expect(createFile).toHaveBeenCalledWith("/vault/notes", "new-note.md");
  });

  it("creates a new file via the toolbar button", async () => {
    const user = userEvent.setup();
    createFile.mockResolvedValue("/vault/new-note.md");
    render(<FileTree vaultRoot="/vault" />);

    await screen.findByText("notes");
    await user.click(screen.getByTitle("New file"));

    const input = await screen.findByPlaceholderText("File name");
    await user.type(input, "new-note");
    await user.keyboard("{Enter}");

    expect(createFile).toHaveBeenCalledWith("/vault", "new-note.md");
  });

  it("deletes an entry after confirmation", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<FileTree vaultRoot="/vault" />);

    await screen.findByText("readme");
    await user.pointer({ keys: "[MouseRight]", target: screen.getByText("readme") });
    await user.click(await screen.findByText("Delete"));

    await waitFor(() => expect(deleteEntry).toHaveBeenCalledWith("/vault/readme.md"));
  });

  it("moves an entry via drag-and-drop onto a directory", async () => {
    moveEntry.mockResolvedValue("/vault/notes/readme.md");
    render(<FileTree vaultRoot="/vault" />);

    const source = await screen.findByText("readme");
    const target = screen.getByText("notes");

    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(format: string, value: string) {
        this.data[format] = value;
      },
      getData(format: string) {
        return this.data[format] ?? "";
      },
    };

    function fireDragEvent(element: Element, type: string) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
      element.dispatchEvent(event);
    }

    fireDragEvent(source.closest(".tree-row")!, "dragstart");
    fireDragEvent(target.closest(".tree-row")!, "drop");

    await waitFor(() => expect(moveEntry).toHaveBeenCalledWith("/vault/readme.md", "/vault/notes"));
  });

  it("opens the vault picker from the toolbar switch-vault button", async () => {
    const user = userEvent.setup();
    render(<FileTree vaultRoot="/vault" />);

    await screen.findByText("notes");
    await user.click(screen.getByTitle("Switch vault"));

    expect(openVaultPicker).toHaveBeenCalled();
  });
});
