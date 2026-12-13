/** PartialNote: only ever inside a missing AnswerBanner, never alone or as a toast. */
import { WarningIcon } from './icons';

export function partialText(failed: number, total: number): string {
  if (total === 0 || failed >= total) {
    return 'The collection didn’t load, so this can’t be checked right now. Try again before buying.';
  }
  if (failed === 1) return 'One collection didn’t load, so this may be incomplete. Try again before buying.';
  return 'Some collections didn’t load, so this may be incomplete. Try again before buying.';
}

export function PartialNote({ text }: { text: string }) {
  return (
    <div class="partial-note">
      <WarningIcon size={20} />
      <span>{text}</span>
    </div>
  );
}
