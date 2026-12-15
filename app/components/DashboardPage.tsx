"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, Flame, Heart, Target, Trophy } from "lucide-react";

type DashboardData = {
  user: { name: string; jlptLevel: string };
  stats: { learnedWords: number; favoriteCount: number; reviewCount: number; quizCount: number; streak: number };
  recentQuizzes: { id: string; score: number; correctAnswers: number; totalQuestions: number; createdAt: string }[];
  history: { studyDate: string; learnedWords: number; studyDuration: number }[];
  favoriteWords: { id: string; kanji: string; kana: string; meaning: string; level: string }[];
};

const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Không tải được tiến độ.");
        return result;
      })
      .then(setData)
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Không tải được tiến độ."));
  }, []);

  if (error) return <div className="dashboard-page"><div className="catalog-empty"><span className="empty-flower">✿</span><h2>{error.includes("đăng nhập") ? "Góc học tập đang chờ bạn" : "Chưa tải được tiến độ"}</h2><p>{error}</p>{error.includes("đăng nhập") ? <Link className="button button-dark" href="/login">Đăng nhập hoặc tạo tài khoản <ArrowRight size={16} /></Link> : <button className="button button-outline" onClick={() => window.location.reload()}>Thử tải lại</button>}</div></div>;
  if (!data) return <div className="dashboard-page"><div className="catalog-empty"><span className="loading-dot" /> Đang tải tiến độ học…</div></div>;

  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - index));
    const date = day.toISOString().slice(0, 10);
    return { date, label: weekdays[day.getDay()], count: data.history.find((item) => item.studyDate === date)?.learnedWords ?? 0 };
  });
  const highest = Math.max(1, ...days.map((day) => day.count));

  return (
    <div className="dashboard-page">
      <div className="catalog-intro"><div><span className="eyebrow">MY STUDY SPACE · GÓC HỌC TẬP</span><h1>Chào {data.user.name.split(" ")[0]}<span className="heading-period">.</span></h1><p>Một chút nhìn lại những gì bạn đã học được.</p></div><div className="dashboard-level"><span>JLPT ĐANG HỌC</span><strong>{data.user.jlptLevel}</strong><small>Tiếp tục theo nhịp riêng của bạn</small></div></div>
      <div className="stats-grid">
        <article className="stat-card stat-coral"><span className="stat-icon"><BookOpen size={19} /></span><span className="stat-label">Từ đã thuộc</span><strong>{data.stats.learnedWords}</strong><small>Từ vựng được ghi nhận</small></article>
        <article className="stat-card stat-amber"><span className="stat-icon"><Flame size={19} /></span><span className="stat-label">Chuỗi ngày học</span><strong>{data.stats.streak}<small>ngày</small></strong><small>Tiếp tục duy trì nhé!</small></article>
        <article className="stat-card stat-sage"><span className="stat-icon"><Target size={19} /></span><span className="stat-label">Bài luyện tập</span><strong>{data.stats.quizCount}</strong><small>Bài đã hoàn thành</small></article>
        <article className="stat-card stat-lavender"><span className="stat-icon"><Heart size={19} /></span><span className="stat-label">Từ yêu thích</span><strong>{data.stats.favoriteCount}</strong><small>Đang nằm trong bộ sưu tập</small></article>
      </div>
      <div className="dashboard-panels">
        <section className="study-chart panel-card"><div className="panel-heading"><div><span className="eyebrow">一週間 · 7 NGÀY GẦN ĐÂY</span><h2>Nhịp học của bạn</h2></div><CalendarDays size={18} /></div><div className="chart-area">{days.map((day) => <div className="chart-column" key={day.date}><span className="chart-value">{day.count || ""}</span><div className="chart-track"><i style={{ height: `${day.count ? Math.max(10, (day.count / highest) * 100) : 4}%` }} /></div><small>{day.label}</small></div>)}</div><p className="chart-caption">Số từ bạn đánh dấu đã thuộc theo ngày.</p></section>
        <section className="review-panel panel-card"><span className="review-sticker">復習</span><span className="eyebrow">ÔN TẬP THÔNG MINH</span><h2>Những từ cần<br />gặp lại một lần.</h2><p>{data.stats.reviewCount ? `${data.stats.reviewCount} từ đang đến lịch ôn tập.` : "Đánh dấu từ cần ôn khi học để gặp lại chúng ở đây."}</p><Link className="button button-dark" href="/review">Mở flashcard <ArrowRight size={15} /></Link></section>
      </div>
      <section className="recent-quizzes panel-card"><div className="panel-heading"><div><span className="eyebrow">BƯỚC TIẾN GẦN ĐÂY</span><h2>Lịch sử luyện tập</h2></div><Trophy size={18} /></div>{data.recentQuizzes.length ? <div className="quiz-history">{data.recentQuizzes.map((quiz) => <div className="quiz-history-row" key={quiz.id}><span className="quiz-history-icon">問</span><span><strong>Quiz từ vựng</strong><small>{new Date(quiz.createdAt).toLocaleDateString("vi-VN", { day: "numeric", month: "long" })}</small></span><span className="quiz-history-score">{quiz.correctAnswers}/{quiz.totalQuestions} đúng</span><strong>{quiz.score}<small>đ</small></strong></div>)}</div> : <div className="history-empty">Bạn chưa làm bài luyện tập nào. <Link href="/practice">Thử một quiz nhỏ →</Link></div>}</section>
      <section className="favorites-panel panel-card"><div className="panel-heading"><div><span className="eyebrow">たからもの · BỘ SƯU TẬP CỦA BẠN</span><h2>Từ vựng yêu thích</h2></div><Heart size={18} /></div>{data.favoriteWords.length ? <div className="favorite-words">{data.favoriteWords.map((word) => <Link className="favorite-word" href="/vocabulary" key={word.id}><span className="favorite-word-kanji">{word.kanji}</span><span className="favorite-word-copy"><strong>{word.meaning}</strong><small>{word.kana} · {word.level}</small></span><ArrowRight size={14} /></Link>)}</div> : <div className="history-empty">Bạn chưa lưu từ nào. <Link href="/vocabulary">Tìm từ yêu thích →</Link></div>}</section>
    </div>
  );
}
