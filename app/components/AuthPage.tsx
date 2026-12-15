"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles, UserRound } from "lucide-react";

export default function AuthPage() {
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(registering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registering ? { name, email, password } : { email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể hoàn tất yêu cầu.");
      window.location.assign("/dashboard");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể hoàn tất yêu cầu.");
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-art"><Link className="auth-brand" href="/"><span>あ</span> Japanese Learning</Link><div className="auth-art-content"><span className="eyebrow">YOUR LITTLE JAPANESE CORNER</span><h1>Ngôn ngữ mới,<br />một thế giới <i>mới.</i></h1><p>Học chậm rãi. Ghi nhớ tự nhiên. Tiến bộ theo cách của bạn.</p><div className="auth-art-kanji">学<span>ぶ</span></div></div><div className="auth-art-bottom">一歩ずつ、花が咲く。<span>✿</span></div></section>
      <section className="auth-form-side"><div className="auth-form-wrap"><span className="eyebrow">{registering ? "はじめまして · RẤT VUI ĐƯỢC GẶP BẠN" : "おかえり · CHÀO MỪNG BẠN TRỞ LẠI"}</span><h2>{registering ? "Bắt đầu hành trình." : "Ghé lại góc học tập."}</h2><p className="auth-subtitle">{registering ? "Tạo tài khoản để lưu tiến độ và học theo nhịp riêng." : "Đăng nhập để tiếp tục nơi bạn đã dừng lại."}</p>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          {registering && <label className="auth-field"><span>Họ và tên</span><div><UserRound size={17} /><input autoComplete="name" maxLength={60} onChange={(event) => setName(event.target.value)} placeholder="Tên bạn muốn được gọi" required value={name} /></div></label>}
          <label className="auth-field"><span>Email</span><div><Mail size={17} /><input autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="ban@email.com" required type="email" value={email} /></div></label>
          <label className="auth-field"><span>Mật khẩu</span><div><LockKeyhole size={17} /><input autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 8 : undefined} onChange={(event) => setPassword(event.target.value)} placeholder={registering ? "Ít nhất 8 ký tự" : "Nhập mật khẩu"} required type={showPassword ? "text" : "password"} value={password} /><button aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} className="password-toggle" onClick={() => setShowPassword((value) => !value)} type="button">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="button button-dark auth-submit" disabled={busy} type="submit">{busy ? "Đang xử lý…" : registering ? "Tạo tài khoản" : "Đăng nhập"} <ArrowRight size={16} /></button>
        </form>
        <p className="auth-switch">{registering ? "Đã có tài khoản?" : "Lần đầu ghé thăm?"} <button onClick={() => { setRegistering((value) => !value); setError(""); }}>{registering ? "Đăng nhập" : "Tạo tài khoản"}</button></p><div className="auth-privacy"><Sparkles size={14} /> Mật khẩu được mã hóa an toàn trước khi lưu.</div></div><Link className="auth-back-home" href="/">← Trở về trang chủ</Link></section>
    </div>
  );
}
