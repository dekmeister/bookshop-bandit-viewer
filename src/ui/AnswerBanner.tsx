/**
 * AnswerBanner: says plainly whether a book is owned. Always directly above
 * the results. The tones differ in fill or border, icon and words, not colour
 * alone. "maybe" and "unsure" only follow an ISBN lookup (VW-14). Any answer
 * but "owned" carries the PartialNote whenever a collection failed.
 *
 * Announcements: screen readers hear the heading and sub-line through
 * <LiveAnswer>, throttled to once per 500 ms of typing, rather than every
 * keystroke; the banner itself updates immediately.
 */
import type { ComponentChildren } from 'preact';
import { useThrottled } from '../lib/hooks';
import { DashIcon, QuestionIcon, TickIcon, WarningIcon } from './icons';

const ICONS = { owned: TickIcon, maybe: QuestionIcon, missing: DashIcon, unsure: WarningIcon };

export function AnswerBanner(props: { tone: keyof typeof ICONS; heading: string; sub: string; children?: ComponentChildren }) {
  const { tone, heading, sub, children } = props;
  const Icon = ICONS[tone];
  return (
    <section class={`answer ${tone}`} aria-label="Answer">
      <div class="answer-main">
        <div class="answer-disc" aria-hidden="true">
          <Icon size={22} />
        </div>
        <div class="answer-text">
          <div class="answer-heading">{heading}</div>
          <div class="answer-sub">{sub}</div>
        </div>
      </div>
      {children}
    </section>
  );
}

export function LiveAnswer({ text }: { text: string }) {
  const announced = useThrottled(text, 500);
  return (
    <div class="sr-only" aria-live="polite" aria-atomic="true">
      {announced}
    </div>
  );
}
