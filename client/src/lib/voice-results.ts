export type RecognitionResult = {
  id: number;
  transcript: string;
};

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
