# Cosmos test JSON: instruction for an AI model

Copy this instruction into an AI model, then paste your source material and requested test settings after it. The model must return only one valid JSON object, with no Markdown fences, comments, surrounding explanation, or trailing commas.

## Required output format

```json
{
  "title": "Biology revision",
  "description": "Cells and organelles",
  "examLevel": "Grade 10",
  "durationMinutes": 30,
  "expiresAt": null,
  "imageSubmission": { "enabled": true },
  "access": { "restricted": false, "usernames": [], "groupIds": [] },
  "questions": [
    {
      "type": "mcq_single",
      "text": "Which organelle produces most of the cell's ATP?",
      "points": 2,
      "explanation": "Most cellular ATP is produced during cellular respiration in mitochondria.",
      "requiresImage": false,
      "options": [
        { "text": "Nucleus", "isCorrect": false },
        { "text": "Mitochondria", "isCorrect": true }
      ]
    },
    {
      "type": "long_answer",
      "text": "Draw and label a plant cell, then upload a clear photo of your work.",
      "points": 8,
      "explanation": "Include the main structures and label them clearly.",
      "requiresImage": true,
      "rubric": "Award marks for accurate structures, labels, and clear presentation."
    }
  ]
}
```

## Test fields

- `title`: required string, at most 200 characters.
- `description`: optional string, at most 2,000 characters.
- `examLevel`: optional string up to 80 characters or `null`, for example `Grade 10` or `GCSE`.
- `durationMinutes`: integer from 1 to 1,440, or `null` for no timer.
- `expiresAt`: a future ISO 8601 date-time string or `null` for no expiry.
- `imageSubmission`: `{ "enabled": boolean }`. Set `enabled` to `true` if any question requires an image upload; otherwise set it to `false`.
- `access`: `{ "restricted": boolean, "usernames": string[], "groupIds": string[] }`. Use `false` and empty arrays unless specific students or groups were requested. Usernames must be 3–32 letters, numbers, dot, underscore, or dash. Never invent a group ID. The Cosmos page's access panel can override these values.
- `questions`: an array of 1 to 200 question objects. AI generation currently creates 1 to 50.

## Fields on every question

- `type`: one of `mcq_single`, `mcq_multiple`, `true_false`, `short_answer`, `long_answer`.
- `text`: required string, at most 2,000 characters.
- `points`: whole number from 1 to 100; defaults to 1 if omitted.
- `explanation`: optional string, at most 2,000 characters.
- `requiresImage`: boolean. Set `true` only when the student must upload an image for this question. Set `false` for all other questions. If any question is `true`, `imageSubmission.enabled` must also be `true`.

Image uploads are for a student's answer image. They do not attach images to the question. For every image-required question, say in `text` what the student should photograph or scan. Only long-answer questions can receive provisional AI marking; image transcription uses vision OCR and may still need teacher review.

## Type-specific fields

- `mcq_single`: `options` must contain 2 to 10 `{ "text": string, "isCorrect": boolean }` objects. Option text is at most 500 characters, with exactly one `isCorrect: true`.
- `mcq_multiple`: same option shape and count, with at least one `isCorrect: true`.
- `true_false`: `correctAnswer` must be the JSON boolean `true` or `false`.
- `short_answer`: `acceptedAnswers` must be an array of 1 to 10 accepted strings, each at most 500 characters.
- `long_answer`: `rubric` is an optional string of marking criteria, at most 2,000 characters.

Do not put `options`, `correctAnswer`, `acceptedAnswers`, or `rubric` on the wrong question type. Use JSON booleans and `null` as shown, not quoted strings. Do not invent facts or answer keys beyond the provided source. For mathematics, use valid LaTeX and escape backslashes so the JSON parses.

## My source material and settings

Paste the source text, topic, desired question count and types, level, duration, expiry, access requirements, and whether any question needs a student image upload here:
