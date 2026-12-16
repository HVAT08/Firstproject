"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  BookOpen,
  GraduationCap,
  House,
  Languages,
  Menu,
  Plus,
  Search,
  Sparkles,
  Target,
  X,
} from "lucide-react";

type User = { id: string; name: string; email: string; jlptLevel: string };

const links = [
  { href: "/", label: "Trang chủ", icon: House },
  { href: "/vocabulary", label: "Từ vựng", icon: BookOpen },
  { href: "/new-vocabulary", label: "Từ vựng mới", icon: Plus },
  { href: "/grammar", label: "Ngữ pháp", icon: Languages },
  { href: "/kanji", label: "Kanji", icon: GraduationCap },
  { href: "/practice", label: "Luyện tập", icon: Target },
  { href: "/review", label: "Ôn tập", icon: Sparkles },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const primaryLinks = links.filter(({ href }) => ["/", "/vocabulary", "/grammar", "/kanji", "/practice", "/review"].includes(href));

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) throw new Error("Không thể kiểm tra phiên đăng nhập.");
        return response.json();
      })
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    window.location.assign(query ? `/vocabulary?search=${encodeURIComponent(query)}` : "/vocabulary");
  }

  async function logout() {
    setAuthMessage("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Chưa đăng xuất được. Vui lòng thử lại.");
      setUser(null);
      window.location.assign("/");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Chưa đăng xuất được. Vui lòng thử lại.");
    }
  }

  return (
    <div className={`app-shell ${pathname === "/login" ? "auth-shell" : ""}`}>
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <Link className="brand" href="/" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark">あ</span>
          <span>
            <strong>Japanese Learning</strong>
            <small>まなぶ · HỌC MỖI NGÀY</small>
          </span>
        </Link>
        <button aria-label="Đóng menu" className="icon-button mobile-close" onClick={() => setMenuOpen(false)} type="button"><X size={18} /></button>

        <nav className="side-nav" aria-label="Điều hướng chính">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              className={`nav-link ${pathname === href ? "nav-link-active" : ""}`}
              href={href}
              key={href}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {href === "/review" && <span className="nav-dot" aria-label="Ôn tập từ đã lưu" />}
            </Link>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-flower">✿</span>
            <p>Mỗi ngày một chút,<br />tiếng Nhật sẽ gần hơn.</p>
            <span className="note-jp">一歩ずつ</span>
          </div>
          {user ? (
            <div className="profile-link">
              <Link className="profile-main" href="/dashboard">
                <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
                <span className="profile-copy"><strong>{user.name}</strong><small>Góc học tập của bạn</small></span>
              </Link>
              <button
                className="text-button"
                onClick={(event) => {
                  event.stopPropagation();
                  void logout();
                }}
                type="button"
              >
                Thoát
              </button>
            </div>
          ) : (
            <Link className="sidebar-signin" href="/login">Đăng nhập để lưu tiến độ <span>→</span></Link>
          )}
          {authMessage && <p className="sidebar-feedback" role="alert">{authMessage}</p>}
        </div>
      </aside>

      {menuOpen && <button className="mobile-backdrop" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}
      <div className="main-frame">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Mở menu" onClick={() => setMenuOpen(true)}>
            <Menu size={20} />
          </button>
          <Link className="top-brand" href="/" aria-label="Nihongo - Trang chủ">
            <span className="top-brand-mark">✿</span>
            <span><strong>Nihongo.</strong><small>JAPANESE LEARNING</small></span>
          </Link>
          <nav className="top-nav" aria-label="Điều hướng chính">
            {primaryLinks.map(({ href, label }) => (
              <Link className={`top-nav-link ${pathname === href ? "top-nav-link-active" : ""}`} href={href} key={href}>
                {label}
              </Link>
            ))}
          </nav>
          <form className="top-search" onSubmit={submitSearch}>
            <Search size={16} />
            <input aria-label="Tìm từ vựng" onChange={(event) => setSearch(event.target.value)} placeholder="Tìm từ vựng, Kanji..." value={search} />
            <kbd>↵</kbd>
          </form>
          {user ? (
            <div className="topbar-user">
              <Link className="topbar-avatar" href="/dashboard" aria-label="Mở trang cá nhân">{user.name.slice(0, 1).toUpperCase()}</Link>
              <button className="topbar-logout" onClick={() => void logout()} type="button">Thoát</button>
            </div>
          ) : (
            <Link className="topbar-signin" href="/login">Tài khoản</Link>
          )}
        </header>
        <main className="page-content">{children}</main>
        <footer className="site-footer">
          <strong><span>✿</span> 日本語</strong>
          <b>Nihongo Learning</b>
          <p>Học tiếng Nhật mỗi ngày · Chậm mà chắc.</p>
          <small>© 2026 Japanese Learning · Dành cho người học tiếng Nhật</small>
        </footer>
      </div>
    </div>
  );
}
