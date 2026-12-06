// Single place for Claude model IDs. When Anthropic retires a model, change it
// here (or set CLAUDE_MODEL in Vercel to switch without a code change).
// See https://platform.claude.com/docs/en/about-claude/model-deprecations
export const CLAUDE_MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

/** Join every text block of an Anthropic Messages reply (skips thinking/tool blocks). */
export function replyText(data: any): string {
  const blocks = Array.isArray(data?.content) ? data.content : [];
  return blocks.filter((b: any) => b?.type === "text" && typeof b.text === "string").map((b: any) => b.text).join("").trim();
}
