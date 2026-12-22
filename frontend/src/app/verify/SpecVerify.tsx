'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LoaderCircle, PencilLine, ShieldCheck } from 'lucide-react';
import { Layout } from '@/app/components/Layout';
import { Markdown } from '@/app/components/common/Markdown';
import { SpecVerificationPanel } from '@/app/components/generator/SpecVerificationPanel';
import { CHECKABLE_SPECS, LABEL_META, LABEL_ORDER } from '@/app/components/spec/specLabels';
import { Button } from '@/app/components/ui/button';
import { Card } from '@/app/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/app/components/ui/tabs';
import { Textarea } from '@/app/components/ui/textarea';
import { useAuth } from '@/app/contexts/AuthContext';
import { useContent, useSpecProducts } from '@/hooks/queries/useContents';
import { useSavedSpecVerification, useTextSpecVerification } from '@/hooks/queries/useSpecVerification';
import { Link } from '@/lib/next-router-compat';
import { htmlToPlainText } from '@/lib/richText';
import { SPEC_TEXT_MAX_LENGTH } from '@/services/specVerificationService';
import { ArticlePicker } from './ArticlePicker';
import { ProductPicker } from './ProductPicker';
import { detectProduct } from './detectProduct';
import { useVerifyDraft } from './useVerifyDraft';
import { describeVerifyError } from './verifyError';

type VerifyMode = 'text' | 'saved';

const USUAL_MAX_SECONDS = 90;

const formatNumber = (value: number) => value.toLocaleString('vi-VN');

// Bài đang chọn nằm trên đường dẫn, nên mở bài để sửa rồi bấm quay lại vẫn thấy đúng bài đó.
function setAddress(contentId: string, productId = '') {
  const params = new URLSearchParams();
  if (contentId) params.set('contentId', contentId);
  if (contentId && productId) params.set('productId', productId);
  const query = params.toString();
  window.history.replaceState(null, '', query ? `${window.location.pathname}?${query}` : window.location.pathname);
}

