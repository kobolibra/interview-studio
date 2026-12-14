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
      if (chunk.trim()) index.set(prefix + (index.size + 1), chunk.trim());
    }
  }
  return index;
}
const selection = designSchema.extend({
  stages: z
    .array(
      designSchema.shape.stages.element
        .omit({ jdQuote: true, cvQuote: true })
        .extend({ jdId: z.string(), cvId: z.string() }),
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
export async function design(raw: unknown, key: string, model: string) {
  const input = designRequest.parse(raw);
  validateDocs(input.documents);
  const jd = sourceIndex(input.documents.jd, 'J'),
    cv = sourceIndex(input.documents.resume, 'C');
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
  const stages = d.stages.map(({ jdId, cvId, ...s }) => {
    if (!jd.has(jdId) || (cvId !== '' && !cv.has(cvId)))
      throw Error('Unverified citation');
    return { ...s, jdQuote: jd.get(jdId), cvQuote: cv.get(cvId) ?? '' };
  });
  return validatePlan({
    version: 'design-1',
    documents: input.documents,
    design: { ...d, stages },
  }).design;
}
