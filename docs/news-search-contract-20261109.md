# Indexed news search and provenance (2026-11-09)

Local changes on main `c058b464a2a047151b214f84da89187589aacd3c`.
Do not deploy this frontend before the matching backend/index/proxy are ready.
Claude's admin-only verification/data-tools change is preserved.

The public news-search hook now calls read-only `GET /api/news-search`, not a
500-article temporal-graph sample. Requests include `q`, `scope` (all/title/body),
`from`, `to`, exact `publisher`, `limit`, `offset`. Date filters use Korean
publication days. All words are literal token prefixes, not substring/synonym
search. Empty queries need a date or publisher filter.

The response must explicitly identify `scope=active_and_archived_news`, and give
`total`, `indexed_count`, `coverage_since`, `offset`, `has_more`, `generation`,
and bounded `items`. Each item contains URL/title/publisher/channel/time/preview.
The parser rejects legacy or malformed responses and unsafe links. No labels,
judge reasons, source payloads or complete bodies are consumed.

An unavailable or out-of-date index is an error, not zero matches. Pagination
never mixes source generations. URL-backed publisher/content filters survive
navigation and sharing. There is no silent fallback to the latest 500 articles.

New ranking `source_coverage` distinguishes identified publishers from collection
channels. It explicitly does not verify independent reporting. Old channel-based
summaries are hidden when the new coverage is present. Home counts and member
source labels use the new metadata. Legacy server responses remain readable,
but the new search endpoint requires coordinated deployment.

Typed relation evidence gives institutions and places their own labels. Weak
reference edges remain visible and are labelled as not used to group events.
Keyword display removes grammatical fragments and folds exact numeric variants;
it does not fill missing keywords or alter article/cluster identities.

The corresponding backend handoff is
`C:/Users/PC/.codex/worktrees/ssalgg-quality-backend/SSAL.gg-main-sync/docs/quality_improvements_20261109.md`.
The shared handoff is
`C:/Users/PC/Desktop/codex/SSAL.gg-main-sync/.agent-handoff/CODEX_QUALITY_PRIORITIES_1_4_20261109.md`.
