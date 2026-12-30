export interface UserRepository<TUser, TNewUser> {
  findByEmail(email: string): Promise<TUser | null>;
  create(user: TNewUser): Promise<TUser>;
  deleteById(userId: string): Promise<void>;
}

export interface SubjectRepository<TSubject> {
  list(): Promise<TSubject[]>;
}

export interface QuestionRepository<TQuestion> {
  listBySubject(subjectId: string): Promise<TQuestion[]>;
  findById(questionId: string): Promise<TQuestion | null>;
}

export interface QuizAttemptRepository<TAttempt> {
  createForUser(userId: string, attempt: TAttempt): Promise<TAttempt>;
  listForUser(userId: string): Promise<TAttempt[]>;
}

export interface AnswerRepository<TAnswer> {
  createForAttempt(
    userId: string,
    attemptId: string,
    answers: readonly TAnswer[],
  ): Promise<void>;
  listForAttempt(userId: string, attemptId: string): Promise<TAnswer[]>;
}

export interface StudyActivityRepository<TActivity> {
  listForUser(userId: string, start: Date, end: Date): Promise<TActivity[]>;
  recordForUser(userId: string, activity: TActivity): Promise<void>;
}

export interface SettingsRepository<TSettings> {
  findForUser(userId: string): Promise<TSettings | null>;
  saveForUser(userId: string, settings: TSettings): Promise<TSettings>;
}
