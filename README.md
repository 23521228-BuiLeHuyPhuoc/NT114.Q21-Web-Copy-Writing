# CopyPro AI Copywriter

[![CI](https://github.com/23521228-BuiLeHuyPhuoc/NT114.Q21-Web-Copy-Writing/actions/workflows/ci.yml/badge.svg)](https://github.com/23521228-BuiLeHuyPhuoc/NT114.Q21-Web-Copy-Writing/actions/workflows/ci.yml)
[![CD](https://github.com/23521228-BuiLeHuyPhuoc/NT114.Q21-Web-Copy-Writing/actions/workflows/cd.yml/badge.svg)](https://github.com/23521228-BuiLeHuyPhuoc/NT114.Q21-Web-Copy-Writing/actions/workflows/cd.yml)

## Tổng quan

CopyPro là website AI Copywriter hỗ trợ tạo và quản lý nội dung marketing theo loại bài viết, ngành nghề, giọng điệu, độ dài và từ khóa. Hệ thống gồm khu vực Customer và Admin, đồng thời hỗ trợ:

- Tạo nhiều phiên bản nội dung bằng các mô hình AI.
- Chấm điểm chất lượng và tự động giảm điểm dựa trên tỷ lệ đạo văn.
- Kiểm tra đạo văn bằng Exact match, N-gram, word overlap và embeddings.
- Quản lý content, project, template, thông báo, gói dịch vụ và thanh toán.
- Tạo dataset và fine-tuning mô hình qua OpenAI hoặc Vertex AI.

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js, RESTful API, Joi, JWT, HTTP-only Cookie |
| Database | MongoDB, Mongoose |
| AI | Gemini, Vertex AI, GPT-4 free, Groq, Llama |
| Đạo văn | Exact match, N-gram, Jaccard, cosine similarity, SerpApi, Common Crawl |
| Dịch vụ khác | Cloudinary, Nodemailer, VNPay, ZaloPay, VietQR |

## Production

Website: [https://nt-114-q21-web-copy-writing.vercel.app](https://nt-114-q21-web-copy-writing.vercel.app)

## CI/CD

```text
push / pull request
   │
   ├─ CI (GitHub Actions, .github/workflows/ci.yml)
   │    ├─ Frontend: yarn install → tsc --noEmit → vitest → next build
   │    └─ Backend:  yarn install → node --check → plagiarism scoring + smoke test
   │
   └─ Vercel Git integration
        ├─ nhánh main  → deploy Production (frontend + backend)
        └─ nhánh khác  → deploy Preview
              │
              └─ CD (GitHub Actions, .github/workflows/cd.yml)
                   chạy khi Vercel báo deploy xong: gọi /, /about của frontend
                   và /api/health của backend, thử lại tối đa 6 lần
```

- **CI** chạy trên mọi lần push và trên pull request từ fork. Chạy lại tay: tab Actions → CI → Run workflow.
- **Backend smoke test** (`backend/scripts/smokeTest.js`) khởi động Express trong bộ nhớ, không cần MongoDB hay `.env`. Chạy ở máy: `yarn --cwd backend test`.
- **CD** kiểm tra domain production cố định với Production, và URL riêng của bản deploy với Preview. Preview đang bật Vercel Deployment Protection thì được ghi chú "protected" rồi bỏ qua, không báo lỗi. Đổi domain production bằng biến repository `FRONTEND_URL` và `BACKEND_URL` (Settings → Secrets and variables → Actions → Variables). Kiểm tra production bất kỳ lúc nào: Actions → CD → Run workflow.
- **Chặn code lỗi lên production:** trong Settings → Branches, thêm rule cho `main`: bắt buộc pull request và bắt buộc 2 check `Frontend · type-check, test, build` và `Backend · syntax, tests, smoke` pass. Khi đó Vercel chỉ deploy production từ code đã qua CI.

## Tài khoản demo

| Vai trò | Trang đăng nhập | Email | Mật khẩu |
| --- | --- | --- | --- |
| Customer | [Customer Login](https://nt-114-q21-web-copy-writing.vercel.app/login) | `customer@copypro.vn` | `customer123` |
| Super Admin | [Admin Login](https://nt-114-q21-web-copy-writing.vercel.app/admin/login) | `admin@copypro.vn` | `admin123` |
