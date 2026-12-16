// Kernoefeningen met keuzes (uit de lijsten van de maker).
const KERNEN = {
 "Borst: horizontale druk (zwaar)": {
  "soort": "zwaar",
  "spieren": {
   "Borst": 1,
   "Triceps": 0.5,
   "Schouders": 0.5
  },
  "opties": [
   "barbell bankdrukken",
   "dumbbell bankdrukken",
   "Smith machine bankdrukken",
   "machine chest press (plate-loaded of selectorized)",
   "Hammer Strength chest press",
   "close-grip bankdrukken",
   "floor press",
   "dips (borstgericht, voorover leunend)"
  ]
 },
 "Borst: schuine druk": {
  "soort": "compound",
  "spieren": {
   "Borst": 1,
   "Triceps": 0.5,
   "Schouders": 0.5
  },
  "opties": [
   "incline barbell press",
   "incline dumbbell press",
   "incline Smith press",
   "incline machine press",
   "incline Hammer Strength press",
   "landmine press",
   "low-to-high cable press"
  ]
 },
 "Borst: fly": {
  "soort": "isolatie",
  "spieren": {
   "Borst": 1
  },
  "opties": [
   "cable fly (midden)",
   "low-to-high cable fly",
   "high-to-low cable fly",
   "pec-deck",
   "dumbbell fly (vlak)",
   "incline dumbbell fly",
   "machine fly",
   "single-arm cable fly"
  ]
 },
 "Rug: horizontale trek (roeien)": {
  "soort": "compound",
  "spieren": {
   "Rug": 1,
   "Biceps": 0.5
  },
  "opties": [
   "barbell row",
   "Pendlay row",
   "dumbbell row (één arm)",
   "chest-supported dumbbell row",
   "T-bar row",
   "chest-supported T-bar row",
   "seated cable row",
   "machine row (plate-loaded of selectorized)",
   "Hammer Strength row",
   "Seal row",
   "Meadows row",
   "inverted row"
  ]
 },
 "Rug: verticale trek": {
  "soort": "compound",
  "spieren": {
   "Rug": 1,
   "Biceps": 0.5
  },
  "opties": [
   "lat pulldown (brede greep)",
   "lat pulldown (neutrale/smalle greep)",
   "single-arm lat pulldown",
   "pull-ups",
   "chin-ups",
   "neutral-grip pull-ups",
   "assisted pull-ups (machine of band)",
   "machine pulldown (plate-loaded)",
   "straight-arm pulldown (isolatie)"
  ]
 },
 "Rug: lat-isolatie": {"soort": "isolatie", "spieren": {"Rug": 1}, "opties": ["straight-arm pulldown", "rope pullover (kabel)", "dumbbell pullover", "machine pullover", "single-arm cable lat pulldown (knielend)"]},
 "Schouders: zijwaartse heffing": {
  "soort": "isolatie",
  "spieren": {
   "Schouders": 1
  },
  "opties": [
   "dumbbell lateral raise",
   "cable lateral raise (één arm)",
   "machine lateral raise",
   "leaning lateral raise (dumbbell of kabel)",
   "seated lateral raise",
   "Y-raise (kabel of dumbbell)",
   "lu raise",
   "cable Y-raise"
  ]
 },
 "Schouders: voorkant": {"soort": "compound", "spieren": {"Schouders": 1, "Triceps": 0.5}, "opties": ["dumbbell shoulder press", "overhead press (barbell)", "machine shoulder press", "Smith machine shoulder press", "Arnold press", "dumbbell front raise", "cable front raise"]},
 "Schouders: achterkant": {"soort": "isolatie", "spieren": {"Schouders": 1, "Rug": 0.5}, "opties": ["reverse pec-deck", "cable reverse fly", "dumbbell reverse fly", "chest-supported rear delt raise", "face pull"]},
 "Triceps: extensie": {
  "soort": "isolatie",
  "spieren": {
   "Triceps": 1
  },
  "opties": [
   "cable pushdown (stang)",
   "rope pushdown",
   "overhead cable extension",
   "single-arm overhead dumbbell extension",
   "skull crushers (EZ-bar)",
   "dumbbell skull crushers",
   "JM press",
   "machine triceps extension",
   "cable kickback",
   "dips (tricepsgericht, rechtop)"
  ]
 },
 "Biceps: curl": {
  "soort": "isolatie",
  "spieren": {
   "Biceps": 1
  },
  "opties": [
   "barbell curl",
   "EZ-bar curl",
   "dumbbell curl",
   "hammer curl",
   "incline dumbbell curl",
   "preacher curl (EZ-bar, dumbbell of machine)",
   "cable curl",
   "Bayesian cable curl",
   "spider curl",
   "concentration curl",
   "machine curl"
  ]
 },
 "Quadriceps: squat-patroon (zwaar)": {
  "soort": "zwaar",
  "spieren": {
   "Quadriceps": 1,
   "Billen": 0.5
  },
  "opties": [
   "back squat (high bar)",
   "back squat (low bar)",
   "front squat",
   "safety bar squat",
   "hack squat (machine)",
   "pendulum squat",
   "Smith machine squat",
   "belt squat",
   "goblet squat"
  ]
 },
 "Quadriceps: unilateraal / leg press": {
  "soort": "compound",
  "spieren": {
   "Quadriceps": 1,
   "Billen": 0.5
  },
  "opties": [
   "leg press (45°)",
   "horizontale leg press",
   "single-leg leg press",
   "Bulgarian split squat",
   "walking lunges",
   "reverse lunges",
   "step-ups",
   "split squat (Smith of dumbbell)",
   "sissy squat"
  ]
 },
 "Quadriceps: kniestrekking": {
  "soort": "isolatie",
  "spieren": {
   "Quadriceps": 1
  },
  "opties": [
   "leg extension (machine)",
   "single-leg leg extension",
   "reverse Nordic",
   "cable leg extension"
  ]
 },
 "Hamstrings: heup-hinge": {
  "soort": "zwaar",
  "spieren": {
   "Hamstrings": 1,
   "Billen": 0.5
  },
  "opties": [
   "Romanian deadlift (barbell)",
   "Romanian deadlift (dumbbell)",
   "stiff-leg deadlift",
   "conventional deadlift",
   "trap bar deadlift",
   "good morning",
   "single-leg RDL",
   "45° back extension (hamstringgericht)",
   "cable pull-through"
  ]
 },
 "Hamstrings: kniebuiging": {
  "soort": "isolatie",
  "spieren": {
   "Hamstrings": 1
  },
  "opties": [
   "seated leg curl",
   "lying leg curl",
   "single-leg leg curl (staand of liggend)",
   "Nordic hamstring curl",
   "glute-ham raise",
   "stability ball leg curl",
   "sliding leg curl"
  ]
 },
 "Billen: heupextensie": {
  "soort": "compound",
  "spieren": {
   "Billen": 1
  },
  "opties": [
   "hip thrust (barbell)",
   "hip thrust (machine)",
   "Smith hip thrust",
   "glute bridge",
   "single-leg hip thrust",
   "cable kickback",
   "glute kickback machine",
   "45° back extension (billengericht, rug rond)",
   "hip abduction (machine, voor de zijkant van de bil)"
  ]
 },
 "Kuiten: kuitheffing": {
  "soort": "isolatie",
  "spieren": {
   "Kuiten": 1
  },
  "opties": [
   "staande calf raise (machine)",
   "seated calf raise",
   "calf raise op de leg press",
   "Smith machine calf raise",
   "single-leg dumbbell calf raise",
   "donkey calf raise"
  ]
 },
 "Buik: rompflexie": {
  "soort": "isolatie",
  "spieren": {
   "Buik": 1
  },
  "opties": [
   "cable crunch (knielend)",
   "machine crunch",
   "crunch (vloer)",
   "decline crunch",
   "weighted crunch",
   "Swiss ball crunch",
   "sit-ups"
  ]
 },
 "Buik: heupflexie (beenheffen)": {
  "soort": "isolatie",
  "spieren": {
   "Buik": 1
  },
  "opties": [
   "hanging leg raise",
   "hanging knee raise",
   "captain's chair leg raise",
   "lying leg raise",
   "reverse crunch",
   "decline reverse crunch",
   "toes-to-bar"
  ]
 },
 "Buik: anti-extensie": {
  "soort": "isolatie",
  "spieren": {
   "Buik": 1
  },
  "opties": [
   "ab wheel rollout",
   "barbell rollout",
   "plank",
   "weighted plank",
   "body saw",
   "dead bug",
   "stability ball rollout"
  ]
 },
 "Buik: rotatie / anti-rotatie": {
  "soort": "isolatie",
  "spieren": {
   "Buik": 1
  },
  "opties": [
   "Pallof press",
   "cable woodchop (hoog-laag of laag-hoog)",
   "landmine rotation",
   "side plank",
   "Russian twist (met gewicht)",
   "suitcase carry"
  ]
 }
}
if (typeof module !== 'undefined') module.exports = KERNEN
