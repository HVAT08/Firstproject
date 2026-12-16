"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Lightbulb, Play, Sparkles, Target, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";

type Word = {
  id: string;
  kanji: string;
  kana: string;
  romaji: string;
  meaning: string;
  level: string;
  topic: string;
};

type HomeProgress = {
  jlptLevel: string;
  learnedWords: number;
  favoriteCount: number;
};

const learningPaths = [
  { title: "Từ vựng", japanese: "ことば", description: "Học từ mới theo chủ đề và cấp độ JLPT.", href: "/vocabulary", icon: BookOpen, color: "coral", tag: "Khám phá" },
  { title: "Ngữ pháp", japanese: "ぶんぽう", description: "Nắm chắc cấu trúc qua ví dụ thực tế.", href: "/grammar", icon: Lightbulb, color: "amber", tag: "Khám phá" },
  { title: "Kanji", japanese: "漢字", description: "Ghi nhớ mặt chữ, âm đọc và bộ thủ.", href: "/kanji", icon: Sparkles, color: "sage", tag: "Khám phá" },
  { title: "Luyện tập", japanese: "れんしゅう", description: "Ôn lại kiến thức bằng quiz vui.", href: "/practice", icon: Target, color: "lavender", tag: "Bắt đầu" },
];

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP";
  window.speechSynthesis.speak(utterance);
}

