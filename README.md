# Japanese Learning

Góc học tiếng Nhật trực tuyến dành cho người mới bắt đầu và người học JLPT N5–N3. Ứng dụng có giao diện tiếng Việt, dùng PostgreSQL trên Neon và API chạy cùng Next.js.

## Chức năng hiện có

- Trang chủ responsive, điều hướng tới các khu vực học.
- Tra cứu từ vựng bằng tiếng Nhật, kana, romaji hoặc tiếng Việt; lọc theo chủ đề.
- Người dùng đăng nhập có thể tạo chủ đề độc lập và thêm nhiều từ vào kho chung; từ trùng được tự động bỏ qua.
- Thêm từ bằng chữ Nhật (hiragana, katakana hoặc kanji) cùng nghĩa tiếng Việt; cấp độ JLPT không hiển thị trong danh mục từ vựng.
- Đọc từ từ liên kết HTTPS công khai có cặp `日本語 - nghĩa tiếng Việt` hoặc bảng từ vựng tiếng Nhật–Việt; xem lại và chọn chủ đề riêng cho từng từ trước khi lưu. Giới hạn 1 MB và 1.000 từ mỗi lần, bỏ qua từ trùng. Không hỗ trợ liên kết nội bộ hoặc trang cần đăng nhập.
- Thẻ ngữ pháp có công thức, giải thích, lưu ý và ví dụ dịch nghĩa.
- Tra cứu Kanji theo cấp độ, âm On/Kun, bộ thủ và số nét.
- Phát âm từ tiếng Nhật bằng Web Speech API của trình duyệt (tùy trình duyệt/giọng đọc đã cài).
- Quiz trắc nghiệm có phản hồi và điểm cuối bài.
- Tạo tài khoản/đăng nhập; mật khẩu được băm, phiên đăng nhập đặt trong cookie HttpOnly.
- Đánh dấu từ yêu thích, đã thuộc hoặc cần ôn; flashcard lặp lại ngắt quãng.
- Dashboard ghi nhận từ đã học, lịch sử quiz, chuỗi ngày và hoạt động 7 ngày.

## Yêu cầu

- Node.js 22.12 trở lên và npm. Khuyến nghị Node.js 24 LTS.
- Một database PostgreSQL trên Neon (gói Free đủ cho chạy thử).

## Cài đặt và chạy local

```powershell
npm install
Copy-Item .env.example .env.local
```

Trong Neon, tạo project PostgreSQL rồi lấy hai connection string trong mục **Connect**: pooled và direct. Điền vào `.env.local`:

```text
DATABASE_URL=<pooled connection string>
DATABASE_URL_UNPOOLED=<direct connection string>
AUTH_SECRET=<chuỗi ngẫu nhiên dài>
```

Giữ tham số SSL do Neon cung cấp. Không commit `.env.local` hoặc chia sẻ connection string. Có thể tạo `AUTH_SECRET` trên PowerShell:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Khởi động ứng dụng:

```powershell
npm run dev
```

Trước khi chạy dev, script tự đồng bộ schema Prisma với PostgreSQL Neon bằng connection string direct. Kho từ vựng, ngữ pháp và Kanji bắt đầu trống; người dùng có thể thêm từ vựng mới sau khi đăng nhập. Mở `http://localhost:3000`.

Các lệnh tiện ích:

```powershell
npm run typecheck
npm run lint
npm run build
npm start
node --import tsx --test tests\vocabulary-import.test.ts
```

Prisma dùng Neon driver adapter. `DATABASE_URL` được dùng cho runtime qua connection pool; lệnh Prisma CLI dùng `DATABASE_URL_UNPOOLED` để kết nối trực tiếp. Lệnh `build` tạo Prisma Client; lệnh khởi động production chỉ chạy web server và không thay đổi schema. Trước khi deploy thay đổi schema, chạy `npm run db:push` với `DATABASE_URL_UNPOOLED` trỏ đến database cần cập nhật. Khi cần thao tác riêng với database:

