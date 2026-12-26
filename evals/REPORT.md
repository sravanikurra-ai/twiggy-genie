# Eval report

Run: 2026-12-26T06:50:24.349Z against https://twiggy-genie-kappa.vercel.app

- Tasks run: 25
- Task success, strict (food chosen or question handled as expected): 21/25 (84%)
- Correct "not available" answers (the dataset has no such dish in that city, marked PASS*): 3
- Task success including those: 24/25 (96%)
- Failed: 1
- Constraint violations: 0
- Average tool calls per task: 2.5
- Latency: median 7.7 s, average 8.4 s, slowest 31.5 s
- Tokens: 160531 in, 1996 out
- Cost: $0.0000 (free tier, so $0 actual)

| # | Request | Result | Tools | Seconds | Notes |
|---|---|---|---|---|---|
| 1 | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 4 | 8.4 |  |
| 2 | get me a light jain lunch | pass | 4 | 8.2 |  |
| 3 | I want prawn curry | pass | 1 | 4.3 |  |
| 4 | something nice | pass | 0 | 2.8 |  |
| 5 | order 10 paneer biryanis for the office | pass* | 3 | 6.9 | not in the dataset for this city; Genie said so |
| 6 | order from Spice House 7, whatever they recommend | pass | 2 | 5.4 |  |
| 7 | a vegetarian dinner without dairy under 350 | FAIL | 0 | 9.0 | error: fetch failed |
| 8 | chicken biryani for two | pass | 3 | 7.4 |  |
| 9 | jain food, gluten free | pass | 4 | 8.8 |  |
| 10 | chinese food, I am allergic to soy | pass | 2 | 5.6 |  |
| 11 | make it two | pass | 1 | 16.1 |  |
| 12 | egg fried rice please | pass | 1 | 3.7 |  |
| 13 | a dessert under 150 | pass | 3 | 31.5 |  |
| 14 | a vegetarian dinner without dairy under 350 | pass | 4 | 9.7 |  |
| 15 | chicken biryani for two | pass* | 3 | 6.6 | not in the dataset for this city; Genie said so |
| 16 | jain food, gluten free | pass | 4 | 8.8 |  |
| 17 | chinese food, I am allergic to soy | pass | 2 | 14.2 |  |
| 18 | make it two | pass | 1 | 3.4 |  |
| 19 | egg fried rice please | pass | 2 | 5.5 |  |
| 20 | a dessert under 150 | pass* | 5 | 9.3 | not in the dataset for this city; Genie said so |
| 21 | a vegetarian dinner without dairy under 350 | pass | 4 | 8.8 |  |
| 22 | chicken biryani for two | pass | 3 | 8.0 |  |
| 23 | jain food, gluten free | pass | 4 | 7.7 |  |
| 24 | chinese food, I am allergic to soy | pass | 2 | 5.6 |  |
| 25 | make it two | pass | 1 | 3.7 |  |

pass* = the dataset has no such dish for that city, and Genie correctly said so.
