export type ActiveTab =
  | 'documents'
  | 'monitor'
  | 'attendance'
  | 'workflow'
  | 'accounting'
  | 'ledger'
  | 'org-chart'
  | 'leads'
  | 'expenses'
  | 'automation'
  | 'video'
  | 'delegate'
  | 'gates'
  | 'assistant'
  | 'cloud';

export const DEFAULT_TAB_ORDER: ActiveTab[] = [
  'documents', // Initial position strictly before monitor!
  'monitor',
  'attendance',
  'workflow',
  'accounting',
  'ledger',
  'org-chart',
  'leads',
  'expenses',
  'automation',
  'video',
  'delegate',
  'gates',
  'assistant',
  'cloud',
];

export const TAB_STORAGE_KEY = 'assie_user_tab_preferences_v1';

export interface TabPreferences {
  tabOrder: ActiveTab[];
  tabPinned: boolean;
}

export function reconcileTabOrder(
  savedOrder: string[] | undefined | null,
  validTabs: ActiveTab[] = DEFAULT_TAB_ORDER
): ActiveTab[] {
  if (!savedOrder || !Array.isArray(savedOrder) || savedOrder.length === 0) {
    return [...validTabs];
  }

  const validSet = new Set<ActiveTab>(validTabs);
  // Keep saved tabs that are still valid
  const result: ActiveTab[] = [];
  const seen = new Set<ActiveTab>();

  savedOrder.forEach((tabId) => {
    const id = tabId as ActiveTab;
    if (validSet.has(id) && !seen.has(id)) {
      result.push(id);
      seen.add(id);
    }
  });

  // Append any new tabs that weren't in saved order
  validTabs.forEach((tabId) => {
    if (!seen.has(tabId)) {
      result.push(tabId);
      seen.add(tabId);
    }
  });

  return result;
}

export function moveTabItem(
  currentOrder: ActiveTab[],
  fromIndex: number,
  toIndex: number
): ActiveTab[] {
  if (
    fromIndex < 0 ||
    fromIndex >= currentOrder.length ||
    toIndex < 0 ||
    toIndex >= currentOrder.length ||
    fromIndex === toIndex
  ) {
    return currentOrder;
  }

  const next = [...currentOrder];
  const [removed] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, removed);
  return next;
}

export function loadLocalTabPreferences(): TabPreferences {
  try {
    const raw = localStorage.getItem(TAB_STORAGE_KEY);
    if (!raw) {
      return { tabOrder: [...DEFAULT_TAB_ORDER], tabPinned: false };
    }
    const parsed = JSON.parse(raw) as Partial<TabPreferences>;
    return {
      tabOrder: reconcileTabOrder(parsed.tabOrder),
      tabPinned: Boolean(parsed.tabPinned),
    };
  } catch {
    return { tabOrder: [...DEFAULT_TAB_ORDER], tabPinned: false };
  }
}

export function saveLocalTabPreferences(prefs: TabPreferences): void {
  try {
    localStorage.setItem(TAB_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