```powershell
npm run db:push
```

Database SQLite `dev.db` cũ, nếu có, được giữ nguyên làm bản lưu local nhưng ứng dụng sau khi chuyển đổi sẽ không còn đọc file đó. Dữ liệu trong `dev.db` không tự chuyển sang Neon; database Neon bắt đầu riêng. Không dùng connection string production cho thử nghiệm nếu không muốn sửa dữ liệu live.

## Đưa website lên Internet (Render)

Repository có sẵn cấu hình [`render.yaml`](./render.yaml) cho Render Free. Tạo project Neon Free trước, sau đó chọn Render Blueprint và kết nối repository. Điền connection string pooled của Neon vào `DATABASE_URL`, direct vào `DATABASE_URL_UNPOOLED`; Render tự tạo `AUTH_SECRET`. Trước lần deploy đầu tiên hoặc khi schema thay đổi, chạy `npm run db:push` với `DATABASE_URL_UNPOOLED` trỏ đến Neon. Không chạy lệnh cập nhật schema trong lúc khởi động dịch vụ để web server có thể sẵn sàng nhanh chóng. Không cần persistent disk vì database được lưu trên Neon.

Render Free có thể đưa website vào trạng thái ngủ sau khoảng 15 phút không có truy cập, nên lần mở tiếp theo có thể khởi động chậm. Neon Free cũng có giới hạn sử dụng. Các dữ liệu SQLite cũ không được tự động import; cần tự chuyển dữ liệu riêng nếu muốn giữ tài khoản hoặc nội dung cũ.

Để có thể tạo deployment, cần đưa thư mục này lên một repository GitHub/GitLab mà bạn sở hữu rồi kết nối repository đó trong Render Dashboard. Sau khi deploy hoàn tất, Render sẽ cấp URL công khai. Không đưa mật khẩu hoặc token hosting vào repository.

Nếu Next.js báo binary SWC Windows không hợp lệ, đóng server rồi cài lại riêng gói SWC bị lỗi và dependencies:

```powershell
Remove-Item -Recurse -Force .\node_modules\@next\swc-win32-x64-msvc
npm install
```

## API chính

- `GET /api/learning?type=vocabulary|grammar|kanji&q=...&level=N5` (giao diện từ vựng chỉ lọc theo chủ đề; bộ lọc cấp độ vẫn dùng cho ngữ pháp và Kanji)
- `GET /api/topics`, `POST /api/topics` (POST yêu cầu đăng nhập) để xem/tạo chủ đề; chủ đề cũ gắn với từ vựng vẫn được giữ
- `POST /api/vocabulary` (yêu cầu đăng nhập) để thêm nhiều cặp từ Nhật–Việt vào chủ đề đã có
- `POST /api/vocabulary/import` (yêu cầu đăng nhập) để đọc cặp từ hoặc bảng từ vựng Nhật–Việt từ liên kết HTTPS công khai (tối đa 1.000 từ); lưu các từ đã gán chủ đề qua `POST /api/vocabulary`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/progress/:vocabularyId` với `favorite`, `learned`, `review`, `correct` hoặc `incorrect`
- `GET /api/dashboard`, `GET /api/review`, `POST /api/quiz/results`

Các thao tác cá nhân yêu cầu đăng nhập. Tài khoản không đăng nhập không thể thêm nội dung vào kho từ vựng chung. `DATABASE_URL` và `DATABASE_URL_UNPOOLED` là thông tin bí mật; chỉ lưu trong biến môi trường local/Render, không đưa vào repository.

## Giới hạn của bản cốt lõi

Chưa bao gồm trang quản trị, gửi email đặt lại mật khẩu hoặc dịch vụ lưu ảnh bên ngoài. Các gói miễn phí phù hợp cho học tập và chạy thử; với lưu lượng cao hoặc yêu cầu dịch vụ luôn hoạt động, nên chuyển sang gói trả phí.
