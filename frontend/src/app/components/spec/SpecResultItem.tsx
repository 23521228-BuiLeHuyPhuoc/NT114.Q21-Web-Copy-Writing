import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { SpecLabel, SpecSide, SpecVerificationResult } from '@/services/contentService';
import { splitByQuote } from './highlightQuote';
import { LABEL_META, toKnownLabel } from './specLabels';

function Side({ title, side, label }: { title: string; side: SpecSide; label: SpecLabel }) {
  // Sai thì khác ở con số, lệch điều kiện thì khác ở điều kiện: làm nổi đúng phần khác nhau.
  const conditionClass = label === 'LECH' ? 'font-semibold text-foreground' : 'text-muted-foreground';

  return (
    <div className="min-w-0 flex-1 basis-36 p-3">
      <dt className="text-xs text-muted-foreground">{title}</dt>
      <dd>
        {side.value && <p className="mt-0.5 break-words text-xl font-bold leading-snug tabular-nums text-foreground">{side.value}</p>}
        {side.condition && <p className={`mt-0.5 break-words text-sm leading-snug ${conditionClass}`}>{side.condition}</p>}
      </dd>
    </div>
  );
}

function Comparison({ ad, source, label }: { ad?: SpecSide | null; source?: SpecSide | null; label: SpecLabel }) {
  const hasText = (side?: SpecSide | null): side is SpecSide => Boolean(side && (side.value || side.condition));
  if (!hasText(ad) && !hasText(source)) return null;

  return (
    <dl className="mt-3 flex flex-wrap divide-x divide-border rounded-md border border-border bg-surface">
      {hasText(ad) && <Side title="Quảng cáo nói" side={ad} label={label} />}
      {hasText(source) && <Side title="Hãng ghi" side={source} label={label} />}
    </dl>
  );
}

function SourceDetails({ item }: { item: SpecVerificationResult }) {
  const passages = item.sources.map(source => splitByQuote(source.text, item.quote));
  const isQuoteFound = passages.some(pieces => pieces.some(piece => piece.isQuote));

  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {passages.length > 0 ? (
        <div>
          <p className="font-semibold text-foreground">Đoạn trên trang của hãng</p>
          <ul className="mt-1.5 space-y-2">
            {passages.map((pieces, index) => (
              <li key={index} className="whitespace-pre-line break-words rounded-md bg-surface-muted p-3 text-foreground/85">
                {pieces.map((piece, pieceIndex) => (
                  piece.isQuote
                    ? <mark key={pieceIndex} className="rounded-sm bg-accent px-0.5 font-semibold text-accent-foreground">{piece.text}</mark>
                    : <span key={pieceIndex}>{piece.text}</span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-muted-foreground">Không có đoạn nào của hãng đi kèm câu này.</p>
      )}
      {item.quote && !isQuoteFound && (
        <p className="break-words"><span className="font-semibold">Chỗ có con số:</span> {item.quote}</p>
      )}
      {item.reason && (
        <div>
          <p className="font-semibold text-foreground">Chi tiết kỹ thuật</p>
          <p className="mt-1 break-words text-muted-foreground">{item.reason}</p>
        </div>
      )}
    </div>
  );
}

/** Một câu có thông số. Câu đúng thu gọn một dòng, các câu khác hiện đủ lý do và cách sửa. */
export function SpecResultItem({ item }: { item: SpecVerificationResult }) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const label = toKnownLabel(item.label);
  const meta = LABEL_META[label];
  const Icon = meta.icon;
  const summary = item.explanation?.summary || meta.fallbackSummary;
  const suggestion = item.explanation?.suggestion;
  const openText = item.sources.length > 0 ? 'Xem đoạn của hãng' : 'Xem chi tiết';
  const chevron = <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />;

  if (label === 'DUNG') {
    return (
      <li className="rounded-md border border-border bg-card">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={detailsId}
          className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm outline-none hover:bg-surface-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={() => setIsOpen(open => !open)}
        >
          <span className="flex shrink-0 items-center gap-1.5 font-semibold text-success"><Icon aria-hidden className="h-4 w-4" />{meta.text}</span>
          <span className={`min-w-0 flex-1 text-foreground ${isOpen ? 'break-words' : 'truncate'}`}>{item.claim}</span>
          <span className="sr-only">{isOpen ? 'Ẩn chi tiết' : openText}</span>
          {chevron}
        </button>
        {suggestion && <p className="break-words px-3 pb-2.5 text-sm text-foreground"><span className="font-semibold">Gợi ý:</span> {suggestion}</p>}
        <div id={detailsId} hidden={!isOpen} className="border-t border-border p-3">
          {isOpen && (
            <>
              <p className="mb-3 text-sm text-foreground">{summary}</p>
              <SourceDetails item={item} />
            </>
          )}
        </div>
      </li>
    );
  }

  return (
    <li className="rounded-md border border-border bg-card p-4">
      <span className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-sm font-semibold ${meta.className}`}>
        <Icon aria-hidden className="h-4 w-4" />{meta.text}
      </span>
      <p className="mt-2 break-words font-semibold leading-snug text-foreground">{item.claim}</p>
      <p className="mt-1 break-words text-sm leading-relaxed text-foreground">{summary}</p>
      <Comparison ad={item.explanation?.ad} source={item.explanation?.source} label={label} />
      {suggestion && (
        <p className="mt-3 break-words text-sm leading-relaxed text-foreground"><span className="font-semibold">Cách sửa:</span> {suggestion}</p>
      )}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={detailsId}
        className="mt-2 inline-flex min-h-9 items-center gap-1 rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
        onClick={() => setIsOpen(open => !open)}
      >
        {isOpen ? 'Ẩn chi tiết' : openText}
        {chevron}
      </button>
      <div id={detailsId} hidden={!isOpen} className="mt-2 border-t border-border pt-3">
        {isOpen && <SourceDetails item={item} />}
      </div>
    </li>
  );
}
