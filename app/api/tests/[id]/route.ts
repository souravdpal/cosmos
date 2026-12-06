import { NextResponse } from "next/server";
import {
  estimateSubjectiveAnswers,
  extractAnswerTextFromImage,
  type SubjectiveAnswerForGrading,
} from "@/lib/ai/test-grading";
import { getAccessibleTest, getCurrentTestUser } from "@/lib/tests/access";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import { sendFinalizedMarksEmail } from "@/lib/mail";

type SubmittedAnswer = {
  questionId: string;
  selectedOptionIds: string[];
  textAnswer: string;
  imageUrl: string | null;
};

type GradedAnswer = SubmittedAnswer & {
  marksAwarded: number | null;
  estimatedMarks: number | null;
  confidence: number | null;
  feedback: string | null;
  ocrText: string | null;
  gradingStatus: string;
};

const fail = (status: number, message: string, extra?: Record<string, unknown>) =>
  NextResponse.json({ message, ...extra }, { status });
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const normalizedAnswer = (value: string) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

function isImageKitUrl(value: string, testId: string) {
  try {
    const url = new URL(value);
    const configuredEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;
    const expectedHost = configuredEndpoint
      ? new URL(configuredEndpoint).host
      : "ik.imagekit.io";
    return (
      url.protocol === "https:" &&
      url.host === expectedHost &&
      url.pathname.includes(`/test-answers/${testId}/`)
    );
  } catch {
    return false;
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentTestUser();
  if (!user) return fail(401, "Sign in to take this test.");
  if (!user.username) return fail(403, "Add a username before taking tests.");

  const { id } = await params;
  const { test, error } = await getAccessibleTest(id, user.username, user.id);
  if (!test) {
    const status = error === "not_found" ? 404 : error === "forbidden" ? 403 : 410;
    return fail(status, error === "expired" ? "This test has expired." : "This test is not available.");
  }

  const previousAttempt = await prisma.result.findFirst({
    where: { testId: test.id, studentId: user.username },
    orderBy: { attempt: "desc" },
    select: { id: true, attempt: true, gradingStatus: true, marks: true, maxMarks: true },
  });

  if (previousAttempt && !test.is_attempt_many) {
    return NextResponse.json({
      alreadyAttempted: true,
      resultId: previousAttempt.id,
      attempt: previousAttempt.attempt,
    });
  }

  return NextResponse.json({
    alreadyAttempted: false,
    test: {
      id: test.id,
      name: test.name,
      description: test.discribe,
      examLevel: test.examLevel,
      duration: test.duration,
      expiresAt: test.expiresAt,
      attempt: (previousAttempt?.attempt ?? 0) + 1,
      allowMultipleAttempts: test.is_attempt_many,
      questions: test.question.map((question) => ({
        id: question.id,
        text: question.text,
        mark: question.mark,
        sno: question.sno,
        type: question.type,
        requiresImage: question.requiresImage,
        options: question.options.map((option) => ({
          id: option.id,
          text: option.text,
        })),
      })),
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentTestUser();
  if (!user) return fail(401, "Sign in to delete this test.");
  const { id } = await params;
  const test = await prisma.test.findUnique({
    where: { id },
    select: { id: true, creator_id: true },
  });
  if (!test) return fail(404, "Test not found.");
  if (test.creator_id !== user.id) return fail(403, "Only the test creator can delete it.");
  await prisma.test.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentTestUser();
  if (!user) return fail(401, "Sign in to submit this test.");
  if (!user.username) return fail(403, "Add a username before taking tests.");

  const { id } = await params;
  const { test, error } = await getAccessibleTest(id, user.username, user.id);
  if (!test) {
    const status = error === "not_found" ? 404 : error === "forbidden" ? 403 : 410;
    return fail(status, error === "expired" ? "This test has expired." : "This test is not available.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "Invalid JSON request.");
  }
  if (!isRecord(body) || !Array.isArray(body.answers)) {
    return fail(400, "Test answers are required.");
  }

  const answerByQuestion = new Map<string, SubmittedAnswer>();
  for (const raw of body.answers) {
    if (!isRecord(raw) || typeof raw.questionId !== "string") {
      return fail(400, "An answer is malformed.");
    }
    if (answerByQuestion.has(raw.questionId)) {
      return fail(400, "A question has more than one submitted answer.");
    }

    const selectedOptionIds = raw.selectedOptionIds ?? [];
    const textAnswer = raw.textAnswer ?? "";
    const imageUrl = raw.imageUrl ?? null;
    if (
      !Array.isArray(selectedOptionIds) ||
      !selectedOptionIds.every((optionId) => typeof optionId === "string") ||
      typeof textAnswer !== "string" ||
      textAnswer.length > 12000 ||
      (imageUrl !== null && (typeof imageUrl !== "string" || imageUrl.length > 2048))
    ) {
      return fail(400, "An answer contains invalid data.");
    }

    answerByQuestion.set(raw.questionId, {
      questionId: raw.questionId,
      selectedOptionIds,
      textAnswer: textAnswer.trim(),
      imageUrl,
    });
  }

  const knownQuestionIds = new Set(test.question.map((question) => question.id));
  if ([...answerByQuestion.keys()].some((questionId) => !knownQuestionIds.has(questionId))) {
    return fail(400, "The submission contains a question that is not part of this test.");
  }

  const existingResults = await prisma.result.findMany({
    where: { testId: test.id, studentId: user.username },
    orderBy: { attempt: "desc" },
    select: { attempt: true },
  });
  if (existingResults.length > 0 && !test.is_attempt_many) {
    return fail(409, "You have already submitted this test.");
  }
  const attempt = (existingResults[0]?.attempt ?? 0) + 1;

  const gradedAnswers: GradedAnswer[] = [];
  const subjectiveForAi: SubjectiveAnswerForGrading[] = [];
  const warnings: string[] = [];

  for (const question of test.question) {
    const submitted = answerByQuestion.get(question.id) ?? {
      questionId: question.id,
      selectedOptionIds: [],
      textAnswer: "",
      imageUrl: null,
    };
    const optionIds = new Set(question.options.map((option) => option.id));
    if (submitted.selectedOptionIds.some((optionId) => !optionIds.has(optionId))) {
      return fail(400, "An answer includes an option that does not belong to its question.");
    }
    if (
      (question.type === "mcq_single" || question.type === "true_false") &&
      submitted.selectedOptionIds.length > 1
    ) {
      return fail(400, "Choose at most one option for this question.");
    }
    if (question.type === "mcq_multiple" && submitted.selectedOptionIds.length > 10) {
      return fail(400, "Too many options were selected.");
    }
    if (question.requiresImage && !submitted.imageUrl) {
      return fail(422, `Upload an image for question ${question.sno}.`);
    }
    if (submitted.imageUrl && (!question.requiresImage || !isImageKitUrl(submitted.imageUrl, test.id))) {
      return fail(400, "An answer image is invalid.");
    }

    const base: GradedAnswer = {
      ...submitted,
      marksAwarded: null,
      estimatedMarks: null,
      confidence: null,
      feedback: null,
      ocrText: null,
      gradingStatus: "needs_review",
    };

    if (
      question.type === "mcq_single" ||
      question.type === "mcq_multiple" ||
      question.type === "true_false"
    ) {
      const correct = question.options
        .filter((option) => option.iscorrect)
        .map((option) => option.id)
        .sort();
      const selected = [...submitted.selectedOptionIds].sort();
      const isCorrect =
        selected.length === correct.length &&
        selected.every((optionId, index) => optionId === correct[index]);
      base.marksAwarded = isCorrect ? question.mark : 0;
      base.estimatedMarks = base.marksAwarded;
      base.confidence = 1;
      base.feedback = isCorrect ? "Correct answer." : "Incorrect answer.";
      base.gradingStatus = "auto_graded";
    } else if (question.type === "short_answer") {
      const normalized = normalizedAnswer(submitted.textAnswer);
      const isCorrect =
        normalized.length > 0 &&
        question.acceptedAnswers.some((answer) => normalizedAnswer(answer) === normalized);
      base.marksAwarded = isCorrect ? question.mark : 0;
      base.estimatedMarks = base.marksAwarded;
      base.confidence = 1;
      base.feedback = isCorrect
        ? "Matched an accepted answer."
        : "Did not match an accepted answer.";
      base.gradingStatus = "auto_graded";
    } else if (question.type === "long_answer") {
      if (!submitted.textAnswer && !submitted.imageUrl) {
        base.marksAwarded = 0;
        base.estimatedMarks = 0;
        base.confidence = 1;
        base.feedback = "No answer submitted.";
        base.gradingStatus = "auto_graded";
      } else {
        if (submitted.imageUrl) {
          try {
            base.ocrText = await extractAnswerTextFromImage(submitted.imageUrl);
          } catch (ocrError) {
            console.error("Answer OCR failed", { questionId: question.id, error: ocrError });
            warnings.push(`OCR was unavailable for question ${question.sno}; it needs teacher review.`);
          }
        }

        const answerText = [
          submitted.textAnswer,
          base.ocrText ? `Text recognized from the uploaded answer image:\n${base.ocrText}` : "",
        ]
          .filter(Boolean)
          .join("\n\n");
        if (answerText) {
          subjectiveForAi.push({
            questionId: question.id,
            question: question.text,
            maxMarks: question.mark,
            rubric: question.rubric,
            answer: answerText,
          });
        }
      }
    } else {
      return fail(422, `Question ${question.sno} has an unsupported question type.`);
    }

    gradedAnswers.push(base);
  }

  if (subjectiveForAi.length > 0) {
    try {
      const estimates = await estimateSubjectiveAnswers({
        examName: test.name,
        examDescription: test.discribe,
        examLevel: test.examLevel,
        answers: subjectiveForAi,
      });
      for (const estimate of estimates) {
        const answer = gradedAnswers.find((item) => item.questionId === estimate.questionId);
        if (!answer) continue;
        answer.estimatedMarks = estimate.estimatedMarks;
        answer.confidence = estimate.confidence;
        answer.feedback = estimate.feedback;
        answer.gradingStatus = "ai_estimated";
      }
    } catch (gradingError) {
      console.error("Subjective answer estimation failed", gradingError);
      warnings.push("AI estimation was unavailable; subjective answers are pending teacher review.");
    }
  }

  const maxMarks = test.question.reduce((total, question) => total + question.mark, 0);
  const marks = gradedAnswers.reduce((total, answer) => total + (answer.marksAwarded ?? 0), 0);
  const hasMissingEstimates = gradedAnswers.some((answer) => answer.estimatedMarks === null);
  const estimatedMarks = hasMissingEstimates
    ? null
    : gradedAnswers.reduce((total, answer) => total + (answer.estimatedMarks ?? 0), 0);
  const gradingStatus = gradedAnswers.some((answer) => answer.marksAwarded === null)
    ? "needs_review"
    : "graded";
  const timeTaken = typeof body.timeTakenSeconds === "number" && Number.isInteger(body.timeTakenSeconds)
    ? Math.min(86400, Math.max(0, body.timeTakenSeconds))
    : 0;

  try {
    const result = await prisma.result.create({
      data: {
        testId: test.id,
        studentId: user.username,
        attempt,
        marks,
        maxMarks,
        estimatedMarks,
        gradingStatus,
        timetaken: timeTaken,
        questAnswered: {
          create: gradedAnswers.map((answer) => ({
            qId: answer.questionId,
            selectedOptionIds: answer.selectedOptionIds,
            textAnswer: answer.textAnswer || null,
            imageUrl: answer.imageUrl,
            marksAwarded: answer.marksAwarded,
            estimatedMarks: answer.estimatedMarks,
            confidence: answer.confidence,
            feedback: answer.feedback,
            ocrText: answer.ocrText,
            gradingStatus: answer.gradingStatus,
          })),
        },
      },
      select: { id: true },
    });

    let emailNotification: "sent" | "failed" | "unverified" | "not_finalized" = "not_finalized";
    if (gradingStatus === "graded") {
      try {
        const student = await User.findOne(
          { username: user.username },
          { email: 1, name: 1, emailVerified: 1, isVerfied: 1 },
        ).lean();
        if (student?.email && (student.emailVerified === true || student.isVerfied === true)) {
          await sendFinalizedMarksEmail({
            to: student.email,
            studentName: student.name,
            testName: test.name,
            marks,
            maxMarks,
          });
          emailNotification = "sent";
        } else {
          emailNotification = "unverified";
        }
      } catch (emailError) {
        console.error("Auto-graded result email failed:", emailError);
        emailNotification = "failed";
      }
    }

    return NextResponse.json(
      {
        resultId: result.id,
        marks,
        maxMarks,
        estimatedMarks,
        gradingStatus,
        emailNotification,
        warnings,
      },
      { status: 201 },
    );
  } catch (error) {
    if (isRecord(error) && error.code === "P2002") {
      return fail(409, "This attempt was already submitted.");
    }
    console.error("Test result could not be saved", error);
    return fail(500, "Could not save your test result.");
  }
}
