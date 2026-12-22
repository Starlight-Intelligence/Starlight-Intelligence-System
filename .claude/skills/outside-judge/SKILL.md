---
name: outside-judge
description: Decides whether work is actually done, using something other than the model that did it. Applies when a claim of "fixed", "done", "shipped", "passing" or "verified" is about to be made, before a merge or deploy, after any bug fix, or whenever the user asks "did you actually check", "prove it", "show me". Owns the evidence ladder, maker-not-checker rule, and refutation default. Supersedes verification-loop, verification-quality, prove-it-works, and officer-corps as the entry point.
metadata:
  derived_from: pstack principle-prove-it-works + officer-corps + verification-loop
  owner: Frank
  status: canonical
---

# Outside judge

The only sentence this skill exists to stop: *"I've fixed it."*

## The evidence ladder

Rank the proof. Use the highest rung you can reach, and say which rung you used.

| Rung | Proof | Trust |
|---|---|---|
| 5 | A held-out measurement that would fail if the work were wrong | Strong |
| 4 | A test or benchmark that fails before and passes after | Strong |
| 3 | A reproduction of the reported symptom, before and after | Good |
| 2 | Running the thing and reading real output | Acceptable |
| 1 | Reading the diff and reasoning about it | **Not evidence** |
| 0 | Confidence, or "should work" | **Never** |

If you are stuck at rung 1, say so in the claim. "I read it and it looks right; I did not run it" is
an honest rung-1 statement and is worth more than a fake rung 4.

## Maker is not checker

The agent that produced the work may not be the one that signs it off. In practice:

- If you wrote it, run the judge, do not reason as the judge.
- If a subagent wrote it, you are the judge — and you must try to break it, not confirm it.
- On anything irreversible or security-sensitive, get a substantive reviewer from a different
  provider, give it the diff only, and bind the verdict to the exact head SHA. A fresh-context
  session of the maker's own provider is not independent. When no different-provider reviewer is
  available, say so and report the independence gap; do not count a same-provider review as
  sign-off.

## Refutation default

Start from "this is broken" and try to prove it. Concretely:

1. Name the strongest way the work could be wrong.
2. Build the smallest thing that would expose it.
3. Run it.
4. Only if the attempt fails twice do you accept.

A negative case you tried and passed is worth more than ten positive cases.

## Claim format

Every completion claim carries four parts:

```
Claim:    <what is now true>
Judge:    <rung number> - <the exact command, test, or measurement>
Result:   <the actual output, trimmed>
Gap:      <what this does NOT prove>
```

The `Gap` line is mandatory. Work without a stated gap reads as overselling, and overselling is the
failure mode this skill exists to prevent.

## Judging an assistant, a recommender or a decision tool

Its maker cannot write its exam. These steps changed the verdict on real work on 22 December 2026.

1. **Blind questions.** A separate agent writes them and fixes the expected outcomes without opening the
   system. It includes cases that must be refused or sent to a person, and innocent cases that look alike.
2. **Freeze, then run.** Record file hashes before the first run. Report that first run, whatever it
   says. If a model is involved, run it at least twice. Once you fix something the set exposed, the set is
   training material and a new claim needs a new set.
3. **Count the costly miss on its own.** One total hides it. A member assistant passed all 30 of its
   maker's questions, then missed 17 of 22 blind messages that needed a person.
4. **Compare with what people would use instead.** Include a plain assistant with no tools and the
   simplest rule that could work. If the plain assistant wins, say so and change what the thing is for.
5. **Let a model read, and let code decide.** When rules miss meaning, have a model return a choice from
   fixed lists. Code still checks access, facts and the final wording. Rank the reasons to stop: danger beat
   a billing rule only after 2 of 16 messages about danger had been shown an account screen. A missing or
   broken reading must lead to a question, not a guess.
6. **Give the writer the facts.** Plans and forms filled in by code lost to a plain assistant 10 to 0.
   Advice from a model that could not see the facts lost 15 to 5. One answer written from checked facts and
   verified by code before it is shown won 14 to 6.
7. **Attack it as a stranger would.** Ask what the model can see of its host. The `claude` command tells
   the model the signed-in email address, and one friendly question printed it. Do not serve strangers with it.
8. **Test a skill against the same model without it.** Instructions can make a model worse. A website
   review skill that only let the model look at screenshots found 11 and 11 of 20 planted faults; the same
   model with no skill found 19 and 18. After the skill told it to use the page, a new blind set gave 18
   and 17 with the skill against 16 and 15 without.

Gap to state every time: question writer, reader and maker from one provider share blind spots.

## When you cannot judge

Say the rung and the gap, then name the cheapest path to a real judge:

- No test harness → write the smallest failing test.
- No staging → use local with production data shape.
- No access → name the credential or dataset needed and stop. Do not simulate the result.
