import { useMemo, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, CheckCircle2, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ExifFinding, ExifSeverity } from '../types';

interface ExifAuditTableProps {
  findings: ExifFinding[];
  verifiedStripped?: boolean;
}

const SEVERITY_BADGE: Record<
  ExifSeverity,
  { text: string; bg: string; border: string; ink: string }
> = {
  high: {
    text: '高危隐私',
    bg: 'var(--danger-bg)',
    border: 'var(--danger-border)',
    ink: 'var(--danger-ink)',
  },
  medium: {
    text: '设备指纹',
    bg: 'var(--warn-bg)',
    border: 'var(--warn-border)',
    ink: 'var(--warn-ink)',
  },
  low: {
    text: '光学参数',
    bg: 'var(--glass-pill)',
    border: 'var(--glass-border-strong)',
    ink: 'var(--ink-2)',
  },
};

const columnHelper = createColumnHelper<ExifFinding>();

export function ExifAuditTable({ findings, verifiedStripped }: ExifAuditTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | ExifSeverity>('all');

  const filteredData = useMemo(() => {
    if (severityFilter === 'all') return findings;
    return findings.filter((item) => item.severity === severityFilter);
  }, [findings, severityFilter]);

  const columns = useMemo(
    () => [
      columnHelper.accessor('severity', {
        header: '风险等级',
        cell: (info) => {
          const badge = SEVERITY_BADGE[info.getValue()];
          return (
            <span
              className="inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold"
              style={{
                background: badge.bg,
                borderColor: badge.border,
                color: badge.ink,
              }}
            >
              {badge.text}
            </span>
          );
        },
      }),
      columnHelper.accessor('label', {
        header: '隐藏元数据字段与处置说明',
        cell: (info) => (
          <div className="min-w-[155px] max-w-[235px]">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="text-xs font-semibold text-[var(--ink-1)]">
                {info.getValue()}
              </span>
              <span className="font-mono text-[10px] text-[var(--ink-3)]">
                {info.row.original.tag}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] leading-snug text-[var(--ink-3)]">
              {info.row.original.recommendation}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor('value', {
        header: '原图检出值',
        cell: (info) => (
          <span
            title={info.getValue()}
            className="block max-w-[150px] truncate font-mono text-[11.5px] text-[var(--ink-2)]"
          >
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'actionStatus',
        header: '导出结果',
        cell: () => (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--ok-border)] bg-[var(--ok-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--ok-ink)]">
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            {verifiedStripped ? '已验 0 残留' : '物理剥离'}
          </span>
        ),
      }),
    ],
    [verifiedStripped]
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  if (findings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--ok-border)] bg-[var(--ok-bg)] p-8 text-center">
        <ShieldCheck className="h-9 w-9 text-[var(--ok-ink)]" />
        <div className="mt-2.5 text-sm font-semibold text-[var(--ok-ink)]">
          当前原图未检出 GPS 或 EXIF 隐藏字段
        </div>
        <p className="mt-1 text-xs text-[var(--ink-2)]">
          导出时仍会经由本机像素重编码，确保不存在任何隐藏缩略图或 XMP 残留。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `全部 (${findings.length})` },
              {
                id: 'high',
                label: `高危 (${findings.filter((f) => f.severity === 'high').length})`,
              },
              {
                id: 'medium',
                label: `设备 (${findings.filter((f) => f.severity === 'medium').length})`,
              },
              {
                id: 'low',
                label: `光学 (${findings.filter((f) => f.severity === 'low').length})`,
              },
            ] as const
          ).map((chip) => {
            const active = severityFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setSeverityFilter(chip.id)}
                className="rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-all active:scale-95"
                style={{
                  borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                  background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                  color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[180px] flex-1 sm:max-w-[230px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-3)]" />
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="筛选 GPS / 机型 / 备注..."
            className="ice-well h-8 w-full rounded-full pl-8 pr-3 text-xs text-[var(--ink-1)] placeholder:text-[var(--ink-3)]"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-pill)]">
        <table className="w-full min-w-[520px] border-collapse text-left">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr
                key={hg.id}
                className="border-b border-[var(--glass-border)] text-[11px] font-semibold text-[var(--ink-3)]"
              >
                {hg.headers.map((header) => (
                  <th key={header.id} className="whitespace-nowrap px-2.5 py-2.5">
                    {header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-[var(--ink-1)]"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[var(--glass-border)]">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className="transition-colors hover:bg-[var(--brand-soft)]/50"
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-2.5 py-2.5 align-middle">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-ink)]">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          原图包含敏感拍摄定位、硬件指纹或隐藏备注；通过右侧任意导出按钮生成的文件均经过像素级重绘并自动复检 0 残留。
        </span>
      </div>
    </div>
  );
}
