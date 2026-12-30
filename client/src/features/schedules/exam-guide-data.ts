import examGuideData from "../../../../content/guide/exam-guide.json";
import { examGuideSchema } from "./exam-guide-schema";

export const EXAM_GUIDE = examGuideSchema.parse(examGuideData);