export default function HomePage() {
  const [words, setWords] = useState<Word[]>([]);
  const [error, setError] = useState("");
  const [loadingWords, setLoadingWords] = useState(true);
  const [progress, setProgress] = useState<HomeProgress | null>(null);
  const [progressError, setProgressError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/learning?type=vocabulary", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Chưa tải được từ vựng hôm nay.");
        return response.json();
      })
      .then((data) => setWords(data.items.slice(0, 3)))
      .catch((loadError: unknown) => {
        if (!(loadError instanceof Error) || loadError.name !== "AbortError") {
          setError("Không thể tải nội dung lúc này. Hãy thử tải lại trang.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingWords(false);
      });

    fetch("/api/dashboard", { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) return;
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Chưa tải được tiến độ học.");
        setProgress({
          jlptLevel: data.user.jlptLevel,
          learnedWords: data.stats.learnedWords,
          favoriteCount: data.stats.favoriteCount,
        });
      })
      .catch((loadError: unknown) => {
        if (!(loadError instanceof Error) || loadError.name !== "AbortError") {
          setProgressError("Chưa tải được tiến độ. Hãy thử mở trang tiến độ.");
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="home-page">
      <section className="hero-panel">
        <div className="hero-copy">
          <div className="eyebrow hero-eyebrow"><span className="eyebrow-flower">✿</span> MỖI NGÀY THÊM MỘT CHÚT TIẾNG NHẬT</div>
          <h1 className="hero-japanese-title">Chạm vào tiếng Nhật,<br /><span>mở ra thế giới mới.</span></h1>
          <p className="hero-vietnamese-copy">Học từ vựng, ngữ pháp và Kanji theo cách của bạn.</p>
          <p>Nền tảng học tiếng Nhật trực tuyến giúp bạn xây dựng vốn từ vựng, nắm vững ngữ pháp và tự tin sử dụng tiếng Nhật.</p>
          <div className="hero-actions">
            <Link className="button button-dark" href="/vocabulary">Bắt đầu học ngay <ArrowRight size={17} /></Link>
            <Link className="hero-text-link" href="/practice"><span className="play-circle"><Play size={12} fill="currentColor" /></span> Luyện tập ngay</Link>
          </div>
          <div className="hero-social-proof"><div className="avatar-stack"><span>あ</span><span>日</span><span>花</span></div><span>Mỗi ngày một chút, tiến bộ từng ngày</span><span className="proof-star">✦</span></div>
        </div>
        <div className="hero-art" aria-label="Minh họa phong cảnh Nhật Bản">
          <div className="hero-sun" />
          <div className="hero-mountain mountain-back" />
          <div className="hero-mountain mountain-front" />
          <div className="hero-torii"><i /><i /><i /><b /></div>
          <div className="hero-branch branch-one">✿</div><div className="hero-branch branch-two">✿</div>
          <div className="hero-vertical-copy">日本語を、楽しく。</div>
          <div className="hero-sticker"><span>富士</span><small>JAPAN<br />N5 — N1</small></div>
          <div className="hero-caption"><span className="caption-dot" /> KYOTO, JAPAN <span>—</span> 35° 00′ N</div>
        </div>
        <div className="hero-index"><span>01</span><i /> 05</div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div><span className="eyebrow">HỌC TIẾNG NHẬT THEO CÁCH CỦA BẠN</span><h2>Khám phá <span>bài học</span></h2></div>
          <Link className="see-all-link" href="/vocabulary">Xem tất cả <ArrowRight size={16} /></Link>
        </div>
        <div className="learning-grid">
          {learningPaths.map(({ title, japanese, description, href, icon: Icon, color, tag }, index) => (
            <Link className={`learning-card learning-${color}`} href={href} key={title}>
              <div className="learning-card-top"><span className="learning-icon"><Icon size={19} strokeWidth={1.8} /></span><span className="card-index">0{index + 1}</span></div>
              <div className="learning-japanese">{japanese}</div>
              <h3>{title}</h3>
              <p>{description}</p>
              <div className="learning-card-bottom"><span>{tag}</span><span className="round-arrow"><ArrowRight size={15} /></span></div>
            </Link>
          ))}
        </div>
      </section>

      <div className="home-study-grid">
        <section className="home-vocabulary-panel">
          <div className="home-panel-heading">
            <div><span className="eyebrow">ことば · TỪ VỰNG HÔM NAY</span><h2>Từ vựng mới</h2></div>
            <Link className="see-all-link" href="/vocabulary">Xem tất cả <ArrowRight size={15} /></Link>
          </div>
          {error && <div className="inline-error" role="status">{error}</div>}
          <div className="home-word-list">
            {words.map((word, index) => (
              <article className="home-word-row" key={word.id}>
                <span className={`word-number word-number-${index}`}>0{index + 1}</span>
                <div className="home-word-copy"><strong>{word.kanji}<small>{word.kana} · {word.romaji}</small></strong><span>{word.meaning}</span></div>
                <button aria-label={`Nghe phát âm ${word.kanji}`} className="icon-button word-audio" onClick={() => speak(word.kana)}><Volume2 size={17} /></button>
              </article>
            ))}
            {!words.length && loadingWords && !error && <div className="home-list-message"><span className="loading-dot" /> Đang tải từ vựng…</div>}
            {!words.length && !loadingWords && !error && <Link className="home-list-message home-list-empty" href="/new-vocabulary">Kho từ vựng đang trống. Thêm từ đầu tiên <ArrowRight size={14} /></Link>}
          </div>
        </section>

        <section className="home-progress-card">
          <div className="home-panel-heading">
            <div><span className="eyebrow">MY STUDY SPACE</span><h2>Tiến độ học tập</h2></div>
            <span className="progress-flower">✿</span>
          </div>
          {progress ? (
            <>
              <div className="home-progress-total"><strong>{progress.learnedWords}</strong><span>từ đã ghi nhớ</span></div>
              <div className="home-progress-bar"><span style={{ width: `${Math.min(100, (progress.learnedWords / 30) * 100)}%` }} /></div>
              <div className="home-progress-stats"><span><strong>{progress.jlptLevel}</strong>Cấp độ hiện tại</span><span><strong>{progress.favoriteCount}</strong>Từ yêu thích</span></div>
              <Link className="button button-dark home-progress-link" href="/dashboard">Xem hồ sơ học tập <ArrowRight size={15} /></Link>
            </>
          ) : (
            <>
              <p>{progressError || "Đăng nhập để lưu tiến độ, từ yêu thích và lịch sử luyện tập của bạn."}</p>
              <div className="home-progress-stats"><span><strong>N5</strong>Bắt đầu từ cơ bản</span><span><strong>01</strong>Mỗi ngày một bước</span></div>
              <Link className="button button-dark home-progress-link" href={progressError ? "/dashboard" : "/login"}>{progressError ? "Thử mở tiến độ" : "Tạo góc học tập"} <ArrowRight size={15} /></Link>
            </>
          )}
        </section>
      </div>

      <section className="daily-challenge">
        <div><span className="eyebrow">DAILY CHALLENGE</span><h2>Hôm nay học thêm 5 từ mới nhé!</h2><p>Mỗi chút kiên trì hôm nay sẽ thành tiến bộ ngày mai.</p></div>
        <Link className="button button-dark" href="/practice">Học ngay <ArrowRight size={16} /></Link>
      </section>
    </div>
  );
}
