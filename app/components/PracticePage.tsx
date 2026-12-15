"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, RotateCcw, Target, X } from "lucide-react";

type Word = { id: string; kanji: string; kana: string; meaning: string; level: string; exampleJapanese: string; exampleVietnamese: string };
type Question = { word: Word; options: string[] };

function buildQuestions(words: Word[]) {
  const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, 10);
  return shuffled.map((word) => ({
    word,
    options: [...new Set([word.meaning, ...words.filter((item) => item.id !== word.id).sort(() => Math.random() - 0.5).slice(0, 3).map((item) => item.meaning)])].sort(() => Math.random() - 0.5),
  }));
}

export default function PracticePage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const [correct, setCorrect] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/learning?type=vocabulary")
      .then(async (response) => {
        if (!response.ok) throw new Error("Không tải được câu hỏi luyện tập.");
        return response.json();
      })
      .then((data) => {
        if (!data.items.length) throw new Error("Chưa có câu hỏi trong cấp độ này.");
        setQuestions(buildQuestions(data.items));
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Đã có lỗi xảy ra."));
  }, []);

  const current = questions[questionIndex];
  const isCorrect = selected === current?.word.meaning;

  function startAgain() {
    setCompleted(false);
    setQuestionIndex(0);
    setSelected("");
    setCorrect(0);
    setSaveMessage("");
    setQuestions((items) => buildQuestions(items.map((item) => item.word)));
  }

  function answer(option: string) {
    if (selected) return;
    setSelected(option);
    if (option === current.word.meaning) setCorrect((value) => value + 1);
  }

  async function nextQuestion() {
    if (questionIndex + 1 < questions.length) {
      setQuestionIndex((value) => value + 1);
      setSelected("");
      return;
    }

    setCompleted(true);
    setSaving(true);
    try {
      const response = await fetch("/api/quiz/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correctAnswers: correct, totalQuestions: questions.length }),
      });
      const data = await response.json();
      if (response.status === 401) setSaveMessage("Bài đã hoàn thành. Đăng nhập để lưu kết quả vào tiến độ của bạn.");
      else if (!response.ok) setSaveMessage(data.error ?? "Bài đã hoàn thành nhưng chưa lưu được kết quả.");
      else setSaveMessage("Kết quả đã được lưu vào tiến độ học tập.");
    } catch {
      setSaveMessage("Bài đã hoàn thành nhưng không thể kết nối để lưu kết quả.");
    } finally {
      setSaving(false);
    }
  }

  if (error) return <div className="practice-page"><div className="catalog-empty"><span className="empty-flower">✿</span><h2>Chưa thể mở bài luyện tập</h2><p>{error}</p><Link className="button button-outline" href="/vocabulary">Đến kho từ vựng</Link></div></div>;
  if (!current && !completed) return <div className="practice-page"><div className="catalog-empty"><span className="loading-dot" /> Đang chuẩn bị câu hỏi…</div></div>;

  return (
    <div className="practice-page">
      <div className="catalog-intro"><div><span className="eyebrow">ちょっとチャレンジ · THỬ SỨC MỘT CHÚT</span><h1>Luyện tập<span className="heading-period">.</span></h1><p>Chọn nghĩa tiếng Việt đúng với từ tiếng Nhật nhé.</p></div><div className="catalog-emblem">問<span>QUIZ TIME</span></div></div>
      {completed ? (
        <section className="quiz-result">
          <div className="result-sun">✿</div><span className="eyebrow">BẠN ĐÃ HOÀN THÀNH</span><h2>おつかれさま！<br /><span>Làm tốt lắm!</span></h2><div className="score-number">{Math.round((correct / questions.length) * 100)}<small>điểm</small></div><p>Bạn trả lời đúng <strong>{correct}</strong> trên <strong>{questions.length}</strong> câu.</p>{saveMessage && <div className="notice-banner" role="status">{saveMessage}{saveMessage.startsWith("Bài đã") && <Link href="/login">Đăng nhập →</Link>}</div>}<div className="result-actions"><button className="button button-dark" onClick={startAgain}><RotateCcw size={16} /> Làm lại bài</button><Link className="button button-outline" href="/vocabulary">Ôn thêm từ vựng <ArrowRight size={16} /></Link></div>{saving && <small className="saving-state">Đang lưu kết quả…</small>}</section>
      ) : current ? (
        <section className="quiz-card">
          <div className="quiz-topline"><span><Target size={16} /> TỪ VỰNG · {current.word.level}</span><span>CÂU {String(questionIndex + 1).padStart(2, "0")} <i>/ {String(questions.length).padStart(2, "0")}</i></span></div>
          <div className="quiz-progress">{questions.map((_, index) => <span className={index < questionIndex ? "quiz-step-done" : index === questionIndex ? "quiz-step-current" : ""} key={index} />)}</div>
          <div className="quiz-prompt"><span>NGHĨA CỦA TỪ NÀY LÀ GÌ?</span><h2>{current.word.kanji}</h2><div>{current.word.kana}</div></div>
          <div className="quiz-options">{current.options.map((option, index) => {
            const chosen = selected === option;
            const correctOption = selected && option === current.word.meaning;
            return <button aria-pressed={chosen} className={`quiz-option ${chosen ? (isCorrect ? "quiz-option-correct" : "quiz-option-wrong") : ""} ${correctOption ? "quiz-option-correct" : ""}`} disabled={Boolean(selected)} key={`${questionIndex}-${option}`} onClick={() => answer(option)}><span className="option-letter">{["あ", "い", "う", "え"][index]}</span>{option}{chosen && <span className="option-feedback">{isCorrect ? <Check size={17} /> : <X size={17} />}</span>}</button>;
          })}</div>
          {selected && <div className={`answer-explanation ${isCorrect ? "answer-good" : "answer-bad"}`}><strong>{isCorrect ? "Chính xác!" : `Đáp án là: ${current.word.meaning}`}</strong><span>{current.word.exampleJapanese} — {current.word.exampleVietnamese}</span></div>}
          {selected && <button className="button button-dark quiz-next" onClick={() => void nextQuestion()}>{questionIndex + 1 === questions.length ? "Xem kết quả" : "Câu tiếp theo"} <ArrowRight size={16} /></button>}
          {!selected && <p className="quiz-hint">Chọn đáp án bạn cho là đúng — không cần vội 🌱</p>}
        </section>
      ) : null}
    </div>
  );
}
