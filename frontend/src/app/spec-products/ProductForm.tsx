import { useEffect, useRef, useState, type ChangeEvent, type ComponentProps, type FormEvent } from 'react';
import { ChevronDown, LoaderCircle, Upload } from 'lucide-react';
import { ConfirmDialog } from '@/app/components/admin/ConfirmDialog';
import { Button } from '@/app/components/ui/button';
import { Card } from '@/app/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/app/components/ui/collapsible';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/app/components/ui/radio-group';
import { Textarea } from '@/app/components/ui/textarea';
import { usePreviewSpecDocument, useSaveSpecProduct } from '@/hooks/queries/useSpecProductStore';
import { plagiarismService } from '@/services/plagiarismService';
import type { SpecDocumentPreview, SpecProductDetail, SpecProductGroup } from '@/services/specProductService';
import { ProductPreview } from './ProductPreview';
import {
  BRAND_MAX_LENGTH, EMPTY_PRODUCT_FORM, NAME_MAX_LENGTH, TEXT_MAX_LENGTH,
  describeFileError, describeProductError, fieldErrorsOf, formatNumber, pickChanges, toFormValues, toPayload, validateDocument, validateProductForm,
  type ProductFormErrors, type ProductFormValues,
} from './formRules';

const FILE_TYPES = ['.txt', '.docx', '.pdf'];

interface Props {
  /** Có khi sửa, vắng mặt khi thêm mới. */
  product?: SpecProductDetail;
  groups: SpecProductGroup[];
  onSaved: (product: SpecProductDetail) => void;
  onCancel: () => void;
}

