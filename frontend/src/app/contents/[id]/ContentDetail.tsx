import { useEffect, useRef, useState } from 'react';
import { Editor } from '@tinymce/tinymce-react';
import { useNavigate, useParams } from '@/lib/next-router-compat';
import {
  ArrowLeft,
  Calendar,
  Copy,
  Download,
  Edit2,
  RefreshCw,
  Save,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { Layout } from '@/app/components/Layout';
import { Card } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Badge } from '@/app/components/ui/badge';
import { useContent, useDeleteContent, useUpdateContent } from '@/hooks/queries/useContents';
import { Markdown } from '@/app/components/common/Markdown';
import { htmlToPlainText, looksLikeHtml, sanitizeHtml } from '@/lib/richText';
import { tinymceBaseInit, tinymceEditorProps } from '@/lib/tinymce';
import { EDITORIAL_EDITOR_CONTENT_STYLE } from '@/lib/editorialContentStyles';
import { EditorialEmptyState } from '@/app/components/EditorialArtwork';
import { SpecVerificationPanel } from '@/app/components/generator/SpecVerificationPanel';

export function CustomerContentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: content, isError, error, isLoading, refetch } = useContent(id ?? '');
  const deleteContent = useDeleteContent();
  const updateContent = useUpdateContent();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const isSavingRef = useRef(false);
  const isDeletingRef = useRef(false);
  const isBusy = updateContent.isPending || deleteContent.isPending;

  useEffect(() => {
    if (!content || isEditing) return;
    setEditTitle(content.title);
    setEditContent(content.content);
  }, [content, isEditing]);

  const handleStartEdit = () => {
    if (!content) return;
    setEditTitle(content.title);
    setEditContent(content.content);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (content) {
      setEditTitle(content.title);
      setEditContent(content.content);
    }
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    if (!id || isSavingRef.current || isDeletingRef.current || isBusy) return;

    const title = editTitle.trim();
    const outputText = editContent.trim();
    const plainText = htmlToPlainText(outputText).trim();

    if (!title || !plainText) {
      toast.error('Tiêu đề và nội dung không được để trống');
      return;
    }

    if (outputText.length > 60000) {
      toast.error('Nội dung tối đa 60.000 ký tự');
      return;
    }

    isSavingRef.current = true;
    try {
      await updateContent.mutateAsync({
        id,
        payload: { title, outputText },
      });
      setIsEditing(false);
      toast.success('Đã lưu chỉnh sửa!');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Không thể lưu chỉnh sửa';
      toast.error(message);
    } finally {
      isSavingRef.current = false;
    }
  };

  const handleShareFacebook = () => {
    if (!content || typeof window === 'undefined') return;

    const shareUrl = new URL('https://www.facebook.com/sharer/sharer.php');
    shareUrl.searchParams.set('u', window.location.href);
    shareUrl.searchParams.set('quote', `${content.title}\n\n${content.content.slice(0, 280)}`);

    const opened = window.open(shareUrl.toString(), 'facebook-share', 'width=640,height=720');
    if (opened) {
      opened.opener = null;
      opened.focus();
      toast.success('Đã mở Facebook để chia sẻ');
      return;
    }

    navigator.clipboard.writeText(window.location.href);
    toast.error('Trình duyệt đã chặn cửa sổ chia sẻ. Đã sao chép liên kết.');
  };

  const handleDelete = async () => {
    if (!id || isDeletingRef.current || isSavingRef.current || isBusy) return;

    isDeletingRef.current = true;
    try {
      await deleteContent.mutateAsync(id);
      toast.success('Đã đưa nội dung vào thùng rác!');
      navigate('/contents');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Không thể xóa nội dung';
      toast.error(message);
    } finally {
      isDeletingRef.current = false;
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="mx-auto max-w-6xl p-4 md:p-7 lg:p-9">
          <Card className="paper-noise border-2 border-foreground p-10 text-center text-muted-foreground">Đang mở bản thảo...</Card>
        </div>
      </Layout>
    );
  }

  if (isError || !content) {
    const isNotFound = !id || (error as any)?.response?.status === 404 || (error as any)?.response?.status === 403;
    return (
      <Layout>
        <div className="mx-auto max-w-6xl p-4 md:p-7 lg:p-9">
          <Button variant="ghost" className="mb-4 text-foreground/70" onClick={() => navigate('/contents')}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Quay lại danh sách
          </Button>
          <EditorialEmptyState
            title={isNotFound ? 'Không tìm thấy bản thảo' : 'Không thể tải bản thảo'}
            description={
              isNotFound
                ? 'Nội dung không tồn tại hoặc tài khoản hiện tại không có quyền truy cập.'
                : error instanceof Error
                  ? error.message
                  : 'Đã có lỗi xảy ra khi kết nối máy chủ. Vui lòng thử lại.'
            }
            action={
              !isNotFound ? (
                <Button variant="outline" size="sm" onClick={() => refetch()}>
                  Thử lại
                </Button>
              ) : undefined
            }
          />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto max-w-6xl p-4 md:p-7 lg:p-9">
        <Button variant="ghost" className="mb-4 text-foreground/70" onClick={() => navigate('/contents')}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Quay lại danh sách
        </Button>

        <div className="mb-7 flex flex-col justify-between gap-5 border-b-2 border-foreground pb-6 md:flex-row md:items-end">
          <div className="min-w-0 max-w-4xl flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge className="bg-primary/10 text-primary border-0">Đã xuất bản</Badge>
              <Badge className="bg-muted text-foreground/70 border-0">{content.type}</Badge>
              <Badge className="max-w-full whitespace-normal bg-success/15 text-left text-success border-0 leading-tight" title={content.model}>{content.model}</Badge>
            </div>
            {isEditing ? (
              <Input
                value={editTitle}
                disabled={isBusy}
                onChange={event => setEditTitle(event.target.value)}
                className="h-11 max-w-3xl text-xl font-bold"
                maxLength={160}
              />
            ) : (
              <h1 className="break-words font-display text-2xl font-bold leading-tight tracking-[-.02em] text-foreground sm:text-3xl lg:text-4xl">{content.title}</h1>
            )}
            <p className="text-sm text-muted-foreground mt-1">
              <Calendar className="w-3 h-3 inline mr-1" />{content.createdAt} · {content.industry}
              {content.project ? ` · ${content.project}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={isEditing ? handleCancelEdit : handleStartEdit}
            >
              {isEditing ? <X className="w-4 h-4 mr-1.5" /> : <Edit2 className="w-4 h-4 mr-1.5" />}
              {isEditing ? 'Hủy' : 'Chỉnh sửa'}
            </Button>
            <Button variant="outline" size="sm" disabled={isBusy} onClick={handleShareFacebook}>
              <Share2 className="w-4 h-4 mr-1.5" /> Facebook
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              aria-label="Xóa bài viết"
              disabled={isBusy}
              onClick={handleDelete}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="grid gap-6 min-[1280px]:grid-cols-3">
          <div className="space-y-4 min-[1280px]:col-span-2">
            <Card className="paper-noise border-2 border-foreground p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-foreground">Nội dung</h3>
                <div className="flex gap-2">
                  {isEditing ? (
                    <Button size="sm" onClick={handleSaveEdit} disabled={isBusy}>
                      <Save className="w-3.5 h-3.5 mr-1.5" /> Lưu
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={isBusy} onClick={() => { navigator.clipboard.writeText(content.content); toast.success('Đã sao chép!'); }}>
                      <Copy className="w-3.5 h-3.5 mr-1.5" /> Sao chép
                    </Button>
                  )}
                  <Button size="sm" variant="outline" disabled={isBusy}><Download className="w-3.5 h-3.5 mr-1.5" /> Tải xuống</Button>
                </div>
              </div>
              {isEditing ? (
                <div className="overflow-hidden rounded-lg border border-border bg-card">
                  <Editor
                    {...tinymceEditorProps}
                    disabled={isBusy}
                    value={editContent}
                    init={{
                      ...tinymceBaseInit,
                      height: 420,
                      menubar: 'edit insert view format table tools',
                      statusbar: true,
                      plugins: 'autolink lists link table code wordcount autoresize preview searchreplace visualblocks fullscreen',
                      toolbar: 'undo redo | blocks | bold italic underline blockquote | alignleft aligncenter alignright | bullist numlist | link table | removeformat | preview fullscreen code',
                      content_style: EDITORIAL_EDITOR_CONTENT_STYLE,
                    }}
                    onEditorChange={(value: string) => setEditContent(value)}
                  />
                </div>
              ) : (
                <div className="bg-surface-muted rounded-xl p-5 border text-sm text-foreground leading-relaxed">
                  {looksLikeHtml(content.content) ? (
                    <div className="rich-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(content.content) }} />
                  ) : (
                    <Markdown>{content.content}</Markdown>
                  )}
                </div>
              )}
            </Card>

            {content.specVerification && (
              <Card className="p-6">
                <SpecVerificationPanel verification={content.specVerification} />
              </Card>
            )}

            <Card className="p-6">
              <h3 className="font-semibold text-foreground mb-4">Phiên bản</h3>
              <div className="flex gap-3">
                {content.versions.map(v => (
                  <div key={v.id} className={`flex-1 p-3 rounded-xl border-2 ${v.selected ? 'border-primary bg-primary/5' : 'border-border'}`}>
                    <p className="text-sm font-semibold text-foreground">{v.label}</p>
                    <p className="text-xs text-muted-foreground mt-1">Chất lượng: <span className="text-primary font-semibold">{v.quality}%</span></p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6 bg-primary/5 border-primary/20">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Tạo lại nội dung</h3>
                  <p className="text-sm text-foreground/70">Quay lại generator để tạo phiên bản mới với cấu hình tương tự.</p>
                </div>
                <Button onClick={() => navigate('/generate')}>
                  <RefreshCw className="w-4 h-4 mr-2" /> Tạo lại
                </Button>
              </div>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="font-semibold text-foreground mb-4">Thông tin chi tiết</h3>
              <div className="space-y-3">
                {[
                  { label: 'Ngành nghề', value: content.industry },
                  { label: 'Loại nội dung', value: content.type },
                  { label: 'Tone giọng', value: content.tone || 'Không có' },
                  { label: 'Model AI', value: content.model },
                  { label: 'Số từ', value: `${content.words} từ` },
                  { label: 'Tokens', value: content.tokens ? content.tokens.toString() : '0' },
                  { label: 'Thời gian xử lý', value: content.latency },
                  { label: 'Dự án', value: content.project || 'Không có' },
                ].map((item) => (
                  <div key={item.label} className="flex justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className="font-medium text-foreground text-right break-words">{item.value}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-semibold text-foreground mb-3">Điểm chất lượng</h3>
              <div className="text-center py-4">
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-success/15 mb-3">
                  <span className="text-2xl font-bold text-primary">{content.quality}%</span>
                </div>
                <p className="text-sm text-foreground/70">Chất lượng tốt</p>
                <div className="flex items-center justify-center gap-1 mt-2">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className={`w-4 h-4 ${i < 4 ? 'text-warning fill-warning' : 'text-muted-foreground/60'}`} />
                  ))}
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-semibold text-foreground mb-3">Thời gian</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Tạo lúc</span>
                  <span className="text-foreground text-right">{content.createdAt}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Cập nhật</span>
                  <span className="text-foreground text-right">{content.updatedAt}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
