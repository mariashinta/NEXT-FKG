"use client";

import { useEffect, type RefObject } from "react";
import type { ClassPickerClass } from "@/modules/classes";

const listboxId = "class-shortcut-options";
const optionIdPrefix = "class-shortcut-option";

type ComboboxKeyAction =
  | { kind: "ignore" }
  | { kind: "close" }
  | { kind: "open"; index: number | null }
  | { kind: "move"; index: number }
  | { kind: "select"; index: number };

function resolveArrowAction(
  key: string,
  isOpen: boolean,
  activeIndex: number,
  itemCount: number,
): ComboboxKeyAction {
  if (key !== "ArrowDown" && key !== "ArrowUp") return { kind: "ignore" };

  const step = key === "ArrowDown" ? 1 : -1;

  if (!isOpen) {
    if (itemCount === 0) return { kind: "open", index: null };

    return { kind: "open", index: step === 1 ? 0 : itemCount - 1 };
  }

  if (itemCount === 0) return { kind: "ignore" };

  const nextIndex = activeIndex === -1 ? (step === 1 ? 0 : itemCount - 1) : activeIndex + step;

  return { kind: "move", index: Math.max(0, Math.min(itemCount - 1, nextIndex)) };
}

function resolveKeyAction(
  key: string,
  isComposing: boolean,
  isOpen: boolean,
  activeIndex: number,
  itemCount: number,
): ComboboxKeyAction {
  if (isComposing) return { kind: "ignore" };

  if (key === "Escape") return isOpen ? { kind: "close" } : { kind: "ignore" };

  if (key === "Enter") {
    return isOpen && activeIndex >= 0 ? { kind: "select", index: activeIndex } : { kind: "ignore" };
  }

  return resolveArrowAction(key, isOpen, activeIndex, itemCount);
}

type ClassShortcutComboboxProps = {
  activeIndex: number;
  disabled: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  isOpen: boolean;
  items: ClassPickerClass[];
  onActiveIndexChange(index: number): void;
  onChange(value: string): void;
  onOpenChange(open: boolean): void;
  onSelect(item: ClassPickerClass): void;
  selectedId: string | null;
  value: string;
};

export function ClassShortcutCombobox({
  activeIndex,
  disabled,
  inputRef,
  isOpen,
  items,
  onActiveIndexChange,
  onChange,
  onOpenChange,
  onSelect,
  selectedId,
  value,
}: ClassShortcutComboboxProps): React.JSX.Element {
  useEffect(() => {
    if (activeIndex < 0) return;

    document
      .getElementById(`${optionIdPrefix}-${activeIndex}`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex]);

  function select(index: number): void {
    const item = items[index];

    if (item) onSelect(item);
  }

  return (
    <div className="relative">
      <input
        aria-activedescendant={
          isOpen && activeIndex >= 0 ? `${optionIdPrefix}-${activeIndex}` : undefined
        }
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-describedby="class-shortcut-status"
        aria-expanded={isOpen}
        autoComplete="off"
        className="w-full rounded-lg border border-[#dce4eb] bg-white px-3 py-2 pr-8 text-[11px] text-ink outline-none transition focus:border-[#77a9cc] focus:shadow-[0_0_0_3px_#e8f3fa] disabled:cursor-not-allowed disabled:bg-[#f7f9fb]"
        disabled={disabled}
        id="class-shortcut-search"
        maxLength={120}
        onChange={(event) => onChange(event.currentTarget.value)}
        onClick={(event) => {
          if (disabled) return;

          onOpenChange(true);

          if (selectedId) event.currentTarget.select();
        }}
        onFocus={(event) => {
          if (disabled) return;

          onOpenChange(true);

          if (selectedId) event.currentTarget.select();
        }}
        onBlur={() => onOpenChange(false)}
        onKeyDown={(event) => {
          const action = resolveKeyAction(
            event.key,
            event.nativeEvent.isComposing,
            isOpen,
            activeIndex,
            items.length,
          );

          if (action.kind === "ignore") return;

          event.preventDefault();

          if (action.kind === "close") {
            event.stopPropagation();
            onOpenChange(false);

            return;
          }

          if (action.kind === "select") {
            select(action.index);

            return;
          }

          if (action.kind === "open") {
            onOpenChange(true);

            if (action.index !== null) onActiveIndexChange(action.index);

            return;
          }

          onActiveIndexChange(action.index);
        }}
        placeholder="Cari nama kelas atau tahun angkatan"
        ref={inputRef}
        role="combobox"
        type="text"
        value={value}
      />

      {isOpen && items.length > 0 ? (
        <ul
          aria-label="Pilihan kelas"
          className="mt-1 max-h-[168px] w-full overflow-auto rounded-lg border border-line bg-white p-1 shadow-sm"
          id={listboxId}
          role="listbox"
        >
          {items.map((item, index) => (
            <li
              aria-selected={item.id === selectedId}
              className={`cursor-pointer rounded-md px-2.5 py-2 text-xs transition ${
                index === activeIndex
                  ? "bg-blue-pale text-navy"
                  : "text-ink hover:bg-blue-pale hover:text-navy"
              }`}
              id={`${optionIdPrefix}-${index}`}
              key={item.id}
              onClick={() => select(index)}
              onMouseDown={(event) => event.preventDefault()}
              role="option"
            >
              {item.name}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
