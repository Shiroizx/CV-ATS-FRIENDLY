import { useCallback, useMemo, useState } from 'react';
import type { BulkDeleteResult } from '../../lib/bulkDelete';
import { showDeleteConfirm, showError, showSuccess } from '../../utils/swal';

export async function confirmAndRunBulkDelete(params: {
  title: string;
  text: string;
  successTitle?: string;
  successMessage: (deletedCount: number) => string;
  onStart: () => void;
  onFinish: () => void;
  runDelete: () => Promise<BulkDeleteResult>;
  onDeletedIds: (deletedIds: string[]) => void;
}): Promise<void> {
  const { isConfirmed } = await showDeleteConfirm(params.title, params.text);
  if (!isConfirmed) return;

  params.onStart();
  try {
    const result = await params.runDelete();
    if (result.deletedIds.length > 0) {
      params.onDeletedIds(result.deletedIds);
    }

    if (result.failedCount > 0) {
      await showError(
        'Sebagian Gagal Dihapus',
        `${result.deletedIds.length} item berhasil dihapus, tetapi ${result.failedCount} item gagal (${result.lastError?.message || 'coba lagi nanti'}).`
      );
      return;
    }

    await showSuccess(
      params.successTitle || 'Terhapus!',
      params.successMessage(result.deletedIds.length)
    );
  } finally {
    params.onFinish();
  }
}

export function useBulkSelection(itemIds: string[]) {
  const [selectedSet, setSelectedSet] = useState<Set<string>>(() => new Set());

  const idSet = useMemo(() => new Set(itemIds), [itemIds]);

  // Hanya pertahankan ID yang masih ada di daftar saat ini
  const activeSelectedIds = useMemo(
    () => itemIds.filter((id) => selectedSet.has(id)),
    [itemIds, selectedSet]
  );

  const selectedCount = activeSelectedIds.length;
  const allSelected = itemIds.length > 0 && selectedCount === itemIds.length;

  const isSelected = useCallback(
    (id: string) => idSet.has(id) && selectedSet.has(id),
    [idSet, selectedSet]
  );

  const toggleItem = useCallback((id: string) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedSet((prev) => {
      const currentValidCount = itemIds.filter((id) => prev.has(id)).length;
      if (itemIds.length > 0 && currentValidCount === itemIds.length) {
        return new Set();
      }
      return new Set(itemIds);
    });
  }, [itemIds]);

  const clearSelection = useCallback(() => {
    setSelectedSet(new Set());
  }, []);

  return {
    selectedIds: activeSelectedIds,
    selectedCount,
    allSelected,
    isSelected,
    toggleItem,
    toggleAll,
    clearSelection,
  };
}
