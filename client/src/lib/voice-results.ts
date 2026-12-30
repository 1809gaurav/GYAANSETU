export type RecognitionResult = {
  id: number;
  transcript: string;
};

export function isNewRecognitionResult(
  lastProcessedId: number | null,
  resultId: number,
): boolean {
  return lastProcessedId === null || resultId > lastProcessedId;
}
