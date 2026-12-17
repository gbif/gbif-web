import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdownMenu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/utils/shadcn';
import React from 'react';
import { BsFillSkipStartFill } from 'react-icons/bs';
import {
  FiArrowDownRight,
  FiChevronDown,
  FiChevronUp,
  FiCornerUpLeft,
  FiMaximize,
  FiMinimize2,
  FiMoreVertical,
  FiMousePointer,
  FiSearch,
  FiX,
} from 'react-icons/fi';
import { IoMdColorFill } from 'react-icons/io';

// The controls of the tree card, after the explorer example of canopy. They only draw: what they do is the card's.

export type ClickAction = 'inspect' | 'collapse' | 'subtree' | 'reroot' | 'colour';

const CLICK_ACTIONS: { value: ClickAction; label: string; icon: React.ReactNode }[] = [
  { value: 'inspect', label: 'Inspect', icon: <FiMousePointer /> },
  { value: 'collapse', label: 'Collapse', icon: <FiMinimize2 /> },
  { value: 'subtree', label: 'Subtree', icon: <FiArrowDownRight /> },
  { value: 'reroot', label: 'Reroot', icon: <BsFillSkipStartFill /> },
  { value: 'colour', label: 'Colour', icon: <IoMdColorFill /> },
];

export function ToolButton({
  label,
  active,
  disabled,
  onClick,
  className,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'g-flex g-h-8 g-shrink-0 g-items-center g-justify-center g-px-2.5 g-text-slate-600 g-transition-colors hover:g-bg-primary-50 hover:g-text-primary-600 disabled:g-pointer-events-none disabled:g-opacity-40',
        active && 'g-bg-primary-500 g-text-white hover:g-bg-primary-500 hover:g-text-white',
        className
      )}
    >
      {children}
    </button>
  );
}

const box = 'g-rounded-lg g-border g-border-slate-200';

