# Eval report

Run: 2026-12-26T07:05:36.496Z against https://twiggy-genie-kappa.vercel.app

- Tasks run: 1
- Task success, strict (food chosen or question handled as expected): 1/1 (100%)
- Correct "not available" answers (the dataset has no such dish in that city, marked PASS*): 0
- Task success including those: 1/1 (100%)
- Failed: 0
- Constraint violations: 0
- Average tool calls per task: 3.0
- Latency: median 19.8 s, average 19.8 s, slowest 19.8 s
- Tokens: 6844 in, 100 out
- Cost: $0.0000 (free tier, so $0 actual)

| # | Request | Result | Tools | Seconds | Notes |
|---|---|---|---|---|---|
| 102 | do chicken biryani order kar do | pass | 3 | 19.8 |  |

pass* = the dataset has no such dish for that city, and Genie correctly said so.
