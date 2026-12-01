# Search keyword grouping safeguards (2026-11-25)

This is a display deduplication heuristic, not an article merge, correctness
label, or learned model. It uses issue membership weighted by item_count, not
individual article fingerprints. Backend data and automatic calibration do not
change.

## Direct representative, not unbounded connectivity

Keep the existing weighted Jaccard threshold of 0.6. Every output group must
have a representative whose overlap with EACH member is at least 0.6. Track
all eligible representatives while adding keywords; reject a group admission
if no eligible representative remains. Choose the display name only from those
representatives, preserving the existing 0.8 shared-coverage preference and
article-count/issue-count/stable input-order tie breaks.

This permits a star: the rail-line keyword can connect the train and operator
keywords directly even if those two have less overlap. It rejects long chains
with no common representative. Adjacent 66.7-percent matches cannot join
zero-overlap endpoints into one chip. Related keywords are still searchable
individually through normal text search; clicks on a chip search its name only.
This remains greedy grouping, not an order-independent optimum or proof that
every member describes the same real-world event.

## Backfill and work bound

Do not truncate the raw keyword ranking to 100 before deduplication. Apply the
requested output count AFTER grouping, choosing representatives and sorting.
The request still uses at most 500 issues. A reverse issue-to-group index
restricts comparisons to groups with shared issues; a total-weight ratio check
rejects impossible matches before intersection. Per-issue support counters
avoid rebuilding each member's union of all other members for name selection.
No pairwise similarity matrix or new dependency is added.

## Regression coverage and limits

- Original rail-line/train/operator positive, broad-word negative, 60-percent
  boundary, 80-percent naming preference, and UI keyboard behavior remain tested.
- The original 20-issue/six-keyword review chain is split; every emitted related
  keyword is directly supported by the emitted representative.
- Backfill test: 91 issues, at most eight tags each, 109 raw keywords; nine
  coherent groups plus a low-volume independent story yield ten chips.
- The earlier 109-issue ring-shaped review fixture simultaneously contains
  weak long chains. With cohesion enforced it can legitimately split into
  more groups; it is not used to assert that all twelve ring labels are one
  story. Its frozen review evidence is unchanged. The new backfill fixture
  isolates candidate truncation by giving each family a direct shared center.
- Deterministic sparse/dense weighted inputs in both issue orders assert full
  keyword retention and direct representative overlap. Order may affect ties.
- A 500-issue/4,000-keyword fixture checks that no raw candidate cutoff remains.

These are synthetic regressions, not a production accuracy estimate. The
November24 topic refresh UI is preserved independently; this frontend change
does not alter collection services, resource limits or Q settings.
