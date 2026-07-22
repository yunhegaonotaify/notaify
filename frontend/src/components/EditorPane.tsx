import { useVault } from "../vault/VaultContext";
import { MarkdownEditor } from "./MarkdownEditor";

export function EditorPane() {
  const { activeFile, updateActiveFileContent } = useVault();

  if (!activeFile) {
    return <div className="editor-pane editor-pane--empty">Select a file to start editing.</div>;
  }

  return (
    <div className="editor-pane">
      <MarkdownEditor
        key={activeFile.path}
        filePath={activeFile.path}
        initialContent={activeFile.content}
        onContentChange={updateActiveFileContent}
      />
    </div>
  );
}
