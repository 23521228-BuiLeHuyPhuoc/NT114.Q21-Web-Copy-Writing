import { useEffect, useState } from 'react';
import { Editor } from '@tinymce/tinymce-react';
import { Card } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import { Separator } from '@/app/components/ui/separator';
import {
  Copy,
  Download,
  Eye,
  Pencil,
  RefreshCw,
  Save,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Markdown } from '@/app/components/common/Markdown';
import { looksLikeHtml, sanitizeHtml } from '@/lib/richText';
import { tinymceBaseInit, tinymceEditorProps } from '@/lib/tinymce';
import { EDITORIAL_EDITOR_CONTENT_STYLE } from '@/lib/editorialContentStyles';
import type { GeneratedPlagiarism, SpecProduct, SpecVerification } from '@/services/contentService';
import { SpecVerificationPanel } from '@/app/components/generator/SpecVerificationPanel';
import { EditorialEmptyState } from '@/app/components/EditorialArtwork';

interface Props {
  isGenerating: boolean;
  isSaving?: boolean;
  streamText: string;
  results: string[];
  selectedResult: number;
  qualityScores: number[];
  plagiarism?: GeneratedPlagiarism | null;
  variations: number;
  onSelectResult: (i: number) => void;
  onResultChange: (i: number, value: string) => void;
  onCopy: (text: string) => void;
  onSave: (text: string) => void;
  onDownload: (text: string) => void;
  onRegenerate: () => void;
  specProducts?: SpecProduct[];
  specProductsError?: boolean;
  isVerifyingSpecs?: boolean;
  specVerification?: SpecVerification | null;
  onVerifySpecs?: (text: string, productId: string) => void;
}

const VIEW_MODES = [
  { mode: 'preview', label: 'Xem trước', icon: Eye },
  { mode: 'edit', label: 'Chỉnh sửa', icon: Pencil },
] as const;

const OWN_SIMILARITY_NOTICE = 45;
const TONE_GOOD = 'border-success/40 bg-success/10 text-success';
const TONE_WARN = 'border-warning/50 bg-warning/15 text-warning-foreground';
const TONE_BAD = 'border-destructive/40 bg-destructive/10 text-destructive';

function qualityTone(score: number) {
  if (score >= 70) return TONE_GOOD;
  return score >= 40 ? TONE_WARN : TONE_BAD;
}

function plagiarismTone(score: number) {
  if (score >= 45) return TONE_BAD;
  return score >= 20 ? TONE_WARN : TONE_GOOD;
}

