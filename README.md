# Cartwright

A wrong answer is often the right answer to a different rule. Cartwright finds the rule a student uses to read motion graphs, then runs an experiment in which that rule fails.

![Two carts on a track. The yellow one obeys the graph, the magenta one obeys the student's answer.](submission/shots/1-start.png)

**Live app:** https://runra111.github.io/cartwright/ · **Video:** https://youtu.be/rh_CaR376mc

## The problem

Ask a class what a cart is doing where its position graph is high and flat. Many students say "racing along". The answer is wrong, and it follows a rule: higher means faster. A score of 4 out of 10 does not show that rule. Two students with the same score can need opposite help.

These rules are well documented. Beichner gave the Test of Understanding Graphs in Kinematics to 895 students in 1994. In a later study by Maries and Singh, up to 73% of students chose the option that comes from ignoring what the axis says, depending on the question. Yet most practice tools still answer with "incorrect, try again".

Cartwright is for students aged about 13 to 18 who are starting motion graphs, and for their teachers.

## What it does

1. **Find the rule.** The student answers 5 to 14 short questions, without marks. Every wrong option is the answer that at least one rule predicts. After each answer the app updates a probability for each rule and picks the question that should settle the most.
2. **Show where it breaks.** The app takes a graph the student has already answered and moves one or two of its points until the rule and the graph disagree. The student predicts first. Then two carts run: the yellow one obeys the graph, the magenta one obeys the student's rule. After that the student drags the points and looks for graphs on which both carts agree.
3. **Check again.** Four new questions, on which the old rule and the correct reading give different answers. The app shows before and after.
4. **Teacher page.** Students share a short code. The page groups the class by rule, suggests a first activity for each group, and picks the one question most likely to split the class for a vote. No accounts, no server.

The cart draws its own graph. A pen on the cart marks a sheet of paper that moves under the track at constant speed, so the ink line is the position-time graph. This is how old chart recorders worked.

## The rules

| Rule | In the student's words |
|---|---|
| Higher means faster | The higher the line, the faster the cart. |
| Value divided by time | Speed is the position you read off, divided by the clock time. |
| Steeper means further | The steeper the speed line, the further the cart gets. |
| The last value is the distance | To find how far the cart went, read the line at the end. |
| Final speed times time | Distance is the speed at the end, multiplied by how long it took. |
| The graph is a picture of the track | Where the line goes up, the cart goes uphill. |
| Every graph of a motion looks alike | The line looks the same whatever the axis says. |
| The minus sign does not matter | Below zero or above zero, it still gets further away. |

The correct reading is a ninth rule. "No single rule fits" is the tenth hypothesis and covers guessing. Each rule is a function in [`js/core/items.js`](js/core/items.js) that answers every question, so the app can compute what a student with that rule would say. Sources are in [`docs/SOURCES.md`](docs/SOURCES.md).

## Run it

It is a static site with no build step. ES modules need a server, so opening the file directly does not work.

```
python tools/serve.py 8103      # then open http://127.0.0.1:8103/
```

Useful addresses: `#/find?as=height` plays a scripted student, `#/lab/box` opens one experiment, `?2d` turns 3D off. After the first visit the app also opens without a connection.

## Test it

```
npm test                                  # core logic, Node 20 or newer, no packages needed
python tests/browser_test.py              # whole flow at 1440 and 390 px; needs Python Playwright and Microsoft Edge
npm run eval                              # repeats the evaluation and rewrites data/eval.json, 1 to 2 minutes
```

The browser test takes the address as an argument, so it can run against a copy in a sub-folder.

## How it works

```
js/core    no page code, runs in Node and in the browser
  motion.js      piecewise-linear graphs: value, slope, area
  items.js       16 question templates; each builds a question and every rule's answer from a seed
  rules.js       the rules, in words
  belief.js      Bayesian update and expected information gain
  session.js     choosing, stopping, the check, the share code
  lab.js         the two carts and the search for a graph that breaks the rule
  simulate.js    simulated students
  classroom.js   reading codes, the question that splits a class
js/ui      pages, SVG graphs, the 3D recorder (three.js) and its 2D stand-in
eval       the evaluation script
```

**Belief.** The model holds a probability for each rule, and for each rule how often the student slips (5, 15, 30 or 45%) and where they use it (all graphs, position graphs only, velocity graphs only). A student who slips picks one of the other options at random.

**Next question.** For each of 96 generated questions the app computes the expected drop in entropy over the rules and asks the best one. It never uses the same template twice in a row. It stops when one rule reaches 90%, after at least 5 and at most 14 questions.

**Breaking the rule.** The search tries small changes to one or two points of the student's own graph. It keeps the real cart on the track and wants a clear difference between the two carts.

**Share code.** `CW1-` plus the question numbers, the answers and a checksum. It contains no name. The teacher page recalculates everything from the answers.

## Evaluation

**This is a simulation. No real student has used Cartwright yet.** The simulated students follow the same rules the model knows, so these numbers show that the method works if the rules describe students well. They do not show that it teaches.

3,000 simulated students per condition, 300 for each of the ten hypotheses, slipping on 15% of questions unless noted.

Rule named correctly after a fixed number of questions:

| Questions | Cartwright | Fixed list, planned in advance | Random order | Ordinary test, topic by topic |
|---:|---:|---:|---:|---:|
| 5 | 88.7% | 85.4% | 75.6% | 51.2% |
| 7 | 93.9% | 92.0% | 84.1% | 68.9% |
| 16 | 98.5% | 98.0% | 96.8% | 97.3% |

The planned list uses the same mathematics to choose one good set for everybody. It comes close, so a teacher could print it. Adapting mostly saves questions; it does not give a better final answer.

With the stopping rule on, as in the app: 97.4% named correctly with 6.6 questions on average. In 93% of rounds it stopped because it was sure, and then it was right 98.3% of the time. The expected calibration error is 0.030.

Harder cases:

| Simulated student | Named correctly |
|---|---:|
| Slips on 30% of questions | 92.3% |
| Always slips to the same tempting option | 97.0% |
| Uses the rule on velocity graphs only | 98.2% |
| Uses the rule on position graphs only | 78.6% |
| Mixes two rules, 70 to 30 (main rule named) | 83.6% |
| Mixes two rules, 50 to 50 (either named) | 86.8% |

Without the "where they use it" part of the model, a rule used only on position graphs was named in 39.7% of cases, often with high confidence. That failure is why the part exists.

The Evidence page shows the same data, the confusion table, the calibration plot and a button that simulates 200 fresh students in your browser.

## Limitations

- No user test yet. The pilot plan on the Evidence page says what would be measured, and when to stop.
- The model knows eight wrong rules. A student with a ninth will be reported as "no single rule" or, worse, as the nearest known rule.
- Simulated students share the model's assumptions about slips.
- Motion along a straight line only, with straight-line graphs.
- The percentages in the literature describe those groups of students, not yours.
- The share code has a checksum against typing errors. It is not protection against cheating. This is not a grading tool.
- English only.

## AI use

The code, the texts and the evaluation script were written with Claude Code (Anthropic) under the direction of Arnur Kuyanov. The app itself uses no AI service: the diagnosis is Bayesian arithmetic that runs in the browser.

## Credits

Three.js (MIT). Anek Latin and STIX Two Text (SIL Open Font License). Education research is cited in [`docs/SOURCES.md`](docs/SOURCES.md). No items from the TUG-K were copied.

MIT License, Arnur Kuyanov, 2026.
