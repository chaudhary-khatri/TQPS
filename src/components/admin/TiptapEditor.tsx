'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import React, { useEffect } from 'react';
import { 
  Bold, 
  Italic, 
  Strikethrough, 
  List, 
  ListOrdered, 
  Heading2 
} from 'lucide-react'; // Make sure you have lucide-react installed

interface TiptapEditorProps {
  content: string;
  onChange: (value: string) => void;
}

export default function TiptapEditor({ content, onChange }: TiptapEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: content,
    editorProps: {
      attributes: {
        // Tailwind prose classes for nice typography
        class: 'prose prose-sm sm:prose lg:prose-lg xl:prose-2xl focus:outline-none min-h-[300px] p-4 max-w-none font-sans',
      },
    },
    onUpdate({ editor }) {
      onChange(editor.getHTML());
    },
    // --- CRITICAL FIX: Prevents the SSR Hydration Error ---
    immediatelyRender: false, 
  });

  // Sync content updates if they change externally
  useEffect(() => {
    if (editor && content && editor.getHTML() !== content) {
       editor.commands.setContent(content);
    }
  }, [content, editor]);

  if (!editor) {
    return null;
  }

  // Helper to check active state for buttons
  const isActive = (type: string, opts?: any) => editor.isActive(type, opts);

  return (
    <div className="w-full border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
      {/* --- TOOLBAR --- */}
      <div className="bg-slate-50 border-b border-slate-200 p-2 flex gap-1 flex-wrap items-center">
        <ToolbarBtn 
          onClick={() => editor.chain().focus().toggleBold().run()} 
          active={isActive('bold')}
          icon={<Bold size={18} />}
          title="Bold"
        />
        <ToolbarBtn 
          onClick={() => editor.chain().focus().toggleItalic().run()} 
          active={isActive('italic')}
          icon={<Italic size={18} />}
          title="Italic"
        />
        <ToolbarBtn 
          onClick={() => editor.chain().focus().toggleStrike().run()} 
          active={isActive('strike')}
          icon={<Strikethrough size={18} />}
          title="Strike"
        />
        
        <div className="w-px h-6 bg-slate-300 mx-2" />
        
        <ToolbarBtn 
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} 
          active={isActive('heading', { level: 2 })}
          icon={<Heading2 size={18} />}
          title="Heading 2"
        />
        <ToolbarBtn 
          onClick={() => editor.chain().focus().toggleBulletList().run()} 
          active={isActive('bulletList')}
          icon={<List size={18} />}
          title="Bullet List"
        />
        <ToolbarBtn 
          onClick={() => editor.chain().focus().toggleOrderedList().run()} 
          active={isActive('orderedList')}
          icon={<ListOrdered size={18} />}
          title="Ordered List"
        />
      </div>
      
      {/* --- EDITOR CONTENT --- */}
      <EditorContent editor={editor} />
    </div>
  );
}

// Simple Button Component for the Toolbar
const ToolbarBtn = ({ onClick, active, icon, title }: any) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`p-2 rounded-lg transition-all duration-200 ${
      active 
        ? 'bg-indigo-100 text-indigo-700 shadow-inner' 
        : 'text-slate-600 hover:bg-white hover:shadow-sm hover:text-indigo-600'
    }`}
  >
    {icon}
  </button>
);