import type { MenuDraft } from '../models/menu.types';

export function moveItems(draft: MenuDraft, ids: string[], categoryId: string | null, subcategoryId: string | null = null): MenuDraft {
  const category = draft.categories.find((c) => c.id === categoryId);
  if (categoryId && !category) return draft;
  if (subcategoryId && !category?.subcategories.some((s) => s.id === subcategoryId)) return draft;
  const moved = draft.items.filter((i) => ids.includes(i.tempId)).map((i) => ({ ...i, category: category?.name ?? '', sub_category: category?.subcategories.find((s) => s.id === subcategoryId)?.name ?? '' }));
  return { ...draft, items: [...draft.items.filter((i) => !ids.includes(i.tempId)), ...moved] };
}
export function reorderItem(draft: MenuDraft, activeId: string, overId: string): MenuDraft {
  if (activeId === overId) return draft;
  const active = draft.items.find((i) => i.tempId === activeId);
  const over = draft.items.find((i) => i.tempId === overId);
  if (!active || !over) return draft;
  const items = draft.items.filter((i) => i.tempId !== activeId);
  const index = items.findIndex((i) => i.tempId === overId);
  const oldIndex = draft.items.findIndex((i) => i.tempId === activeId);
  const overIndex = draft.items.findIndex((i) => i.tempId === overId);
  items.splice(index + (oldIndex < overIndex ? 1 : 0), 0, { ...active, category: over.category, sub_category: over.sub_category });
  return { ...draft, items };
}

export function renameCategory(draft: MenuDraft, categoryId: string, name: string): MenuDraft {
  const category = draft.categories.find((c) => c.id === categoryId);
  if (!category) return draft;
  return { categories: draft.categories.map((c) => c.id === categoryId ? { ...c, name } : c), items: draft.items.map((i) => i.category === category.name ? { ...i, category: name } : i) };
}
export function renameSubcategory(draft: MenuDraft, categoryId: string, subcategoryId: string, name: string): MenuDraft {
  const category = draft.categories.find((c) => c.id === categoryId);
  const sub = category?.subcategories.find((s) => s.id === subcategoryId);
  if (!category || !sub) return draft;
  return { categories: draft.categories.map((c) => c.id === categoryId ? { ...c, subcategories: c.subcategories.map((s) => s.id === subcategoryId ? { ...s, name } : s) } : c),
    items: draft.items.map((i) => i.category === category.name && i.sub_category === sub.name ? { ...i, sub_category: name } : i) };
}
export function bulkEditItems(draft: MenuDraft, ids: string[], changes: { preparation_time_minutes?: number; owner_is_available?: boolean }): MenuDraft {
  return { ...draft, items: draft.items.map((i) => ids.includes(i.tempId) ? { ...i, ...changes } : i) };
}
