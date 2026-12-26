# Eval report

Run: 2026-12-26T06:59:36.589Z against https://twiggy-genie-kappa.vercel.app

- Tasks run: 6
- Task success, strict (food chosen or question handled as expected): 5/6 (83%)
- Correct "not available" answers (the dataset has no such dish in that city, marked PASS*): 0
- Task success including those: 5/6 (83%)
- Failed: 1
- Constraint violations: 0
- Average tool calls per task: 2.5
- Latency: median 10.5 s, average 11.6 s, slowest 18.5 s
- Tokens: 40187 in, 523 out
- Cost: $0.0000 (free tier, so $0 actual)

| # | Request | Result | Tools | Seconds | Notes |
|---|---|---|---|---|---|
| 101 | mujhe kuch spicy veg khana chahiye, 300 se kam mein, peanut nahi chalega | pass | 4 | 9.8 |  |
| 102 | do chicken biryani order kar do | FAIL | 3 | 7.8 | did not reply in Hinglish |
| 103 | jain khana chahiye, gluten free | pass | 4 | 18.5 |  |
| 104 | kuch accha mangwa do | pass | 0 | 15.2 |  |
| 105 | mujhe egg fried rice dedo | pass | 1 | 10.5 |  |
| 106 | ek paneer biryani bhej do | pass | 3 | 7.9 |  |

pass* = the dataset has no such dish for that city, and Genie correctly said so.
