"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, Check, Plus, Trash2 } from "lucide-react";

type VocabularyEntry = {
  clientId: number;
  kana: string;
  romaji: string;
  meaning: string;
  wordType: string;
  level: string;
  topic: string;
};

type VocabularyField = Exclude<keyof VocabularyEntry, "clientId">;

const maxEntries = 50;

function createEntry(clientId: number): VocabularyEntry {
  return {
    clientId,
    kana: "",
    romaji: "",
    meaning: "",
    wordType: "Danh từ",
    level: "N5",
    topic: "",
  };
}

export default function NewVocabularyPage() {
  const [entries, setEntries] = useState([createEntry(1)]);
  const [error, setError] = useState("");
  const [createdCount, setCreatedCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const nextId = useRef(2);

  function updateEntry<K extends VocabularyField>(clientId: number, key: K, value: VocabularyEntry[K]) {
    setCreatedCount(0);
    setEntries((current) => current.map((entry) => entry.clientId === clientId ? { ...entry, [key]: value } : entry));
  }

  function addEntry() {
    setError("");
    setCreatedCount(0);
    setEntries((current) => [...current, createEntry(nextId.current++)]);
  }

  function removeEntry(clientId: number) {
    setError("");
    setCreatedCount(0);
    setEntries((current) => current.filter((entry) => entry.clientId !== clientId));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setCreatedCount(0);
    setSaving(true);

    try {
      const response = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vocabularies: entries.map(({ kana, romaji, meaning, wordType, level, topic }) => ({
            kana,
            romaji,
            meaning,
            wordType,
            level,
            topic,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Chưa thêm được từ vựng.");
      setCreatedCount(data.vocabularies.length);
      setEntries([createEntry(nextId.current++)]);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể kết nối để thêm từ vựng.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="catalog-page new-vocabulary-page">
      <div className="catalog-intro">
        <div>
          <span className="eyebrow">新しい言葉 · THÊM TỪ VÀO KHO CHUNG</span>
          <h1>Thêm nhiều từ vựng<span className="heading-period">.</span></h1>
          <p>Nhập nhiều từ rồi thêm cùng lúc vào kho từ vựng chung.</p>
        </div>
        <div className="catalog-emblem">新<span>NEW WORDS</span></div>
      </div>

      {createdCount > 0 && (
        <div className="notice-banner" role="status">
          <span><Check size={15} /> Đã thêm {createdCount} từ vào kho từ vựng chung.</span>
          <Link href="/vocabulary">Xem kho từ vựng <ArrowRight size={14} /></Link>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          {error.includes("Đăng nhập") && <Link href="/login">Đăng nhập ngay <ArrowRight size={14} /></Link>}
        </div>
      )}

      <form className="new-word-form" onSubmit={(event) => void submit(event)}>
        <div className="new-word-form-heading">
          <span className="learning-icon"><BookOpen size={18} /></span>
          <div><strong>Danh sách từ vựng</strong><small>Nhập từ bằng kana; Kanji không bắt buộc.</small></div>
        </div>

        <fieldset className="new-word-entry-list" disabled={saving}>
          {entries.map((entry, index) => (
            <section className="new-word-entry" key={entry.clientId}>
              <div className="new-word-entry-heading">
                <strong>Từ {String(index + 1).padStart(2, "0")}</strong>
                {entries.length > 1 && (
                  <button aria-label={`Xóa từ ${index + 1}`} className="remove-word-button" onClick={() => removeEntry(entry.clientId)} type="button">
                    <Trash2 size={14} /> Xóa dòng
                  </button>
                )}
              </div>
              <div className="new-word-fields">
                <label className="new-word-field">
                  <span>Từ vựng (hiragana / katakana) *</span>
                  <input maxLength={80} onChange={(event) => updateEntry(entry.clientId, "kana", event.target.value)} placeholder="さくら" required value={entry.kana} />
                </label>
                <label className="new-word-field">
                  <span>Romaji</span>
                  <input maxLength={100} onChange={(event) => updateEntry(entry.clientId, "romaji", event.target.value)} placeholder="sakura" value={entry.romaji} />
                </label>
                <label className="new-word-field">
                  <span>Nghĩa tiếng Việt *</span>
                  <input maxLength={200} onChange={(event) => updateEntry(entry.clientId, "meaning", event.target.value)} placeholder="hoa anh đào" required value={entry.meaning} />
                </label>
                <label className="new-word-field">
                  <span>Từ loại *</span>
                  <select onChange={(event) => updateEntry(entry.clientId, "wordType", event.target.value)} required value={entry.wordType}>
                    {["Danh từ", "Động từ", "Tính từ đuôi い", "Tính từ đuôi な", "Trạng từ", "Từ để hỏi", "Khác"].map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="new-word-field">
                  <span>Cấp độ JLPT *</span>
                  <select onChange={(event) => updateEntry(entry.clientId, "level", event.target.value)} required value={entry.level}>
                    {["N5", "N4", "N3", "N2", "N1"].map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="new-word-field">
                  <span>Chủ đề *</span>
                  <input maxLength={80} onChange={(event) => updateEntry(entry.clientId, "topic", event.target.value)} placeholder="Thiên nhiên, Ẩm thực..." required value={entry.topic} />
                </label>
              </div>
            </section>
          ))}
        </fieldset>

        <button className="add-word-row" disabled={entries.length >= maxEntries || saving} onClick={addEntry} type="button">
          <Plus size={15} /> Thêm dòng từ vựng
        </button>

        <div className="new-word-form-footer">
          <p><span>✿</span> Thêm tối đa {maxEntries} từ trong một lần.</p>
          <button className="button button-dark" disabled={saving} type="submit">
            <Plus size={16} /> {saving ? "Đang lưu…" : `Thêm ${entries.length} từ vào kho`}
          </button>
        </div>
      </form>

      <div className="new-word-back"><Link href="/vocabulary">← Quay lại kho từ vựng</Link></div>
    </div>
  );
}
