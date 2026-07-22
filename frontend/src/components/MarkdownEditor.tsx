import { Crepe } from "@milkdown/crepe";
import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/nord.css";
import { useEffect, useRef } from "react";

interface MarkdownEditorProps {
  /** Remounts the editor when the active file changes (see key usage in EditorPane). */
  filePath: string;
  initialContent: string;
  onContentChange: (content: string) => void;
}

export function MarkdownEditor({ initialContent, onContentChange }: MarkdownEditorProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const onContentChangeRef = useRef(onContentChange);
  onContentChangeRef.current = onContentChange;

  useEffect(() => {
    if (!rootRef.current) return;

    const crepe = new Crepe({
      root: rootRef.current,
      defaultValue: initialContent,
    });
    crepe.on((listener) => {
      listener.markdownUpdated((_ctx, markdown, prevMarkdown) => {
        if (markdown !== prevMarkdown) {
          onContentChangeRef.current(markdown);
        }
      });
    });

    let destroyed = false;
    void crepe.create().then(() => {
      if (destroyed) {
        void crepe.destroy();
      }
    });

    return () => {
      destroyed = true;
      void crepe.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- editor is intentionally re-created only when filePath (via key) changes
  }, []);

  return <div ref={rootRef} className="markdown-editor" />;
}
