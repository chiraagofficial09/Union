// Shared by the POP ceiling builder and the real-time reflection pass.
// X runs across the frontage, depth runs into the villa (-Z), in metres.
// [left, right, front, back, fascia width, fittings along each long side].
export const deck=[
  [-3.87,.34,.43,5.72,.49,3],            // entrance
  [-10.15,-3.18,9.67,14.01,.54,5],      // kitchen and dining
  [-7.30,-3.18,5.84,9.42,.39,3],
  [-10.10,-7.71,7.79,9.30,.22,2],       // utility
  [2.83,4.51,5.78,7.43,.25,1],          // passage
  [4.90,7.39,5.76,7.38,.26,2],          // prayer room
  [7.78,10.16,5.78,7.37,.23,2],         // powder room
  [3.30,7.79,.43,4.58,.42,3],           // guest
  [8.22,10.15,2.97,5.35,.24,2]
];
export const roof=[
  [-2.20,3.69,7.80,13.93,.59,4],        // double-height lounge, inside the two lighting tracks
  [-3.00,.36,.34,4.46,.41,3],           // end before the full-height TV partition
  [.78,2.14,.39,5.52,.21,3],            // stairwell
  [-10.14,10.14,5.88,7.20,.21,0],       // gallery retains one row of lights
  [-7.32,-4.03,7.92,13.91,.43,4],       // clear of the bedroom pendants
  [-9.56,-7.79,8.45,10.64,.23,2],
  [-10.15,-7.78,11.73,13.94,.30,2],
  [-7.79,-3.30,.43,4.58,.42,3],
  [3.30,7.79,.43,4.58,.42,3],
  [-10.15,-8.22,2.97,5.35,.24,2],
  [8.22,10.15,2.97,5.35,.24,2]
];
