import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, List } from "lucide-react";
import { useEffect } from "react";
import { sanitizeHtml } from "../../utils/sanitizeHtml";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder,
  maxLength = 5000,
}: RichTextEditorProps) {
  const safeInitial = sanitizeHtml(value || "");
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: false,
      }),
    ],
    content: safeInitial,
    editorProps: {
      attributes: {
        class: "focus:outline-none min-h-[80px] px-3 py-2 text-sm text-gray-800",
      },
    },
    onUpdate: ({ editor }) => {
      const plain = editor.getText();
      if (plain.length > maxLength) {
        const truncated = sanitizeHtml(value || "");
        editor.commands.setContent(truncated, { emitUpdate: false });
        return;
      }
      const html = editor.getHTML();
      onChange(sanitizeHtml(html));
    },
  });

  useEffect(() => {
    if (!editor) return;
    const safeVal = sanitizeHtml(value || "");
    const currentHtml = editor.getHTML();
    const isBothEmpty = editor.isEmpty && (!safeVal || safeVal === "<p></p>");
    if (!isBothEmpty && safeVal !== currentHtml) {
      editor.commands.setContent(safeVal, { emitUpdate: false });
    }
  }, [value, editor]);

  if (!editor) {
    return null;
  }

  return (
    <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500">
      <div className="flex items-center gap-1 px-2 py-1.5 bg-gray-50 border-b border-gray-300">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors ${editor.isActive("bold") ? "bg-gray-200 text-blue-600" : "text-gray-600"}`}
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors ${editor.isActive("italic") ? "bg-gray-200 text-blue-600" : "text-gray-600"}`}
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-gray-300 mx-1" />
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-1.5 rounded hover:bg-gray-200 transition-colors ${editor.isActive("bulletList") ? "bg-gray-200 text-blue-600" : "text-gray-600"}`}
          title="Bullet List"
        >
          <List className="w-4 h-4" />
        </button>
      </div>

      <div className="relative">
        <EditorContent editor={editor} />
        {!value && placeholder && <div className="absolute top-2 left-3 text-gray-400 pointer-events-none text-sm">{placeholder}</div>}
      </div>
    </div>
  );
}
