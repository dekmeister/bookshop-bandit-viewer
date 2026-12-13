/**
 * AnswerBanner: says plainly whether a book is owned. Always directly above
 * the results. Owned and missing differ in fill, icon and words, not colour
 * alone. A missing answer carries the PartialNote whenever a collection failed.
 *
 * Announcements: screen readers hear the heading and sub-line through
 * <LiveAnswer>, throttled to once per 500 ms of typing, rather than every
 * keystroke; the banner itself updates immediately.
 */
import type { ComponentChildren } from 'preact';
import { useThrottled } from '../lib/hooks';
import { DashIcon, TickIcon } from './icons';

export function AnswerBanner(props: { tone: 'owned' | 'missing'; heading: string; sub: string; children?: ComponentChildren }) {
  const { tone, heading, sub, children } = props;
  return (
    <section class={`answer ${tone}`} aria-label="Answer">
      <div class="answer-main">
        <div class="answer-disc" aria-hidden="true">
          {tone === 'owned' ? <TickIcon size={22} /> : <DashIcon size={22} />}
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
