// The ready-made poses, written in degrees and in words a person would use.
//   hips            [tip forward, turn left, roll right]  the whole body
//   waist chest neck head  [bend forward, turn left, lean right]
//   arms, R, L      [swing forward, raise out, twist out, bend the elbow, turn the palm to the front, bend the wrist to the palm, tilt to the little finger]
//   legs, rr, ll    [swing forward, raise out, turn out, bend the knee, point the toes, turn the foot out]
//   hands           a hand shape for both, or [right, left]
//   aim             [right, left] how far what they hold is tilted out of the fist, away from the arm
//   up              how far off the ground (metres)
// `arms` and `legs` are both sides alike; R/L and rr/ll are one side.
const D = Math.PI / 180, r3 = (x = 0, y = 0, z = 0) => [x * D, y * D, z * D];
const arm = (s, [sw = 0, out = 0, tw = 0, el = 0, palm = 0, wr = 0, ti = 0]) => { const k = s === 'L' ? 1 : -1; return { [`upperArm_${s}`]: r3(-sw, k * tw, k * out), [`lowerArm_${s}`]: r3(-el, k * palm, 0), [`hand_${s}`]: r3(ti, 0, -k * wr) }; };
const leg = (s, [sw = 0, out = 0, tu = 0, kn = 0, toe = 0, ft = 0]) => { const k = s === 'L' ? 1 : -1; return { [`upperLeg_${s}`]: r3(-sw, k * tu, k * out), [`lowerLeg_${s}`]: r3(kn), [`foot_${s}`]: r3(toe, k * ft, 0) }; };
export const make = (o) => {
  const j = {}; if (o.hips) j.pelvis = r3(...o.hips); for (const [k, id] of [['waist', 'stomach'], ['chest', 'chest'], ['neck', 'neck'], ['head', 'head']]) if (o[k]) j[id] = r3(...o[k]);
  Object.assign(j, arm('R', o.R || o.arms || []), arm('L', o.L || o.arms || []), leg('R', o.rr || o.legs || []), leg('L', o.ll || o.legs || []));
  for (const [id, r] of Object.entries(j)) if (!r.some(Boolean)) delete j[id];
  const [R, L] = Array.isArray(o.hands) ? o.hands : [o.hands, o.hands];
  return { joints: j, hands: { ...(R && { R }), ...(L && { L }) }, aim: { R: (o.aim?.[0] || 0) * D, L: (o.aim?.[1] || 0) * D }, stand: { ...(o.up !== undefined && { ground: !o.up, lift: o.up }) } };
};

