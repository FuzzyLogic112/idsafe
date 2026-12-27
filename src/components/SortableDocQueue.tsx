import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import type { DocItem, DocRole } from '../types';

interface SortableDocQueueProps {
  docs: DocItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onReorder: (nextDocs: DocItem[]) => void;
  onDelete: (id: string) => void;
  onToggleRole: (id: string) => void;
  onDropFiles: (files: File[]) => void;
}

const ROLE_LABELS: Record<DocRole, string> = {
  front: '正面',
  back: '反面',
  page: '内页',
};

function SortableCard({
  doc,
  index,
  active,
  onSelect,
  onDelete,
  onToggleRole,
}: {
  doc: DocItem;
  index: number;
  active: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onToggleRole: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: doc.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : 1,
    opacity: isDragging ? 0.88 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className="group relative flex w-[188px] shrink-0 cursor-pointer items-center gap-2 rounded-2xl border p-2 transition-all"
      data-active={active ? 'true' : 'false'}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl transition-colors"
        style={{
          border: active ? '1.5px solid var(--brand)' : '1px solid var(--glass-border)',
          background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
        }}
      />

      <button
        type="button"
        aria-label="拖拽调整顺序"
        {...attributes}
        {...listeners}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 flex h-8 w-4 shrink-0 cursor-grab items-center justify-center text-[var(--ink-3)] hover:text-[var(--ink-1)] active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      <img
        src={doc.originalUrl}
        alt={doc.name}
        className="relative z-10 h-10 w-14 shrink-0 rounded-lg border border-black/10 object-cover"
      />

      <div className="relative z-10 min-w-0 flex-1">
        <div className="whitespace-nowrap text-xs font-semibold text-[var(--ink-1)]">
          #{index + 1} {ROLE_LABELS[doc.role]}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleRole();
          }}
          className="mt-0.5 whitespace-nowrap rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--brand-ink)] transition-colors hover:bg-[var(--brand-soft-strong)]"
        >
          切换标注
        </button>
      </div>

      <button
        type="button"
        aria-label="移除该页"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--ink-3)] opacity-75 transition-all hover:bg-[var(--danger-bg)] hover:text-[var(--danger-ink)] group-hover:opacity-100"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  );
}

export function SortableDocQueue({
  docs,
  activeId,
  onSelect,
  onReorder,
  onDelete,
  onToggleRole,
  onDropFiles,
}: SortableDocQueueProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    onDrop: (accepted) => {
      if (accepted.length > 0) onDropFiles(accepted);
    },
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = docs.findIndex((d) => d.id === active.id);
    const newIndex = docs.findIndex((d) => d.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onReorder(arrayMove(docs, oldIndex, newIndex));
    }
  };

  return (
    <div className="ice-surface rounded-2xl p-2.5">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-[11.5px] font-semibold text-[var(--ink-2)]">
          证件队列（拖拽卡片可调换 A4 上下排布顺序）
        </span>
        <span className="text-[11px] tabular-nums text-[var(--ink-3)]">
          共 {docs.length} 页 · 支持拖拽或 Ctrl+V 粘贴
        </span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={docs.map((d) => d.id)}
            strategy={horizontalListSortingStrategy}
          >
            {docs.map((doc, idx) => (
              <SortableCard
                key={doc.id}
                doc={doc}
                index={idx}
                active={doc.id === activeId}
                onSelect={() => onSelect(doc.id)}
                onDelete={() => onDelete(doc.id)}
                onToggleRole={() => onToggleRole(doc.id)}
              />
            ))}
          </SortableContext>
        </DndContext>

        <div
          {...getRootProps()}
          className="flex h-[58px] min-w-[118px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-3 transition-all active:scale-[0.97]"
          style={{
            borderColor: isDragActive ? 'var(--brand)' : 'var(--glass-border-strong)',
            background: isDragActive ? 'var(--brand-soft)' : 'transparent',
          }}
        >
          <input {...getInputProps()} />
          <Plus className="h-4 w-4 text-[var(--brand)]" />
          <span className="mt-0.5 text-[11px] font-medium text-[var(--ink-2)]">
            {isDragActive ? '松手导入' : '添加更多页'}
          </span>
        </div>
      </div>
    </div>
  );
}
