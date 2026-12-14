/**
 * Scan (VW-07).
 *  1. Permission screen; "Allow camera" calls getUserMedia (the browser's own
 *     prompt follows). Skipped if the camera is already allowed.
 *  2. Scanning: rear camera, viewfinder, a hint in a live region. Decoded with
 *     BarcodeDetector (EAN-13), or ZXing loaded on demand.
 *  3. On a book barcode: vibrate once (not with reduced motion), freeze the
 *     frame, show the result sheet. "Scan another" resumes.
 *  4. Camera refused or absent: back to search, field focused, with the hint
 *     "Type the ISBN from the back of the book".
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { isPartial, loadedCount } from '../data/load';
import { answerText, search } from '../data/search';
import { knownLookup } from '../data/lookup';
import { isBooklandEan } from '../data/text';
import { ISBN_LOOKUP } from '../config';
import { usePrefersReducedMotion } from '../lib/hooks';
import { href, navigate } from '../lib/router';
import { useApp } from '../state';
import { AnswerBanner } from '../ui/AnswerBanner';
import { Cover } from '../ui/Cover';
import { CloseIcon, ScanIcon } from '../ui/icons';
import { IsbnSuggestions, useIsbnVerdict } from '../ui/IsbnSuggestions';
import { PartialNote, partialText } from '../ui/PartialNote';
import { metaLine } from '../ui/ResultRow';

type Step = 'permission' | 'starting' | 'scanning' | 'result';
const HINT = 'Line up the barcode inside the frame';

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
interface BarcodeDetectorCtor {
  new (opts: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

async function startDecoder(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  const BD = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (BD) {
    try {
      if ((await BD.getSupportedFormats()).includes('ean_13')) {
        const det = new BD({ formats: ['ean_13'] });
        let stopped = false;
        let timer = 0;
        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await det.detect(video);
            for (const c of codes) onCode(c.rawValue);
          } catch {
            /* frame not ready */
          }
          if (!stopped) timer = window.setTimeout(tick, 120);
        };
        void tick();
        return () => {
          stopped = true;
          clearTimeout(timer);
        };
      }
    } catch {
      /* fall through to ZXing */
    }
  }
  const [{ BrowserMultiFormatOneDReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]]]);
  const reader = new BrowserMultiFormatOneDReader(hints, { delayBetweenScanAttempts: 120 });
  const controls = await reader.decodeFromVideoElement(video, (result) => {
    if (result) onCode(result.getText());
  });
  return () => controls.stop();
}

