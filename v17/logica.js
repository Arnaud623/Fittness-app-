// Pure rekenregels: datums, cyclus, voortgang. Getest met `node test.js`.
const CYCLUS_WEKEN = 8

const SOORTEN = {
  zwaar: { reps: [6, 8], rir: '2–3', stap: 2.5, rust: 180 },
  compound: { reps: [8, 12], rir: '1–2', stap: 2.5, rust: 120 },
  isolatie: { reps: [10, 15], rir: '0–1', stap: 1, rust: 90 },
}

function regel(soort, oefening, stap) {
  const r = { ...SOORTEN[soort], soort, tijd: /plank|suitcase carry/i.test(oefening), assist: /^assisted/i.test(oefening), eigen: /^(dips|pull-ups|chin-ups|neutral-grip pull|inverted row|hanging|toes-to|lying leg raise|reverse crunch|crunch \(|sit-ups|dead bug|plank|side plank|nordic|sliding|stability|glute bridge|reverse nordic|captain|body saw|ab wheel)/i.test(oefening) }
  if (r.tijd) r.reps = [30, 60]
  if (stap) r.stap = stap
  return r
}

// Lokale datums als 'JJJJ-MM-DD'; rekenen via UTC zodat zomertijd niets verschuift.
const twee = n => String(n).padStart(2, '0')
const datumStr = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`
const naarUTC = s => { const [j, m, d] = s.split('-').map(Number); return Date.UTC(j, m - 1, d) }
const plusDagen = (s, n) => new Date(naarUTC(s) + n * 864e5).toISOString().slice(0, 10)
const weekdag = s => (new Date(naarUTC(s)).getUTCDay() + 6) % 7 // 0 = maandag
const maandag = s => plusDagen(s, -weekdag(s))
const cyclusWeek = (start, datum) => Math.floor((naarUTC(datum) - naarUTC(start)) / 864e5 / 7) + 1

// Week 1–3: 2 sets, week 4–7: 3 sets, week 8: deload.
const isDeload = week => week === CYCLUS_WEKEN
const setsVoor = week => (week <= 3 || isDeload(week) ? 2 : 3)

const rond = n => Math.round(n * 100) / 100
const nl = n => String(rond(n)).replace('.', ',')

// Leeg = null, ongeldig = NaN. Accepteert een komma.
function getal(tekst) {
  const t = String(tekst ?? '').trim().replace(',', '.')
  if (!t) return null
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN
}

// Herhalingen, met f of falen ervoor als de set tot falen ging: "F8", "falen 8".
function leesReps(tekst) {
  const t = String(tekst ?? '').trim(), m = /^(?:falen|f)\s*(.+)$/i.exec(t)
  return { reps: getal(m ? m[1] : t), falen: !!m }
}
const toonReps = s => (s.falen ? 'falen ' : '') + s.reps

function geschiedenis(logs, kern, oefening, voor) {
  return logs
    .filter(l => !voor || l.datum < voor)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .flatMap(l => l.oef.filter(o => o.kern === kern && o.oefening === oefening && o.sets.length)
      .map(o => ({ datum: l.datum, deload: l.deload, gepland: o.gepland, sets: o.sets })))
}

const topKg = (sets, assist) => (assist ? Math.min : Math.max)(...sets.map(s => s.kg))

// Dubbele progressie: eerst herhalingen tot de bovengrens, dan pas gewicht erbij.
function advies(sessies, r) {
  const gewoon = sessies.filter(s => !s.deload)
  const eenheid = r.tijd ? 'seconden' : 'herhalingen'
  const laatste = gewoon.at(-1)
  if (!laatste && r.eigen) return { kg: 0, soort: 'start', tekst: `Met je eigen lichaamsgewicht: vul bij kg 0 in (of het extra gewicht). Doel: ${r.reps[0]}–${r.reps[1]} ${eenheid}. Lukt dat nog niet, kies dan bovenaan een andere oefening.` }
  if (!laatste && r.assist) return { kg: null, soort: 'start', tekst: `Vul bij kg de hulp van het apparaat in. Kies de hulp waarmee je ${r.reps[0]}–${r.reps[1]} herhalingen haalt.` }
  if (!laatste) return { kg: null, soort: 'start', tekst: `Eerste keer: kies een gewicht waarmee je ${r.reps[0]}–${r.reps[1]} ${eenheid} haalt en er nog ${r.rir} over hebt.` }

  const w = topKg(laatste.sets, r.assist)
  const werk = laatste.sets.filter(s => s.kg === w)
  const eerder = werk.map(toonReps).join(', ')
  let uit
  // Alleen de geplande sets tellen: een zelf toegevoegde, vermoeide set houdt de verhoging niet tegen.
  if (werk.length >= laatste.gepland && werk.slice(0, laatste.gepland).every(s => s.reps >= r.reps[1])) {
    if (r.assist) uit = { kg: rond(Math.max(0, w - r.stap)), soort: 'omhoog', tekst: `Volgende keer ${nl(r.stap)} kg minder hulp → ${nl(Math.max(0, w - r.stap))} kg.` }
    else if (w === 0) uit = { kg: 0, soort: 'omhoog', tekst: `Bovengrens gehaald. Voeg gewicht toe of doe meer ${eenheid}.` }
    else uit = { kg: rond(w + r.stap), soort: 'omhoog', tekst: `Volgende keer +${nl(r.stap)} kg → ${nl(w + r.stap)} kg.` }
  } else if (w > 0 && !r.assist && werk.every(s => s.reps < r.reps[0])) {
    uit = { kg: rond(Math.max(0, w - r.stap)), soort: 'omlaag', tekst: `Te zwaar: ga terug naar ${nl(Math.max(0, w - r.stap))} kg.` }
  } else {
    uit = { kg: w, soort: 'gelijk', tekst: `Zelfde gewicht (${nl(w)} kg). Vorige keer: ${eerder}. Probeer er 1 meer.` }
  }

  const drie = gewoon.slice(-3)
  const gem = s => s.sets.reduce((t, x) => t + x.reps, 0) / s.sets.length
  if (drie.length === 3 && drie.every(s => topKg(s.sets, r.assist) === w) && gem(drie[1]) < gem(drie[0]) && gem(drie[2]) < gem(drie[1]))
    uit.waarschuwing = 'Twee keer op rij minder gehaald. Let op slaap en eten; blijft het zo, doe dan een week rustiger.'
  return uit
}

// Opwarmsets voor een zware oefening, afgerond op 2,5 kg.
function opwarmen(kg) {
  if (!(kg >= 20)) return []
  return [[0.5, 8], [0.7, 5], [0.85, 2]].map(([deel, reps]) => ({ kg: Math.round((kg * deel) / 2.5) * 2.5, reps })).filter(s => s.kg < kg)
}

// Geschat maximum voor één herhaling (Epley); alleen om sets onderling te vergelijken.
const e1rm = s => (s.kg > 0 ? s.kg * (1 + s.reps / 30) : 0)

// Een record telt pas als er iets eerder was om te verslaan.
function isRecord(eerder, sets) {
  const score = x => (sets.some(s => s.kg > 0) ? e1rm(x) : x.reps)
  const oud = eerder.flatMap(s => s.sets)
  return oud.length > 0 && Math.max(...sets.map(score)) > Math.max(...oud.map(score))
}

// Workouts deze week, en hoeveel weken op rij er minstens één was (de lopende week breekt de reeks niet).
function weekStand(logs, vandaag) {
  const weken = new Set(logs.map(l => maandag(l.datum)))
  const nu = maandag(vandaag)
  let w = weken.has(nu) ? nu : plusDagen(nu, -7), reeks = 0
  while (weken.has(w)) { reeks++; w = plusDagen(w, -7) }
  return { deze: logs.filter(l => maandag(l.datum) === nu).length, reeks }
}

// Welke schijven per kant op de stang; `rest` is wat niet te maken is.
function schijven(kg, stang) {
  if (!(kg >= stang)) return null
  let over = (kg - stang) / 2
  const perKant = []
  for (const s of [25, 20, 15, 10, 5, 2.5, 1.25]) while (over >= s - 1e-9) { perKant.push(s); over -= s }
  return { perKant, rest: rond(over * 2) }
}

const totaal = log => log.oef.reduce((t, o) => { for (const s of o.sets) { t.sets++; t.kg += s.kg * s.reps } return t }, { sets: 0, kg: 0 })

// Geschatte trainingsduur in minuten: opwarmen plus per set ongeveer 40 seconden en de rust.
const duur = (soorten, sets) => Math.round((8 + soorten.reduce((t, s) => t + (sets * (40 + SOORTEN[s].rust)) / 60, 0)) / 5) * 5

// Per oefening de eerste en laatste workout sinds `vanaf` (zonder deload); alleen als er twee of meer zijn.
function cyclusVerslag(logs, vanaf) {
  const eigen = logs.filter(l => l.datum >= vanaf)
  const paren = new Map(eigen.flatMap(l => l.oef.map(o => [`${o.kern}|${o.oefening}`, o])))
  return [...paren.values()].flatMap(({ kern, oefening }) => {
    const s = geschiedenis(eigen, kern, oefening).filter(x => !x.deload)
    if (s.length < 2) return []
    const best = x => x.sets.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a))
    return [{ oefening, van: best(s[0]), naar: best(s.at(-1)) }]
  })
}

// De workout na de laatst gelogde; zo schuift een gemiste dag vanzelf door.
function volgendeIndex(dagen, logs) {
  const laatste = [...logs].sort((a, b) => a.datum.localeCompare(b.datum)).reverse().find(l => dagen.some(d => d.id === l.dagId))
  return laatste ? (dagen.findIndex(d => d.id === laatste.dagId) + 1) % dagen.length : 0
}

// Vanaf vandaag: handmatige keuze per datum gaat voor, anders de vaste weekdagen.
function planning(staat, vandaag, tot) {
  const uit = {}
  const { dagen } = staat.schema
  let i = volgendeIndex(dagen, staat.logs)
  for (let d = vandaag; d <= tot; d = plusDagen(d, 1)) {
    if (staat.logs.some(l => l.datum === d)) continue
    const eigen = staat.plan[d]
    let k = -1
    if (eigen !== undefined) k = dagen.findIndex(x => x.id === eigen)
    else if (staat.trainingsdagen.includes(weekdag(d))) k = i
    if (k < 0) continue
    uit[d] = dagen[k].id
    i = (k + 1) % dagen.length
  }
  return uit
}

// Controle van opgeslagen of geïmporteerde gegevens.
function geldig(s) {
  const obj = v => v && typeof v === 'object' && !Array.isArray(v)
  const tekst = v => typeof v === 'string'
  const datum = v => tekst(v) && /^\d{4}-\d{2}-\d{2}$/.test(v)
  const nr = v => typeof v === 'number' && Number.isFinite(v) && v >= 0
  const lijst = (v, ok) => Array.isArray(v) && v.every(x => obj(x) && ok(x))
  const metingen = s?.metingen ?? []
  const stappen = s?.stappen ?? {}
  const opzetOk = o => o == null || (obj(o) && ['ul', 'ppl', 'eigen'].includes(o.split) && nr(o.dag) && o.dag < o.dagen.length
    && lijst(o.dagen, d => tekst(d.naam) && lijst(d.items, i => tekst(i.kern) && tekst(i.oefening))))
  return !!(obj(s) && s.versie === 1 && opzetOk(s.opzet) && obj(stappen) && Object.values(stappen).every(nr) && [undefined, 10, 15, 20].includes(s.stang) && lijst(metingen, m => datum(m.datum) && Object.entries(m).every(([k, v]) => k === 'datum' || nr(v))) && obj(s.plan) && obj(s.concept)
    && Array.isArray(s.trainingsdagen) && s.trainingsdagen.every(nr)
    && (s.schema === null || (obj(s.schema) && datum(s.schema.start) && nr(s.schema.cyclus)
      && s.schema.dagen.length > 0
      && lijst(s.schema.dagen, d => tekst(d.id) && tekst(d.naam) && lijst(d.items, i => tekst(i.kern) && tekst(i.oefening)))))
    && lijst(s.logs, l => datum(l.datum) && tekst(l.dagId) && tekst(l.naam)
      && lijst(l.oef, o => tekst(o.kern) && tekst(o.oefening) && nr(o.gepland)
        && lijst(o.sets, x => nr(x.kg) && nr(x.reps) && (x.rir === null || nr(x.rir))))))
}

if (typeof module !== 'undefined') module.exports = { CYCLUS_WEKEN, regel, datumStr, plusDagen, weekdag, maandag, cyclusWeek, setsVoor, isDeload, getal, geschiedenis, advies, volgendeIndex, planning, geldig, opwarmen, e1rm, isRecord, weekStand, schijven, totaal, duur, cyclusVerslag, leesReps, toonReps }
