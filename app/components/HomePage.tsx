"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowDownRight, ArrowRight, BookOpen, ChevronRight, Clock3, Lightbulb, Play, Sparkles, Target, Volume2 } from "lucide-react";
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

const learningPaths = [
  { title: "Từ vựng", japanese: "ことば", description: "Tra cứu và đóng góp từ mới cho kho chung.", href: "/vocabulary", icon: BookOpen, color: "coral", tag: "Thêm từ mới" },
  { title: "Ngữ pháp", japanese: "ぶんぽう", description: "Góc học ngữ pháp tiếng Nhật.", href: "/grammar", icon: Lightbulb, color: "amber", tag: "Ngữ pháp" },
  { title: "Kanji", japanese: "かんじ", description: "Danh mục Kanji tiếng Nhật.", href: "/kanji", icon: Sparkles, color: "sage", tag: "Kanji" },
  { title: "Luyện tập", japanese: "れんしゅう", description: "Ôn kiến thức bằng những câu hỏi vui.", href: "/practice", icon: Target, color: "lavender", tag: "Quiz" },
];

const japanScenes = [
  { place: "FUJI · 山梨", japanese: "富士山", title: "Núi Phú Sĩ", image: "/images/japan-mountains.jpg", alt: "Núi Phú Sĩ phủ tuyết giữa mùa hoa anh đào", style: "fuji" },
  { place: "春 · MÙA XUÂN", japanese: "桜", title: "Hoa anh đào", image: "/images/japan-sakura.jpg", alt: "Những cánh hoa anh đào hồng nở rộ", style: "sakura" },
  { place: "小道 · NGÕ NHỎ", japanese: "灯", title: "Phố đèn lồng", image: "/images/japan-lanterns.jpg", alt: "Đèn lồng đỏ trong con phố Nhật Bản về đêm", style: "lanterns" },
  { place: "渋谷 · TOKYO", japanese: "東京", title: "Nhịp sống Shibuya", image: "/images/japan-tokyo.jpg", alt: "Ngã tư Shibuya rực rỡ ánh đèn vào buổi tối", style: "tokyo" },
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
    return () => controller.abort();
  }, []);

  return (
    <div className="home-page">
      <section className="hero-panel">
        <div className="hero-copy">
          <div className="eyebrow hero-eyebrow"><span className="eyebrow-flower">✿</span> MỖI NGÀY THÊM MỘT CHÚT TIẾNG NHẬT</div>
          <h1 className="hero-japanese-title">日本語を<br /><span>楽しく学ぼう！</span></h1>
          <p className="hero-vietnamese-copy">Học tiếng Nhật mỗi ngày — chinh phục từng bước.</p>
          <p>Nền tảng học tiếng Nhật trực tuyến giúp bạn xây dựng vốn từ vựng, nắm vững ngữ pháp và tự tin sử dụng tiếng Nhật.</p>
          <div className="hero-actions">
            <Link className="button button-dark" href="/vocabulary">Bắt đầu học ngay <ArrowRight size={17} /></Link>
            <Link className="hero-text-link" href="/grammar"><span className="play-circle"><Play size={12} fill="currentColor" /></span> Khám phá bài học</Link>
          </div>
          <div className="hero-social-proof"><div className="avatar-stack"><span>あ</span><span>日</span><span>花</span></div><span>Học theo nhịp riêng của bạn</span><span className="proof-star">✦</span></div>
        </div>
        <div className="hero-art" aria-label="Minh họa phong cảnh Nhật Bản">
          <div className="hero-sun" />
          <div className="hero-mountain mountain-back" />
          <div className="hero-mountain mountain-front" />
          <div className="hero-torii"><i /><i /><i /><b /></div>
          <div className="hero-branch branch-one">✿</div><div className="hero-branch branch-two">✿</div>
          <div className="hero-vertical-copy">日本語を、楽しく。</div>
          <div className="hero-sticker"><span>今日</span><small>MỘT NGÀY<br />MỚI</small></div>
          <div className="hero-caption"><span className="caption-dot" /> KYOTO, JAPAN <span>—</span> 35° 00′ N</div>
        </div>
        <div className="hero-index"><span>01</span><i /> 03</div>
      </section>

      <section className="welcome-strip">
        <div><span className="welcome-spark">✳</span><span>こんにちは · Chào mừng bạn đến với góc học tập của mình.</span></div>
        <Link href="/dashboard">Xem tiến độ <ArrowDownRight size={15} /></Link>
      </section>

      <section className="japan-gallery" aria-labelledby="japan-gallery-title">
        <div className="japan-gallery-heading">
          <div>
            <span className="eyebrow japan-gallery-kicker"><span>日本の四季</span> HÀNH TRÌNH KHÁM PHÁ</span>
            <h2 id="japan-gallery-title">Nhật Bản qua <span>những khung hình</span></h2>
            <p>Từ sắc hồng mùa xuân đến ánh đèn Tokyo — cùng khám phá vẻ đẹp xứ Phù Tang.</p>
          </div>
          <div className="japan-gallery-stamp" aria-hidden="true"><span>旅</span><small>JAPAN</small></div>
        </div>
        <div className="japan-photo-grid">
          {japanScenes.map((scene, index) => (
            <article className={`japan-photo-card japan-photo-${scene.style}`} key={scene.style}>
              <Image alt={scene.alt} fill sizes="(max-width: 760px) 100vw, (max-width: 1120px) 50vw, 35vw" src={scene.image} />
              <span className="japan-photo-overlay" />
              <span className="japan-photo-index">0{index + 1} / 04</span>
              <div className="japan-photo-caption">
                <span>{scene.place}</span>
                <strong>{scene.japanese}</strong>
                <small>{scene.title}</small>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div><span className="eyebrow section-kicker"><span>学びの入口</span> BẮT ĐẦU TỪ ĐÂU NHỈ?</span><h2>Một góc nhỏ để học <span>mỗi ngày</span></h2></div>
          <Link className="see-all-link" href="/vocabulary">Khám phá bài học <ArrowRight size={16} /></Link>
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

      <section className="section-block today-section">
        <div className="section-heading">
          <div><span className="eyebrow section-kicker"><span>今日のことば</span> TỪ VỰNG HÔM NAY</span><h2>Nhặt nhạnh vài <span>từ hay</span></h2></div>
          <Link className="see-all-link" href="/vocabulary">Xem tất cả từ vựng <ArrowRight size={16} /></Link>
        </div>
        {error && <div className="inline-error" role="status">{error}</div>}
        <div className="word-row">
          {words.map((word, index) => (
            <article className="word-card" key={word.id}>
              <div className="word-card-top"><span className={`word-number word-number-${index}`}>0{index + 1}</span><span className="word-level">{word.level}</span><button aria-label={`Nghe phát âm ${word.kanji}`} className="icon-button word-audio" onClick={() => speak(word.kana)}><Volume2 size={17} /></button></div>
              <div className="word-japanese">{word.kanji}</div>
              <div className="word-reading">{word.kana}<span>{word.romaji}</span></div>
              <div className="word-divider" />
              <div className="word-meaning">{word.meaning}</div>
              <div className="word-topic"><span />{word.topic}</div>
            </article>
          ))}
          {!words.length && loadingWords && !error && <div className="word-card word-loading"><span className="loading-dot" /> Đang chuẩn bị từ mới cho bạn…</div>}
          {!words.length && !loadingWords && !error && <Link className="word-card word-empty" href="/new-vocabulary"><span className="empty-flower">✿</span><strong>Kho từ vựng đang trống</strong><small>Thêm từ đầu tiên của bạn <ArrowRight size={13} /></small></Link>}
          <Link className="word-more-card" href="/vocabulary"><span className="more-icon"><ChevronRight size={19} /></span><strong>Còn nhiều từ<br />đang chờ bạn</strong><small>Khám phá thêm từ vựng</small><span className="more-arrow"><ArrowRight size={16} /></span></Link>
        </div>
      </section>

      <section className="study-note">
        <div className="note-icon"><Clock3 size={19} /></div>
        <div><strong>Không cần vội — chỉ cần đều đặn.</strong><p>Một chút mỗi ngày sẽ giúp bạn đi xa hơn mình nghĩ.</p></div>
        <div className="note-progress"><span className="note-progress-label">CÁC CẤP ĐỘ JLPT</span><div className="progress-dots"><i /><i /><i /><i /><i /></div><span className="note-progress-level">N5 <ChevronRight size={12} /> N1</span></div>
        <Link aria-label="Bắt đầu lộ trình học" className="note-cta" href="/dashboard"><ArrowRight size={16} /></Link>
      </section>

      <footer className="page-footer"><span>✿</span> Học bằng sự tò mò. Tiến bộ bằng sự kiên trì. <span className="footer-japanese">一歩ずつ、花が咲く。</span></footer>
    </div>
  );
}