export function ProductForm({ product, groups, onSaved, onCancel }: Props) {
  const [saved] = useState<ProductFormValues>(() => (product ? toFormValues(product) : EMPTY_PRODUCT_FORM));
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [previewed, setPreviewed] = useState<{ group: string; text: string; result: SpecDocumentPreview } | null>(null);
  const [isOptionsOpen, setIsOptionsOpen] = useState(Boolean(saved.aliases || saved.notToConfuse));
  const [isLeaving, setIsLeaving] = useState(false);
  const preview = usePreviewSpecDocument();
  const saving = useSaveSpecProduct();

  const formRef = useRef<HTMLFormElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const isFocusNeededRef = useRef(false);

  const changes = pickChanges(values, saved);
  const isDirty = Object.keys(changes).length > 0;
  // Chữ không đổi thì máy chủ giữ nguyên các đoạn đang lưu, nên không cần xem trước lại.
  const isDocumentSaved = Boolean(product) && !('text' in changes);
  const currentPreview = previewed?.text === values.text && previewed.group === values.group ? previewed.result : null;
  // Không cho lưu tài liệu chưa xem trước; tài liệu không tách được đoạn nào thì máy chủ cũng từ chối.
  const canSave = isDocumentSaved || Boolean(currentPreview?.passageCount);
  const isBusy = preview.isPending || saving.isPending;
  const failure = saving.error ?? preview.error;

  // Có lỗi thì đưa con trỏ tới ô sai đầu tiên.
  useEffect(() => {
    if (!isFocusNeededRef.current) return;
    isFocusNeededRef.current = false;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  // Màn hình hẹp: phần xem trước nằm dưới form, đọc xong thì đưa người dùng tới đó.
  useEffect(() => {
    const panel = previewRef.current;
    if (previewed && panel && panel.getBoundingClientRect().top > window.innerHeight * 0.4) panel.scrollIntoView({ block: 'start' });
  }, [previewed]);

  const setField = (field: keyof ProductFormValues, value: string) => {
    setValues(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: undefined }));
    preview.reset();
    saving.reset();
  };

  const showErrors = (found: ProductFormErrors) => {
    if (Object.keys(found).length === 0) return false;
    isFocusNeededRef.current = true;
    if (found.aliases || found.notToConfuse) setIsOptionsOpen(true);
    setErrors(found);
    return true;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    preview.reset();
    saving.reset();
    const onError = (error: Error) => { showErrors(fieldErrorsOf(error)); };

    if (!canSave) {
      if (showErrors(validateDocument(values))) return;
      const { group, text } = values;
      preview.mutate({ group, text }, { onSuccess: result => setPreviewed({ group, text, result }), onError });
      return;
    }

    if (showErrors(validateProductForm(values))) return;
    if (product && !isDirty) onCancel();
    else saving.mutate(product ? { id: product.id, changes } : { changes: toPayload(values) }, { onSuccess: onSaved, onError });
  };

  const field = (name: keyof ProductFormValues) => ({
    id: `product-${name}`,
    value: values[name],
    error: errors[name],
    onValueChange: (value: string) => setField(name, value),
  });

  return (
    // scroll-mb: thanh nút dính ở đáy, không để nó che ô đang được chọn bằng bàn phím.
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="[&_button]:scroll-mb-32 [&_input]:scroll-mb-32 [&_textarea]:scroll-mb-32">
      <div className="grid items-start gap-6 @4xl:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <Card className="min-w-0">
          <div className="space-y-5 p-4 @xl:p-5">
            <TextField {...field('name')} label="Tên sản phẩm" placeholder="Ví dụ: Galaxy Buds3 Pro" maxLength={NAME_MAX_LENGTH} />

            <fieldset>
              <legend id="product-group-label" className="mb-2 text-sm font-medium leading-none">Nhóm</legend>
              <RadioGroup
                aria-labelledby="product-group-label"
                aria-describedby={errors.group ? 'product-group-error' : undefined}
                className="flex flex-wrap gap-1.5 @xl:gap-2"
                value={values.group}
                onValueChange={value => setField('group', value)}
              >
                {groups.map(group => (
                  <Label key={group.id} className="h-10 cursor-pointer gap-1.5 rounded-sm border border-input px-2 @xl:gap-2 @xl:px-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
                    <RadioGroupItem value={group.id} aria-invalid={Boolean(errors.group)} /> {group.name}
                  </Label>
                ))}
              </RadioGroup>
              <FieldError id="product-group-error" message={errors.group} />
            </fieldset>

            <DocumentField {...field('text')} onReadingFile={() => { preview.reset(); saving.reset(); }} />

            <div className="grid gap-5 @6xl:grid-cols-2">
              <TextField {...field('brand')} label="Hãng" isOptional placeholder="Ví dụ: Samsung" maxLength={BRAND_MAX_LENGTH} />
              <TextField {...field('sourceUrl')} label="Link trang của hãng" isOptional type="url" inputMode="url" placeholder="https://" />
            </div>

            <Collapsible open={isOptionsOpen} onOpenChange={setIsOptionsOpen} className="border-t border-border pt-3">
              <CollapsibleTrigger className="group flex min-h-10 w-full items-center justify-between gap-2 rounded-sm text-left text-sm font-semibold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                Thêm tùy chọn
                <ChevronDown aria-hidden className="h-4 w-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-5 pt-3">
                <TextField
                  {...field('aliases')}
                  label="Tên gọi khác"
                  isOptional
                  hint="Các cách viết khác của chính sản phẩm này, để hệ thống nhận ra khi quảng cáo viết tắt. Cách nhau bằng dấu phẩy."
                  placeholder="Buds3 Pro, Buds 3 Pro"
                />
                <TextField
                  {...field('notToConfuse')}
                  label="Tên dễ nhầm"
                  isOptional
                  hint="Sản phẩm khác có tên gần giống, để hệ thống không lấy nhầm số. Cách nhau bằng dấu phẩy."
                  placeholder="Buds3, Buds FE"
                />
              </CollapsibleContent>
            </Collapsible>
          </div>
        </Card>

        <div ref={previewRef} className="min-w-0 scroll-mt-4 @4xl:sticky @4xl:top-6">
          <ProductPreview
            preview={currentPreview}
            isReading={preview.isPending}
            isOutdated={Boolean(previewed) && !currentPreview && !isDocumentSaved}
            savedPassageCount={isDocumentSaved ? product?.passageCount : undefined}
          />
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-border bg-background px-4 py-3 md:mx-0 md:px-0">
        {failure && (
          <p role="alert" className="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm leading-relaxed text-foreground">
            <span className="font-semibold text-destructive">{saving.error ? 'Chưa lưu được.' : 'Chưa xem trước được.'}</span>{' '}
            {describeProductError(failure)} Nội dung bạn nhập vẫn còn nguyên.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="lg" disabled={isBusy}>
            {isBusy && <LoaderCircle aria-hidden className="animate-spin" />}
            {preview.isPending ? 'Đang đọc tài liệu...' : saving.isPending ? 'Đang lưu...' : !canSave ? 'Xem trước' : product ? 'Lưu thay đổi' : 'Lưu sản phẩm'}
          </Button>
          <Button type="button" size="lg" variant="ghost" disabled={saving.isPending} onClick={() => (isDirty ? setIsLeaving(true) : onCancel())}>Hủy</Button>
        </div>
      </div>

      <ConfirmDialog
        open={isLeaving}
        onClose={() => setIsLeaving(false)}
        onConfirm={onCancel}
        title="Bỏ những gì vừa nhập?"
        description="Nội dung bạn vừa nhập chưa được lưu."
        confirmLabel="Bỏ"
        confirmVariant="warning"
      />
    </form>
  );
}

interface FieldProps {
  id: string;
  value: string;
  error?: string;
  onValueChange: (value: string) => void;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="mt-1.5 text-sm text-destructive">{message}</p> : null;
}

function TextField({ id, value, error, onValueChange, label, isOptional, hint, ...inputProps }: FieldProps & {
  label: string;
  isOptional?: boolean;
  hint?: string;
} & Pick<ComponentProps<'input'>, 'type' | 'inputMode' | 'placeholder' | 'maxLength'>) {
  return (
    <div>
      <Label htmlFor={id} className="mb-2 gap-1.5">
        {label}{isOptional && <span className="font-normal text-muted-foreground">(không bắt buộc)</span>}
      </Label>
      {hint && <p id={`${id}-hint`} className="mb-2 text-sm leading-relaxed text-muted-foreground">{hint}</p>}
      <Input
        {...inputProps}
        id={id}
        value={value}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
        onChange={event => onValueChange(event.target.value)}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Ô dán nội dung trang của hãng, hoặc lấy chữ từ tệp. */
function DocumentField({ id, value, error, onValueChange, onReadingFile }: FieldProps & { onReadingFile: () => void }) {
  const [readingName, setReadingName] = useState('');
  const [fileError, setFileError] = useState('');
  const [loaded, setLoaded] = useState<{ name: string; previousText: string } | null>(null);

  const handleTextChange = (text: string) => {
    setLoaded(null);
    setFileError('');
    onValueChange(text);
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    setLoaded(null);
    setFileError('');
    if (!FILE_TYPES.some(type => file.name.toLowerCase().endsWith(type))) {
      setFileError('Chỉ đọc được tệp .txt, .docx và .pdf.');
      return;
    }

    onReadingFile();
    setReadingName(file.name);
    try {
      const { text } = await plagiarismService.extractText(file);
      onValueChange(text);
      setLoaded({ name: file.name, previousText: value });
    } catch (cause) {
      setFileError(describeFileError(cause));
    } finally {
      setReadingName('');
    }
  };

  const isTooLong = value.trim().length > TEXT_MAX_LENGTH;

  return (
    <div>
      <Label htmlFor={id} className="mb-2">Nội dung trang thông số của hãng</Label>
      <ol id={`${id}-guide`} className="mb-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
        <li>Mở trang thông số của sản phẩm trên web của hãng.</li>
        <li>Chọn hết trang <span className="whitespace-nowrap">(Ctrl + A)</span>, rồi sao chép <span className="whitespace-nowrap">(Ctrl + C)</span>.</li>
        <li>Dán vào đây. <span className="text-foreground">Nhớ lấy cả phần chữ nhỏ cuối trang</span>, vì điều kiện thường nằm ở đó.</li>
      </ol>
      <Textarea
        id={id}
        value={value}
        readOnly={Boolean(readingName)}
        aria-invalid={Boolean(error) || isTooLong}
        aria-describedby={`${id}-guide ${id}-length${error ? ` ${id}-error` : ''}`}
        placeholder="Dán nội dung trang thông số vào đây"
        className="max-h-96 min-h-48"
        onChange={event => handleTextChange(event.target.value)}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p id={`${id}-length`} className={`text-xs tabular-nums ${isTooLong ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>
          {formatNumber(value.trim().length)}/{formatNumber(TEXT_MAX_LENGTH)} ký tự
        </p>
        <div>
          <input id={`${id}-file`} type="file" accept={FILE_TYPES.join(',')} className="peer sr-only" disabled={Boolean(readingName)} onChange={handleFile} />
          <Button asChild variant="outline" size="sm" className="peer-focus-visible:border-ring peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/35 peer-disabled:pointer-events-none peer-disabled:opacity-60">
            <label htmlFor={`${id}-file`} className="cursor-pointer">
              {readingName ? <LoaderCircle aria-hidden className="animate-spin" /> : <Upload aria-hidden />}
              {readingName ? 'Đang đọc tệp...' : 'Lấy từ tệp .txt, .docx, .pdf'}
            </label>
          </Button>
        </div>
      </div>
      <FieldError id={`${id}-error`} message={error} />
      {fileError && <p role="alert" className="mt-1.5 text-sm text-destructive">{fileError}</p>}
      <p role="status" className="mt-1.5 break-words text-sm text-muted-foreground empty:hidden">
        {readingName ? `Đang đọc ${readingName}.` : loaded ? `Đã lấy chữ từ ${loaded.name}${loaded.previousText.trim() ? ', thay cho nội dung cũ' : ''}.` : ''}
        {loaded?.previousText.trim() && (
          <>
            {' '}
            <button type="button" className="rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => handleTextChange(loaded.previousText)}>
              Lấy lại nội dung cũ
            </button>
          </>
        )}
      </p>
    </div>
  );
}
