// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface GeneratedQuestionDraft {
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  stem: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  solutionSteps: string;
}

interface GenerateInput {
  extractedText: string;
  subject: string;
  gradeLevel: string;
  count: number;
  geminiApiKey?: string;
}

const VALID_OPTIONS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

function normalizeDifficulty(value: string): 'easy' | 'medium' | 'hard' {
  if (value === 'easy' || value === 'medium' || value === 'hard') {
    return value;
  }
  return 'medium';
}

function sanitizeDraft(raw: Partial<GeneratedQuestionDraft>, fallbackSubject: string): GeneratedQuestionDraft | null {
  if (!raw.stem || !raw.options || !raw.correctOption || !raw.solutionSteps) {
    return null;
  }
  const upperCorrect = String(raw.correctOption).trim().toUpperCase() as OptionKey;
  if (!VALID_OPTIONS.includes(upperCorrect)) {
    return null;
  }

  return {
    subject: String(raw.subject || fallbackSubject).trim(),
    topic: String(raw.topic || 'Genel Tekrar').trim(),
    difficulty: normalizeDifficulty(String(raw.difficulty || 'medium')),
    stem: String(raw.stem).trim(),
    options: {
      A: String(raw.options.A ?? 'Seçenek A').trim(),
      B: String(raw.options.B ?? 'Seçenek B').trim(),
      C: String(raw.options.C ?? 'Seçenek C').trim(),
      D: String(raw.options.D ?? 'Seçenek D').trim(),
      E: String(raw.options.E ?? 'Seçenek E').trim(),
    },
    correctOption: upperCorrect,
    solutionSteps: String(raw.solutionSteps).trim(),
  };
}

async function generateWithGemini(input: GenerateInput): Promise<GeneratedQuestionDraft[]> {
  const apiKey = input.geminiApiKey?.trim();
  if (!apiKey) return [];

  const prompt = [
    `You are an expert Turkish exam question writer for ${input.gradeLevel} level ${input.subject}.`,
    `Read the source PDF excerpt below and generate ${input.count} original multiple-choice questions in Turkish.`,
    'Return ONLY a valid JSON array where each element has:',
    '{ "topic": string, "difficulty": "easy"|"medium"|"hard", "stem": string, "options": { "A": string, "B": string, "C": string, "D": string, "E": string }, "correctOption": "A"|"B"|"C"|"D"|"E", "solutionSteps": string }',
    'Make sure solutionSteps explains the solution clearly step-by-step in Turkish.',
    '',
    'SOURCE EXCERPT:',
    input.extractedText.slice(0, 12000),
  ].join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
    }),
  });

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return [];

  const parsed = JSON.parse(rawText) as Array<Partial<GeneratedQuestionDraft>>;
  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((item) => sanitizeDraft(item, input.subject))
    .filter((item): item is GeneratedQuestionDraft => item !== null)
    .slice(0, input.count);
}

function generateDeterministicFromText(input: GenerateInput): GeneratedQuestionDraft[] {
  const cleanText = input.extractedText.replace(/\s+/g, ' ').trim();
  const sentences = cleanText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);

  const fallbackPool = sentences.length > 0 ? sentences : [cleanText || `${input.subject} dersi temel kavramları.`];
  const difficulties: Array<'easy' | 'medium' | 'hard'> = ['easy', 'medium', 'hard'];
  const optionOrder: OptionKey[] = ['B', 'C', 'D', 'A', 'E'];

  const drafts: GeneratedQuestionDraft[] = [];
  for (let i = 0; i < input.count; i += 1) {
    const excerpt = fallbackPool[i % fallbackPool.length].slice(0, 180);
    const correctOption = optionOrder[i % optionOrder.length];
    const difficulty = difficulties[i % difficulties.length];

    const keywords = excerpt
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .split(/\s+/)
      .filter((w) => w.length > 4);
    const topicHint = keywords[0] ? `${keywords[0]} Analizi` : `${input.subject} Kazanımı ${i + 1}`;

    const options: Record<OptionKey, string> = {
      A: 'Metinde yalnızca istisnai durumlar için geçerli olan yan bilgiyi ifade eder.',
      B: 'Kavramlar arasındaki temel ilişkiyi ve doğrudan çıkarımı açıklar.',
      C: 'Yüklenen kaynak metindeki temel ilke ve sonuca tam olarak karşılık gelir.',
      D: 'İlgili konunun yalnızca tarihsel arka planını özetleyen yargıdır.',
      E: 'Kaynak dokümandaki verilerle çelişen ters bir varsayımı savunur.',
    };

    options[correctOption] = `Kaynak metindeki "${excerpt.slice(0, 75)}${excerpt.length > 75 ? '...' : ''}" yargısını doğrudan doğrular.`;

    drafts.push({
      subject: input.subject,
      topic: topicHint,
      difficulty,
      stem: `[AI Taslak #${i + 1} — ${input.gradeLevel}] Yüklenen ${input.subject} dokümanına göre aşağıdaki ifadelerden hangisi "${topicHint}" kapsamında doğru bir çıkarımdır?`,
      options,
      correctOption,
      solutionSteps: [
        `1. Adım: Kaynak PDF metnindeki ilgili bölüm incelenir: "${excerpt}".`,
        `2. Adım: Bu ifadeyi doğrudan karşılayan seçenek ${correctOption} şıkkıdır.`,
        '3. Adım: Diğer şıklar metin dışı veya eksik genelleme içerdiği için elenir. Öğretmen onayından sonra soru havuzuna alınabilir.',
      ].join('\n'),
    });
  }

  return drafts;
}

export async function generateQuestionDrafts(input: GenerateInput): Promise<{
  provider: 'gemini' | 'deterministic';
  drafts: GeneratedQuestionDraft[];
}> {
  const safeCount = Math.min(Math.max(input.count, 1), 15);
  try {
    const geminiDrafts = await generateWithGemini({ ...input, count: safeCount });
    if (geminiDrafts.length > 0) {
      return { provider: 'gemini', drafts: geminiDrafts };
    }
  } catch {
    // Fall back to deterministic generator when external AI is unavailable
  }

  return {
    provider: 'deterministic',
    drafts: generateDeterministicFromText({ ...input, count: safeCount }),
  };
}
