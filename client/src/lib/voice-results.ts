export type RecognitionResult = {
  id: number;
  transcript: string;
};

export type RecognitionConsumer = "page" | "navigation";

export function appendRecognitionResults(
  current: readonly RecognitionResult[],
  next: readonly RecognitionResult[],
): RecognitionResult[] {
  return [...current, ...next].slice(-100);
}

export function isNewRecognitionResult(
  lastProcessedId: number | null,
  resultId: number,
): boolean {
  return lastProcessedId === null || resultId > lastProcessedId;
}

export class RecognitionResultClaims {
  private readonly lastClaimedIds: Record<RecognitionConsumer, number | null> =
    {
      page: null,
      navigation: null,
    };

  claim(resultId: number, consumer: RecognitionConsumer): boolean {
    const lastClaimedId = this.lastClaimedIds[consumer];
    if (!isNewRecognitionResult(lastClaimedId, resultId)) return false;
    this.lastClaimedIds[consumer] = resultId;
    return true;
  }
}
