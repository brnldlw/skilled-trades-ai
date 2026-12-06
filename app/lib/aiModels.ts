// Single place for Claude model IDs. When Anthropic retires a model, change it
// here (or set CLAUDE_MODEL in Vercel to switch without a code change).
// See https://platform.claude.com/docs/en/about-claude/model-deprecations
export const CLAUDE_MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
