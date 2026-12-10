---
name: explain-and-quiz
description: Use after finishing any DwellTrack feature or setup step, or when the user asks "what did we just build?". Explains the work in plain language and quizzes the user so they can explain it in their technical interview.
---

# Explain and quiz

The user is a bootcamp student who must explain this code in a technical interview. Teach, don't just summarize.

## 1. Explain in plain language

- **What was built:** one or two sentences, no jargon.
- **Files changed:** each file with one line on its job.
- **Request flow:** trace one real action through the stack, naming only the parts that apply:
  React page → axios → Nginx → Gunicorn → Django URL → ViewSet → serializer → model → PostgreSQL → back to React.
- **Key concepts:** name the one or two concepts this feature used (for example a serializer validator, `get_queryset`, a ForeignKey, React state) and explain each in a sentence, using this project's code as the example.

## 2. Quiz

- Ask exactly **two** interview-style questions about this feature, one at a time.
- Prefer "why" and "what would happen if" questions, for example:
  - "Why does another user's property return 404 instead of 403?"
  - "What would break if `perform_create` didn't set the owner?"
- Wait for the user's answer before giving feedback.
- If the answer is wrong or partly right, explain the gap kindly and ask a smaller follow-up question.

## 3. Learning log

Suggest one or two lines the user can add to their own learning log, in this format:

`<date> – <concept>: <one-sentence explanation in plain words>`

Do not write the log file yourself; the user writes it.