export function Scan() {
  const { load, setQuery, setScanHint } = useApp();
  const reduced = usePrefersReducedMotion();
  const [step, setStep] = useState<Step>('permission');
  const [hint, setHint] = useState(HINT);
  const [isbn, setIsbn] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const stopDecode = useRef<(() => void) | null>(null);
  const handled = useRef(false);

  const stopDecoder = () => {
    stopDecode.current?.();
    stopDecode.current = null;
  };
  const stopAll = () => {
    stopDecoder();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  const close = () => {
    stopAll();
    navigate(href.search());
  };

  const refused = () => {
    stopAll();
    setQuery('');
    setScanHint(true);
    navigate(href.search());
  };

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return refused();
    setStep('starting');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setStep('scanning');
    } catch {
      refused();
    }
  };

  // Skip the explanation if the camera is already allowed.
  useEffect(() => {
    navigator.permissions
      ?.query({ name: 'camera' as PermissionName })
      .then((p) => {
        if (p.state === 'granted') void start();
      })
      .catch(() => {});
    return stopAll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attach the stream and decode while scanning.
  useEffect(() => {
    if (step !== 'scanning' || !video.current || !stream.current) return;
    const v = video.current;
    let cancelled = false;
    handled.current = false;
    if (v.srcObject !== stream.current) v.srcObject = stream.current;
    v.play()
      .then(() =>
        startDecoder(v, (code) => {
          if (handled.current) return;
          if (!isBooklandEan(code)) {
            setHint('That barcode isn’t an ISBN. Try the one on the back cover.');
            return;
          }
          handled.current = true;
          stopDecoder();
          v.pause(); // freeze the frame under the sheet
          if (!reduced) navigator.vibrate?.(60);
          setIsbn(code);
          setHint('Found it');
          setStep('result');
        }),
      )
      .then((stop) => {
        if (cancelled) stop();
        else stopDecode.current = stop;
      })
      .catch(() => {
        if (!cancelled) refused();
      });
    return () => {
      cancelled = true;
      stopDecoder();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const scanAnother = () => {
    setIsbn(null);
    setHint(HINT);
    setStep('scanning');
  };

  const answer = isbn && load ? search(load.catalogue, isbn) : null;
  const verdict = useIsbnVerdict(
    load?.catalogue ?? null,
    ISBN_LOOKUP && answer?.kind === 'missing' ? answer.isbn : null,
  );

  if (step === 'permission' || (step === 'starting' && !stream.current)) {
    return (
      <div class="scan">
        <div class="scan-perm">
          <button type="button" class="icon-btn" aria-label="Close scanner" onClick={close}>
            <CloseIcon size={20} />
          </button>
          <div class="scan-perm-body">
            <div class="scan-disc" aria-hidden="true">
              <ScanIcon size={44} width={1.8} />
            </div>
            <h1 class="page-title" tabIndex={-1}>Scan a barcode</h1>
            <p class="lede">
              Point your camera at the barcode on the back of the book. Your browser will ask to use the camera. The
              picture is never recorded or sent anywhere.
              {ISBN_LOOKUP && ' If the book isn’t on the shelf, its ISBN is looked up at Open Library.'}
            </p>
          </div>
          <div class="scan-actions">
            <button type="button" class="btn primary" onClick={start} disabled={step === 'starting'}>
              {step === 'starting' ? 'Starting camera…' : 'Allow camera'}
            </button>
            <a class="btn secondary" href={href.search()} onClick={() => setScanHint(true)}>
              Type the ISBN instead
            </a>
            <p class="scan-small">Blocked the camera before? Allow it in your browser’s settings for this site.</p>
          </div>
        </div>
      </div>
    );
  }

  const text = verdict ?? (answer ? answerText(answer) : null);
  const work = answer?.kind === 'owned' ? answer.results[0] : null;
  const tone = verdict?.tone ?? (work ? 'owned' : 'missing');
  // The book to open: an exact match, or else another edition of it.
  const toOpen = work ?? (verdict?.tone === 'owned' || verdict?.tone === 'maybe' ? verdict.listed[0] : null);
  const total = load?.sources.length ?? 0;
  const loaded = load ? loadedCount(load.sources) : 0;

  return (
    <div class="scan dark">
      <video ref={video} playsInline muted aria-hidden="true" />
      <div class="scan-overlay">
        <div class="scan-overlay-top">
          <button type="button" class="icon-btn" aria-label="Close scanner" onClick={close}>
            <CloseIcon size={20} />
          </button>
          <span class="scan-live-label">Live camera view</span>
        </div>
        <div class="scan-center">
          <p class="scan-hint" aria-live="polite">{hint}</p>
          <div class="viewfinder" aria-hidden="true">
            <span class="tl" /><span class="tr" /><span class="bl" /><span class="br" /><span class="line" />
          </div>
        </div>
        <a
          class="btn ghost"
          href={href.search()}
          onClick={() => {
            stopAll();
            setScanHint(true);
          }}
        >
          Type the ISBN instead
        </a>
      </div>

      {step === 'result' && isbn && (
        <>
          <div class="scrim" />
          <section class="sheet" aria-live="polite" aria-label="Scan result">
            <span class="sheet-grip" aria-hidden="true" />
            {!load || !text ? (
              <p class="checking" role="status">Checking the shelf…</p>
            ) : (
              <AnswerBanner tone={tone} heading={text.heading} sub={text.sub}>
                {tone !== 'owned' && isPartial(load) && <PartialNote text={partialText(total - loaded, total)} />}
                {verdict?.state === 'failed' && (
                  <button type="button" class="btn secondary small" onClick={verdict.retry}>
                    Try again
                  </button>
                )}
              </AnswerBanner>
            )}
            {work && (
              <div class="card result-row">
                <Cover work={work} size="row" />
                <div class="row-text">
                  <div class="row-title">{work.title}</div>
                  <div class="meta">{metaLine(work)}</div>
                </div>
              </div>
            )}
            {verdict && <IsbnSuggestions verdict={verdict} />}
            <div class="sheet-actions">
              <button type="button" class="btn secondary small" onClick={scanAnother}>
                Scan another
              </button>
              {toOpen ? (
                <a class="btn primary small" href={href.work(toOpen.id)} onClick={stopAll}>
                  See the book
                </a>
              ) : (
                <a
                  class="btn primary small"
                  href={href.search()}
                  onClick={() => {
                    stopAll();
                    // Start from the looked-up title, if there is one.
                    const found = knownLookup(isbn);
                    setQuery(found?.kind === 'found' ? found.book.title : '');
                  }}
                >
                  Search by title
                </a>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
