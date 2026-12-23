import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GripHorizontal,
  Pin,
  PinOff,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type { ActiveTab } from '../utils/tabOrder';
import { useTx } from '../i18n';

export interface TabItemDefinition {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export interface ReorderableTabBarProps {
  tabs: TabItemDefinition[];
  activeTab: ActiveTab;
  isPinned: boolean;
  onTabSelect: (tabId: ActiveTab) => void;
  onTogglePin: () => void;
  onMoveTab: (fromIndex: number, toIndex: number) => void;
  onResetOrder: () => void;
}

export const ReorderableTabBar: React.FC<ReorderableTabBarProps> = ({
  tabs,
  activeTab,
  isPinned,
  onTabSelect,
  onTogglePin,
  onMoveTab,
  onResetOrder,
}) => {
  const tx = useTx();
  const [isReorderMode, setIsReorderMode] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Drag handlers (PC)
  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (isPinned) {
      e.preventDefault();
      return;
    }
    setDraggedIndex(index);
    e.dataTransfer.setData('text/plain', String(index));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (isPinned || draggedIndex === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (isPinned || draggedIndex === null) return;
    if (draggedIndex !== targetIndex) {
      onMoveTab(draggedIndex, targetIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Keyboard navigation for reordering
  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (isPinned) return;

    if (e.key === 'ArrowLeft' && (e.altKey || isReorderMode)) {
      e.preventDefault();
      if (index > 0) onMoveTab(index, index - 1);
    } else if (e.key === 'ArrowRight' && (e.altKey || isReorderMode)) {
      e.preventDefault();
      if (index < tabs.length - 1) onMoveTab(index, index + 1);
    }
  };

  return (
    <div
      className={`border-t border-b border-slate-200 transition-all ${
        isPinned
          ? 'sticky top-0 z-30 bg-white/95 backdrop-blur-md shadow-xs'
          : 'bg-slate-50/90'
      }`}
      role="region"
      aria-label={tx('メインタブバー')}
    >
      <div className="max-w-[1440px] mx-auto px-2 sm:px-5 py-1 flex items-center justify-between gap-1.5 overflow-hidden">
        {/* Left: Tab Pin Toggle Button (Placed IMMEDIATELY BEFORE the tab list) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onTogglePin}
            aria-pressed={isPinned}
            aria-label={tx(isPinned ? 'タブ固定を解除（並び替え可能にする）' : 'タブバーを画面上部に固定')}
            className={`min-h-[36px] sm:min-h-[32px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-emerald-500 shrink-0 ${
              isPinned
                ? 'bg-indigo-600 text-white shadow-xs border border-transparent hover:border-emerald-400'
                : 'bg-white border border-slate-300 text-slate-700 hover:border-emerald-400'
            }`}
          >
            {isPinned ? (
              <>
                <Pin className="w-3.5 h-3.5 fill-current text-indigo-200" />
                <span className="whitespace-nowrap">{tx('固定中')}</span>
              </>
            ) : (
              <>
                <PinOff className="w-3.5 h-3.5 text-slate-500" />
                <span className="whitespace-nowrap">{tx('タブ固定')}</span>
              </>
            )}
          </button>

          {/* Reorder Mode Button (Mobile/Helper) */}
          {!isPinned && (
            <button
              type="button"
              onClick={() => setIsReorderMode((v) => !v)}
              className={`md:hidden min-h-[36px] px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer ${
                isReorderMode
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-white border border-slate-300 text-slate-600'
              }`}
              title={tx('並び替え操作モード')}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{tx(isReorderMode ? '完了' : '並替')}</span>
            </button>
          )}
        </div>

        {/* Middle: Horizontal Scrolling Tabs Navigation */}
        <nav
          aria-label={tx('メインナビゲーション')}
          className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
        >
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const isDraggingThis = draggedIndex === idx;
            const isTargetDrop = dragOverIndex === idx;

            return (
              <div
                key={tab.id}
                draggable={!isPinned}
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={`relative flex items-center shrink-0 transition-transform ${
                  isDraggingThis ? 'opacity-40 scale-95' : ''
                } ${isTargetDrop ? 'border-l-2 border-indigo-600 pl-0.5' : ''}`}
              >
                {/* Reorder Mode Move Buttons (Mobile thumb accessible) */}
                {isReorderMode && !isPinned && (
                  <div className="flex items-center gap-0.5 mr-0.5 bg-amber-50 rounded border border-amber-200 p-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveTab(idx, idx - 1);
                      }}
                      className="w-5 h-6 rounded flex items-center justify-center text-slate-700 disabled:opacity-20 cursor-pointer"
                      aria-label={tx(`${tab.label}を左へ移動`)}
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tabs.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveTab(idx, idx + 1);
                      }}
                      className="w-5 h-6 rounded flex items-center justify-center text-slate-700 disabled:opacity-20 cursor-pointer"
                      aria-label={tx(`${tab.label}を右へ移動`)}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* Tab Button */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (!isReorderMode) {
                      onTabSelect(tab.id);
                    }
                  }}
                  className={`min-h-[36px] sm:min-h-[32px] flex items-center gap-1.5 px-2.5 rounded-lg border text-xs font-bold transition-all whitespace-nowrap cursor-pointer select-none ${
                    !isPinned ? 'cursor-grab active:cursor-grabbing' : ''
                  } ${
                    active
                      ? 'bg-slate-900 border-emerald-400 text-white shadow-xs hover:border-emerald-400'
                      : 'border-transparent text-slate-700 hover:text-slate-900 hover:border-emerald-500'
                  }`}
                >
                  {!isPinned && (
                    <GripHorizontal className="w-3 h-3 text-slate-400 group-hover:text-slate-600 hidden sm:inline" />
                  )}
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-emerald-300' : 'text-indigo-600'}`} />
                  <span>{tx(tab.label)}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono leading-none ${
                        active ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </nav>

        {/* Right: Reset Order Button */}
        {!isPinned && (
          <button
            type="button"
            onClick={onResetOrder}
            title={tx('タブを初期の並び順に戻す')}
            aria-label={tx('初期の並び順に戻す')}
            className="min-h-[32px] px-2 rounded-lg border border-transparent text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:border-emerald-500 flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">{tx('初期順に戻す')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
