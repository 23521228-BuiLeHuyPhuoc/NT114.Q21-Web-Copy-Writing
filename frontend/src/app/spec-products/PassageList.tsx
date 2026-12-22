import type { SpecPassage } from '@/services/specProductService';

export function PassageList({ passages }: { passages: SpecPassage[] }) {
  return (
    <ol className="divide-y divide-border">
      {passages.map((passage, index) => (
        <li key={passage.id || index} className="px-4 py-3 text-sm leading-relaxed">
          {passage.section && <p className="break-words font-semibold text-foreground">{passage.section}</p>}
          <p className="whitespace-pre-line break-words text-foreground">{withoutSection(passage)}</p>
          {passage.notes.map((note, noteIndex) => (
            <p key={noteIndex} className="mt-1.5 break-words text-xs leading-relaxed text-muted-foreground">Chú thích: {note}</p>
          ))}
        </li>
      ))}
    </ol>
  );
}

// Dòng đầu của đoạn thường chính là tên mục, đã hiện ở trên.
function withoutSection({ section, text }: SpecPassage) {
  const [firstLine, ...rest] = text.split('\n');
  return firstLine.trim() === section.trim() ? rest.join('\n') : text;
}
