import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { normalizeJapaneseWord, type VocabularyPair } from "@/lib/vocabulary-import";

export type VocabularyInput = VocabularyPair & {
  topic: string;
};

export class UnknownVocabularyTopicError extends Error {}

export async function addVocabularyEntries(entries: VocabularyInput[]) {
  const normalizedEntries = entries.map((entry) => ({
    ...entry,
    japanese: entry.japanese.normalize("NFKC").trim(),
  }));
  const topicNames = [...new Set(normalizedEntries.map((entry) => entry.topic))];
  const [storedTopics, legacyTopics] = await Promise.all([
    prisma.vocabularyTopic.findMany({
      where: { name: { in: topicNames } },
      select: { name: true },
    }),
    prisma.vocabulary.findMany({
      where: { topic: { in: topicNames } },
      distinct: ["topic"],
      select: { topic: true },
    }),
  ]);
  const knownTopics = new Set([
    ...storedTopics.map(({ name }) => name),
    ...legacyTopics.map(({ topic }) => topic),
  ]);
  const missingTopic = topicNames.find((topic) => !knownTopics.has(topic));
  if (missingTopic) throw new UnknownVocabularyTopicError(missingTopic);

  await prisma.vocabularyTopic.createMany({
    data: topicNames.filter((topic) => !storedTopics.some(({ name }) => name === topic)).map((name) => ({ name })),
    skipDuplicates: true,
  });

  const uniqueEntries = new Map<string, VocabularyInput>();
  for (const entry of normalizedEntries) {
    const key = normalizeJapaneseWord(entry.japanese);
    if (!uniqueEntries.has(key)) uniqueEntries.set(key, entry);
  }
  const candidates = [...uniqueEntries.values()];
  if (candidates.length === 0) return { vocabularies: [], added: 0, skipped: normalizedEntries.length };

  const words = candidates.map(({ japanese }) => japanese);
  const existing = await prisma.vocabulary.findMany({
    where: {
      OR: [
        { kanji: { in: words } },
        { kana: { in: words } },
      ],
    },
    select: { kanji: true, kana: true },
  });
  const seenWords = new Set(
    existing.flatMap(({ kanji, kana }) => [normalizeJapaneseWord(kanji), normalizeJapaneseWord(kana)]),
  );
  const toCreate = candidates.filter((entry) => {
    const key = normalizeJapaneseWord(entry.japanese);
    if (seenWords.has(key)) return false;
    seenWords.add(key);
    return true;
  });

  const vocabularies = await prisma.vocabulary.createManyAndReturn({
    data: toCreate.map(({ japanese, meaning, topic }) => ({
      id: randomUUID(),
      kanji: japanese,
      kana: japanese,
      romaji: "",
      meaning,
      wordType: "",
      level: "N5",
      topic,
      exampleJapanese: "",
      exampleReading: "",
      exampleVietnamese: "",
    })),
  });
  return {
    vocabularies,
    added: vocabularies.length,
    skipped: normalizedEntries.length - vocabularies.length,
  };
}
