export interface QuestionInterface {
  id: string;
  testId: string;
  text: string;
  explain: string;
  mark: number;
  sno: number;
  type: string;
  requiresImage: boolean;
  acceptedAnswers: string[];
  rubric: string | null;
  options: {
    id: string;
    text: string;
    iscorrect: boolean;
    qid: string;
  }[];
}

export interface TestInterface {
  id: string;
  is_attempt_many: boolean;
  name: string;
  creator_id: string;
  examLevel: string | null;
  duration: number | null;
  discribe: string | null;
  is_image: boolean;
  restricted: boolean;
  createdAt: Date;
  expiresAt: Date | null;
  question: QuestionInterface[];
}
