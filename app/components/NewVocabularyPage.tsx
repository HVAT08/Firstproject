"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, Check, FileUp, Link2, Plus, Send, Trash2 } from "lucide-react";
import { MAX_VOCABULARY_BATCH_SIZE, MAX_VOCABULARY_IMPORT_FILE_SIZE } from "@/lib/vocabulary-constants";

type VocabularyEntry = {
  clientId: number;
  japanese: string;
  meaning: string;
  topic: string;
};

type VocabularyField = Exclude<keyof VocabularyEntry, "clientId">;
type SaveResult = { added: number; skipped: number };
type ImportSaveResult = SaveResult & { unassigned: number };

function createEntry(clientId: number): VocabularyEntry {
  return { clientId, japanese: "", meaning: "", topic: "" };
}

export default function NewVocabularyPage() {
  const [entries, setEntries] = useState([createEntry(1)]);
  const [topics, setTopics] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [topicError, setTopicError] = useState("");
  const [success, setSuccess] = useState<SaveResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [url, setUrl] = useState("");
  const [importTopic, setImportTopic] = useState("");
  const [importEntries, setImportEntries] = useState<VocabularyEntry[]>([]);
  const [importError, setImportError] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [importResult, setImportResult] = useState<ImportSaveResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [savingImport, setSavingImport] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const nextId = useRef(2);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/topics", { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Không tải được danh sách chủ đề.");
        setTopics(data.topics);
        const selectedTopic = new URLSearchParams(window.location.search).get("topic");
        if (selectedTopic && data.topics.includes(selectedTopic)) {
          setImportTopic(selectedTopic);
          setEntries((current) => current.map((entry, index) => index === 0 ? { ...entry, topic: selectedTopic } : entry));
        }
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name !== "AbortError") {
          setTopicError(loadError.message);
        }
      });
    return () => controller.abort();
  }, []);

  function updateEntry<K extends VocabularyField>(clientId: number, key: K, value: VocabularyEntry[K]) {
    setSuccess(null);
    setEntries((current) => current.map((entry) => entry.clientId === clientId ? { ...entry, [key]: value } : entry));
  }

  function addEntry() {
    setError("");
    setSuccess(null);
    setEntries((current) => [...current, createEntry(nextId.current++)]);
  }

  function removeEntry(clientId: number) {
    setError("");
    setSuccess(null);
    setEntries((current) => current.filter((entry) => entry.clientId !== clientId));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess(null);
    setSaving(true);

    try {
      const response = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vocabularies: entries.map(({ japanese, meaning, topic }) => ({ japanese, meaning, topic })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Chưa thêm được từ vựng.");
      setSuccess({ added: data.added, skipped: data.skipped });
      setEntries([createEntry(nextId.current++)]);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể kết nối để thêm từ vựng.");
    } finally {
      setSaving(false);
    }
  }

  async function importFromUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImportError("");
    setImportNotice("");
    setImportResult(null);
    setImporting(true);

    try {
      const response = await fetch("/api/vocabulary/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Chưa nhập được từ liên kết.");
      if (!Array.isArray(data.vocabularies) || data.vocabularies.length === 0) {
        throw new Error("Không nhận được danh sách từ hợp lệ từ trang web.");
      }
      showImportPreview(data.vocabularies, "liên kết");
      setUrl("");
    } catch (importSubmitError) {
      setImportError(importSubmitError instanceof Error ? importSubmitError.message : "Không thể kết nối để đọc liên kết.");
    } finally {
      setImporting(false);
    }
  }

  function showImportPreview(vocabularies: { japanese: string; meaning: string }[], source: string) {
    setImportEntries(vocabularies.map((entry) => ({
      clientId: nextId.current++,
      japanese: entry.japanese,
      meaning: entry.meaning,
      topic: importTopic,
    })));
    setImportNotice(`Đã tìm thấy ${vocabularies.length} từ từ ${source}. Hãy kiểm tra và chọn chủ đề cho từng từ trước khi lưu.`);
  }

  async function importFromFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImportError("");
    setImportNotice("");
    setImportResult(null);
    if (!selectedFile) {
      setImportError("Chọn một tệp trước khi đọc từ vựng.");
      return;
    }
    if (selectedFile.size > MAX_VOCABULARY_IMPORT_FILE_SIZE) {
      setImportError("Dung lượng tệp vượt quá giới hạn 10 MB.");
      return;
    }
    setImporting(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const response = await fetch("/api/vocabulary/import/file", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Chưa nhập được từ tệp.");
      if (!Array.isArray(data.vocabularies) || data.vocabularies.length === 0) {
        throw new Error("Không nhận được danh sách từ hợp lệ từ tệp.");
      }
      showImportPreview(data.vocabularies, "tệp");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (importSubmitError) {
      setImportError(importSubmitError instanceof Error ? importSubmitError.message : "Không thể kết nối để đọc tệp.");
    } finally {
      setImporting(false);
    }
  }

  function updateImportedTopic(clientId: number, topic: string) {
    setImportEntries((current) => current.map((entry) => entry.clientId === clientId ? { ...entry, topic } : entry));
    setImportResult(null);
  }

  async function saveImportedEntries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImportError("");
    setImportResult(null);
    const selectedEntries = importEntries.filter((entry) => entry.topic);
    if (selectedEntries.length === 0) {
      setImportError("Chọn chủ đề cho ít nhất một từ để lưu.");
      return;
    }
    setSavingImport(true);

    try {
      const response = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vocabularies: selectedEntries.map(({ japanese, meaning, topic }) => ({ japanese, meaning, topic })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Chưa lưu được các từ đã nhập.");
      setImportResult({
        added: data.added,
        skipped: data.skipped,
        unassigned: importEntries.length - selectedEntries.length,
      });
      setImportNotice("");
      setImportEntries([]);
    } catch (saveError) {
      setImportError(saveError instanceof Error ? saveError.message : "Không thể kết nối để lưu các từ đã nhập.");
    } finally {
      setSavingImport(false);
    }
  }

  const topicOptions = topics.map((item) => <option key={item} value={item}>{item}</option>);
  const selectedImportCount = importEntries.filter((entry) => entry.topic).length;

  return (
    <div className="catalog-page new-vocabulary-page">
      <div className="catalog-intro">
        <div>
          <span className="eyebrow">新しい言葉 · THÊM TỪ VÀO KHO CHUNG</span>
          <h1>Thêm từ vựng<span className="heading-period">.</span></h1>
          <p>Chỉ cần từ tiếng Nhật, nghĩa tiếng Việt và chủ đề lưu trữ.</p>
        </div>
        <div className="catalog-emblem">新<span>NEW WORDS</span></div>
      </div>

      {success && (
        <div className="notice-banner" role="status">
          <span><Check size={15} /> Đã thêm {success.added} từ{success.skipped > 0 ? `, bỏ qua ${success.skipped} từ trùng` : ""}.</span>
          <Link href="/vocabulary">Xem kho từ vựng <ArrowRight size={14} /></Link>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          {error.includes("Đăng nhập") && <Link href="/login">Đăng nhập ngay <ArrowRight size={14} /></Link>}
        </div>
      )}
      {topicError && <div className="error-banner" role="alert">{topicError}</div>}

      <section className="vocabulary-import-card">
        <div className="vocabulary-import-heading">
          <span className="learning-icon"><Link2 size={18} /></span>
          <div>
            <strong>Thêm từ từ trang web</strong>
            <small>Dán liên kết công khai có cặp từ Nhật–Việt hoặc bảng từ vựng.</small>
          </div>
        </div>
        <form className="vocabulary-import-form" onSubmit={(event) => void importFromUrl(event)}>
          <label className="vocabulary-import-chat">
            <span className="sr-only">Liên kết trang web</span>
            <input
              maxLength={2048}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="Dán liên kết trang web vào đây..."
              required
              type="url"
              value={url}
            />
            <button className="button button-dark" disabled={importing || topics.length === 0} type="submit">
              <Send size={15} /> {importing ? "Đang đọc..." : "Đọc từ vựng"}
            </button>
          </label>
          <label className="new-word-field import-topic-select">
            <span>Chủ đề mặc định cho danh sách nhập (tùy chọn)</span>
            <select onChange={(event) => setImportTopic(event.target.value)} value={importTopic}>
              <option value="">Chọn riêng cho từng từ</option>
              {topicOptions}
            </select>
          </label>
        </form>
        <p className="vocabulary-import-help">Chỉ nhập Hiragana/Katakana kèm nghĩa tiếng Việt; dòng thiếu một trong hai sẽ được bỏ qua. Tối đa {MAX_VOCABULARY_BATCH_SIZE} từ và 1 MB. Chủ đề mặc định được điền cho nhanh; bạn có thể đổi chủ đề riêng cho từng từ trước khi lưu.</p>
        <div className="vocabulary-file-import">
          <div className="vocabulary-import-heading">
            <span className="learning-icon"><FileUp size={18} /></span>
            <div>
              <strong>Thêm từ từ tệp</strong>
              <small>Đọc danh sách từ vựng từ Word, PDF hoặc tệp văn bản.</small>
            </div>
          </div>
          <form className="vocabulary-import-file-form" onSubmit={(event) => void importFromFile(event)}>
            <label className="vocabulary-import-chat vocabulary-import-file">
              <span className="sr-only">Chọn tệp từ vựng</span>
              <input
                accept=".docx,.pdf,.txt,.csv"
                onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                ref={fileInputRef}
                required
                type="file"
              />
              <button className="button button-dark" disabled={importing || !selectedFile || topics.length === 0} type="submit">
                <FileUp size={15} /> {importing ? "Đang đọc..." : "Đọc tệp"}
              </button>
            </label>
          </form>
          <p className="vocabulary-import-help">Hỗ trợ .docx, PDF có văn bản, .txt và .csv (tối đa 10 MB). PDF scan ảnh và Word .doc chưa được hỗ trợ; tệp chỉ dùng để đọc, không được lưu trên máy chủ. Chủ đề mặc định phía trên áp dụng cho cả nhập từ liên kết và tệp.</p>
        </div>
        {importNotice && <p className="vocabulary-import-result" role="status">{importNotice}</p>}
        {importResult && <p className="vocabulary-import-result" role="status">Đã thêm {importResult.added} từ{importResult.unassigned > 0 ? `; bỏ qua ${importResult.unassigned} từ chưa chọn chủ đề` : ""}{importResult.skipped > 0 ? `; bỏ qua ${importResult.skipped} từ trùng` : ""}.</p>}
        {importError && <p className="vocabulary-import-error" role="alert">{importError}{importError.includes("Đăng nhập") && <> · <Link href="/login">Đăng nhập ngay</Link></>}</p>}
        {topics.length === 0 && !topicError && <p className="vocabulary-import-help">Hãy <Link href="/vocabulary">tạo chủ đề</Link> trước khi nhập từ.</p>}

        {importEntries.length > 0 && (
          <form className="import-preview" onSubmit={(event) => void saveImportedEntries(event)}>
            <div className="import-preview-heading">
              <div><strong>Xem lại và phân chủ đề</strong><small>{importEntries.length} từ được đọc. Chỉ từ có chủ đề được chọn mới được lưu; các từ còn lại sẽ bị bỏ qua.</small></div>
            </div>
            <div className="import-preview-list">
              {importEntries.map((entry, index) => (
                <div className="import-preview-row" key={entry.clientId}>
                  <div className="import-preview-word">
                    <strong>{entry.japanese}</strong>
                    <span>{entry.meaning}</span>
                  </div>
                  <label className="new-word-field">
                    <span>Chủ đề cho từ {String(index + 1).padStart(2, "0")} (tùy chọn)</span>
                    <select onChange={(event) => updateImportedTopic(entry.clientId, event.target.value)} value={entry.topic}>
                      <option value="">Chọn chủ đề</option>
                      {topicOptions}
                    </select>
                  </label>
                </div>
              ))}
            </div>
            <button className="button button-dark import-preview-save" disabled={savingImport || selectedImportCount === 0} type="submit">
              <Check size={15} /> {savingImport ? "Đang lưu..." : `Lưu ${selectedImportCount} từ đã chọn chủ đề`}
            </button>
          </form>
        )}
      </section>

      <form className="new-word-form" onSubmit={(event) => void submit(event)}>
        <div className="new-word-form-heading">
          <span className="learning-icon"><BookOpen size={18} /></span>
          <div><strong>Thêm thủ công</strong><small>Nhập một hoặc nhiều từ, từ trùng sẽ tự động bỏ qua.</small></div>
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
                  <span>Từ tiếng Nhật (hiragana, katakana hoặc kanji) *</span>
                  <input maxLength={80} onChange={(event) => updateEntry(entry.clientId, "japanese", event.target.value)} placeholder="さくら / 桜" required value={entry.japanese} />
                </label>
                <label className="new-word-field">
                  <span>Nghĩa tiếng Việt *</span>
                  <input maxLength={200} onChange={(event) => updateEntry(entry.clientId, "meaning", event.target.value)} placeholder="hoa anh đào" required value={entry.meaning} />
                </label>
                <label className="new-word-field">
                  <span>Chủ đề *</span>
                  <select onChange={(event) => updateEntry(entry.clientId, "topic", event.target.value)} required value={entry.topic}>
                    <option value="">Chọn chủ đề</option>
                    {topicOptions}
                  </select>
                </label>
              </div>
            </section>
          ))}
        </fieldset>

        <button className="add-word-row" disabled={entries.length >= MAX_VOCABULARY_BATCH_SIZE || saving} onClick={addEntry} type="button">
          <Plus size={15} /> Thêm dòng từ vựng
        </button>

        <div className="new-word-form-footer">
          <p><span>✿</span> Tối đa {MAX_VOCABULARY_BATCH_SIZE} từ trong một lần.</p>
          <button className="button button-dark" disabled={saving || topics.length === 0} type="submit">
            <Plus size={16} /> {saving ? "Đang lưu…" : `Thêm ${entries.length} từ vào kho`}
          </button>
        </div>
      </form>

      <div className="new-word-back"><Link href="/vocabulary">← Quay lại kho từ vựng</Link></div>
    </div>
  );
}
