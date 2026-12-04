import { useEffect, useRef, useState } from 'react';
import { Extension } from '@tiptap/core';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
} from 'lucide-react';
import {
  type GuideTextAlign,
  countPlainWords,
  extractSafeTextAlign,
} from '../../lib/guideSeoCore.js';
import { sanitizeGuideHtml } from '../../utils/sanitizeHtml';

const VALID_ALIGNS = new Set<string>(['left', 'center', 'right', 'justify']);

const GuideTextAlignExtension = Extension.create({
  name: 'guideTextAlign',
  addGlobalAttributes() {
    return [
      {
        types: ['heading', 'paragraph', 'blockquote'],
        attributes: {
          textAlign: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              extractSafeTextAlign(element.getAttribute('style')),
            renderHTML: (attributes: Record<string, unknown>) => {
              const raw =
                typeof attributes.textAlign === 'string'
                  ? attributes.textAlign.toLowerCase()
                  : '';
              if (!VALID_ALIGNS.has(raw)) {
                return {};
              }
              return { style: `text-align: ${raw}` };
            },
          },
        },
      },
    ];
  },
});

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
  const [isFullscreen, setIsFullscreen] = useState(false);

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
      GuideTextAlignExtension,
    ],
    content: sanitizeGuideHtml(value || ''),
    editorProps: {
      attributes: {
        class:
          'guide-tiptap-content focus:outline-none px-5 py-4 text-[15px] leading-relaxed text-[#1B2559] [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#1B2559] [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#1B2559] [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h4]:text-base [&_h4]:font-semibold [&_h4]:mt-3 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-[#422AFB]/50 [&_blockquote]:bg-[#F4F7FE] [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:rounded-r-lg [&_blockquote]:my-3 [&_blockquote]:italic [&_a]:text-[#422AFB] [&_a]:underline [&_code]:bg-[#F4F7FE] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[13px] [&_hr]:my-4 [&_hr]:border-[#E9EDF7]',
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

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !showLinkInput) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, showLinkInput]);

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

  const applyTextAlign = (targetAlign: GuideTextAlign) => {
    const isAlreadyActive = editor.isActive({ textAlign: targetAlign });
    const nextAlign = isAlreadyActive ? null : targetAlign;
    editor
      .chain()
      .focus()
      .command(({ tr, state }) => {
        const { from, to } = state.selection;
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (
            node.type.name === 'paragraph' ||
            node.type.name === 'heading' ||
            node.type.name === 'blockquote'
          ) {
            tr.setNodeMarkup(pos, undefined, {
              ...node.attrs,
              textAlign: nextAlign,
            });
          }
        });
        return true;
      })
      .run();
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

  const toolbarNode = (
    <div className="flex flex-wrap items-center gap-1 px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] shrink-0">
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
        onClick={() => applyTextAlign('left')}
        className={toolbarBtnClass(editor.isActive({ textAlign: 'left' }))}
        title="Rata Kiri"
      >
        <AlignLeft className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => applyTextAlign('center')}
        className={toolbarBtnClass(editor.isActive({ textAlign: 'center' }))}
        title="Rata Tengah"
      >
        <AlignCenter className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => applyTextAlign('right')}
        className={toolbarBtnClass(editor.isActive({ textAlign: 'right' }))}
        title="Rata Kanan"
      >
        <AlignRight className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => applyTextAlign('justify')}
        className={toolbarBtnClass(editor.isActive({ textAlign: 'justify' }))}
        title="Rata Kanan-Kiri (Justify)"
      >
        <AlignJustify className="w-4 h-4" />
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
        <div className="w-px h-4 bg-[#E2E8F0] mx-1" />
        <button
          type="button"
          onClick={() => setIsFullscreen((prev) => !prev)}
          className={toolbarBtnClass(isFullscreen)}
          title={isFullscreen ? 'Keluar Layar Penuh (Esc)' : 'Mode Layar Penuh'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  const linkPopoverNode = showLinkInput ? (
    <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#F4F7FE] border-b border-[#E2E8F0] shrink-0">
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
  ) : null;

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-[#F4F7FE] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-white border-b border-[#E9EDF7] text-[#1B2559] shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-xs sm:text-sm font-extrabold tracking-wide text-[#1B2559]">
              Studio Redaksi · Mode Layar Penuh
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#F4F7FE] text-[#422AFB] tabular-nums">
              {wordCount} kata
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#422AFB] hover:bg-[#3311DB] text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Perkecil (Esc)</span>
          </button>
        </div>

        {toolbarNode}
        {linkPopoverNode}

        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
          <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-[#E2E8F0] shadow-sm min-h-[72vh] relative">
            <EditorContent editor={editor} className="[&_.ProseMirror]:min-h-[72vh] [&_.ProseMirror]:px-6 [&_.ProseMirror]:sm:px-10 [&_.ProseMirror]:py-6" />
            {editor.isEmpty && (
              <div className="absolute top-6 left-6 sm:left-10 text-sm text-[#A3AED0] pointer-events-none max-w-xl">
                {placeholder}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#422AFB]/20 focus-within:border-[#422AFB]">
        {toolbarNode}
        {linkPopoverNode}

        {/* Area Editor */}
        <div className="relative bg-white">
          <EditorContent
            editor={editor}
            className="[&_.ProseMirror]:min-h-[360px] [&_.ProseMirror]:max-h-[580px] [&_.ProseMirror]:overflow-y-auto"
          />
          {editor.isEmpty && (
            <div className="absolute top-4 left-5 text-sm text-[#A3AED0] pointer-events-none max-w-xl">
              {placeholder}
            </div>
          )}
        </div>

        {/* Status Bar Jumlah Kata */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] font-semibold text-[#707EAE]">
          <span>Format HTML tersanitasi otomatis · Mendukung Justify &amp; Daftar Isi H2/H3</span>
          <span className="tabular-nums font-bold text-[#1B2559]">{wordCount} kata</span>
        </div>
      </div>

      {/* Info Box Daftar Isi Otomatis */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#F4F7FE] border border-[#E9EDF7] text-xs text-[#2B3674]">
        <Info className="w-4 h-4 text-[#422AFB] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-bold text-[#1B2559]">Daftar Isi Panduan Otomatis:</strong> Sorot judul subbab lalu pilih{' '}
          <strong>Heading 2</strong> atau <strong>Heading 3</strong>. Sistem secara otomatis mengekstrak struktur tersebut ke widget Daftar Isi interaktif di halaman baca publik.
        </p>
      </div>
    </div>
  );
}
