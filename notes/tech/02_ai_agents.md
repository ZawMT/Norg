# AI agents

## What is an AI agent?

An **AI agent** is a system where a large language model (LLM) does more than answer a question. It works toward a goal in a loop:

```
goal → plan → use a tool (run a command, read or edit a file, search…) → look at the result → next step … → done
```

A chatbot replies with text. An agent **takes actions** through tools and adjusts based on what happens.

## Two kinds of agent experience

| | Using AI agents | Building AI agents |
|---|---|---|
| What it is | Directing an AI agent to do real work: designing, coding, reviewing, testing | Writing software where an LLM calls tools in a loop to complete tasks |
| Examples | AI coding agents such as Claude Code, Antigravity, Cursor's agent mode, GitHub Copilot's agent mode | A support bot that looks up orders, or a study helper that creates quiz questions from notes |
| Key skills | Writing clear requirements, breaking work into steps, reviewing and checking output, knowing when to step in | LLM APIs, tool and function definitions, prompt design, the Model Context Protocol (MCP), orchestration, evaluation, guardrails |

Both are real experience with agentic AI. They are different skill sets, and it helps to say which one is meant.

## How this project uses an AI agent

Norg is being designed and built together with an AI coding agent (Claude Code):

- **Design by discussion.** The agent proposes options and trade-offs (for example SQL vs NoSQL, Next.js vs Expo vs Capacitor), and a human makes the decisions.
- **Edge cases spelled out.** Discussion brings up cases that are easy to miss: what Trash restores, which IDs are sync-safe, what happens to followers when a subject goes private.
- **Implementation.** The agent scaffolds the project, writes code and runs commands. A human reviews the changes.

### Practices

1. **Write decisions down in the repo** (this `notes/` folder). An agent's memory of a conversation is limited and tied to one tool. Notes in the repo work for any person or tool.
2. **The AI proposes, a human decides.** Treat the agent's suggestions as options to evaluate, not answers.
3. **Review everything.** Read the diffs, run the app, and test edge cases.
4. **Keep requests specific.** Clear scope ("design only, no code yet") gives better results than open-ended requests.
5. **Keep notes current.** When a decision changes, update the note, so agents don't work from outdated information.

## Possible agent feature in Norg

A natural future feature would be **building** an agent into the app:

- **Study helper:** given a tag (for example `costsaving`), the agent reads the matching notes, creates quiz questions, checks the answers, and points out weak areas.
- **Tagging helper:** suggests tags for a new note, chosen from the subject's existing tags.

These would use an LLM API with tools such as "list notes by tag" and "get note", so the agent reads the user's actual notes rather than general knowledge.
