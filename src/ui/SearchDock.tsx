/**
 * SearchDock: pill field plus round scan button. Phone: fixed above the tab
 * bar (and above the keyboard when it opens). Tablet and desktop: pinned to
 * the bottom of the results pane. No submit button: Enter closes the keyboard.
 */
import { useEffect, useRef } from 'preact/hooks';
import { href } from '../lib/router';
import { CloseIcon, ScanIcon, SearchIcon } from './icons';

export function SearchDock(props: {
  value: string;
  onInput: (v: string) => void;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const { value, onInput, autoFocus, placeholder = 'Title, author or ISBN' } = props;
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Focused on load; iOS won't open the keyboard without a tap, which is wanted.
    if (autoFocus) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  return (
    <div class="dock">
      <div class="dock-row">
        <label class="field">
          <SearchIcon size={20} />
          <input
            ref={input}
            type="search"
            aria-label="Search by title, author, series or ISBN"
            placeholder={placeholder}
            value={value}
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            enterkeyhint="search"
            onInput={(e) => onInput((e.currentTarget as HTMLInputElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
              if (e.key === 'Escape' && value) {
                e.preventDefault();
                onInput('');
              }
            }}
          />
          {value && (
            <button
              type="button"
              class="clear"
              aria-label="Clear search"
              onClick={() => {
                onInput('');
                input.current?.focus();
              }}
            >
              <span>
                <CloseIcon size={16} />
              </span>
            </button>
          )}
        </label>
        <a class="scan-btn" href={href.scan()} aria-label="Scan a barcode">
          <ScanIcon size={24} />
        </a>
      </div>
    </div>
  );
}
