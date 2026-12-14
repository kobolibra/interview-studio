import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  designRequest,
  designSchema,
  planPrompt,
  validateDocs,
  validatePlan,
} from '../src/blueprint';

// Use the structural schema with Gemini. Enforce lengths and provenance locally.
const shape = JSON.parse(
  JSON.stringify(z.toJSONSchema(designSchema), (key, value) =>
    ['$schema', 'additionalProperties', 'minLength', 'maxLength'].includes(key)
      ? undefined
      : value,
  ),
);
export async function design(raw: unknown, key: string, model: string) {
  const input = designRequest.parse(raw);
  validateDocs(input.documents);
  const ai = new GoogleGenAI({
    apiKey: key,
    httpOptions: { timeout: 55000, retryOptions: { attempts: 1 } },
  });
  const response = await ai.models.generateContent({
    model,
    contents: planPrompt(input),
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: shape,
      maxOutputTokens: 8000,
    },
  });
  const p = validatePlan({
    version: 'design-1',
    documents: input.documents,
    design: JSON.parse(response.text || '{}'),
  });
  return p.design;
}
