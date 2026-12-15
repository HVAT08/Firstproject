"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, RotateCcw, Volume2, X } from "lucide-react";

type Word = { id: string; kanji: string; kana: string; romaji: string; meaning: string; exampleJapanese: string; exampleVietnamese: string; level: string };

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

export default function ReviewPage() {
  const [words, setWords] = useState<Word[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const current = words[0];

  useEffect(() => {
    fetch("/api/review")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Không tải được danh sách ôn tập.");
        return data;
      })
      .then((data) => setWords(data.items))
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Không tải được danh sách ôn tập."));
  }, []);

  async function recordAnswer(action: "correct" | "incorrect") {
    if (!current || busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/progress/${encodeURIComponent(current.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Chưa lưu được câu trả lời.");
        setBusy(false);
        return;
      }
      setDoneCount((value) => value + 1);
      setWords((items) => items.filter((word) => word.id !== current.id));
      setRevealed(false);
    } catch {
      setError("Không thể kết nối để lưu câu trả lời. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="review-page"><div className="catalog-empty"><span className="empty-flower">✿</span><h2>Ôn tập từ vựng</h2><p>{error}</p>{error.includes("đăng nhập") ? <Link className="button button-dark" href="/login">Đăng nhập để tiếp tục <ArrowRight size={16} /></Link> : <button className="button button-outline" onClick={() => window.location.reload()}>Thử tải lại</button>}</div></div>;
  if (!current && words.length === 0 && doneCount === 0) return <div className="review-page"><div className="catalog-empty"><span className="loading-dot" /> Đang tải danh sách ôn tập…</div></div>;

  return (
    <div className="review-page">
      <div className="catalog-intro"><div><span className="eyebrow">復習 · NHỚ LÂU HƠN MỘT CHÚT</span><h1>Góc ôn tập<span className="heading-period">.</span></h1><p>Hãy thử nhớ nghĩa trước khi lật thẻ nhé.</p></div><div className="catalog-emblem">思<span>REVIEW TIME</span></div></div>
      {current ? <section className="flashcard-session"><div className="flashcard-meta"><span>THẺ {doneCount + 1}{words.length + doneCount > 1 ? ` / ${words.length + doneCount}` : ""}</span><span>{current.level} · ÔN TẬP CÁCH QUÃNG</span></div><button className={`flashcard ${revealed ? "flashcard-revealed" : ""}`} onClick={() => setRevealed(true)} type="button"><span className="flashcard-corner">✿</span><span className="flashcard-level">{current.level}</span><strong>{current.kanji}</strong><span className="flashcard-kana">{current.kana}</span><span className="flashcard-tap">{revealed ? <><span>{current.romaji}</span><b>{current.meaning}</b><small>{current.exampleJapanese}</small><small>{current.exampleVietnamese}</small></> : "Chạm để xem nghĩa"}<i><Volume2 size={16} onClick={(event) => { event.stopPropagation(); speak(current.kana); }} /></i></span></button><div className="flashcard-controls">{revealed ? <><button className="review-answer review-wrong" disabled={busy} onClick={() => void recordAnswer("incorrect")}><X size={17} /> Chưa nhớ <small>Ôn lại sớm</small></button><button className="review-answer review-correct" disabled={busy} onClick={() => void recordAnswer("correct")}><Check size={17} /> Đã nhớ <small>Hẹn lần sau</small></button></> : <button className="button button-dark reveal-button" onClick={() => setRevealed(true)}>Lật thẻ <RotateCcw size={15} /></button>}</div></section> : <section className="review-finished"><span className="result-sun">✿</span><span className="eyebrow">{doneCount ? "HÔM NAY BẠN ĐÃ ÔN XONG" : "CHƯA CÓ TỪ ĐẾN LỊCH ÔN"}</span><h2>{doneCount ? "おつかれさま！" : "Một khởi đầu thật nhẹ."}</h2><p>{doneCount ? `Bạn vừa ôn ${doneCount} từ. Những từ chưa nhớ sẽ sớm quay lại.` : "Thêm từ vào danh sách ôn tập ở kho từ vựng, hoặc đánh dấu từ đã thuộc để bắt đầu lặp lại ngắt quãng."}</p><Link className="button button-dark" href="/vocabulary">Đến kho từ vựng <ArrowRight size={16} /></Link></section>}
    </div>
  );
}
