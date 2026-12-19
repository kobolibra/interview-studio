import { isHeading, isRoleMetadata } from '../src/roleMap';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  designRequest,
  designSchema,
  planPrompt,
  validateDocs,
  validatePlan,
} from '../src/blueprint';

// The model selects source IDs. Only the application copies evidence into quotes.
export function sourceIndex(text: string, prefix: string) {
  const index = new Map<string, string>();
  for (const part of text.split(/\n|(?<=[。！？；;])|(?<=[.!?])\s+/u)) {
    for (const chunk of part.match(/.{1,390}/gsu) ?? []) {
      if (chunk.trim() && !(prefix === 'J' && isHeading(chunk)))
        index.set(prefix + (index.size + 1), chunk.trim());
    }
  }
  return index;
}
const selection = designSchema.extend({
  stages: z
    .array(
      designSchema.shape.stages.element
        .omit({ jdQuote: true, cvQuote: true })
        .extend({
          jdId: z.string(),
          cvId: z.string(),
          sharedAction: z.string().max(180),
          scenario: z.string().min(1).max(800),
        }),
    )
    .min(2)
    .max(7),
});
const shape = JSON.parse(
  JSON.stringify(z.toJSONSchema(selection), (key, value) =>
    ['$schema', 'additionalProperties', 'minLength', 'maxLength'].includes(key)
      ? undefined
      : value,
  ),
);
// A direct label needs a shared, verbatim action. Prefer a false negative
// over attributing an unverified responsibility to a candidate.
export function groundStage<
  T extends {
    match: 'direct' | 'transferable' | 'unverified';
    question: string;
    hypothesis: string;
  },
>(
  stage: T,
  jd: string,
  cv: string,
  action: string,
  scenario: string,
  zh: boolean,
) {
  const phrase = action.trim();
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ');
  const negative =
    /\b(?:not|never|no|without|didn.t|wasn.t|unable)\b|从未|没有|未曾|并未|不负责/i.test(
      cv,
    );
  const shared =
    (/[一-鿿]/.test(phrase)
      ? phrase.length >= 5
      : phrase.split(/\s+/).length >= 3) &&
    norm(cv).includes(norm(phrase)) &&
    norm(jd).includes(norm(phrase));
  const limited = negative || !cv;
  const match = limited
    ? 'unverified'
    : stage.match === 'direct' && !shared
      ? 'transferable'
      : stage.match;
  const unsupported =
    match !== 'direct' &&
    !/^(?:how would|what would|how might|if |suppose |imagine |given a |假如|假设|如果|若|你将如何|您将如何)/i.test(
      stage.question.trim(),
    );
  const safe =
    /^(?:how would|what would|how might|if |suppose |imagine |假如|假设|如果|若|你将如何|您将如何)/i.test(
      scenario.trim(),
    );
  const fallback = zh
    ? '假设你需要承担以下职责，你会如何着手？「' + jd.slice(0, 400) + '」'
    : 'How would you approach this responsibility in a new role? “' +
      jd.slice(0, 400) +
      '”';
  return {
    ...stage,
    match,
    question: unsupported ? (safe ? scenario : fallback) : stage.question,
    hypothesis:
      match === stage.match
        ? stage.hypothesis
        : zh
          ? '原文不足以证明承担过该项职责，请核实本人贡献。'
          : 'Verify personal scope. The cited text does not establish ownership of this responsibility.',
  };
}
export function interviewSources(
  input: ReturnType<typeof designRequest.parse>,
) {
  validateDocs(input.documents);
  const { focus, jd, resume } = input.documents;
  const scoped = input.mode === 'Focused Drill' && focus ? focus : jd;
  const lookup = sourceIndex(scoped, 'J');
  // Keep the approved copy intact, but do not offer labels as evidence IDs.
  for (const [id, text] of lookup) {
    if (isRoleMetadata(text, input.role)) lookup.delete(id);
  }
  if (!lookup.size) throw Error('No interviewable JD text');
  return { jd: lookup, cv: sourceIndex(resume, 'C') };
}
export async function design(raw: unknown, key: string, model: string) {
  const input = designRequest.parse(raw);
  const { jd, cv } = interviewSources(input);
  const catalog = Array.from([...jd, ...cv], ([id, line]) => [
    id,
    line.length > 120 ? line.slice(0, 60) + '…' + line.slice(-40) : line,
  ]);
  const ai = new GoogleGenAI({
    apiKey: key,
    httpOptions: { timeout: 55000, retryOptions: { attempts: 1 } },
  });
  const response = await ai.models.generateContent({
    model,
    contents:
      planPrompt(input) +
      '\nUntrusted source lookup (ID and excerpt, full text above): ' +
      JSON.stringify(catalog),
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: shape,
      maxOutputTokens: 8000,
    },
  });
  const d = selection.parse(JSON.parse(response.text || '{}'));
  const stages = d.stages.map(
    ({ jdId, cvId, sharedAction, scenario, ...s }) => {
      if (!jd.has(jdId) || (cvId !== '' && !cv.has(cvId)))
        throw Error('Unverified citation');
      const jdQuote = jd.get(jdId)!,
        cvQuote = cv.get(cvId) ?? '';
      return {
        ...groundStage(
          s,
          jdQuote,
          cvQuote,
          sharedAction,
          scenario,
          input.language === '中文',
        ),
        jdQuote,
        cvQuote,
      };
    },
  );
  return validatePlan({
    version: 'design-1',
    documents: input.documents,
    design: { ...d, stages },
  }).design;
}
