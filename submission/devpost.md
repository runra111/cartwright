# Devpost entry

**Title:** Cartwright

**Tagline:** A wrong answer is the right answer to another rule.

**Track:** App / Software Development

**Theme:** Understand and Diagnose

**Built with:** javascript, three.js, svg, html5, css3, service-workers, node.js, playwright, bayesian-inference, claude-code

**Links:** repository https://github.com/runra111/cartwright, live app https://runra111.github.io/cartwright/, video https://youtu.be/u65hzkCa0kk

---

## Inspiration

Take a cart whose position graph rises, stays flat at the top, then falls. Ask what the cart is doing on the flat part. A common answer is "racing along, because the line is high". The cart is standing still.

That answer is wrong, but it is not careless. It follows a rule: higher means faster. Physics education research has described such rules for decades. In one study, on one question, 73% of students picked the answer you get by ignoring what the axis says (Maries and Singh, 2013).

A score hides this. Two students with 4 out of 10 may be using two different rules and need opposite help. "Incorrect, try again" tells neither of them anything. Cartwright treats a wrong answer as evidence of how somebody thinks.

## What it does

Cartwright is a web app for students starting motion graphs (about 13 to 18) and their teachers.

**It finds the rule.** A student answers a few short questions. Every wrong option is the answer that some documented rule predicts, so every answer says something. The app keeps a probability for each of ten explanations and always asks the question that should settle the most. In simulation it needs 6.6 questions on average.

**It shows where the rule breaks.** The app takes a graph the student already answered and changes it slightly, until the rule fails. The student makes a prediction. Then two carts run on one track: the yellow one obeys the graph, the magenta one obeys the student's own rule. A pen on the yellow cart draws on moving paper, so the student watches the position graph being made. Then they drag the points and look for graphs on which the rule works. That part matters: a rule survives because it is sometimes right.

**It checks again** with four new questions on which the old rule and the graph give different answers.

**It helps the teacher.** Students share a short code with no name in it. The teacher page groups the class by rule, suggests an activity for each group, and picks the question most likely to split the class for a vote. There are no accounts and nothing is sent to a server.

## How we built it

The code, the texts and the evaluation were written with Claude Code (Anthropic) under my direction.

- **Rules as programs.** Sixteen question templates build graphs from a seed. For every question, each of the eight wrong rules computes its own answer. Those answers become the options.
- **Bayesian belief.** After every answer the app updates the probability of each rule, how often the student slips, and whether the rule is used on all graphs or only one kind.
- **Expected information gain** chooses the next question out of 96. The app stops at 90% certainty.
- **A search for the counterexample** tries small changes to the student's own graph and keeps one where the two carts clearly part.
- **The recorder** is built in three.js, with a flat 2D version for devices without 3D. The camera moves from the side view to straight above, where the ink line is exactly the position graph.
- It is a static site with no build step. It works offline after the first visit, by keyboard, and with reduced motion.

## Challenges we ran into

**Being confidently wrong.** In simulation, students who used a rule only on position graphs were diagnosed correctly in 40% of cases, and the app was often sure of the wrong answer. The model assumed people use one rule everywhere. Adding "where do they use it" raised this to 79%, and when the app is sure it is now right 96 to 97% of the time.

**An honest opponent.** Random questions are easy to beat. So the evaluation also includes a fixed list planned with the same mathematics. It came close: 85% against 89% after five questions. The page says so.

**Experiments that fail in a useful way.** A counterexample has to keep the real cart on a 10 m track, start from the student's own graph, and make the difference obvious at the moment of the question.

## Accomplishments that we're proud of

- The full loop works: diagnosis, prediction, experiment, check, teacher view.
- In simulation the app names the rule for 97.4% of 3,000 students with 6.6 questions on average. When it says it is sure, it is right 98.3% of the time.
- The Evidence page also shows where the method is weak, and anyone can run 200 new simulated students in the browser.

**These numbers come from simulated students. No real student has used Cartwright yet**, and the simulation cannot show whether it helps people learn.

## What we learned

- A test can be short if every wrong option means something.
- The model fails first where its assumptions are too tidy. Simulating students who break the assumptions was more useful than simulating more students who follow them.
- Adapting saves questions, but a good fixed list gets most of the benefit. A teacher without computers could use a printed one.

## What's next for Cartwright

A pilot with two physics classes, about 50 students, with consent from the school and parents.

1. Students do a round, then explain three answers. Two teachers label the explanations without seeing the diagnosis. If agreement (Cohen's kappa) is below 0.6, the diagnosis needs work before anything else.
2. Half the class gets the experiment for their own rule, half gets correct solutions, for equal time. New questions the same day and three weeks later show whether it made a difference.

After that: rules the literature has not named, found in answers that fit none of the eight, and other topics where wrong answers follow rules, such as fractions, circuits and chemical equations.

---

## Disclosures

- AI: code, texts and evaluation written with Claude Code (Anthropic) under the entrant's direction. The app itself calls no AI service.
- Narration: the voice in the video was generated with ElevenLabs (elevenlabs.io).
- The 24-student class and all evaluation students are simulated and labelled so in the app.
- Third-party: three.js (MIT), Anek Latin and STIX Two Text (OFL). No test items were copied. Full list in `docs/SOURCES.md`.
- Built for this event in December 2026.
