import { Check, Loader2, Trash2 } from 'lucide-react';

interface SelectionCheckboxProps {
  checked: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onChange: () => void;
}

export function SelectionCheckbox({
  checked,
  disabled = false,
  ariaLabel,
  onChange,
}: SelectionCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={`w-5 h-5 rounded-md border-[1.5px] flex items-center justify-center transition-all shrink-0 cursor-pointer disabled:opacity-50 ${
        checked
          ? 'bg-[#4318ff] border-[#4318ff] text-white shadow-[0_4px_10px_rgba(67,24,255,0.28)]'
          : 'bg-white border-[#c7c4da] hover:border-[#4318ff] text-transparent'
      }`}
    >
      <Check className="w-3.5 h-3.5 stroke-[3]" />
    </button>
  );
}

interface BulkSelectionBarProps {
  totalCount: number;
  selectedCount: number;
  allSelected: boolean;
  isDeleting: boolean;
  itemLabel: string;
  onToggleSelectAll: () => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onDeleteAll: () => void;
}

export default function BulkSelectionBar({
  totalCount,
  selectedCount,
  allSelected,
  isDeleting,
  itemLabel,
  onToggleSelectAll,
  onClearSelection,
  onDeleteSelected,
  onDeleteAll,
}: BulkSelectionBarProps) {
  if (totalCount === 0) return null;

  return (
    <div className="mb-6 rounded-[20px] bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0px_18px_40px_rgba(112,144,176,0.08)]">
      <div className="flex items-center gap-3 flex-wrap">
        <label className="inline-flex items-center gap-3 cursor-pointer select-none">
          <SelectionCheckbox
            checked={allSelected}
            disabled={isDeleting}
            ariaLabel={`Pilih semua ${itemLabel}`}
            onChange={onToggleSelectAll}
          />
          <span className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0b164a]">
            Pilih Semua ({totalCount})
          </span>
        </label>

        {selectedCount > 0 ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#ececff] px-3 py-1 text-xs font-bold text-[#4318ff]">
            <span>• {selectedCount} dipilih</span>
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClearSelection}
              className="text-[#4318ff] hover:text-[#23009c] underline cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
          </div>
        ) : (
          <span className="text-xs sm:text-sm font-medium text-[#777589]">
            • 0 item dipilih
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        {selectedCount > 0 && (
          <button
            type="button"
            disabled={isDeleting}
            onClick={onDeleteSelected}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#ba1a1a] hover:bg-[#93000a] text-white text-xs sm:text-sm font-bold shadow-[0_6px_16px_rgba(186,26,26,0.22)] transition-all disabled:opacity-50 cursor-pointer"
          >
            {isDeleting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
            Hapus Terpilih ({selectedCount})
          </button>
        )}

        <button
          type="button"
          disabled={isDeleting}
          onClick={onDeleteAll}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#ffdad6]/75 hover:bg-[#ffdad6] text-[#93000a] text-xs sm:text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
        >
          {isDeleting && selectedCount === 0 ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
          Hapus Semua
        </button>
      </div>
    </div>
  );
}
