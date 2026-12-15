import Link from "next/link";

export default function NotFound() {
  return <div className="not-found"><span>404 · 迷子</span><h1>Hình như bạn<br />đi lạc mất rồi.</h1><p>Trang này chưa có trong hành trình học của chúng mình.</p><Link className="button button-dark" href="/">Về trang chủ</Link></div>;
}
