# Local model comparison, 2026-12-26

Question: does a newer small model give the engine better replies on the owner's PC (15.7 GB memory, no separate graphics
card)? Same prompt and the same 20 invented posts for each; one is marked "Never analyse", so 19 are graded. Run with
`npm run compare:models`; graded by Claude reading every reply, one run per model. Scores for `qwen2.5:3b` are from 2026-12-13.

| | qwen2.5:3b (current) | qwen3.5:4b | granite4.2:3b |
| --- | --- | --- | --- |
| Tuning posts | 75/98 | **87/98** | 72/98 |
| Holdout posts | 55/72 | 43/72 | **56/72** |
| Both | 130/170 | 130/170 | 128/170 |
| Actionable, tuning (target 16) | 13/22 | **18/22** | 12/22 |
| Wrong or generic tasks created | 6 | **0** | 2 |
| Methods correctly captured (9 posts describe one) | 0 | **1** | 0 |
| Average seconds per post, tuning / holdout | 25 / 24 | 47 / 30 | 16 / 13 |
| Memory left with the model loaded | not measured | 2.0 GB | 3.6 GB |

How silence is scored: full marks when a vague or diary post rightly gets no reply; otherwise 0 for specific, method and
actionable, and 2 each for clean and respectful. Silence therefore still earns points, so read the totals with care.

- **qwen2.5:3b** almost always answers, and is sometimes wrong ("Measure the front wall next" for finished shelves;
  "Try thinner walls" when thicker walls were what worked).
- **qwen3.5:4b** made no wrong task, but gave no useful reply to seven posts that deserved one, including all three finished
  projects. It also wrote "She freezes when speaking" about a person whose gender was never stated, made one duplicate
  task, and put a plan in the method field.
- **granite4.2:3b** is quickest, but gave no reply to six posts that deserved one, and told someone to send a newsletter they had already sent.

**Conclusion (Recommendation):** the totals show no winner, so don't switch on these numbers alone. `qwen3.5:4b` is the best
base, because staying quiet is easier to fix than being wrong. The prompt was tuned to keep the older model quiet. Next
experiment: ask for the method in its own small request, relax the quiet rule for finished work, never guess gender, and
test on new posts, because these 20 have now been read.

## Second test, same day: rewritten instructions on `qwen3.5:4b`

Read by Claude, not scored blind. 29 posts the engine may read, three sets.

- **Better:** it now answers most work posts, and named next steps become good tasks (the choir's bass line, the van, the
  four paintings, the book list).
- **Worse:** it also gave tasks nobody needs: maintain a finished cable setup, "finish installing" finished shelves, plan
  for late arrivals after a diary entry, research an opinion about Sunday closing, and finish the dishes before a call.
- **Still wrong:** it left the "how you did it" list empty for most posts that explain it, stayed silent on four work posts
  (pottery, two training logs, a business idea), once gave a cause the person never gave, and once copied a line of our
  instructions into a suggestion.
- `qwen2.5:3b` with the same instructions mostly repeated the post back, though its method lists were fuller.

**Conclusion:** better wording alone does not fix this. A small model takes the shortcut it is offered (an empty list, one
task for everything).

**Change made (tested with a stand-in, not yet with the real model):** the app cuts the post into sentences and the model
must label every one: *did*, *open* or *other*. Then code, not the model, decides:

- the method is the person's own "did" sentences, word for word, so it can't be invented;
- a task is allowed only when something is "open";
- a post that is all "other" gets no reply;
- without a complete reading, the engine only suggests.

The next test uses ten new posts (`unseen.json`) as well as the earlier ones: `npm run compare:models`. The app keeps
`qwen2.5:3b` until that result is read.

## Third test, 2027-01-01: one label per sentence, on `qwen3.5:4b`

Read by Claude, not scored blind. 28 posts, one run, 25 minutes. **Did not pass.**

- **Silent on real work:** most posts about finished work got no reply, and neither did the guitar problem, although their
  sentences were mostly labelled correctly (the choir's missing bass line was marked "open", then ignored).
- **Spoke when it shouldn't:** the cafe diary ("Check if the coffee is warm"), "Tired today. Tomorrow maybe." and the opinion
  about Sunday closing.
- **Wrong "how you did it":** unfinished plans and problems got one, such as doing the dishes as the method for a phone call.
- **Good:** the tasks for the van, the tax letters, the insurance call, the shed key and the front wheel.

**Change made (tested with a stand-in, not yet with the real model):** the reaction is split into three steps; see feed.md, "How
a reaction works". The next test runs 13 new posts (`steps.json`) and the ten of 2026-12-26 on both models:
`npm run compare:models`. The app keeps `qwen2.5:3b` until that result is read.
