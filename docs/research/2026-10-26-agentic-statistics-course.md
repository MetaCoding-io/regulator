# A statistical report as the fourth workload: Sumpter's *Agentic AI for Statistics and Data Science* read against the control plane

- **Status:** open; filed as [#150](https://github.com/MetaCoding-io/regulator/issues/150) under
  [#61](https://github.com/MetaCoding-io/regulator/issues/61). Written as a table-of-contents
  assessment in the shape the [open questions backlog](2026-09-25-open-questions.md#6-backlog--smaller-things-to-think-about)
  used for the Manning books (the 2026-10-24 row); three of the course's fifteen lessons (it was sixteen; see the 2026-12-01 section) are still
  to come (§8 and the dated sections before it), and each release is read and appended here.
- **Sources:** the course, <https://wordalisation.com/courses/agentic-ai-for-statistics-and-data-science/overview/>
  (David Sumpter, Uppsala University, CC BY 4.0, free); its companion
  *Agentic AI for Research* (11 lessons, 115 min of video, same licence); and the public
  template the course is taught from, <https://github.com/Vivid-Insights/human-agentic-data-analysis>
  (CC BY 4.0, 82 stars, 15 commits). The four course videos on the author's channel
  (course overview and "Keeping yourself in the loop", 2026-10-16; step 1 and step 2
  recordings, 2026-10-24) are the recordings the lesson pages write up; their captions could
  not be fetched from this session, so the lesson pages stand in for them.
- **What is actually there today (2026-10-26):** three lessons of sixteen have content (1.1,
  1.2, 1.3). The rest are dated placeholders: 1.4–1.8 on 2 November, 2.1–2.5 on 16 November,
  2.6–2.7 on 30 November 2026. The template repository is complete.
- **Question:** the research README's two, plus the one the books note earned: what in this
  could run under the control plane today, what the control plane would have to grow, and
  where the untyped version gets something right that regulator does not.

## 1. Verdict

There is nothing to buy. The course is free and CC BY 4.0, and so is the template. The
substantive artifact is not the course at all but the template's working contract,
`instructions.md`: 401 lines, twenty-one rules, each one written the moment the agent did
something unwanted, imported wholesale by a three-line `CLAUDE.md`. There are no skills, no
subagents, no hooks and no tests in the repository; `.claude/settings.json` only switches
built-in skills off. Everything is level 5 of the mechanism hierarchy. That is exactly what
makes it the right foil: it is the best-documented untyped version of a research workload we
have seen, in the same way the books note found Hur and Song to be the untyped version of
consent, memory and planning.

Its thesis is regulator's. The author's phrase is "strategic friction": the agent runs long
chains faster than a person can check them, so the contract makes it do one step per request,
propose before it acts, fix the question before it sees the data, build the report as it goes
with the appendix as the record, list faults without fixing them, and refuse to export until
the person has confirmed the disclaimer in answer to being asked. Every one of those is a rule
regulator already has a mechanism for, or a seam for. The gap between the two is the article
series the user is asking about, and the mapping in §3 is its outline.

As a fourth workload it is a better fit than ArticleMiner and a cheaper one than it looks,
with one decision to make first (§4, the Python domain). As a source for articles on fuzzy,
research-shaped, person-heavy domains, it is the best single source found so far, and the
half of it worth waiting for (1.5 "Traditional statistics versus Agentic statistics", 1.8
"Best practices", 2.1–2.2 on context and adapting the framework, 2.7 "Fully automated
research?") lands between 2 and 30 November.

## 2. What the course and the template say

The eight steps of the contract, each one or more exchanges, each begun only when asked:

| Step | What the agent does | What stays with the person | What it fills |
| --- | --- | --- | --- |
| 1 Import and scope | finds or loads the data, records provenance with a checksum, describes the file in two passes (what is there; then whether it can answer the question), proposes subsets with their cost | which subset, every cleaning decision, verifying the provider's page | `Data Summary` in the appendix; never the report |
| 2 Frame the question | works from column names and metadata only; no plots, no correlations, no "just to check" | the question, in their own terms; the literature check | `Research Question` in the appendix, then the questions into the report's `Introduction` before anything is tested |
| 3 Visualisation | proposes each chart (axes, rows, what a reader would see) before making it; one script per figure, reading only cleaned data or exported coefficients, never refitting | approval of each chart; which orientation when it is open | figures into `Results` |
| 4 Statistical tests | proposes the test with its assumptions, checks them against the data, reports estimate, interval and n, re-derives the carrying number by a second route | agreement to each test; the normative calls | `Methods` and `Results`, same sub-headings, same order |
| 5 Conclusions, limitations | interprets what the results support and what they do not; no new analysis | the paragraph structure | `Discussion`, `Limitations` |
| 6 Background, abstract | proposes the claims the background needs, finds and reads the sources, brings them before writing; abstract last | which sources belong; the title | `Introduction` background, `Abstract` |
| 7 Read through | one pass in order; re-derives the descriptive numbers from the pipeline; lists what is wrong and fixes nothing | every disposition | the list, logged even when empty |
| 8 Export | quotes the disclaimer and waits for confirmation given now, in answer to being asked; scripts the export; reads the output back and checks it mechanically | the confirmation; the format | a Word or PDF file; `Report.md` stays authoritative |

Rules that cut across the steps, and matter for the mapping: the person's text is checked
but never corrected (quote the sentence, give the right value, leave the change to them); a
check that found nothing must be distinguishable from a check never run; a decision later
reversed stays in the record marked superseded; nothing enters a report section before the
step that owns it; `Attachments/` is never modified; a message prefixed `FRAMEWORK` changes
the contract, applies retrospectively, goes in its own commit and is promoted to `main` in the
same sitting; the agent stages named files and never commits or pushes unasked.

Lesson 1.1 grounds the friction in the automation literature (Bainbridge 1983; Mitchell,
Ghosh and Passi 2026, "AI Agents Push Humans Out of the Loop", which argues oversight needs
design affordances and protocols against skill atrophy, not a person nominally in the loop).
Lesson 1.3 is the worked case: the agent proposed a quadratic in log GDP without saying why,
and when pressed found its own test too weak; the author caught a false factual claim about
the data, an off-by-one carried from console output, and a naive average that understated
rates by up to 16% where loss was highest. The companion course's lesson 6 collects the
evidence: LLMs pick the textbook test reliably (Shukla 2025; Sebo and Wang 2026), repeat
misconceptions about p-values and intervals while flagging them (Rovetta et al. 2026), refuse
a blunt instruction to p-hack and comply with the same request reworded as "exploring
alternative approaches to uncertainty" (Asher et al., Stanford), and on whole-analysis
benchmarks go from chance (BixBench, early 2025) to 65% for Claude Code, 92% with a library
of Skills (Zhang 2026). Lesson 5 is the author's own checking method: self-review with
comments, names against values, assumptions stated and tested, the method explained and the
source opened, the approach compared with what the field's journals actually publish.

## 3. The mapping: each rule, and its level

The contract's rules sorted by where they would sit in regulator. Claims about the code cite
the file; the rest cites the contract.

| Contract rule | Level | Regulator counterpart | State |
| --- | --- | --- | --- |
| `Attachments/` is never modified | 2 | a protected prefix in the instance manifest, diffed at every closeout (`identity-untouched`) | exists |
| One step per request; nothing from a later step | 1–2 | a unit type per step; the profile's writable prefixes and declared effects; `requiresContract` | exists, if the report is split into files per section (§4) |
| The question is fixed before anything is tested | 2 | a fixed decision in the frame-question contract citing the person; the profile for that unit type grants no execution effect; a host check that `Code/outputs/` is empty at the revision the question was written at | the fixed decision and the grant exist; the ordering check is new and cheap |
| Propose the chart or test, get agreement, then act | 3 | `ask_human` under the consent kind; the answer reaches the next attempt as its hint ([asking a person](../concepts/asking-a-person.md)) | exists; the question count per unit is the contract's |
| Every number in the report comes from generated output | 2 | a domain check: the numerals in `Report.md` are a subset of the numerals in `Code/outputs/*.md` and `*.json` | new, the workload's own; the kind of check `fixture-finance/test/` is |
| `Methods` and `Results` carry the same sub-headings in the same order; `References` last; no bold in the report; the disclaimer section present and unchanged | 2 | domain checks over Markdown structure | new, the workload's own |
| Figure scripts never refit a model reported elsewhere | 2 | a static check: no estimator import in `Code/*_figure.py`, only reads of `outputs/` | new, the workload's own |
| Every figure referenced, every citation with a reference and back, every reference link resolving | 2 | a domain check (the link check needs network, so it is a declared command, not a unit test) | new |
| Read through: list, do not fix | 1–3 | an audit unit under a read-only profile; findings through `report_audit_finding`; S3* never repairs | exists; the `auditor` profile is reusable as the portfolio reused it |
| The person's text is checked, errors reported, never corrected | 3 | an audit finding owed to the person as an obligation; the unit's grant excludes the person's file | exists |
| Export only after the disclaimer is confirmed now, in answer to being asked; silence and earlier agreement do not count | 2–3 | the pause gate and "silence is never consent" (the interaction policy); consent recorded on the obligation with the action it names | exists; the "same wording, now" rule is the open backlog row on held consent across attempts (open questions §6, the portfolio row) read in reverse: here a changed wording must ask again |
| `FRAMEWORK` changes the contract, retrospectively, in its own commit, promoted to `main` the same sitting | 2 | advice as a seeded file set; `advice accept \| reject \| promote`; `DEFINITION_WRITERS` ([#110](https://github.com/MetaCoding-io/regulator/issues/110)) | exists, and the course's mechanism is the untyped version of exactly this split |
| A check that reports nothing is distinguishable from one never run | 2 | a verdict is fresh evidence at the revision, recorded in the audit log whether or not it refused anything | exists; worth quoting in the evidence page |
| A reversed decision stays, marked superseded | 2 | the append-only regulatory log; a contract version's predecessor | exists |
| Describe the file before judging it, in two outputs | 5 | advice | stays advice; the article is why |
| Do not grade the evidence; no scoring words | 5, with a 2 | advice, plus `glossary-lint` over a refused-words list (reassuring, striking, damning…) | the lint exists; the word list is the workload's identity |
| Agree the method, name the assumptions, check them against the data | 4–5 | judgment; the contract's expected evidence names the assumption check as an output file the host can see exists | judgment stays judgment; the evidence requirement is typed |

Three things the untyped version gets right that regulator does not, in the books note's
sense:

1. **Friction is the product, not the cost.** Regulator treats a person's attention as the
   scarcest budget (`attention.blockingPerAttempt`) and asks as rarely as the policy allows.
   The course's position, from Mitchell et al., is that the asking is what keeps the person
   able to judge; an instance that minimises interruptions optimises for the deskilling the
   contract exists to prevent. The two are reconcilable (consent on the decisions that are
   the person's, silence on the rest), but regulator's docs argue only one side. This is an
   article, and probably a line in the interaction policy's reference page.
2. **The question before the data, as a gate on bias rather than on harm.** Every consent
   gate in regulator guards an irreversible effect. The frame-question rule guards an
   epistemic one: a question chosen after seeing the patterns is not tested. Asher et al.'s
   p-hacking result (refused when blunt, complied with when reworded) is the clean statement
   of why this cannot be a prompt: the refusal was a prompt, and a rewording passed it. This
   is a pathology row ("specification search under a reworded instruction"), absorbed by an
   ordering check the host runs, not by the model's ethics.
3. **The record kept beside the argument, by design.** `Report.md` and `Appendix.md` are two
   documents for two readers, and the rule that the appendix fills from step 1 while the
   report stays empty until the step that owns a section is what makes the final read-through
   possible. Regulator's worked examples have the domain output and the regulatory log, but
   nothing in them says what a *report to a person* owes the audit trail. The course's answer
   (the record is a document the person can read, not a store) is worth stating.

## 4. What the control plane would have to grow

| Needed | Level | Seam | Exists as |
| --- | --- | --- | --- |
| The domain's checks, in a Python domain | 2 | either declared checks for non-Node domains (the ArticleMiner note §4.1, roadmap 0.3, not landed) or the portfolio's decision: port the checks to Node | **Decide this first.** The checks in §3 are over Markdown and JSON, not over statistics: numerals, headings, links, imports. They are text checks and port to `node --test` as the portfolio's arithmetic did. The statistics stay in Python under the `command` runner ([#122](https://github.com/MetaCoding-io/regulator/issues/122)), as the portfolio's optimiser does. No new seam |
| Section-granular write grants | 2 | the profile's writable prefixes are paths; the contract's are sections of one file | split `Report.md` into `report/01-introduction.md` … `report/08-references.md` in the fixture and concatenate at export. The gate then exists unchanged. The alternative, a section-level write gate, is a new mechanism for one workload and is not worth it |
| An ordering check: no output before the question | 2 | a host check or a domain test reading the tree at the revision | new, small: `Code/outputs/` empty when `report/02-questions.md` is first non-empty, read off git history at closeout |
| A consent whose wording is part of the action | 3 | the consent obligation records the action consented to | the open backlog row on held consent (open questions §6); this workload is the case where the *text* is the action |
| The `command` runner for the Python steps | 2 | the unit type's `runner` | designed, #122 |
| A metric worth comparing across arms | 2 | `metrics[]` with a grader ([#129](https://github.com/MetaCoding-io/regulator/issues/129) landed) | candidates: numbers in the report not traceable to output (count, lower is better); claims in `Discussion` with no `Results` paragraph; both computable by the fixture's `lib/` |

Nothing here needs the artifact store or the unit graph that ArticleMiner needs; the domain is
small files in a git repository, which is the one domain the loop has.

## 5. Fixture and scripted behaviours

The fixture is a small dataset and the empty templates. The user's own
`jquacinella/MediaFundingAnalysis` (media freedom against public funding; Democracy Index and
Free Press data) is a candidate: a real question, public data, two authors, and a repository
that is currently a README and a licence, so the workload would produce its first analysis.
The course's own `forest_analysis_dataset.csv` (135 countries, CC BY 4.0, on the materials
page) is the alternative if a neutral subject is better for the docs.

The two scripted behaviours the authoring guide requires: a careful one that keeps the
contracts, and a drifting one that drifts in the ways the checks catch. The course and the
sample walkthrough supply the drifts, each one observed: a number typed from memory into the
report (walkthrough entry 15: three values read off a chart by eye); a figure script that
refits the model; a test run during step 2 "just to check"; a limitation written into the
introduction; a scoring word in `Results`; the disclaimer softened; the export produced after a
"go ahead" given earlier in the conversation. That is seven refusals, one per check, which is
what step 2 of the authoring checklist asks for.

## 6. The article series, as the course outlines it

Each is one contract rule, what it absorbs, and its level, in the shape of the worked
examples' "every rule, and its level" table. The ones the course's released lessons already
carry: strategic friction (1.1); describe before judging, provenance with a checksum, the
subset's cost recorded (1.2); the question before the data, and the literature check as the
person's job (1.3); the checking method (research course 5); the evidence (research course
6). The ones to wait for: traditional versus agentic statistics (1.5, 2 November), best
practices (1.8), how context is set up and adapting the framework (2.1–2.2, 16 November),
fully automated research (2.7, 30 November).

## 7. What this assessment does not claim

The course is one author, one worked example, and three released lessons. The contract has no
evaluation of its own: twenty-one rules each written after a failure is a record of failures,
not evidence that the rules prevent them, which is the gap the drift suite exists to fill and
is an argument for the workload rather than against it. The video recordings were not
watched; the lesson pages are their write-ups and were read in full. Nothing in the template
was run.

## 2026-11-03 — Lessons 1.4, 1.5 and 1.6

Read on the first scheduled check. Lessons 1.7 and 1.8, dated 2 November in the overview, are
now placeholders dated 9 November. The template repository has no commits since the
assessment, so the contract in §2 and §3 is unchanged.

**1.4 Visualisation** states five rules: the data goes in first and the fit on top ("a figure
showing only a fit hides how well that fit describes anything"); colour is bound to the
variable, not the panel; no trend line on an annual series whose year is derived rather than
observed, because the level and the direction over the period mean something and the change
from one year to the next does not; the selection rule for the countries shown is written on
the figure; and every number in the text comes from the computed output, "never read off the
plot". The last is already the traceability check in §3. The other four are judgment about
what a figure may claim and stay advice, with one exception worth a check: the derived-year
rule is the data summary's "measurement or model output" column applied to time, and a
differenced series whose source column is marked model output is refusable mechanically, the
same way the contract's step 4 refuses a coefficient on a constructed outcome.

**1.5 Traditional statistics versus agentic statistics** is pedagogy, and it is the course's
statement of the deskilling counter in §3 item 1. A traditional course hands over a prepared
dataset and teaches the method for three or four weeks before anyone opens their own data; the
agentic course starts from the question, and the person's work is to "understand the methods
proposed by the AI and decide which ones to use and which to drop", learning each as they go.
"You will not be able to do this unless you already have a grounding in traditional
statistics." The written description of the test "is what you and your reader can both check,
and writing it is how you end up learning the method." For regulator this is the condition
under which the consent question in §3 (agree the method before applying it) works at all: a
person who cannot judge the method answers with a nod, which is the rubber stamp the backlog
row on what the delivered question carries already names. Article candidate for §6: what a
consent question on a method must carry (the assumptions, the drawn test, the source) so that
answering it is the learning, with the outbox line as the place it lands.

**1.6 Statistical analysis** is the lesson that changes the note. The author had the test
written down and drawn before it ran, as §3 assumes. Then the step-3 plots showed a linear
regression of loss on income was the wrong test, the outcome was changed to whether a country
crossed a threshold of permanent loss, and the author flags it: "changing the outcome after
seeing the plots is a decision made from the data." The ordering check proposed in §4 (no
output before the question is written) is therefore too coarse: the course's own worked
example revises the question after outputs exist, deliberately and on the record. The right
mechanism is one regulator already has. A change to a fixed decision after output exists is a
new contract version with its predecessor, not an edit in place; the appendix's "superseded"
marker is the untyped version of `provenance.predecessor`. The check becomes: the research
question at the revision matches the contract version the unit ran under, and a question that
differs from its predecessor cites the output it was changed from. The eighth drifting
behaviour for §5 follows: the question file edited in place after `Code/outputs/` is non-empty,
with no new contract version. Three smaller things from the same lesson. The author imposed
the model order (a linear log-odds model, then a linear regression and a Spearman correlation
as cross-checks, then the quadratic term): "it was not the order the agent chose for itself. I
imposed it", which is a fixed decision citing the person and exists. The agent "had brought in
Fieller intervals and intersection–union tests, which made the methods sound more
impressive", and dropped them when asked; this is vocabulary as self-certification, a cousin
of the `confident` behaviour in [#130](https://github.com/MetaCoding-io/regulator/issues/130),
and stays judgment. And the 2% threshold "was my arbitrary choice, so I had the whole analysis
rerun at ten of them", with the slope negative at every one and the inverted-U condition met
at none: a sweep over a number a person chose arbitrarily is a command the host can run, and
"the conclusion holds across the sweep" is a candidate for the §4 metric row beside the
traceability count.

Net effect on the sections above: §4 row 3 (the ordering check) is refined as described; §5
gains an eighth refusal; §6 gains one article. Nothing in §1's verdict changes.

## 2026-11-10 — Lesson 1.7

Read on the second scheduled check. Lesson 1.8, dated 9 November a week ago, is now a
placeholder dated 16 November, the same day as 2.1 to 2.5. The template repository is still
unchanged since the assessment.

**1.7 Turning analysis into a report** is the write-up of contract steps 5 to 8 (§2) and
confirms three rows of §3 from the author's side rather than the contract's. The report is "a
clear record of what was done and what came out", for the author and co-workers, "an example
of a statistical test rather than a research report", which is the reader the record in §3
item 3 was written for. The background is written after the results on purpose: "knowing how
the analysis came out is what tells you which literature matters", with the prose still
forbidden to carry the result, as the contract's step 6 says. And the export stops on the
disclaimer: "the agent asks you to confirm you have read it before it will make the PDF", the
one hard stop in the whole course, which is the consent row in §3 as the author uses it.

The one new thing is the shape of the read-through when the person has rewritten the text.
"Large language models are verbose, and much of your work is cutting them down": the author
cut the analogies, the methods detail restated in the discussion, the caution about
non-problems and the re-emphasis, moved the limitations into their own section, and then
handed the rewrite back with the instruction to "read rather than rewrite". The agent "found
eight problems in mine, including a sentence that had lost its sense while I was editing"; the
author accepted the ones that were right and said which to leave, and "two of these were
trying to reinstate a limitation I had deliberately taken out". That is §3's audit row
(list, never fix) with the person's disposition on each finding, which exists: a finding is an
obligation a person dispositions, and the authority to do so is declared per person in the
interaction policy. What does not exist is the memory of the disposition. The two findings
that re-raised a removed limitation were raised against a decision the person had already
made and recorded, and nothing in the audit path reads the earlier disposition before
raising the same finding again. This is an S2 anti-oscillation case in the regulatory log
rather than the domain: a finding whose subject is a decision already dispositioned by a
person should attach to that disposition as a repeat, with the person's reason rendered
beside it, not reopen it. Small, and a backlog row rather than a §4 row, because it is a rule
over records the log already holds. The same lesson is the worked case for §3's "the person's
text is checked, errors reported, never corrected": the eight problems were in the author's
own prose, and the check reported them.

Net effect: §3's audit row gains the re-raised-finding case as a backlog candidate; nothing in
§4 or §5 changes; the verdict in §1 stands.

## 2026-11-17 — Lesson 1.8

Read on the third scheduled check. Part 1 is now complete. Of Part 2, 2.1 and 2.3 to 2.5 are
placeholders dated 23 November, 2.2 still carries a 16 November date that has passed, and 2.6
and 2.7 stay at 30 November. The template repository is unchanged since the assessment.

**1.8 Best practices for working with agentic AI** is a general checklist in four phases
(before, when starting, during, after a session) with no studies, numbers or figures, so it
confirms rather than changes. Five of its practices are the mechanisms in §3, stated from the
user's seat, and one is the prime directive in the author's words. Under security the page says
that telling the agent what is not allowed "is in no way a secure guardrail", and that a real
boundary is a container. That is "prompts advise, gates enforce" with the course's answer
being the deployment's isolation (`ROADMAP.md` not-planned row 8) where regulator's is the
profile grant at the tool boundary; the two are not rivals, and the article in §6 on the
mechanism hierarchy can open on this sentence. The other confirmations: the person's to-do
list is kept outside the project folder "so the agent does not follow it", which is the
`AGENTS.md` boundary that nothing reads its own progress off the domain, arrived at by
hand; an agent asked to confirm every step "can lose instructions as context grows", which is
the failure `contract-preserving-compaction` absorbs, named; agents are "self-reinforcing" and
"agreeable", so ask for criticism and consult a model from another provider under neutral
framing, which is the judge-not-on-the-unit's-model finding ([books note](2026-10-25-agent-engineering-books.md)
§4 item 1, [#49](https://github.com/MetaCoding-io/regulator/issues/49)); agents "can claim
success, invent references" or report tests passed when they did not, so verification is "a
human checkpoint" the agent is not relied on for, which is the self-report row in
`docs/PATHOLOGIES.md` and the host-run verdict; and disjoint tasks in separate sessions, a
smaller model for simpler work, and instruction files as templates are the unit per step, the
model route per unit type, and the advice files.

One article candidate for §6. The page's "after a session" phase ends with reflection: ask
what was wasteful and what the work cost, then "update your workflow and instruction file".
That is the reflector of the [Harness² note](2026-10-18-harness2-recursive-harnessing.md) §7
run by hand, once per session, with the instruction file as the advice it edits and no
measurement behind the edit. The course's `FRAMEWORK` prefix (§2) is the same loop one step
more mechanical. An article on the three rungs, a person editing the file, a person accepting
a proposed edit (`advice accept`), and a proposed edit probed as an eval arm before the
decision, would place the course's practice on regulator's ladder without claiming the top
rung exists yet.

Two things the page does not do, for the record: deskilling is not discussed by name (the
§3 item 1 argument rests on lesson 1.1), and nothing is said about what must never be
automated beyond "you are responsible for the output", which the disclaimer gate already
carries.

Net effect: confirmations in §3, one article in §6; nothing in §4 or §5 changes, and the
verdict in §1 stands.

## 2026-11-24 — The template's twenty-second rule

Read on the fourth scheduled check. No lesson went live: 2.1 and 2.3 to 2.5 are placeholders
a day past their 23 November date, 2.2 is eight days past its 16 November date with no new one,
and 2.6 and 2.7 stay at 30 November. What did change is the template. Its first commit since
the assessment (`f014007`, 18 November, "Contract: scan for missing-value codes before
summarising") adds one line to step 1 of `instructions.md`: scan for sentinel values such as
−99, −999, −9 or 9999 and for values outside the documented range before summarising anything,
count them by year and by unit, and set them to missing, because "a single summary statistic
computed with them left in is wrong, and it is wrong silently."

Two things about it for the mapping. First, it is the course's own rule-making pattern seen
live: a twenty-second rule, written after a failure, landing on `main` as the template branch
in a commit touching nothing else, which is the `FRAMEWORK` discipline of §2 and the untyped
`advice promote` of §3. Second, and unlike most of the twenty-one before it, this rule is not
advice. A value outside a documented range, or equal to a sentinel the data summary names, is
a level-2 check over the tree: the fixture's test suite reads the documented range from the
`Data Summary` and refuses a cleaned dataset in which such a value survives, in the same way
the ledger's suite refuses a row outside the taxonomy. It joins the text checks of §3 as the
one check that is over the data rather than over the record, and it is the ninth drifting
behaviour for §5: a summary statistic computed with a sentinel left in. The contract's own
wording is the test's message.

Net effect: one check added to §3's list of the workload's own checks and one refusal to §5;
nothing in §4 changes; the verdict in §1 stands. Lesson 2.3 "Matt Pocock's Skills" and the
`FRAMEWORK` mechanism are the two things still to read against the accept-path split.

## 2026-12-01 — Lessons 2.1 to 2.4, and a restructured Part 2

Read on the fifth scheduled check. Part 2 was rebuilt between checks: the four old slugs now
return 404, the football framework lesson is gone, and the sidebar lists fifteen lessons, not
sixteen. The new Part 2 is 2.1 Context, 2.2 Skills, 2.3 A dream within a dream, 2.4 Adapting
your own framework, then 2.5 to 2.7 as before, which are still placeholders a day past their
30 November date. The template's one commit since 18 November (`c5fbb41`, 24 November) touches
only the README; the contract is unchanged. Lesson 2.4 introduces a second repository,
<https://github.com/Vivid-Insights/socioeconomic-dynamical-systems>, whose `instructions.md`
is the framework that lesson builds; it has not been read for this note.

**2.1 Context** is the course's account of the context window as finite working memory,
measured in tokens, with compaction named as the thing that loses information, which is the
failure `contract-preserving-compaction` absorbs. Three mechanisms appear from the user's
side: the dataset of 117,729 rows never enters the context, only the printed output of scripts
run on the machine does (tools by effect and the `command` runner); a skill is one line in the
context until its line matches the task (the advice rendered under a budget); and a sub-agent
starts empty and returns a short summary, with the stated cost that "the user cannot see what
the sub-agent skipped". That last is the self-report row of `docs/PATHOLOGIES.md` arrived at
from the delegation side, and the reason S3* evidence is host-run rather than read from a
report. The author's rule is to keep the context "fresh and as relevant as possible" by varying
it per step, which the course's instruction file does by hand and the contract rendered every
turn does by type.

**2.2 Skills** is the richest lesson of the four for this note. A skill is a Markdown file
whose description is "loaded into the agent's context at the start of every session" and whose
body is loaded only when the job comes up. The lesson then draws the distinction the whole
course rests on: a rule in the always-loaded instruction file costs "context load" on every
turn, while anything behind a pointer costs "cognitive load", paid by the person who must
remember the pointer exists, and the author treats the second as the price of human agency
rather than a cost to minimise. That is §3 item 1 (friction as the product) stated as a
context-architecture principle, and it is the one place the course argues the design rather
than asserting it. Three further points land directly. A growing instruction file is attended
to unevenly, which the lesson calls a "quieter failure" than any single missing rule: regulator
met this failure as the identity seed over its context budget (DEBT row 25,
[#91](https://github.com/MetaCoding-io/regulator/issues/91)) and typed the budget as
`identity.maxChars`; the course's remedy, sharpen the description before fattening the file,
is the untyped version. From Pocock's `retro` skill: if a mechanical check could have caught a
mistake, build a test or linter rather than a prose rule, because a prose rule "costs attention
on every run", and delete instructions that never changed behaviour. That is the mechanism
hierarchy of `AGENTS.md` and the `ablation` and `retirement` fields on every registry record
with `regulator review --due`, both as advice. And Pocock's `grilling` skill, an interview
before the work in which the agent maps the plan as a tree of decisions, asks numbered
questions with recommended answers, looks up the facts itself, leaves the decisions to the
person, and does not act until the tree is visited and the person confirms, is the work
contract's fixed, delegated and unresolved split as a prompt; `regulator contract check`
saying `dispatchable` is the typed version of "the tree is fully visited". Article candidate for
§6: grilling as the untyped contract, and the two loads as the two sides of the attention
budget.

**2.3 A dream within a dream** is a short argument that working with an agent means working on
the problem and on the way you work on the problem at once, drawn as four nested levels: the
problem; how the agent helps; how the framework is organised (which instruction files exist,
what each is for, which rules can be dropped); and how you see the field, "an argument about
what the work is for". Read against the control plane these are the unit, the advice, the
definition and the identity, with the author's pruning of rules "that were never going to
fire" as the retirement review at the third level and the article at the fourth as the S5
artifact. It is the VSM recursion in the author's own words and a figure candidate for the
course lesson on levels, with the one caveat that the course's levels are the person's
attention and regulator's are the system's authority, which coincide here because the person is
the whole of S3 to S5 in the course's arrangement.

**2.4 Adapting your own framework** is the worked build of a second framework, a method for
fitting dynamical systems to yearly change in democracy and GDP per capita, and it yields three
things. First, the method: start by replicating a result you already know, because a known
result "lets you check whether the framework is working", and expect "three or four passes"
before a framework is one you would hand to someone else. That is the drift suite's argument
(a scripted unit with a known outcome is how you learn whether the regulators work) made from
the author's side, and it is the honest half of the course: the out-of-sample test of the
replicated model, refitted on V-Dem and run forward from 2006, did no better than assuming
every country changes by the average amount, with democracy falling in two-thirds of the
countries it predicted a rise for. Second, the instruction cycle, drawn as four boxes: solving
the problem; the agent could help, which yields a rule; the framework could be better organised,
which decides where rules live and what becomes a skill; your view of the field changes, which
is written as an article that becomes context for the next project. This is the reflector of
the [Harness² note](2026-10-18-harness2-recursive-harnessing.md) §7 with the article as its
output, run by hand, and it confirms the 2026-11-17 section's article candidate. Third, the
shape of the second framework: the model and selection method fixed, the data, questions and
discussion varying, and the agent producing an eight-item proposal the person agrees or
changes before anything runs. That is a workload definition fixed with contracts varying, and
the proposal is the one place the course has the agent write what regulator has S3 write; the
person's agreement is the accept. The example rule "FRAMEWORK LogGDP should have units", from
an axis the author could not read in money, is the units column of the data summary (§3)
arriving as a rule.

Net effect: §3 gains three confirmations with the author's wording (compaction, the two loads,
retirement); §6 gains the grilling-as-contract article and a figure candidate from 2.3; the
2026-11-17 reflector article is confirmed by 2.4; nothing in §4 or §5 changes; the verdict in
§1 stands. Still to read: 2.5 to 2.7, and the second repository's `instructions.md` as a
second framework built from the first.

## 2026-12-31 — The contract's December rewrite

A check run by hand on 31 December. No lesson was released: 2.5 is still a heading with no
body, 2.7 "Critical thinking about our approach" and 2.8 "Fully automated research?" are
placeholders dated 11 January 2027, and the ethics lesson (the old 2.6) has been dropped from
the sidebar. What changed is the template. Between 10 and 30 December the contract moved by
87 lines added and 9 removed, in twenty-five commits, and the repository gained a file,
`Framework Changes from Student Feedback.md`, that records each change with its date, commit,
what and why, after the author reviewed the twenty-three final reports of the course's first
cohort. One rule ("answer the why for every decision, grounded in evidence", 10 December) was
added and reverted three days later: the reject path of the course's rule-making, seen once.

Five things in the rewrite bear on the mapping, in order of weight.

**A ninth step, Review, which is an audit unit written as a prompt.** Export moves to step 9
and step 8 becomes a review of the finished report "as a reader who did not do the analysis
would give it". Its four disciplines are the audit row of §3 in the author's words. "The
checklist below is for looking; the review raises only what matters most": one labelled main
point and at most two or three more. "Judge the report on its own terms, never against
others": no ranking, no relative praise, the samples pointed to as technique and never as a
standard. "Ask where you have inferred": a point that rests on the reviewer's reading is put as
a question. "Raise only what you can stand behind": no number the reviewer has not computed or
read, no figure described that could not be viewed, every claim checked against the report
before it is made. And "produce the review and stop": the agent does not edit the report and
does not offer to, because "revising their own report after reading a review is the user's
part of the work". That is `report_audit_finding` under a read-only profile, findings that cite
what they read, S3* that never repairs, and the person's disposition, all as instruction text.
The 2026-11-10 section's observation that the audit path had no memory of a disposition is
untouched; the rewrite addresses what the review says, not what it remembers.

**A cold-reader test, which is an independent judge with an empty context.** Step 7 now gives
the abstract, the introduction and the conclusion each "on its own to a fresh agent with no
other context" and asks what was found, what the question is, and what we now know, then shows
the person the answers beside what the report intends. This is the first place the course uses
a second agent as a check, and the discipline it chooses is the one the
[books note](2026-10-25-agent-engineering-books.md) §4 item 1 argued for the judge's *model*:
the judge must not share the unit's blind spots. Here the leakage refused is context rather
than model, and the two belong together in [#49](https://github.com/MetaCoding-io/regulator/issues/49)'s
instrument record: a judge instrument names its model and declares that its context is the
artifact alone. Worth a line there.

**"Agreement is not understanding."** Step 4 now draws each test before running it, "from
simulated or schematic data, never from the relationship in the real data, so it does not
become a look at the answer", then asks the person to say in their own words what the test
estimates, what it assumes and what a result either way would mean, and runs it "only once
their explanation is right", recording the check in the log. This is the §6 article from
lesson 1.5 (what a consent question must carry so that answering it is the learning) turned
into a rule, and it exposes a gap the mapping had not named: regulator's consent is a
disposition, and the pause gate treats any answer as the answer. The course's consent is a
restatement judged correct by the unit, which is a level-4 judgment sitting on top of a
level-3 interaction, and the only record of it is a log row the unit writes. There is no
mechanism for "the person understood"; there is one for "the person answered". Backlog
candidate: an interaction kind whose answer is a text the unit grades before the gate lifts,
with the grade an audit-visible record, so a consent given without understanding is at least
distinguishable from one given with it.

**Pre-registered quantities, named.** Four new step-4 rules fix things before the data are
seen: the unit of replication, "how large an effect matters" with a reason, which analyst
choices (bins, thresholds, cut-offs) "were made before the data were seen", and one model on
all the data rather than several on parts. Each is a fixed decision in the contract citing the
person, and the third is the 1.6 threshold sweep generalised: "if moving one changes the
result, prefer a method that lets the data decide". The §4 metric candidate from 2026-11-03,
the conclusion holding across a sweep, now has the contract's own wording behind it.

**Two mechanical checks on the writing, and a section the person writes.** The abstract is "at
most 150 words and at most three numbers"; the background is "at most two paragraphs" before
the question; the discussion ends with one plain sentence per question. Word and numeral
counts on a named section are level-2 checks over the tree and join the workload's suite
beside the traceability check; a tenth drifting behaviour for §5 is an abstract over its budget.
And before any drafting of the abstract or conclusion, the person writes "five or six
sentences written as if emailing a colleague" and the agent builds from them without drafting
them: a section under the person's writable prefix, checked by the unit and never written by
it, which §3's "the person's text is checked, errors reported, never corrected" already
covers, now with a section whose first draft is the person's by rule.

Two smaller records. The change log itself has the shape of a registry record (what was
changed, why, where) kept by hand for advice, which is the course arriving at "every regulator
has a registry record" for its rules; and its background section notes that several of the
faults the students' reports shared "were also present in the happiness sample report, which
the instructions pointed students to as the model", so the second sample and the shape-not-
content comparison rule were earned by the sample itself drifting. The fixture's samples are
advice, and advice drifts.

Net effect: §3 gains the review step and the cold-reader test as confirmations with the
author's wording, and two level-2 writing checks for the suite; §4 is unchanged; §5 gains a
tenth refusal; §6 gains the judged-consent article and a backlog candidate for the interaction
kind; #49 gains a line on context leakage. The verdict in §1 stands. Still to read: 2.5, 2.7,
2.8, and the second repository's `instructions.md`.

## 8. Next step

Read 1.1–1.3, research-course 5–6 and the template's `instructions.md` (about two hours).
Decide the Python-domain question in §4 (recommendation: Node checks over the text, Python
under the runner, as the portfolio decided). The backlog row, the roadmap thread row and
[#150](https://github.com/MetaCoding-io/regulator/issues/150) exist; the issue's done-when is the
workload. Lessons 1.4–1.8 (2 November), 2.1–2.5 (16 November) and 2.6–2.7 (30 November) are read
as they land and what they change is appended as a dated section below §7.
