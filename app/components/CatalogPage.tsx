"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Clock,
  Folder,
  GraduationCap,
  Heart,
  Leaf,
  MapPin,
  MessageCircle,
  Palette,
  Plane,
  Plus,
  Search,
  ShoppingBag,
  Utensils,
  Users,
  Volume2,
} from "lucide-react";

type Entry = Record<string, string | number | boolean | null>;
type CatalogType = "vocabulary" | "grammar" | "kanji";

const titles: Record<CatalogType, { label: string; subtitle: string; eyebrow: string }> = {
  vocabulary: { label: "Từ vựng", subtitle: "Từ vựng được sắp xếp theo từng chủ đề để bạn dễ tra cứu.", eyebrow: "ことば · KHO TỪ VỰNG" },
  grammar: { label: "Ngữ pháp", subtitle: "Hiểu cách dùng qua công thức ngắn gọn và ví dụ thực tế.", eyebrow: "ぶんぽう · GÓC NGỮ PHÁP" },
  kanji: { label: "Kanji", subtitle: "Khám phá nét chữ, âm đọc và những từ ghép quen thuộc.", eyebrow: "漢字 · KANJI MỖI NGÀY" },
};

const topicIconRules = [
  { keywords: ["am thuc", "do an", "mon an", "food"], Icon: Utensils },
  { keywords: ["du lich", "di chuyen", "phuong tien", "travel"], Icon: Plane },
  { keywords: ["gia dinh", "con nguoi", "family", "people"], Icon: Users },
  { keywords: ["truong hoc", "hoc tap", "giao duc", "school", "study", "n5", "n4", "n3", "n2", "n1"], Icon: GraduationCap },
  { keywords: ["cong viec", "nghe nghiep", "work", "job"], Icon: BriefcaseBusiness },
  { keywords: ["thoi gian", "ngay thang", "time", "date"], Icon: Clock },
  { keywords: ["thien nhien", "cay coi", "nature"], Icon: Leaf },
  { keywords: ["dia diem", "vi tri", "phuong huong", "places", "location"], Icon: MapPin },
  { keywords: ["chao hoi", "giao tiep", "greetings", "communication"], Icon: MessageCircle },
  { keywords: ["mau sac", "colors"], Icon: Palette },
  { keywords: ["mua sam", "cua hang", "shopping"], Icon: ShoppingBag },
  { keywords: ["tu vung", "ngu phap", "language", "study"], Icon: BookOpen },
] as const;

function getTopicIcon(topic: string) {
  const normalized = topic
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("vi")
    .replace(/đ/g, "d");
  return topicIconRules.find(({ keywords }) => keywords.some((keyword) => normalized.includes(keyword)))?.Icon ?? Folder;
}

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP";
  window.speechSynthesis.speak(utterance);
}