function countWords(text: string) {
  return text
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function GeneratorResults({
  isGenerating,
  isSaving = false,
  streamText,
  results,
  selectedResult,
  qualityScores,
  plagiarism = null,
  variations,
  onSelectResult,
  onResultChange,
  onCopy,
  onSave,
  onDownload,
  onRegenerate,
  specProducts = [],
  specProductsError = false,
  isVerifyingSpecs = false,
  specVerification = null,
  onVerifySpecs,
}: Props) {
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('preview');
  const [specProductId, setSpecProductId] = useState('');
  const activeResult = results[selectedResult] || '';
  const activeQuality = Number.isFinite(qualityScores[selectedResult]) ? qualityScores[selectedResult] : 0;
  const externalSimilarity = Math.round(plagiarism?.externalSimilarityScore ?? plagiarism?.similarityScore ?? 0);
  const ownSimilarity = Math.round(plagiarism?.ownSimilarityScore ?? 0);

  useEffect(() => {
    if (!isGenerating && results.length > 0) {
      setViewMode('preview');
    }
  }, [isGenerating, results.length]);

  if (isGenerating || results.length > 0) {
    return (
      <div className="space-y-4">
        {isGenerating && !streamText && (
          <Card className="gap-0 border border-border bg-card p-6 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <RefreshCw className="w-4 h-4 text-primary animate-spin" />
              <span className="text-sm font-medium text-primary">Đang gửi prompt đến model...</span>
            </div>
            <p className="text-sm text-foreground/70">
              Nội dung sẽ xuất hiện ở đây sau khi model trả kết quả.
            </p>
          </Card>
        )}

        {isGenerating && streamText && (
          <Card className="gap-0 border border-border bg-card p-6 rounded-lg">
            <div className="flex items-center gap-2 mb-3">
              <RefreshCw className="w-4 h-4 text-primary animate-spin" />
              <span className="text-sm font-medium text-primary">Đang tạo phiên bản 1/{variations}...</span>
            </div>
            <p className="text-foreground whitespace-pre-wrap leading-relaxed">
              {streamText}
              <span className="animate-pulse">▌</span>
            </p>
          </Card>
        )}

        {!isGenerating && results.length > 0 && (
          <>
            <div className="flex flex-wrap gap-0 border-b border-border">
              {results.map((_, i) => (
                <button
                  key={i}
                  disabled={isSaving}
                  onClick={() => {
                    if (isSaving) return;
                    onSelectResult(i);
                    setViewMode('preview');
                  }}
                  className={`border-x border-t border-border px-4 py-2 text-xs font-bold transition-colors ${
                    isSaving ? 'opacity-60 cursor-not-allowed ' : ''
                  }${
                    selectedResult === i
                      ? 'bg-foreground text-background'
                      : 'bg-card text-foreground/70 hover:bg-accent/35'
                  }`}
                >
                  Phiên bản {i + 1}
                  {Number.isFinite(qualityScores[i]) && <span className="ml-1.5 text-xs opacity-80" title="Điểm chất lượng">{qualityScores[i]}%</span>}
                </button>
              ))}
            </div>

            {activeResult && (
              <Card className="manuscript-results gap-0 border border-border p-5 shadow-lift md:p-6">
                {/* Cột kết quả hẹp hơn cửa sổ nhiều nên không chia hàng theo md:, mỗi nhóm nằm trên một hàng riêng. */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div role="group" aria-label="Chế độ xem bài" className="inline-flex shrink-0 rounded-md border border-border bg-muted p-0.5">
                    {VIEW_MODES.map(({ mode, label, icon: ModeIcon }) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={viewMode === mode}
                        onClick={() => setViewMode(mode)}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                          viewMode === mode
                            ? 'bg-card text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground/80'
                        }`}
                      >
                        <ModeIcon className="h-3.5 w-3.5" /> {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="mr-1 whitespace-nowrap text-xs text-muted-foreground">{countWords(activeResult)} từ</span>
                    <button type="button" aria-label="Đánh giá tốt" className="rounded p-1.5 hover:bg-muted" onClick={() => toast.success('Đã đánh giá tốt!')}>
                      <ThumbsUp className="h-4 w-4 text-muted-foreground" />
                    </button>
                    <button type="button" aria-label="Đánh giá chưa tốt" className="rounded p-1.5 hover:bg-muted" onClick={() => toast.success('Cảm ơn phản hồi!')}>
                      <ThumbsDown className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>

                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <div className={`whitespace-nowrap rounded border px-2.5 py-1 text-xs font-bold ${qualityTone(activeQuality)}`}>
                    Chất lượng: {activeQuality}%
                  </div>
                  {plagiarism && (
                    <div className={`whitespace-nowrap rounded border px-2.5 py-1 text-xs font-bold ${plagiarismTone(externalSimilarity)}`}>
                      Đạo văn: {externalSimilarity}%
                    </div>
                  )}
                  {ownSimilarity >= OWN_SIMILARITY_NOTICE && (
                    <div
                      className="whitespace-nowrap rounded border border-border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"
                      title="So với các bài đã lưu của chính bạn, không tính là đạo văn"
                    >
                      Giống bài cũ của bạn: {ownSimilarity}%
                    </div>
                  )}
                </div>

                {viewMode === 'edit' ? (
                  <div className="overflow-hidden border border-border bg-card rounded-lg">
                    <Editor
                      {...tinymceEditorProps}
                      disabled={isSaving}
                      value={activeResult}
                      onEditorChange={(value: string) => onResultChange(selectedResult, value)}
                      init={{
                        ...tinymceBaseInit,
                        height: 320,
                        menubar: false,
                        branding: false,
                        plugins: 'lists link table code wordcount autoresize',
                        toolbar:
                          'undo redo | blocks | bold italic underline | bullist numlist | link table | removeformat | code',
                        content_style: EDITORIAL_EDITOR_CONTENT_STYLE,
                      }}
                    />
                  </div>
                ) : (
                  <div className="min-h-52 rounded-md border border-border bg-card p-4 sm:p-5">
                    {looksLikeHtml(activeResult) ? (
                      <div className="rich-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(activeResult) }} />
                    ) : (
                      <Markdown>{activeResult}</Markdown>
                    )}
                  </div>
                )}

                {onVerifySpecs && (
                  <div className="mt-4 rounded-md border border-border bg-muted/40 p-3">
                    <p className="mb-2 text-xs text-muted-foreground">So từng thông số trong bài với trang chính hãng của mẫu bạn chọn.</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Mẫu sản phẩm để kiểm chứng"
                        className="h-9 min-w-0 flex-1 basis-44 rounded-md border border-border bg-card px-2 text-sm"
                        value={specProductId}
                        disabled={isSaving || isVerifyingSpecs}
                        onChange={(event) => setSpecProductId(event.target.value)}
                      >
                        <option value="">
                          {specProductsError ? 'Không tải được danh sách mẫu' : 'Chọn mẫu sản phẩm'}
                        </option>
                        {specProducts.map(product => (
                          <option key={product.id} value={product.id}>{product.name}</option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        className="h-9 shrink-0"
                        disabled={!specProductId || isSaving || isVerifyingSpecs}
                        onClick={() => onVerifySpecs(activeResult, specProductId)}
                      >
                        <ShieldCheck className="mr-1 h-4 w-4" /> {isVerifyingSpecs ? 'Đang kiểm chứng...' : 'Kiểm chứng thông số'}
                      </Button>
                    </div>
                  </div>
                )}

                <Separator className="my-4" />

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => onCopy(activeResult)}>
                    <Copy className="w-4 h-4 mr-1" /> Sao chép
                  </Button>
                  <Button size="sm" variant="outline" disabled={isSaving} onClick={() => onSave(activeResult)}>
                    <Save className="w-4 h-4 mr-1" /> {isSaving ? 'Đang lưu...' : 'Lưu'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onDownload(activeResult)}>
                    <Download className="w-4 h-4 mr-1" /> Tải xuống
                  </Button>
                  <Button size="sm" variant="outline" disabled={isSaving} onClick={onRegenerate}>
                    <RefreshCw className="w-4 h-4 mr-1" /> Tạo lại
                  </Button>
                </div>

                {specVerification && (
                  <div className="mt-4">
                    <SpecVerificationPanel verification={specVerification} />
                  </div>
                )}
              </Card>
            )}
          </>
        )}
      </div>
    );
  }

  return <EditorialEmptyState title="Trang bản thảo đang chờ brief" description="Hoàn tất brief ở cột bên trái, chọn model rồi tạo các phiên bản. Kết quả có thể xem trước, chỉnh sửa và lưu ngay tại đây." />;
}
