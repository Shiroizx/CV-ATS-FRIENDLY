import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Code,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
} from 'lucide-react';
import { countPlainWords } from '../../lib/guideSeoCore.js';
import { sanitizeGuideHtml } from '../../utils/sanitizeHtml';

interface GuideRichTextEditorProps {
  value: string;
  onChange: (nextHtml: string) => void;
  placeholder?: string;
}

export default function GuideRichTextEditor({
  value,
  onChange,
  placeholder = 'Mulai tulis isi panduan lengkap di sini. Gunakan Heading 2 dan Heading 3 untuk membentuk Daftar Isi otomatis...',
}: GuideRichTextEditorProps) {
  const lastEmittedRef = useRef<string>(value || '');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrlDraft, setLinkUrlDraft] = useState('');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
          HTMLAttributes: {
            rel: 'noopener noreferrer',
          },
        },
      }),
    ],
    content: sanitizeGuideHtml(value || ''),
    editorProps: {
      attributes: {
        class:
          'guide-tiptap-content focus:outline-none min-h-[340px] max-h-[560px] overflow-y-auto px-5 py-4 text-[15px] leading-relaxed text-[#1B2559] [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#1B2559] [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#1B2559] [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h4]:text-base [&_h4]:font-semibold [&_h4]:mt-3 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-[#422AFB]/50 [&_blockquote]:bg-[#F4F7FE] [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:rounded-r-lg [&_blockquote]:my-3 [&_blockquote]:italic [&_a]:text-[#422AFB] [&_a]:underline [&_code]:bg-[#F4F7FE] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[13px] [&_hr]:my-4 [&_hr]:border-[#E9EDF7]',
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      const clean = sanitizeGuideHtml(activeEditor.getHTML());
      lastEmittedRef.current = clean;
      onChange(clean);
    },
  });

  useEffect(() => {
    if (!editor) return;
    const incoming = sanitizeGuideHtml(value || '');
    if (incoming === lastEmittedRef.current) return;
    lastEmittedRef.current = incoming;
    editor.commands.setContent(incoming || '<p></p>', { emitUpdate: false });
  }, [value, editor]);

  if (!editor) {
    return null;
  }

  const currentHeadingValue = editor.isActive('heading', { level: 2 })
    ? 'h2'
    : editor.isActive('heading', { level: 3 })
      ? 'h3'
      : editor.isActive('heading', { level: 4 })
        ? 'h4'
        : 'p';

  const handleHeadingChange = (val: string) => {
    const chain = editor.chain().focus();
    if (val === 'h2') chain.toggleHeading({ level: 2 }).run();
    else if (val === 'h3') chain.toggleHeading({ level: 3 }).run();
    else if (val === 'h4') chain.toggleHeading({ level: 4 }).run();
    else chain.setParagraph().run();
  };

  const openLinkPopover = () => {
    const prevHref = (editor.getAttributes('link').href as string | undefined) || '';
    setLinkUrlDraft(prevHref);
    setShowLinkInput(true);
  };

  const applyLink = () => {
    const trimmed = linkUrlDraft.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      setShowLinkInput(false);
      return;
    }
    const safeHref = /^(?:https?:\/\/|mailto:|#|\/(?![/\\]))/i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({
        href: safeHref,
        target: safeHref.startsWith('/') ? undefined : '_blank',
        rel: safeHref.startsWith('/') ? undefined : 'noopener noreferrer',
      })
      .run();
    setShowLinkInput(false);
  };

  const wordCount = countPlainWords(value);
  const toolbarBtnClass = (active: boolean) =>
    `p-1.5 rounded-lg transition-colors cursor-pointer ${
      active
        ? 'bg-[#422AFB]/12 text-[#422AFB] font-semibold'
        : 'text-[#707EAE] hover:bg-[#E9EDF7]/70 hover:text-[#1B2559]'
    }`;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#422AFB]/20 focus-within:border-[#422AFB]">
        {/* Toolbar Studio Redaksi */}
        <div className="flex flex-wrap items-center gap-1 px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <select
            value={currentHeadingValue}
            onChange={(e) => handleHeadingChange(e.target.value)}
            aria-label="Pilih gaya blok"
            className="px-2.5 py-1.5 text-xs font-semibold text-[#1B2559] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#422AFB] cursor-pointer mr-1"
          >
            <option value="p">Paragraf</option>
            <option value="h2">Heading 2 (Subbab)</option>
            <option value="h3">Heading 3 (Sub-poin)</option>
            <option value="h4">Heading 4 (Kecil)</option>
          </select>

          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={toolbarBtnClass(editor.isActive('bold'))}
            title="Tebal (Ctrl+B)"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={toolbarBtnClass(editor.isActive('italic'))}
            title="Miring (Ctrl+I)"
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={toolbarBtnClass(editor.isActive('underline'))}
            title="Garis Bawah"
          >
            <Underline className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={toolbarBtnClass(editor.isActive('strike'))}
            title="Coret"
          >
            <Strikethrough className="w-4 h-4" />
          </button>

          <div className="w-px h-4 bg-[#E2E8F0] mx-1" />

          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={toolbarBtnClass(editor.isActive('bulletList'))}
            title="Daftar Poin"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={toolbarBtnClass(editor.isActive('orderedList'))}
            title="Daftar Bernomor"
          >
            <ListOrdered className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={toolbarBtnClass(editor.isActive('blockquote'))}
            title="Kutipan / Tips"
          >
            <Quote className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleCode().run()}
            className={toolbarBtnClass(editor.isActive('code'))}
            title="Kode Inline"
          >
            <Code className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            className={toolbarBtnClass(false)}
            title="Garis Pemisah"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="w-px h-4 bg-[#E2E8F0] mx-1" />

          <button
            type="button"
            onClick={openLinkPopover}
            className={toolbarBtnClass(editor.isActive('link'))}
            title="Sisipkan / Edit Tautan"
          >
            <Link2 className="w-4 h-4" />
          </button>
          {editor.isActive('link') && (
            <button
              type="button"
              onClick={() => editor.chain().focus().unsetLink().run()}
              className={toolbarBtnClass(false)}
              title="Hapus Tautan"
            >
              <Unlink className="w-4 h-4" />
            </button>
          )}

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
              className="p-1.5 rounded-lg text-[#707EAE] hover:bg-[#E9EDF7]/70 disabled:opacity-35 cursor-pointer"
              title="Urungkan (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
              className="p-1.5 rounded-lg text-[#707EAE] hover:bg-[#E9EDF7]/70 disabled:opacity-35 cursor-pointer"
              title="Ulangi (Ctrl+Y)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline URL Input Bar */}
        {showLinkInput && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#F4F7FE] border-b border-[#E2E8F0]">
            <input
              type="url"
              value={linkUrlDraft}
              onChange={(e) => setLinkUrlDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyLink();
                } else if (e.key === 'Escape') {
                  setShowLinkInput(false);
                }
              }}
              placeholder="Contoh: /builder atau https://www.freebuildcv.tech/panduan/..."
              className="flex-1 min-w-[200px] px-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              autoFocus
            />
            <button
              type="button"
              onClick={applyLink}
              className="px-3 py-1.5 rounded-lg bg-[#422AFB] text-white text-xs font-bold hover:bg-[#3311DB] cursor-pointer"
            >
              Terapkan Tautan
            </button>
            <button
              type="button"
              onClick={() => setShowLinkInput(false)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#707EAE] hover:text-[#1B2559] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Area Editor */}
        <div className="relative bg-white">
          <EditorContent editor={editor} />
          {editor.isEmpty && (
            <div className="absolute top-4 left-5 text-sm text-[#A3AED0] pointer-events-none max-w-xl">
              {placeholder}
            </div>
          )}
        </div>

        {/* Status Bar Jumlah Kata */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] font-semibold text-[#707EAE]">
          <span>Format HTML tersanitasi otomatis · H2 &amp; H3 membentuk Daftar Isi</span>
          <span className="tabular-nums font-bold text-[#1B2559]">{wordCount} kata</span>
        </div>
      </div>

      {/* Info Box Daftar Isi Otomatis */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
        <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-bold">Daftar Isi Panduan Otomatis:</strong> Sorot judul subbab lalu pilih{' '}
          <strong>Heading 2</strong> atau <strong>Heading 3</strong>. Sistem secara otomatis mengekstrak struktur tersebut ke widget Daftar Isi interaktif di halaman baca publik.
        </p>
      </div>
    </div>
  );
}
