import { useVault } from "../vault/VaultContext";
import { basename, stripMarkdownExtension } from "../vault/pathUtils";
import { CloseIcon, PlusIcon } from "./icons";
import { MarkdownEditor } from "./MarkdownEditor";

export function EditorPane() {
  const { activeFile, updateActiveFileContent, closeActiveFile } = useVault();

  return (
    <div className="editor-column">
      <div className="tab-bar">
        {activeFile ? (
          <div className="tab tab--active">
            <span className="tab__label">{stripMarkdownExtension(basename(activeFile.path))}</span>
            <button
              type="button"
              className="tab__close"
              title="Close"
              onClick={() => void closeActiveFile()}
            >
              <CloseIcon />
            </button>
          </div>
        ) : null}
        <button type="button" className="tab-bar__add" title="New tab" disabled>
          <PlusIcon />
        </button>
      </div>
      {activeFile ? (
        <div className="editor-pane">
          <MarkdownEditor
            key={activeFile.path}
            filePath={activeFile.path}
            initialContent={activeFile.content}
            onContentChange={updateActiveFileContent}
          />
        </div>
      ) : (
        <div className="editor-pane editor-pane--empty">Select a file to start editing.</div>
      )}
    </div>
  );
}
