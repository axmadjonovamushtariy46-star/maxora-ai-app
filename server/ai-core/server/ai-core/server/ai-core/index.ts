import type {
  AIProvider,
  AIRequest,
  AIResponse,
} from './types';

export class AICore {
  private provider: AIProvider;

  constructor(provider: AIProvider) {
    this.provider = provider;
  }

  getProviderName(): string {
    return this.provider.name;
  }

  async generate(
    request: AIRequest
  ): Promise<AIResponse> {
    if (!request.messages.length) {
      throw new Error('At least one message is required.');
    }

    return this.provider.generateResponse(request);
  }
}
