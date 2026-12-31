// Bodies of the Real figure: the proportions of each body type, and its Builds.
// A Build changes how wide and how strong a body is, but never its height.
((NV) => {
  // Heights are shares of the whole height, and widths are half widths.
  // legShare is the height of the hip joint. The crotch is a little lower.
  const BODIES = {
    male: { height: 60, heads: 7.5, legShare: 0.51, shoulder: 0.8, shoulderWidth: 0.121, hipWidth: 0.049, neck: 0.85, upperArm: 0.186, forearm: 0.15 },
    female: { height: 57, heads: 8.2, legShare: 0.594, shoulder: 0.811, shoulderWidth: 0.083, hipWidth: 0.05, neck: 0.861, upperArm: 0.166, forearm: 0.145 },
  };
  const ANKLE = 0.04;

  // Shapes of the trunk, from the crotch (0) to the neck (1): half depth and half
  // width, as shares of the shoulder width.
  const TRUNK = {
    male: {
      depth: [[0, 0.05], [0.05, 0.36], [0.17, 0.51], [0.38, 0.46], [0.56, 0.57], [0.68, 0.62], [0.8, 0.52], [0.9, 0.37], [1, 0.27]],
      width: [[0, 0.05], [0.05, 0.55], [0.17, 0.725], [0.38, 0.64], [0.56, 0.86], [0.68, 1], [0.78, 1.04], [0.86, 0.96], [0.91, 0.72], [0.95, 0.45], [1, 0.29]],
    },
    female: {
      depth: [[0, 0.05], [0.04, 0.34], [0.12, 0.49], [0.22, 0.53], [0.42, 0.47], [0.58, 0.58], [0.68, 0.62], [0.8, 0.49], [0.9, 0.35], [1, 0.27]],
      width: [[0, 0.03], [0.04, 0.2], [0.12, 0.46], [0.22, 0.74], [0.31, 0.78], [0.42, 0.7], [0.58, 0.86], [0.68, 0.97], [0.78, 1], [0.86, 0.92], [0.91, 0.66], [0.95, 0.42], [1, 0.29]],
    },
  };
  // Radius of the limbs, as shares of the body height. 0 is the upper joint, 1
  // the middle joint and 2 the end.
  const LIMBS = {
    male: {
      arm: [[0, 0.004], [0.06, 0.026], [0.25, 0.033], [0.6, 0.032], [1, 0.023], [1.25, 0.027], [1.7, 0.019], [1.9, 0.0158], [2, 0.013]],
      leg: [[0, 0.01], [0.1, 0.044], [0.35, 0.05], [0.75, 0.041], [1, 0.034], [1.3, 0.036], [1.7, 0.023], [1.88, 0.0195], [1.96, 0.0175], [2, 0.012]],
    },
    female: {
      arm: [[0, 0.004], [0.06, 0.022], [0.25, 0.025], [0.6, 0.022], [1, 0.018], [1.25, 0.02], [1.7, 0.0145], [1.9, 0.0122], [2, 0.01]],
      leg: [[0, 0.01], [0.1, 0.044], [0.35, 0.049], [0.75, 0.036], [1, 0.028], [1.3, 0.03], [1.7, 0.019], [1.88, 0.016], [1.96, 0.0145], [2, 0.01]],
    },
  };

  // What a Build changes, compared with the standard one. Numbers are factors.
  // trunkWidth and trunkDepth: [share of the trunk height, factor]. arm and leg:
  // [place on the limb, factor], where 0 is the upper joint, 1 the middle joint
  // and 2 the end. chest is not a factor: it is how much further the chest comes
  // to the front, as a share of the height. thighFront is the same for the upper half
  // of the thigh, and thighSide for its outer side just below the hip. calfBack and calfSide are how far the
  // calf stands out, calfInner is how much more it does so on the inner side, hipBlend is how softly the trunk of a female body flows into
  // the thighs, and armsOut is how much further the hands hang from the body, also
  // as shares of the height. handRoom is the same for the hands that pass the hip
  // while running and falling. With shin, the calf
  // does not make the front of the shin rounder. The lower bodies of all male Builds are the same.
  const STANDARD = {
    name: "Standard", shoulderWidth: 1, hipWidth: 1, neck: 1, shoulder: 1, muscle: 1, chest: 0, thighFront: 0, thighSide: 0, calfBack: 0.0102, calfSide: 0, calfInner: 1.1, calfAt: 1.28, calfLong: 0.2, thighAt: 0.16, hipSide: 0.35, buttock: 0.017, hipTop: 0.108, hipSlim: 1, legMuscle: 1.9, outerThigh: 0, hipBlend: 0.035, armsOut: 0, handRoom: 0,
    trunkWidth: [[0, 1], [1, 1]], trunkDepth: [[0, 1], [1, 1]], arm: [[0, 1], [2, 1]], leg: [[0, 0.85], [2, 0.85]],
  };
  // All female Builds are the same above the legs, so they share all pictures of
  // clothes and armour on the torso, and of cloaks. These are made for the largest legs.
  const FEMALE = {
    ...STANDARD, shoulderWidth: 1.08, hipWidth: 1.03, neck: 1.08, shoulder: 1.15, calfBack: 0.011, calfSide: 0.0095, hipBlend: 0.05, armsOut: 0.006, handRoom: 0.04, thighSide: 0.0105, largestLegs: "athletic", legMuscle: 1.25,
    trunkWidth: [[0, 1.03], [0.42, 1.06], [0.68, 1.08], [1, 1.08]], trunkDepth: [[0, 1.02], [0.42, 1.04], [1, 1.05]],
    arm: [[0, 1.14], [0.5, 1.2], [1, 1.1], [1.3, 1.16], [2, 1.03]], leg: [[0, 1.05], [0.35, 1.11], [1, 1.08], [1.3, 1.08], [2, 1.03]],
  };
  const BUILDS = {
    male: {
      standard: STANDARD,
      slim: {
        ...STANDARD, name: "Slim", shoulderWidth: 0.9, neck: 0.9, shoulder: 0.82, muscle: 0.5,
        trunkWidth: [[0, 1], [0.2, 1], [0.38, 0.93], [0.68, 0.88], [1, 0.9]], trunkDepth: [[0, 1], [0.2, 1], [0.38, 0.9], [0.68, 0.84], [0.88, 0.97], [1, 1]],
        arm: [[0, 0.82], [0.6, 0.78], [1, 0.87], [1.7, 0.92], [2, 1]],
      },
      strong: {
        ...STANDARD, name: "Strong", shoulderWidth: 1.17, neck: 1.28, shoulder: 1.26, muscle: 1.7, chest: 0.03,
        trunkWidth: [[0, 1], [0.2, 1.01], [0.38, 1.08], [0.56, 1.17], [0.68, 1.19], [0.86, 1.18], [1, 1.25]], trunkDepth: [[0, 1], [0.2, 1.02], [0.38, 1.08], [0.68, 1.16], [0.86, 1.12], [1, 1]],
        arm: [[0, 1.25], [0.5, 1.4], [1, 1.2], [1.3, 1.32], [1.7, 1.18], [2, 1.05]],
      },
    },
    female: {
      // Muscles that stand out less than those of Athletic.
      standard: {
        ...FEMALE, name: "Standard", calfBack: 0.0095, calfSide: 0.006,
        leg: [[0, 1.05], [0.12, 1.05], [0.35, 1.06], [1, 1.05], [1.3, 1.03], [2, 1.03]],
      },
      // The thighs of a sprinter: they stand out at the front.
      athletic: {
        ...FEMALE, name: "Athletic", shin: true, thighFront: 0.016, thighSide: 0.0175, thighAt: 0.42, hipSide: 0.35, hipTop: 0.082, hipSlim: 1.35, buttock: 0.0241, legMuscle: 1.5, outerThigh: 0.0085, calfBack: 0.023, calfSide: 0.0174, calfAt: 1.215, calfLong: 0.18,
        leg: [[0, 1.05], [0.12, 1.1], [0.35, 1.16], [0.6, 1.2], [0.8, 1.1], [1, 0.905], [1.25, 1.14], [1.5, 1.08], [1.7, 1.02], [2, 1.03]],
      },
      // Slim thighs and strong calves.
      attractive: {
        ...FEMALE, name: "Attractive", shin: true, calfBack: 0.027, calfSide: 0.0205, calfAt: 1.32, calfLong: 0.205, legMuscle: 1.45, calfInner: 1.35, thighSide: 0.0135,
        leg: [[0, 1.05], [0.1, 1.05], [0.35, 0.954], [0.75, 0.94], [1, 0.97], [1.3, 1.03], [1.5, 1], [1.7, 0.94], [1.88, 0.93], [2, 1]],
      },
    },
  };

  // Everything about one body: lengths in pixels, shapes, and the Build.
  function body(type, build = "standard") {
    const b = BODIES[type], change = BUILDS[type]?.[build], h = b?.height;
    if (!change) throw new Error("Unknown build: " + type + " " + build);
    const hip = b.legShare * h, ankle = ANKLE * h;
    // A leg is a little longer than the way down, so the knee is never locked.
    const leg = (hip - ankle) * 1.004;
    return {
      type,
      // How much further out loose hands hang, so that they are beside the widest hips.
      hangOut: type === "female" ? 0.042 * h : 0.012 * h,
      height: h, hip, ankle, head: h / b.heads,
      shoulder: b.shoulder * h, neck: b.neck * h,
      shoulderWidth: b.shoulderWidth * change.shoulderWidth * h, hipWidth: b.hipWidth * change.hipWidth * h,
      thigh: leg * 0.51, shin: leg * 0.49, upperArm: b.upperArm * h, forearm: b.forearm * h,
      // The trunk is measured in the shoulder width of the standard Build.
      trunkUnit: b.shoulderWidth * h, trunk: TRUNK[type], limbs: LIMBS[type], build: change,
      // What clothes on the torso and cloaks are made for.
      drapeBuild: BUILDS[type][change.largestLegs ?? build],
    };
  }

  Object.assign(NV, { BUILDS, realBody: body });
})((globalThis.NV ??= {}));