export function ClickActionSelect({
  value,
  onChange,
}: {
  value: ClickAction;
  onChange: (a: ClickAction) => void;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as ClickAction)}>
      <SelectTrigger
        aria-label="Click action"
        title="What a click on the tree does"
        className={cn(
          'g-h-8 g-w-auto g-gap-2 g-bg-white g-shadow-none',
          value !== 'inspect' && 'g-border-primary-500 g-bg-primary-50 g-text-primary-700'
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CLICK_ACTIONS.map((a) => (
          <SelectItem key={a.value} value={a.value}>
            <span className="g-flex g-items-center g-gap-2">
              {a.icon}
              {a.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function LayoutToggle({
  radial,
  onChange,
}: {
  radial: boolean;
  onChange: (layout: 'rectangular' | 'radial') => void;
}) {
  return (
    <div className={cn('g-flex g-shrink-0 g-overflow-hidden', box)}>
      <ToolButton
        label="Rectangular"
        active={!radial}
        onClick={() => onChange('rectangular')}
        className="g-border-r g-border-slate-200"
      >
        <IconRect />
      </ToolButton>
      <ToolButton label="Circular" active={radial} onClick={() => onChange('radial')}>
        <IconCirc />
      </ToolButton>
    </div>
  );
}

export function BoxedButton(props: React.ComponentProps<typeof ToolButton>) {
  return <ToolButton {...props} className={cn(box, props.className)} />;
}

export const NavigateButtons = ({
  canGoUp,
  onUp,
  onRoot,
}: {
  canGoUp: boolean;
  onUp: () => void;
  onRoot: () => void;
}) =>
  canGoUp ? (
    <div className={cn('g-flex g-overflow-hidden', box)}>
      <ToolButton label="Back to root" onClick={onRoot} className="g-border-r g-border-slate-200">
        <BsFillSkipStartFill />
      </ToolButton>
      <ToolButton label="Up one level" onClick={onUp}>
        <FiCornerUpLeft />
      </ToolButton>
    </div>
  ) : null;

export const SearchButton = (p: { active: boolean; onClick: () => void }) => (
  <BoxedButton label="Search tips and clades (Ctrl+F)" active={p.active} onClick={p.onClick}>
    <FiSearch />
  </BoxedButton>
);

export type MoreMenuProps = {
  phylogram: boolean;
  hasLengths: boolean;
  hasSupport: boolean;
  onPhylogram: (value: boolean) => void;
  toggles: { label: string; on: boolean; toggle: () => void; shown?: boolean }[];
  actions: { label: string; hint: string; run: () => void; shown: boolean }[];
};

/** The ⋮ menu: the style of the branches, what is shown, and the operations on the tree. */
export function MoreMenu({ phylogram, hasLengths, onPhylogram, toggles, actions }: MoreMenuProps) {
  const keepOpen = (e: Event) => e.preventDefault();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="More options"
          title="More options"
          className={cn(
            box,
            'g-flex g-h-8 g-w-9 g-items-center g-justify-center g-text-slate-600 hover:g-bg-primary-50 hover:g-text-primary-600 data-[state=open]:g-bg-primary-50'
          )}
        >
          <FiMoreVertical />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="g-w-72">
        <DropdownMenuLabel className="g-text-xs g-font-medium g-uppercase g-text-slate-500">
          Branches
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={phylogram ? 'phylogram' : 'cladogram'}>
          <DropdownMenuRadioItem
            value="phylogram"
            disabled={!hasLengths}
            onSelect={() => onPhylogram(true)}
          >
            Phylogram
            <Hint>Lengths proportional</Hint>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="cladogram" onSelect={() => onPhylogram(false)}>
            Cladogram
            <Hint>Topology only</Hint>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        {toggles
          .filter((t) => t.shown !== false)
          .map((t) => (
            <DropdownMenuCheckboxItem
              key={t.label}
              checked={t.on}
              onCheckedChange={t.toggle}
              onSelect={keepOpen}
            >
              {t.label}
            </DropdownMenuCheckboxItem>
          ))}
        {actions.some((a) => a.shown) && <DropdownMenuSeparator />}
        {actions
          .filter((a) => a.shown)
          .map((a) => (
            <DropdownMenuItem key={a.label} onSelect={a.run} className="g-flex-col g-items-start">
              {a.label}
              <span className="g-text-xs g-text-slate-500">{a.hint}</span>
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const Hint = ({ children }: { children: React.ReactNode }) => (
  <span className="g-ms-auto g-ps-3 g-text-xs g-text-slate-500">{children}</span>
);

export function SearchBox({
  query,
  onQuery,
  count,
  current,
  onNext,
  onPrevious,
  onClose,
}: {
  query: string;
  onQuery: (q: string) => void;
  count: number;
  current: number;
  onNext: () => void;
  onPrevious: () => void;
  onClose: () => void;
}) {
  return (
    <div className="g-absolute g-right-3 g-top-3 g-z-10 g-flex g-w-80 g-max-w-[calc(100%-1.5rem)] g-items-center g-gap-1 g-rounded-lg g-border g-border-slate-200 g-bg-white g-px-2 g-py-1 g-shadow-md">
      <FiSearch className="g-shrink-0 g-text-slate-400" />
      <input
        autoFocus
        type="text"
        aria-label="Search tips and clades"
        placeholder="Search tips and clades…"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'ArrowDown' || e.key === 'Enter') {
            e.preventDefault();
            onNext();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            onPrevious();
          }
        }}
        className="g-min-w-0 g-flex-1 g-bg-transparent g-px-1 g-py-1 g-text-sm focus:g-outline-none"
      />
      {query.trim() && (
        <span className={cn('g-shrink-0 g-text-xs', count ? 'g-text-slate-600' : 'g-text-red-500')}>
          {count
            ? `${(current + 1).toLocaleString('en')} / ${count.toLocaleString('en')}`
            : 'No match'}
        </span>
      )}
      {count > 1 && (
        <>
          <ToolButton label="Previous match" onClick={onPrevious} className="g-h-6 g-px-1.5">
            <FiChevronUp />
          </ToolButton>
          <ToolButton label="Next match" onClick={onNext} className="g-h-6 g-px-1.5">
            <FiChevronDown />
          </ToolButton>
        </>
      )}
      <ToolButton label="Close search" onClick={onClose} className="g-h-6 g-px-1.5">
        <FiX />
      </ToolButton>
    </div>
  );
}

export { FiMaximize as FitIcon };

// The two layout icons are from canopy's explorer example (Apache-2.0).
const IconRect = () => (
  <svg width="15" height="13" viewBox="0 0 15 13" fill="none" aria-hidden="true">
    <path
      d="M1,2h1M2,2v5.5M2,4h4.3M2,7.5h8M4.8,7.9v3.3M4.8,11.3h4.4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const IconCirc = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.4" />
    <path
      d="M7 7l3.9-3.9M7 7l4.5 1.5M7 7l1.5 4.5M7 7l-4.5 1.5M7 7l-3.9-3.9"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
    />
    <circle cx="7" cy="7" r="1.2" fill="currentColor" />
  </svg>
);
