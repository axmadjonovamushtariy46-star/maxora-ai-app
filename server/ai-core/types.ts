export type AIMessage = {
  role: 'user' | 'model';
  text: string;
};

export type AIRequest = {
  messages: AIMessage[];
  language: 'uz' | 'en';
};

export type AIResponse = {
  text: string;
};

export interface AIProvider {
  readonly name: string;

  generateResponse(
    request: AIRequest
  ): Promise<AIResponse>;
}