export default function CatalogPage({ type }: { type: CatalogType }) {
  const title = titles[type];
  const [items, setItems] = useState<Entry[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("Tất cả");
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showTopicForm, setShowTopicForm] = useState(false);
  const [newTopicName, setNewTopicName] = useState("");
  const [savingTopic, setSavingTopic] = useState(false);
  const [createdTopic, setCreatedTopic] = useState("");
  const hasLevelFilter = type !== "vocabulary" && level !== "Tất cả";
  const vocabularyGroups = new Map<string, Entry[]>();
  if (type === "vocabulary") {
    for (const item of items) {
      const group = String(item.topic || "Khác");
      const groupItems = vocabularyGroups.get(group) ?? [];
      groupItems.push(item);
      vocabularyGroups.set(group, groupItems);
    }
  }
  const selectedTopicItems = selectedTopic ? vocabularyGroups.get(selectedTopic) ?? [] : [];
  const vocabularyFolders = topics
    .map((name) => ({ name, items: vocabularyGroups.get(name) ?? [] }))
    .filter((folder) => !query.trim() || folder.items.length > 0);

  useEffect(() => {
    const initialSearch = new URLSearchParams(window.location.search).get("search");
    if (initialSearch) setQuery(initialSearch);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ type, q: query });
        if (type !== "vocabulary" && level !== "Tất cả") params.set("level", level);
        const response = await fetch(`/api/learning?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Không tải được dữ liệu học tập.");
        const data = await response.json();
        setItems(data.items);
        if (type === "vocabulary") setTopics(data.topics);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name !== "AbortError") setError(loadError.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 140);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [type, query, level]);

  async function saveProgress(item: Entry, action: "favorite" | "learned" | "review") {
    setNotice("");
    setCreatedTopic("");
    try {
      const response = await fetch(`/api/progress/${encodeURIComponent(String(item.id))}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (response.status === 401) {
        setNotice("Đăng nhập để lưu hoạt động học tập của bạn.");
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        setNotice(data.error ?? "Chưa lưu được thay đổi. Vui lòng thử lại.");
        return;
      }
      if (action === "favorite") {
        const { favorite } = data;
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, isFavorite: favorite } : entry));
        setNotice(favorite ? "Đã thêm vào danh sách yêu thích." : "Đã bỏ khỏi danh sách yêu thích.");
      } else {
        setNotice(action === "learned" ? "Đã ghi nhận từ này là đã thuộc." : "Đã đưa từ vào danh sách ôn tập.");
      }
    } catch {
      setNotice("Không thể kết nối để lưu thay đổi. Kiểm tra mạng rồi thử lại.");
    }
  }

  async function createTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setCreatedTopic("");
    setSavingTopic(true);
    try {
      const response = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newTopicName }),
      });
      const data = await response.json();
      if (!response.ok) {
        setNotice(data.error ?? "Chưa tạo được chủ đề.");
        return;
      }
      setTopics((current) => [...new Set([...current, data.topic])].sort((a, b) => a.localeCompare(b, "vi")));
      setSelectedTopic(data.topic);
      setNewTopicName("");
      setShowTopicForm(false);
      setCreatedTopic(data.topic);
      setNotice(data.created ? `Đã thêm chủ đề “${data.topic}”.` : `Chủ đề “${data.topic}” đã có sẵn.`);
    } catch {
      setNotice("Không thể kết nối để tạo chủ đề. Vui lòng thử lại.");
    } finally {
      setSavingTopic(false);
    }
  }

  return (
    <div className="catalog-page">
      <div className="catalog-intro">
        <div><span className="eyebrow">{title.eyebrow}</span><h1>{title.label}<span className="heading-period">.</span></h1><p>{title.subtitle}</p></div>
        {type === "vocabulary" && <Link className="button button-dark catalog-add-link" href="/new-vocabulary"><Plus size={15} /> Thêm từ mới</Link>}
        <div className="catalog-emblem">{type === "kanji" ? "学" : type === "grammar" ? "文" : "語"}<span>MANABU</span></div>
      </div>

      <section className="catalog-toolbar" aria-label="Tìm và lọc nội dung">
        <div className="catalog-search"><Search size={17} /><input aria-label={`Tìm ${title.label.toLowerCase()}`} onChange={(event) => setQuery(event.target.value)} placeholder={type === "vocabulary" ? "Tìm bằng tiếng Nhật, romaji hoặc tiếng Việt..." : `Tìm trong ${title.label.toLowerCase()}...`} value={query} /></div>
        {type !== "vocabulary" && <label className="filter-control"><span>Cấp độ</span><select aria-label="Lọc cấp độ JLPT" onChange={(event) => setLevel(event.target.value)} value={level}>{["Tất cả", "N5", "N4", "N3", "N2", "N1"].map((item) => <option key={item}>{item}</option>)}</select></label>}
        {type === "vocabulary" && <button className="topic-create-toggle" onClick={() => setShowTopicForm((current) => !current)} type="button"><Plus size={14} /> Thêm chủ đề</button>}
        <span className="result-count">{loading ? "Đang tìm…" : `${selectedTopic ? selectedTopicItems.length : items.length} kết quả`}</span>
      </section>

      {type === "vocabulary" && showTopicForm && (
        <form className="topic-create-panel" onSubmit={(event) => void createTopic(event)}>
          <label className="new-word-field">
            <span>Tên chủ đề mới</span>
            <input autoFocus maxLength={80} onChange={(event) => setNewTopicName(event.target.value)} placeholder="Ví dụ: Ẩm thực, Du lịch..." required value={newTopicName} />
          </label>
          <button className="button button-dark" disabled={savingTopic} type="submit">{savingTopic ? "Đang lưu…" : "Lưu chủ đề"}</button>
        </form>
      )}

      {notice && <div className="notice-banner" role="status">{notice}{createdTopic && <Link href={`/new-vocabulary?topic=${encodeURIComponent(createdTopic)}`}>Thêm từ vào chủ đề →</Link>}{notice.startsWith("Đăng nhập") && <Link href="/login">Đăng nhập ngay →</Link>}</div>}
      {error && <div className="error-banner" role="alert">{error}<button onClick={() => setQuery((value) => `${value} `)}>Thử lại</button></div>}

      {loading ? (
        <div className="catalog-empty"><span className="loading-dot" /> Đang tìm nội dung cho bạn…</div>
      ) : type === "vocabulary" ? (
        selectedTopic ? (
          selectedTopicItems.length === 0 ? (
            <div className="catalog-empty">
              <button className="vocabulary-folder-back" onClick={() => setSelectedTopic(null)} type="button"><ArrowLeft size={14} /> Tất cả chủ đề</button>
              <span className="empty-flower">✿</span>
              <h3>{query.trim() ? `Không tìm thấy từ phù hợp trong “${selectedTopic}”` : `Chủ đề “${selectedTopic}” chưa có từ vựng`}</h3>
              <p>{query.trim() ? "Thử từ khóa khác hoặc xóa nội dung tìm kiếm." : "Thêm từ vựng mới và chọn chủ đề này để sắp xếp vào đây."}</p>
              {query.trim() ? (
                <button className="button button-outline" onClick={() => setQuery("")} type="button">Xóa tìm kiếm</button>
              ) : (
                <Link className="button button-dark" href={`/new-vocabulary?topic=${encodeURIComponent(selectedTopic)}`}><Plus size={15} /> Thêm từ vào chủ đề</Link>
              )}
            </div>
          ) : (
            <section className="vocabulary-folder-detail">
              <button className="vocabulary-folder-back" onClick={() => setSelectedTopic(null)} type="button"><ArrowLeft size={14} /> Tất cả chủ đề</button>
              <div className="vocabulary-topic-heading">
                <div><span className="eyebrow">CHỦ ĐỀ</span><h2>{selectedTopic}</h2></div>
                <span className="vocabulary-topic-count">{selectedTopicItems.length} từ</span>
              </div>
              <div className="vocabulary-grid">
                {selectedTopicItems.map((item, index) => (
                  <article className="vocabulary-card" key={String(item.id)}>
                    <div className="vocabulary-card-top"><span className="vocabulary-card-label">ことば</span><button aria-label={item.isFavorite ? "Bỏ yêu thích" : "Thêm yêu thích"} className={`icon-button favorite-button ${item.isFavorite ? "is-favorite" : ""}`} onClick={() => void saveProgress(item, "favorite")}><Heart size={17} fill={item.isFavorite ? "currentColor" : "none"} /></button></div>
                    <div className="vocabulary-word">{String(item.kanji)}</div><div className="vocabulary-reading">{String(item.kana) !== String(item.kanji) && <span className="vocabulary-kana">{String(item.kana)}</span>}<span>{String(item.romaji)}</span><button aria-label={`Nghe ${String(item.kanji)}`} className="icon-button mini-audio" onClick={() => speak(String(item.kana))}><Volume2 size={16} /></button></div>
                    <div className="vocabulary-meaning">{String(item.meaning)}{item.wordType ? <span> · {String(item.wordType)}</span> : null}</div>
                    {(item.exampleJapanese || item.exampleVietnamese) && <div className="vocabulary-example"><span>{String(item.exampleJapanese)}</span><small>{String(item.exampleVietnamese)}</small></div>}
                    <div className="vocabulary-actions"><button onClick={() => void saveProgress(item, "learned")}><Check size={14} /> Đã thuộc</button><button onClick={() => void saveProgress(item, "review")}>Đưa vào ôn tập</button></div>
                    <span className="vocabulary-index">{String(index + 1).padStart(2, "0")}</span>
                  </article>
                ))}
              </div>
            </section>
          )
        ) : vocabularyFolders.length === 0 ? (
          <div className="catalog-empty">
            <span className="empty-flower">✿</span>
            <h3>{query.trim() ? "Chưa tìm thấy từ vựng phù hợp" : "Kho từ vựng đang trống"}</h3>
            <p>{query.trim() ? "Thử từ khóa khác để tìm trong các chủ đề." : "Hãy thêm từ đầu tiên để bắt đầu xây dựng kho học tập."}</p>
            {query.trim() ? (
              <button className="button button-outline" onClick={() => setQuery("")} type="button">Xóa tìm kiếm</button>
            ) : (
              <Link className="button button-dark" href="/new-vocabulary"><Plus size={15} /> Thêm từ vựng đầu tiên</Link>
            )}
          </div>
        ) : (
          <div className="vocabulary-folders">
            {vocabularyFolders.map((folder) => {
              const TopicIcon = getTopicIcon(folder.name);
              return (
                <button className="vocabulary-folder-card" key={folder.name} onClick={() => setSelectedTopic(folder.name)} type="button">
                  <span className="vocabulary-folder-icon"><TopicIcon aria-hidden="true" size={21} /></span>
                  <span className="vocabulary-folder-copy"><strong>{folder.name}</strong><small>{folder.items.length ? `${folder.items.length} từ vựng` : "Chưa có từ vựng"}</small></span>
                  <ChevronRight className="vocabulary-folder-chevron" size={16} />
                </button>
              );
            })}
          </div>
        )
      ) : items.length === 0 ? (
        <div className="catalog-empty">
          <span className="empty-flower">✿</span>
          <h3>{hasLevelFilter || query ? "Chưa tìm thấy nội dung phù hợp" : `Chưa có nội dung ${title.label.toLowerCase()}`}</h3>
          <p>{hasLevelFilter || query ? "Thử từ khóa khác hoặc chọn bộ lọc khác nhé." : "Nội dung sẽ xuất hiện tại đây khi được thêm vào kho."}</p>
          <button className="button button-outline" onClick={() => { setQuery(""); setLevel("Tất cả"); }} type="button">Xóa bộ lọc</button>
        </div>
      ) : type === "grammar" ? (
        <div className="grammar-list">
          {items.map((item) => (
            <article className="grammar-card" key={String(item.id)}>
              <div className="grammar-mark">文</div><div className="grammar-content"><div className="grammar-heading"><h2>{String(item.title)}</h2><span className="word-level">{String(item.level)}</span></div><p className="grammar-meaning">{String(item.meaning)}</p><div className="grammar-formula">{String(item.formula)}</div><p className="grammar-explanation">{String(item.explanation)}</p><div className="grammar-example"><span>{String(item.exampleJapanese)}</span><small>{String(item.exampleReading)} · {String(item.romaji)}</small><p>{String(item.exampleVietnamese)}</p></div><div className="grammar-note"><BookOpen size={14} /> {String(item.note)}</div></div>
            </article>
          ))}
        </div>
      ) : (
        <div className="kanji-grid">
          {items.map((item) => (
            <article className="kanji-card" key={String(item.id)}><div className="kanji-top"><span className="word-level">{String(item.level)}</span><span>{String(item.strokes)} nét</span></div><div className="kanji-character">{String(item.character)}</div><h2>{String(item.meaning)}</h2><div className="kanji-readings"><div><small>ÂM ON</small><span>{String(item.onyomi)}</span></div><div><small>ÂM KUN</small><span>{String(item.kunyomi)}</span></div></div><div className="kanji-radical">Bộ thủ <strong>{String(item.radical)}</strong></div><p className="kanji-examples">{String(item.examples)}</p></article>
          ))}
        </div>
      )}
    </div>
  );
}
