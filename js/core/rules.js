// The rules a student may be using. Each one is executable: items.js turns it into a predicted answer,
// lab.js turns it into a moving cart. `evidence` points to docs/SOURCES.md and the "Rules" page.
export const RULES = [
  {
    id: 'correct', short: 'Reads the graph correctly', title: 'You read these graphs the way they work',
    says: 'Steepness gives the rate. Area gives the change. The sign gives the direction.',
    teach: 'Ask these students to invent a graph that would fool each of the other groups.'
  },
  {
    id: 'height', short: 'Higher means faster', title: 'You read height where steepness is needed',
    says: 'The higher the line, the faster the cart.',
    fails: 'On a position graph, height tells you where the cart is. A cart parked at the 8 m mark draws a high line and has no speed at all. Speed is how steeply the line climbs or falls.',
    works: 'It only agrees when height and steepness happen to be equal, for example a cart resting at 0.',
    teach: 'Park a cart at the far end of the track and draw its position graph. Ask how fast it is going.',
    lab: 'x'
  },
  {
    id: 'origin', short: 'Value divided by time', title: 'You divide the value by the time',
    says: 'Speed is the position you read off, divided by the clock time.',
    fails: 'Dividing works only if the cart started at 0. If it had a head start, part of that position was never travelled during the timing. Use the change in position over the change in time.',
    works: 'It agrees whenever the line is straight and starts at zero. That is why it feels reliable.',
    teach: 'Start a cart at the 4 m mark instead of 0 and compute its speed both ways, then time it.',
    lab: 'x'
  },
  {
    id: 'slopearea', short: 'Steeper means further', title: 'You read steepness where area is needed',
    says: 'The steeper the speed line, the further the cart gets.',
    fails: 'On a velocity graph, steepness tells you how quickly the speed is changing. A flat, high line is a cart covering a lot of ground at a steady speed. Distance builds up as the area under the line.',
    works: 'It agrees only by coincidence, when the area happens to equal the steepness.',
    teach: 'Compare a cart at a steady 2 m/s with one speeding up from rest. Who is ahead after 2 s?',
    lab: 'v'
  },
  {
    id: 'heightarea', short: 'The last value is the distance', title: 'You read the final height as the distance',
    says: 'To find how far the cart went, read the line at the end.',
    fails: 'The end of a velocity graph tells you the speed at that moment. A cart that has just stopped has a final value of zero, but it is not back where it started. Add up the area under the line.',
    works: 'It agrees only by coincidence, for example during the first second at a steady speed.',
    teach: 'Let a cart roll to a stop. The velocity graph ends at zero. Ask where the cart is.',
    lab: 'v'
  },
  {
    id: 'box', short: 'Final speed times time', title: 'You multiply the final speed by the time',
    says: 'Distance is the speed at the end, multiplied by how long it took.',
    fails: 'That treats the cart as if it had its final speed from the start. If the speed changed on the way, the rectangle is the wrong shape. Use the area that is really under the line.',
    works: 'It agrees whenever the speed never changed.',
    teach: 'Shade the rectangle and the real area for a cart that slows to a stop. Ask which one is the trip.',
    lab: 'v'
  },
  {
    id: 'picture', short: 'The graph is a picture of the track', title: 'You see the graph as a picture of the track',
    says: 'Where the line goes up, the cart goes uphill. Where it falls, the cart rolls down.',
    fails: 'The track is level all the time. The line rises because the cart gets further from the start, and falls because it comes back. Left to right on the graph is time, not road.',
    works: 'It never agrees for long, because a graph has time along the bottom and a road does not.',
    teach: 'Walk a hill-shaped position graph along a straight corridor. Nobody climbs anything.',
    lab: 'x'
  },
  {
    id: 'sameshape', short: 'Every graph of a motion looks alike', title: 'You read the line as whatever was asked about',
    says: 'The line shows the cart, so it looks the same whether the axis says position, velocity or acceleration.',
    fails: 'The label on the vertical axis changes what the line means. A velocity line that falls to zero is a cart slowing to a stop, not a cart coming home.',
    works: 'It agrees only when the quantity asked about is the one on the axis.',
    teach: 'Cover the axis label, ask for the story of the graph, uncover the label, ask again.',
    lab: 'v'
  },
  {
    id: 'sign', short: 'The minus sign does not matter', title: 'You leave out the minus sign',
    says: 'Below zero or above zero, the cart is still moving, so it still gets further away.',
    fails: 'A negative velocity is motion in the other direction. Every second spent below the zero line takes the cart back towards the start.',
    works: 'It agrees as long as the line never goes below zero, so many textbook graphs hide it.',
    teach: 'Push a cart out and back. Draw its velocity graph and find the moment it turns.',
    lab: 'v'
  }
];
export const GUESS = {
  id: 'guess', short: 'No single rule fits', title: 'No single rule explains your answers',
  says: 'Your answers do not follow one pattern. You may be switching between methods, or guessing.',
  teach: 'A short conversation will tell you more than another question. Ask them to talk through one graph.'
};
export const HYPOTHESES = [...RULES, GUESS];
export const H = HYPOTHESES.map((r) => r.id);
export const byId = Object.fromEntries(HYPOTHESES.map((r) => [r.id, r]));