export function SpecVerify() {
  const { user } = useAuth();
  const ownerId = user?.id ?? '';
  const searchParams = useSearchParams();
  const contentId = searchParams.get('contentId') ?? '';
  const addressProductId = searchParams.get('productId') ?? '';
  const [draft, updateDraft] = useVerifyDraft(ownerId);
  const [mode, setMode] = useState<VerifyMode>(contentId ? 'saved' : 'text');
  const isSavedMode = mode === 'saved';

  // /verify?productId=... là lúc vừa thêm sản phẩm xong: chọn sẵn sản phẩm đó cho đúng bài đang làm dở.
  useEffect(() => {
    if (contentId || !addressProductId) return;
    if (draft.returnContentId) {
      setMode('saved');
      setAddress(draft.returnContentId, addressProductId);
    } else {
      updateDraft({ productId: addressProductId });
      setAddress('');
    }
    // Chỉ xét đường dẫn lúc mở trang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const article = useContent(contentId);
  const products = useSpecProducts();
  const savedRun = useSavedSpecVerification(contentId);
  const textRun = useTextSpecVerification(ownerId);
  const run = isSavedMode ? savedRun : textRun;

  const articleText = useMemo(() => htmlToPlainText(article.data?.content ?? ''), [article.data?.content]);
  const text = isSavedMode ? articleText : draft.text;
  const mentioned = useMemo(() => detectProduct(text, products.data ?? []), [text, products.data]);

  const savedVerification = article.data?.specVerification ?? null;
  const verification = isSavedMode ? savedVerification : textRun.checked?.verification ?? null;

  // Thứ tự ưu tiên: người dùng chọn, sản phẩm của lần kiểm đã lưu, tên nhắc trong bài.
  const findProduct = (id?: string) => products.data?.find(product => product.id === id);
  const product = findProduct(isSavedMode ? addressProductId : draft.productId)
    ?? (isSavedMode ? findProduct(savedVerification?.productId) : undefined)
    ?? mentioned
    ?? undefined;

  const extraLength = isSavedMode ? 0 : draft.text.length - SPEC_TEXT_MAX_LENGTH;
  const blockedReason = getBlockedReason();
  const resultRef = useRef<HTMLDivElement>(null);
  const isRevealNeededRef = useRef(false);

  // Màn hình hẹp: phần kết quả nằm dưới, vừa bấm kiểm chứng thì đưa người dùng tới đó để thấy đang chạy.
  useEffect(() => {
    const result = resultRef.current;
    if (!run.isPending || !isRevealNeededRef.current || !result) return;
    isRevealNeededRef.current = false;
    if (result.getBoundingClientRect().top > window.innerHeight * 0.4) result.scrollIntoView({ block: 'start' });
  }, [run.isPending]);

  function getBlockedReason() {
    if (isSavedMode && !contentId) return 'Chọn một bài để bắt đầu.';
    if (isSavedMode && !article.data) return article.isError ? 'Bài này chưa mở được.' : 'Đang mở bài...';
    if (!text.trim()) return isSavedMode ? 'Bài này chưa có nội dung.' : 'Nhập quảng cáo để bắt đầu.';
    if (extraLength > 0) return `Bài đang dài hơn mức cho phép ${formatNumber(extraLength)} ký tự.`;
    if (!product) return 'Chọn sản phẩm để so.';
    return '';
  }

  const selectProduct = (productId: string) => {
    if (isSavedMode) setAddress(contentId, productId);
    else updateDraft({ productId });
  };

  const handleVerify = () => {
    if (blockedReason || !product) return;
    isRevealNeededRef.current = true;
    if (isSavedMode) savedRun.verify(product.id);
    else textRun.verify(draft.text, product.id);
  };

  return (
    <Layout>
      <div className="mx-auto max-w-[1450px] p-4 md:p-7 lg:p-9">
        <div className="mb-6 border-b border-border pb-5">
          <h1 className="studio-page-title text-foreground">Kiểm chứng quảng cáo</h1>
          <p className="mt-3 max-w-[70ch] text-sm leading-7 text-muted-foreground">So từng con số trong quảng cáo với trang chính hãng, rồi chỉ ra câu nào cần sửa.</p>
        </div>

        <div className="@container">
          <div className="grid items-start gap-6 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="min-w-0 @4xl:sticky @4xl:top-6">
              <Card>
                <section aria-labelledby="verify-article" className="p-4 @xl:p-5">
                  <h2 id="verify-article" className="mb-3 text-base font-semibold text-foreground">Quảng cáo cần kiểm</h2>
                  <Tabs value={mode} onValueChange={value => setMode(value as VerifyMode)} className="gap-3">
                    <TabsList className="h-10 w-full">
                      <TabsTrigger value="text">Tự nhập</TabsTrigger>
                      <TabsTrigger value="saved">Bài đã tạo</TabsTrigger>
                    </TabsList>
                    <TabsContent value="text">
                      <Textarea
                        aria-label="Nội dung quảng cáo"
                        aria-describedby="verify-text-length"
                        aria-invalid={extraLength > 0}
                        placeholder="Dán hoặc gõ quảng cáo vào đây"
                        className="max-h-96 min-h-48"
                        value={draft.text}
                        onChange={event => updateDraft({ text: event.target.value })}
                      />
                      <p id="verify-text-length" className={`mt-1.5 text-xs tabular-nums ${extraLength > 0 ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>
                        {formatNumber(draft.text.length)}/{formatNumber(SPEC_TEXT_MAX_LENGTH)} ký tự
                      </p>
                    </TabsContent>
                    <TabsContent value="saved">
                      {contentId ? (
                        <ChosenArticle article={article} contentId={contentId} onChange={() => setAddress('')} />
                      ) : (
                        <ArticlePicker onSelect={id => setAddress(id)} onEnterText={() => setMode('text')} />
                      )}
                    </TabsContent>
                  </Tabs>
                </section>

                <section aria-labelledby="verify-product" className="border-t border-border p-4 @xl:p-5">
                  <h2 id="verify-product" className="mb-3 text-base font-semibold text-foreground">Sản phẩm để so</h2>
                  <ProductPicker
                    products={products.data ?? []}
                    isLoading={products.isLoading}
                    isError={products.isError}
                    selected={product}
                    mentioned={mentioned}
                    onSelect={selectProduct}
                    onRetry={() => products.refetch()}
                    onLeaveToAdd={() => updateDraft({ returnContentId: isSavedMode ? contentId : '' })}
                  />
                  <Button
                    type="button"
                    size="lg"
                    className="mt-4 w-full"
                    disabled={Boolean(blockedReason) || run.isPending}
                    aria-describedby="verify-blocked"
                    onClick={handleVerify}
                  >
                    <ShieldCheck aria-hidden />
                    {run.isPending ? 'Đang kiểm chứng...' : verification ? 'Kiểm chứng lại' : 'Kiểm chứng'}
                  </Button>
                  <p id="verify-blocked" className="mt-2 text-sm text-muted-foreground empty:hidden">{run.isPending ? '' : blockedReason}</p>
                </section>
              </Card>
            </div>

            <div ref={resultRef} className={`min-w-0 scroll-mt-4 space-y-4 ${run.isPending ? 'min-h-screen @4xl:min-h-0' : ''}`}>
              <p role="status" className="sr-only">
                {run.isPending ? 'Đang kiểm chứng.' : verification ? `Có kết quả cho ${verification.results.length} câu có thông số.` : ''}
              </p>
              {run.isPending ? (
                <Waiting startedAt={run.startedAt} productName={findProduct(run.productId)?.name} isSaved={isSavedMode} />
              ) : (
                <>
                  {run.error && (
                    <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm leading-relaxed">
                      <p className="font-semibold text-destructive">Chưa kiểm chứng được</p>
                      <p className="mt-1 text-foreground">{describeVerifyError(run.error)} Nội dung của bạn vẫn còn nguyên.</p>
                      <Button type="button" size="sm" variant="outline" className="mt-3" disabled={Boolean(blockedReason)} onClick={handleVerify}>Thử lại</Button>
                    </div>
                  )}
                  {verification ? (
                    <>
                      <OutdatedNote
                        isTextChanged={!isSavedMode && textRun.checked?.text !== draft.text}
                        isProductChanged={Boolean(product) && product?.id !== verification.productId}
                      />
                      <SpecVerificationPanel verification={verification} />
                    </>
                  ) : !run.error && <LabelGuide />}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

function ChosenArticle({ article, contentId, onChange }: {
  article: ReturnType<typeof useContent>;
  contentId: string;
  onChange: () => void;
}) {
  const changeButton = <Button type="button" size="sm" variant="outline" onClick={onChange}>Chọn bài khác</Button>;

  if (article.isError) {
    return (
      <div role="alert" className="rounded-md border border-border p-4 text-sm">
        <p className="font-semibold text-foreground">Không mở được bài này</p>
        <p className="mt-1 text-muted-foreground">Bài có thể đã bị xóa, hoặc kết nối đang lỗi.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => article.refetch()}>Tải lại</Button>
          {changeButton}
        </div>
      </div>
    );
  }

  if (!article.data) return <p role="status" className="rounded-md border border-border p-4 text-sm text-muted-foreground">Đang mở bài...</p>;

  return (
    <div>
      <p className="break-words font-semibold leading-snug text-foreground">{article.data.title}</p>
      {article.data.createdAt && <p className="mt-0.5 text-xs text-muted-foreground">Tạo lúc {article.data.createdAt}</p>}
      <div
        role="region"
        aria-label="Nội dung bài"
        tabIndex={0}
        className="mt-3 max-h-80 overflow-y-auto rounded-md border border-border bg-surface-muted p-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Markdown>{article.data.content}</Markdown>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {changeButton}
        <Button asChild size="sm" variant="outline">
          <Link to={`/contents/${contentId}`}><PencilLine aria-hidden /> Mở bài để sửa</Link>
        </Button>
      </div>
    </div>
  );
}

function Waiting({ startedAt, productName, isSaved }: { startedAt: number; productName?: string; isSaved: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));

  return (
    <div className="flex items-start gap-3 rounded-md border border-border bg-card p-4">
      <LoaderCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-primary" />
      <div className="min-w-0 text-sm leading-relaxed">
        <p className="font-semibold text-foreground">Đang so với trang của hãng{productName ? ` về ${productName}` : ''}</p>
        <p className="tabular-nums text-foreground">Đã chạy {seconds} giây.</p>
        <p className="text-muted-foreground">
          {seconds > USUAL_MAX_SECONDS ? 'Lần này lâu hơn thường lệ, tối đa là 3 phút.' : 'Thường mất 40–90 giây.'}
          {isSaved && ' Bạn có thể xem bài khác, kết quả sẽ được lưu cùng bài này.'}
        </p>
      </div>
    </div>
  );
}

function OutdatedNote({ isTextChanged, isProductChanged }: { isTextChanged: boolean; isProductChanged: boolean }) {
  if (!isTextChanged && !isProductChanged) return null;

  return (
    <p className="rounded-md border border-warning/60 bg-warning/15 px-4 py-3 text-sm leading-relaxed text-foreground">
      {isTextChanged ? 'Bạn đã sửa bài sau lần kiểm này.' : 'Bạn đã đổi sang sản phẩm khác sau lần kiểm này.'} Bấm “Kiểm chứng lại” để có kết quả mới.
    </p>
  );
}

/** Trước khi có kết quả: cho biết bốn nhãn nghĩa là gì và hệ thống kiểm được những gì. */
function LabelGuide() {
  return (
    <section aria-labelledby="verify-guide" className="rounded-md border border-dashed border-border p-4 text-sm leading-relaxed @xl:p-5">
      <h2 id="verify-guide" className="text-base font-semibold text-foreground">Kết quả sẽ hiện ở đây</h2>
      <p className="mt-1 text-muted-foreground">Mỗi câu có thông số sẽ nhận một trong bốn nhãn:</p>
      <dl className="mt-3 space-y-2.5">
        {LABEL_ORDER.map(label => {
          const { icon: Icon, iconClassName, text, meaning } = LABEL_META[label];
          return (
            <div key={label} className="flex items-start gap-2.5">
              <Icon aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${iconClassName}`} />
              <div>
                <dt className="inline font-semibold text-foreground">{text}: </dt>
                <dd className="inline text-muted-foreground">{meaning}</dd>
              </div>
            </div>
          );
        })}
      </dl>
      <p className="mt-4 border-t border-border pt-3 text-muted-foreground">Kiểm được các con số về {CHECKABLE_SPECS}.</p>
    </section>
  );
}