export const POSE_GROUPS = [['stand', 'Standing'], ['sign', 'Gestures'], ['fight', 'Fighting'], ['magic', 'Magic'], ['move', 'Moving'], ['sit', 'Sitting and resting'], ['work', 'Everyday'], ['plain', 'Plain']];
const LIST = [
  ['idle', 'Standing', 'stand', { hips: [5, 0, -1.4], waist: [-7.5, 0, 1.8], chest: [0.5, 0, -0.4], neck: [1.5], head: [0.5], R: [-2, 5.5, -11, 15, 0, 7, 3], L: [-3, 6.5, -11, 18, 0, 7, 3], rr: [5, 1, 4, 0, 0, 3], ll: [10, 3.6, 6, 8, -3, 5] }],
  ['attention', 'At attention', 'stand', { chest: [-5], neck: [-3], arms: [0, 3], hands: 'flat', legs: [0, 0, 8] }],
  ['hips', 'Hands on hips', 'stand', { chest: [-4], arms: [-14, 48, -78, 98, 0, 20], hands: 'rest', legs: [0, 8, 12] }],
  ['onehip', 'Weight on one leg', 'stand', { hips: [0, 0, -5], waist: [0, 0, 9], head: [0, 8, -5], R: [-14, 46, -76, 98, 0, 20], L: [2, 10, 0, 12], rr: [0, -4, 6], ll: [12, 12, 14, 18] }],
  ['crossed', 'Arms crossed', 'stand', { chest: [-3], R: [40, 6, -72, 100, 0, 0], L: [48, 8, -78, 104, -30, 0], hands: ['rest', 'rest'], legs: [0, 7, 10], aim: [-60, -60] }],
  ['behind', 'Hands behind the back', 'stand', { chest: [-6], R: [-28, 14, -78, 62, 20], L: [-30, 14, -78, 58, 20], hands: 'rest', legs: [0, 5, 8] }],
  ['thinking', 'Thinking', 'stand', { neck: [6], head: [6, -6], R: [48, 4, -32, 132, 0, 10], L: [36, 4, -80, 92, -20], hands: ['point', 'rest'], legs: [0, 4, 8] }],
  ['lookout', 'Looking far away', 'stand', { chest: [-4, 12], head: [-4, 14], R: [22, 80, 48, 138, 40, 6], L: [-6, 16, 0, 14], hands: ['flat', 'rest'], rr: [-8, 4, 10], ll: [16, 4, 4, 8] }],
  ['shy', 'Shy', 'stand', { waist: [6], neck: [12], head: [14, 14, 6], R: [24, 2, -52, 52, 0], L: [24, 2, -52, 52, 0], hands: 'rest', rr: [0, -2, -14], ll: [0, -2, -16, 4] }],
  ['proud', 'Proud', 'stand', { waist: [-6], chest: [-12], head: [-8], arms: [-12, 20, 0, 12], hands: 'fist', legs: [0, 12, 14] }],
  ['sad', 'Downcast', 'stand', { waist: [12], chest: [12], neck: [18], head: [18], arms: [8, 4, 0, 10], legs: [2, 0, 4, 5] }],

  ['wave', 'Waving', 'sign', { head: [0, -6, 6], R: [20, 96, 80, 78, 30, 0], L: [0, 8, 0, 8], hands: ['spread', 'rest'], legs: [0, 3, 6] }],
  ['point', 'Pointing', 'sign', { chest: [0, 10], head: [0, -8], R: [88, 12, 0, 4, -80], L: [0, 10, 0, 14], hands: ['point', 'rest'], rr: [10, 4, 4, 6], ll: [-10, 5, 14, 2], aim: [70, 0] }],
  ['shrug', 'Shrugging', 'sign', { neck: [4], head: [0, 0, 12], arms: [10, 26, 34, 96, 88, -14], hands: 'open', legs: [0, 5, 8] }],
  ['bow', 'Bowing', 'sign', { hips: [18], waist: [34], chest: [14], neck: [10], head: [8], R: [26, 6, -76, 92, 0], L: [-34, 34, 0, 12, 0], hands: ['flat', 'open'], rr: [18, 2, 8], ll: [30, 3, 10, 6] }],
  ['curtsy', 'Curtsying', 'sign', { waist: [10], neck: [8], head: [10], arms: [12, 40, 0, 22, -40, 0], hands: 'pinch', rr: [34, 6, 18, 48, -4], ll: [-4, -8, 20, 52, 40] }],
  ['salute', 'Saluting', 'sign', { chest: [-5], R: [16, 80, 60, 142, 30, 0], L: [0, 3], hands: 'flat', legs: [0, 0, 8] }],
  ['cheer', 'Cheering', 'sign', { chest: [-8], head: [-14], R: [150, 26, 0, 24], L: [150, 26, 0, 24], hands: 'fist', legs: [0, 10, 12] }],
  ['pray', 'Praying', 'sign', { neck: [10], head: [12], arms: [15, -1, -43, 78, -49, -67, -35], hands: 'flat', legs: [0, 1, 4] }],
  ['despair', 'Head in hands', 'sign', { waist: [14], chest: [12], neck: [14], head: [16], arms: [70, 6, -20, 136, -20, 12], hands: 'cup', legs: [4, 4, 6, 8] }],
  ['halt', 'Stop!', 'sign', { chest: [0, 14], head: [0, -10], R: [84, 6, 0, 8, -84, -78], L: [-8, 16, 0, 20], hands: ['flat', 'rest'], rr: [14, 4, 4, 10], ll: [-12, 6, 14, 4] }],
  ['offer', 'Holding out a hand', 'sign', { waist: [10], head: [2], R: [58, 8, 0, 24, 78], L: [-14, 14, -40, 30], hands: ['open', 'rest'], rr: [18, 3, 4, 12], ll: [-12, 4, 14, 4] }],
  ['approve', 'Thumbs up', 'sign', { head: [0, 0, 5], R: [36, 10, -10, 78], L: [0, 9, 0, 8], hands: ['thumb', 'rest'], legs: [0, 5, 8] }],
  ['hush', 'Hush', 'sign', { waist: [6], neck: [8], R: [44, 8, -36, 134, -50, 0], L: [18, 14, 0, 40, -80, -30], hands: ['point', 'flat'], legs: [6, 3, 6, 10] }],
  ['toast', 'A toast', 'sign', { chest: [-5], head: [-8, -8], R: [104, 24, 0, 44], L: [-10, 40, -78, 90, 0, 20], hands: ['hold', 'rest'], rr: [6, 4, 10], ll: [-4, 7, 14] }],
  ['flex', 'Showing off', 'sign', { chest: [-8], head: [0, -28], arms: [14, 88, 88, 104, 60, 10], hands: 'fist', legs: [0, 12, 16] }],
  ['laugh', 'Laughing', 'sign', { waist: [-10], chest: [-10], neck: [-12], head: [-18], R: [24, 8, -66, 84, 0], L: [12, 26, 0, 40], hands: ['flat', 'open'], legs: [4, 7, 10, 10] }],

  ['heroic', 'Raised high', 'fight', { head: [-5], R: [109, 17], L: [20, 20, 0, 17], legs: [0, 8] }],
  ['ready', 'At the ready', 'fight', { R: [52, 9, 0, 29], L: [29, 11, 0, 40], legs: [0, 6] }],
  ['guard', 'On guard', 'fight', { hips: [4, 34], waist: [6, -10], head: [0, -22], R: [34, 14, -10, 92], L: [44, 10, -58, 88], hands: 'fist', rr: [36, 10, 6, 40, -6], ll: [-22, 14, 36, 22, 0] }],
  ['slash', 'A wide slash', 'fight', { hips: [6, -36], waist: [10, -32], chest: [0, -24], head: [0, 44], R: [28, 70, -10, 22], L: [48, 26, -30, 66], hands: ['fist', 'claw'], rr: [-18, 14, 34, 18], ll: [42, 12, 8, 46], aim: [40, 0] }],
  ['thrust', 'A lunge', 'fight', { hips: [10, 30], waist: [10, 8], head: [-6, -28], R: [96, 8, 0, 2, 0, 0, 30], L: [-30, 44, 0, 34], hands: ['fist', 'open'], rr: [82, 10, -10, 82, 0], ll: [-34, 14, 44, 6, 0], aim: [68, 40] }],
  ['overhead', 'An overhead blow', 'fight', { hips: [-4, 16], waist: [-14], chest: [-14], head: [8, -8], R: [172, 6, 0, 62], L: [166, -4, 0, 70], hands: 'fist', rr: [30, 8, 4, 28], ll: [-22, 10, 26, 16] }],
  ['block', 'Behind the shield', 'fight', { hips: [6, -30], waist: [12, 6], neck: [6], head: [4, 20], R: [-26, 30, 0, 70], L: [74, 4, -84, 78], hands: 'fist', rr: [-20, 12, 34, 24], ll: [44, 8, 4, 52] }],
  ['boxing', 'Fists up', 'fight', { hips: [4, 26], waist: [10], neck: [6], head: [4, -20], R: [46, 10, -16, 128], L: [62, 8, -20, 108], hands: 'fist', rr: [-10, 12, 30, 22], ll: [28, 8, 6, 28] }],
  ['punch', 'A punch', 'fight', { hips: [8, 40], waist: [8, 24], chest: [0, 14], head: [4, -56], R: [88, 6, 0, 4, -80], L: [40, 10, -20, 126], hands: 'fist', rr: [-24, 12, 20, 16, 10], ll: [40, 10, 24, 44], aim: [40, 0] }],
  ['kick', 'A high kick', 'fight', { hips: [-14, 40, -18], waist: [0, -10, -14], head: [6, -28, -6], R: [20, 44, 0, 60], L: [54, 14, -10, 110], hands: 'fist', rr: [104, 24, -10, 6, 40], ll: [-6, 10, 30, 10] }],
  ['archer', 'Drawing a bow', 'fight', { hips: [0, -82], chest: [0, 6], neck: [0, 16], head: [0, 56], L: [4, 88, 0, 2, 80], R: [22, 84, -10, 142, 0, 10], hands: ['pinch', 'hold'], legs: [2, 12, 12] }],
  ['throw', 'Throwing', 'fight', { hips: [-8, -46], waist: [-8, -20], chest: [-6, -14], neck: [0, 10], head: [0, 52], R: [-20, 96, 82, 74], L: [84, 34, 0, 12, -80], hands: ['hold', 'open'], rr: [-20, 14, 40, 26], ll: [46, 8, 6, 30, -16] }],
  ['staggered', 'Hurt', 'fight', { hips: [8, 0, 6], waist: [30, 8, 14], neck: [10], head: [12, 0, 8], R: [30, 4, -76, 96], L: [12, 26, 0, 26], hands: ['flat', 'open'], rr: [30, 8, 10, 46], ll: [4, 12, 18, 22] }],
  ['victory', 'Victorious', 'fight', { chest: [-12], head: [-18], R: [166, 12, 0, 6], L: [-14, 48, -78, 98, 0, 20], hands: ['fist', 'fist'], rr: [0, 6, 14], ll: [44, 10, 14, 58] }],
  ['fallen', 'Defeated', 'fight', { hips: [-90, 20, 0], waist: [4, 0, 8], neck: [-8], head: [0, 48, 0], R: [24, 74, 60, 58, 0], L: [4, 34, 0, 24, 40], hands: 'rest', rr: [6, 10, 34, 10, 40], ll: [36, 22, 30, 66, 30] }],

  ['cast', 'Casting', 'magic', { R: [77, -12, 0, 12, -80, -44], L: [77, -12, 0, 12, -80, -44], hands: 'spread', legs: [0, 4], aim: [40, 40] }],
  ['summon', 'Summoning', 'magic', { waist: [-6], chest: [-12], head: [-18], arms: [96, 48, 26, 30, 70, -26], hands: 'claw', legs: [0, 12, 14] }],
  ['channel', 'Gathering power', 'magic', { waist: [8], neck: [8], head: [10], R: [30, 14, -18, 86, 14, 0], L: [30, 14, -18, 86, 14, 0], hands: 'cup', legs: [4, 9, 12, 12] }],
  ['wand', 'With a wand', 'magic', { hips: [0, 38], chest: [0, 8], head: [0, -42], R: [90, 14, 0, 6, -40, 0, 34], L: [-20, 60, 60, 62, 40], hands: ['pinch', 'open'], rr: [30, 6, 0, 26], ll: [-20, 10, 34, 12], aim: [60, 0] }],
  ['ward', 'A shield of magic', 'magic', { hips: [6], waist: [6], head: [4], arms: [82, 34, 20, 34, -84, -70], hands: 'spread', rr: [-22, 8, 22, 18], ll: [38, 6, 6, 44] }],
  ['float', 'Floating', 'magic', { waist: [-6], chest: [-10], head: [-14], arms: [6, 46, 0, 16, 60, -10], hands: 'open', rr: [12, 3, 8, 34, 50], ll: [-6, 3, 8, 14, 56], up: 0.35 }],
  ['lotus', 'Meditating in the air', 'magic', { chest: [-6], arms: [32, 26, 0, 46, 84, 0], hands: 'pinch', rr: [84, 44, 74, 124, 30], ll: [80, 46, 80, 132, 30], up: 0.45 }],
  ['curse', 'A curse', 'magic', { hips: [6, 20], waist: [14], neck: [10], head: [-6, -14], R: [96, 14, 0, 12, -84, -20], L: [-28, 34, 10, 84, 40, 20], hands: 'claw', rr: [40, 6, 0, 44], ll: [-20, 10, 34, 24], aim: [70, 0] }],

  ['walk', 'Walking', 'move', { chest: [2, 6], R: [-24, 5, 0, 12], L: [22, 5, 0, 24], rr: [24, 1, 3, 4, -12], ll: [-20, 1, 6, 18, 26] }],
  ['run', 'Running', 'move', { hips: [12], waist: [8, 8], neck: [-6], head: [-8], R: [-52, 12, 0, 88], L: [48, 6, -22, 98], hands: 'fist', rr: [66, 2, 0, 92, 6], ll: [-24, 2, 4, 42, 40], up: 0.04 }],
  ['jump', 'Jumping', 'move', { waist: [-4], head: [-10], R: [156, 26, 0, 14], L: [156, 26, 0, 14], hands: 'open', rr: [44, 8, 6, 84, 40], ll: [-16, 6, 6, 58, 50], up: 0.38 }],
  ['sneak', 'Sneaking', 'move', { hips: [26], waist: [20, -10], neck: [-16], head: [-18, 18], R: [52, 14, 0, 78, -70, -20], L: [20, 20, 0, 66, -70, -20], hands: 'open', rr: [92, 8, 10, 74, -8], ll: [30, 10, 18, 66, 30] }],
  ['climb', 'Climbing', 'move', { hips: [6], head: [-26], R: [168, 12, 0, 18, -60], L: [116, 20, 0, 74, -60], hands: 'claw', rr: [24, 12, 24, 40, 20], ll: [96, 26, 30, 100, 10], up: 0.3 }],
  ['ladder', 'Balancing', 'move', { waist: [0, 0, 5], head: [8, 0, -4], arms: [0, 86, 0, 6, -80], hands: 'spread', rr: [20, -4, 4, 6, 0], ll: [-14, -4, 10, 8, 10] }],
  ['swim', 'Swimming', 'move', { hips: [84], waist: [-8], neck: [-20], head: [-24], R: [172, 6, 0, 6, -40], L: [6, 14, 0, 14], hands: 'flat', rr: [10, 4, 6, 22, 58], ll: [-14, 4, 6, 12, 60], up: 0.5 }],
  ['flying', 'Flying', 'move', { hips: [62], waist: [-12], chest: [-10], neck: [-22], head: [-28], R: [170, 4, 0, 4], L: [-8, 12, 0, 8], hands: 'fist', rr: [-8, 3, 6, 4, 60], ll: [18, 3, 6, 62, 56], up: 0.55 }],
  ['ride', 'Riding', 'move', { waist: [6], chest: [-4], arms: [34, 8, -18, 62], hands: 'hold', legs: [66, 44, 14, 78, -8], up: 0.55 }],
  ['dance', 'Dancing', 'move', { hips: [0, 20, 6], waist: [-4, -10, -12], head: [-6, -10, 10], R: [150, 34, 0, 44, 0, 20], L: [20, 72, 20, 40, 40, 20], hands: 'open', rr: [0, -4, 24, 4, 44], ll: [34, 32, 44, 74, 50] }],
  ['twirl', 'On tiptoe', 'move', { chest: [-8], head: [-6], arms: [152, 34, -20, 40, 0, 12], hands: 'open', rr: [0, 0, 24, 0, 62], ll: [-40, 14, 30, 34, 60] }],
  ['push', 'Pushing', 'move', { hips: [28], waist: [14], neck: [6], head: [-6], arms: [84, 8, 0, 26, -80, -76], hands: 'flat', rr: [64, 6, 4, 70, -14], ll: [-28, 6, 10, 14, 26] }],
  ['carry', 'Carrying', 'move', { waist: [-10], chest: [-4], arms: [36, 6, -6, 78, 76, 0], hands: 'cup', rr: [18, 3, 6, 10, -8], ll: [-14, 3, 8, 16, 18] }],
  ['crawl', 'On hands and knees', 'move', { hips: [84], waist: [-6], neck: [-20], head: [-30], arms: [80, 4, 0, 6, -84, -80], hands: 'flat', legs: [86, 6, 0, 88, 60] }],

  ['sit', 'On a chair', 'sit', { chest: [-2], arms: [26, 6, -8, 54, -70], hands: 'rest', legs: [88, 5, 4, 88, 0], up: 0 }],
  ['throne', 'On a throne', 'sit', { waist: [-10], chest: [-4], head: [6, -8], R: [34, 26, 10, 72, -60], L: [22, 30, 40, 118, 20, 30], hands: ['claw', 'fist'], rr: [86, 14, 14, 78, 0], ll: [92, 6, 0, 104, 6] }],
  ['legsup', 'One leg over the other', 'sit', { waist: [-8], head: [0, 12], R: [24, 8, -40, 62, -40], L: [30, 6, -44, 66, -40], hands: 'rest', rr: [90, 0, 0, 90, 0], ll: [104, -20, 8, 78, 26] }],
  ['crosslegged', 'Cross-legged', 'sit', { hips: [-4], waist: [10], arms: [34, 16, -14, 46, -50], hands: 'rest', rr: [84, 44, 74, 124, 30], ll: [80, 46, 80, 132, 30] }],
  ['lounge', 'Leaning back', 'sit', { hips: [-34], waist: [6], neck: [12], head: [8], arms: [-34, 16, 0, 6, -60, -70], hands: 'flat', rr: [56, 6, 6, 8, 20], ll: [84, 6, 6, 90, 4] }],
  ['knees', 'Hugging the knees', 'sit', { hips: [-14], waist: [34], chest: [16], neck: [8], head: [10], R: [62, 4, -34, 44], L: [62, 4, -34, 50], hands: 'rest', legs: [124, 4, 0, 136, 8] }],
  ['knight', 'On one knee', 'sit', { waist: [8], neck: [10], head: [12], R: [38, 6, -40, 84], L: [16, 10, 0, 24], hands: ['fist', 'rest'], rr: [6, 4, 0, 92, 55], ll: [88, 8, 6, 88, 0] }],
  ['kneel', 'Kneeling', 'sit', { waist: [4], neck: [6], arms: [22, 6, -16, 40, -60], hands: 'flat', legs: [18, 6, 4, 146, 62] }],
  ['crouch', 'Crouching', 'sit', { hips: [24], waist: [20], neck: [-16], head: [-14], R: [54, 6, -14, 50], L: [54, 10, -30, 74], hands: 'rest', rr: [116, 14, 14, 128, -14], ll: [84, 10, 10, 134, 30] }],
  ['lieback', 'Lying down', 'sit', { hips: [-90], neck: [6], arms: [2, 14, 0, 12, 40], hands: 'rest', legs: [0, 5, 14, 2, 30] }],
  ['behindhead', 'Watching the clouds', 'sit', { hips: [-90], neck: [18], head: [10], arms: [122, 54, 22, 136, 0, 0], hands: 'open', rr: [44, 2, 4, 84, 10], ll: [56, 26, 40, 60, 20] }],
  ['asleep', 'Asleep', 'sit', { hips: [0, 0, 90], waist: [16], neck: [12, 0, -14], head: [8, 0, -8], R: [70, 20, -30, 104, -40, 0], L: [44, -14, -30, 74, -30], hands: 'rest', rr: [44, 0, 0, 62, 30], ll: [66, -8, 0, 82, 30] }],
  ['belly', 'On the stomach', 'sit', { hips: [90], waist: [-24], chest: [-22], neck: [-14], head: [-10], arms: [106, 12, -8, 118, 0, 0], hands: 'rest', rr: [0, 6, 6, 78, 50], ll: [0, 6, 6, 38, 55] }],

  ['read', 'Reading', 'work', { neck: [12], head: [18], arms: [32, 6, -26, 94, 56, 0], hands: 'cup', legs: [0, 4, 8] }],
  ['write', 'Writing at a desk', 'work', { waist: [16], neck: [10], head: [16, -6], R: [40, 14, -30, 62, -60, 10], L: [36, 16, -44, 66, -80], hands: ['pinch', 'flat'], legs: [84, 5, 4, 88] }],
  ['drink', 'Drinking', 'work', { neck: [-8], head: [-12], R: [58, 18, -24, 132, 0], L: [2, 10, 0, 12], hands: ['hold', 'rest'], legs: [0, 4, 8] }],
  ['hammer', 'Hammering', 'work', { waist: [18], neck: [8], head: [10], R: [84, 22, 0, 92], L: [44, 6, -16, 52, -40], hands: ['hold', 'fist'], rr: [-8, 8, 18, 10], ll: [22, 6, 8, 24] }],
  ['dig', 'Digging', 'work', { hips: [14], waist: [30, 14], neck: [4], head: [6], R: [30, 10, -20, 66], L: [58, 6, -14, 22], hands: 'hold', rr: [-6, 8, 14, 14], ll: [46, 8, 8, 50] }],
  ['sweep', 'Sweeping', 'work', { waist: [14, -14], neck: [8], head: [10], R: [28, 14, -30, 94], L: [46, 8, -20, 40], hands: 'hold', rr: [-6, 5, 14, 8], ll: [18, 5, 6, 16] }],
  ['stir', 'Stirring a pot', 'work', { waist: [16], neck: [8], head: [16], R: [44, 16, -26, 62, -50], L: [22, 20, -40, 62], hands: ['hold', 'rest'], rr: [0, 5, 10], ll: [10, 5, 8, 12] }],
  ['lute', 'Playing a lute', 'work', { waist: [4], neck: [6], head: [8, 14, -6], R: [16, 26, -60, 98, 0, 20], L: [28, 34, -8, 98, 60, 24], hands: ['strum', 'claw'], rr: [0, 4, 10], ll: [10, 6, 12, 14] }],
  ['flute', 'Playing a flute', 'work', { neck: [4], head: [2, 10, 8], R: [58, 38, -42, 112, -60, 0], L: [70, 4, -62, 108, 40, 20], hands: 'keys', rr: [0, 3, 10], ll: [8, 5, 14, 12] }],
  ['lift', 'Lifting something', 'work', { hips: [34], waist: [18], neck: [-14], head: [-8], arms: [66, 8, 0, 18, 20, 0], hands: 'cup', legs: [106, 14, 16, 104, -14] }],
  ['fishing', 'Fishing', 'work', { waist: [-4], head: [4], R: [38, 12, -14, 72], L: [48, 8, -32, 66], hands: 'hold', legs: [0, 6, 10, 4] }],

  ['rest', 'Straight', 'plain', {}],
  ['tpose', 'T-pose', 'plain', { arms: [0, 90, 0, 0, -90], hands: 'flat' }],
  ['apose', 'A-pose', 'plain', { arms: [0, 42, 0, 4], hands: 'open', legs: [0, 5] }],
];
export const POSES = LIST.map(([id, label, group, o]) => ({ id, label, group, ...make(o) }));
export const POSE = Object.fromEntries(POSES.map((p) => [p.id, p]));
