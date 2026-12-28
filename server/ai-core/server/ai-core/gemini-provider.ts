import { GoogleGenAI } from '@google/genai';

import type {
  AIProvider,
  AIRequest,
  AIResponse,
} from './types';

const MODEL_NAME = 'gemini-3.5-flash-lite';

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini';

  private client: GoogleGenAI;

  constructor(apiKey: string) {
    if (!apiKey.trim()) {
      throw new Error('Gemini API key is required.');
    }

    this.client = new GoogleGenAI({ apiKey });
  }

  async generateResponse(
    request: AIRequest
  ): Promise<AIResponse> {
    const contents = request.messages.map((message) => ({
      role: message.role === 'model' ? 'model' : 'user',
      parts: [{ text: message.text }],
    }));

    const systemInstruction =
      request.language === 'uz'
        ? "Siz MAXORA AI yordamchisisiz. O'zbek tilida lotin alifbosida aniq va ravon javob bering. Foydalanuvchi boshqa tilda yozsa, o'sha tilda javob bering. Bilmagan ma'lumotingizni to'qib chiqarmang."
        : 'You are MAXORA AI. Give clear, accurate answers. Respond in the language used by the user. Never fabricate information.';

    const response = await this.client.models.generateContent({
      model: MODEL_NAME,
      contents,
      config: {
        systemInstruction,
      },
    });

    const text = response.text?.trim() || '';

    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }

    return { text };
  }
}
