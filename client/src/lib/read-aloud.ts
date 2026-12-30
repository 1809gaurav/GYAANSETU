export function splitSpeechIntoSentences(text: string): string[] {
  return text
    .trim()
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

export class ReadAloudQueue {
  private sentences: string[] = [];
  private currentIndex = -1;
  private resumeIndex: number | null = null;

  begin(text: string): string | null {
    this.sentences = splitSpeechIntoSentences(text);
    this.currentIndex = this.sentences.length > 0 ? 0 : -1;
    this.resumeIndex = null;
    return this.sentences[0] ?? null;
  }

  advance(): string | null {
    if (this.currentIndex < 0) return null;
    this.currentIndex += 1;
    const nextSentence = this.sentences[this.currentIndex];
    if (nextSentence) return nextSentence;
    this.cancel();
    return null;
  }

  interrupt(): boolean {
    if (this.currentIndex < 0 || this.currentIndex >= this.sentences.length) {
      return false;
    }
    this.resumeIndex = this.currentIndex;
    return true;
  }

  resume(): string | null {
    if (this.resumeIndex === null) return null;
    this.sentences = this.sentences.slice(this.resumeIndex);
    this.currentIndex = this.sentences.length > 0 ? 0 : -1;
    this.resumeIndex = null;
    return this.sentences[0] ?? null;
  }

  cancel(): void {
    this.sentences = [];
    this.currentIndex = -1;
    this.resumeIndex = null;
  }
}
