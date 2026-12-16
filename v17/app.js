// Schermen. Alles wordt met tekstknopen opgebouwd, dus invoer wordt nooit als HTML gelezen.
const SLEUTEL = 'fitness-app'
const DAGNAMEN = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']
const vandaag = () => window.VANDAAG || datumStr(new Date())
const $ = id => document.getElementById(id)

function el(tag, attrs = {}, ...kinderen) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e[k] = v
    else if (k === 'value' || k === 'checked') e[k] = v
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...kinderen.flat().filter(k => k || k === 0))
  return e
}
const knop = (tekst, onclick, attrs = {}) => el('button', { type: 'button', onclick, ...attrs }, tekst)
const uid = () => Math.random().toString(36).slice(2, 9)

// ---------- opslag ----------
const leeg = () => ({ versie: 1, schema: null, opzet: null, trainingsdagen: [], plan: {}, logs: [], concept: {} })
let staat, kapot = false, fout = ''

function laad() {
  let ruw = null
  try { ruw = localStorage.getItem(SLEUTEL) } catch { fout = 'Opslag is geblokkeerd: je gegevens worden niet bewaard.' }
  if (ruw === null) return leeg()
  try {
    const s = JSON.parse(ruw)
    if (geldig(s)) return s
  } catch {}
  kapot = true // nooit overschrijven wat we niet kunnen lezen
  return leeg()
}

function bewaar() {
  if (kapot) return
  try { localStorage.setItem(SLEUTEL, JSON.stringify(staat)); fout = '' }
  catch { fout = 'Opslaan mislukt. Maak een back-up via Meer en maak ruimte vrij.' }
}

// ---------- schema opbouwen ----------
// Billen staat niet meer in de lijsten; de gegevens blijven in KERNEN voor eerder opgeslagen workouts.
const ALLE = Object.keys(KERNEN).filter(k => k !== 'Billen: heupextensie')
// 'Buik' is een vrije plek: bij het kiezen wordt het de soort van de gekozen oefening.
const isBuik = k => k.startsWith('Buik')
const BUIK = ALLE.filter(isBuik)
const MAX_BUIK = 2
const BORST = ['Borst: horizontale druk (zwaar)', 'Borst: schuine druk', 'Borst: fly']
const RUG = ['Rug: horizontale trek (roeien)', 'Rug: verticale trek']
const PUSH = [...BORST, 'Schouders: zijwaartse heffing', 'Schouders: voorkant', 'Triceps: extensie', 'Triceps: extensie']
const PULL = [...RUG, 'Rug: lat-isolatie', 'Schouders: achterkant', 'Biceps: curl', 'Biceps: curl']
const UPPER = [...BORST, ...RUG, 'Schouders: zijwaartse heffing', 'Triceps: extensie', 'Biceps: curl']
const BENEN = [...ALLE.filter(k => /^(Quadriceps|Hamstrings|Kuiten)/.test(k)), 'Buik', 'Buik']
const SPLITS = {
  ul: { naam: 'Upper/Lower', uitleg: 'De ene dag je bovenlichaam, de andere dag je onderlichaam.', weekdagen: [0, 1, 3, 4], dagen: [['Upper', UPPER], ['Lower', BENEN]] },
  ppl: { naam: 'Push/Pull/Legs', uitleg: 'Duwen, trekken en benen elk op een eigen dag.', weekdagen: [0, 2, 4], dagen: [['Push', PUSH], ['Pull', PULL], ['Legs', BENEN]] },
  eigen: { naam: 'Eigen schema', uitleg: 'Je stelt zelf je dagen en oefeningen samen.', weekdagen: [0, 2, 4], dagen: [['Dag 1', []]] },
}
const item = (kern, oefening = '') => ({ kern, oefening })
const nieuweOpzet = split => ({ split, stap: 'oefeningen', dag: 0, akkoord: false, dagen: SPLITS[split].dagen.map(([naam, k]) => ({ id: uid(), naam, items: k.map(x => item(x)) })) })

// Keuzes uit de eerste versie van de app eenmalig overnemen.
function neemOudeKeuzesOver() {
  try {
    const split = { 'Upper/Lower': 'ul', 'Push/Pull/Legs': 'ppl' }[localStorage.getItem('fitness-app-keuze')]
    if (!split || staat.schema || staat.opzet) return
    staat.opzet = nieuweOpzet(split)
    if (split !== 'ul') return
    staat.opzet.dagen.forEach((dag, i) => {
      for (const it of dag.items) {
        const k = localStorage.getItem('fitness-app-oefening:' + it.kern)
        if (KERNEN[it.kern]?.opties.includes(k)) it.oefening = k
      }
      const v = JSON.parse(localStorage.getItem('fitness-app-volgorde:' + ['upper', 'lower'][i]) || 'null')
      if (!v) return
      const plek = it => { const p = v.volgorde.indexOf(it.kern); return p < 0 ? 99 : p }
      dag.items = dag.items.filter(it => !v.weg.includes(it.kern)).sort((a, b) => plek(a) - plek(b))
    })
  } catch {}
}

function ruimOudeSleutelsOp() {
  try {
    const oud = Object.keys(localStorage).filter(k => k.startsWith(SLEUTEL + '-'))
    if (!oud.length) return
    bewaar()
    if (!fout) oud.forEach(k => localStorage.removeItem(k))
  } catch {}
}

// ---------- navigatie ----------
let tab = 'vandaag', training = null, maand = null, gekozenDatum = null, grafiek = ''
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return
  if (training && !training.klaar) navigator.wakeLock?.request('screen').then(l => { slot = l }).catch(() => {})
  // Alleen opnieuw tekenen op een nieuwe dag, anders verdwijnt half ingetypte invoer.
  else if (getekendOp !== vandaag()) teken()
})
const ga = t => { tab = t; training = null; teken(); scrollTo(0, 0) }

let getekendOp
function teken(focus) {
  getekendOp = vandaag()
  const s = $('scherm')
  const actief = document.activeElement?.dataset?.f || focus
  const inOpzet = !staat.schema || staat.opzet
  if (!training || training.klaar) { slot?.release().catch(() => {}); slot = null }
  $('menu').hidden = kapot || inOpzet || !!training
  $('menu').replaceChildren(...[['vandaag', 'Vandaag'], ['kalender', 'Kalender'], ['voortgang', 'Voortgang'], ['meer', 'Meer']]
    .map(([id, naam]) => knop(naam, () => ga(id), { 'aria-current': tab === id ? 'page' : false })))
  const inhoud = kapot ? kapotScherm()
    : inOpzet ? opzetScherm()
    : training ? trainingScherm()
    : { vandaag: thuisScherm, kalender: kalenderScherm, voortgang: voortgangScherm, meer: meerScherm }[tab]()
  s.replaceChildren(...[fout && el('p', { class: 'melding', role: 'alert' }, fout), ...inhoud].flat().filter(Boolean))
  if (actief) s.querySelector(`[data-f="${CSS.escape(actief)}"]`)?.focus()
}
const wijzig = focus => { bewaar(); teken(focus) }

function kapotScherm() {
  return [el('h1', {}, 'Je gegevens kunnen niet gelezen worden'),
    el('p', {}, 'Er is niets overschreven. Download eerst een kopie, daarna kun je opnieuw beginnen.'),
    knop('Kopie downloaden', () => download(localStorage.getItem(SLEUTEL)), { class: 'breed hoofd' }),
    knop('Alles wissen', wisAlles, { class: 'breed gevaar' })]
}

// ---------- eerste keer: schema, oefeningen, dagen ----------
function opzetScherm() {
  const o = staat.opzet
  if (!o) return [el('h1', {}, 'Welkom! Hoe wil je trainen?'),
    el('p', {}, 'Nieuw met fitness? Kies wat bij je past.'),
    ...Object.entries(SPLITS).filter(([id]) => id !== 'eigen').map(([id, s]) => knop([el('strong', {}, s.naam), s.uitleg], () => { staat.opzet = nieuweOpzet(id); wijzig(); scrollTo(0, 0) }, { class: 'keuze' })),
    el('p', { class: 'zacht' }, 'Aangeraden: kies wat het beste past bij je huidige schema. Je oefeningen, trainingsdagen en meer kun je tijdens het programma altijd veranderen.')]
  return o.stap === 'oefeningen' ? oefeningenStap(o) : dagenStap(o)
}

function oefeningenStap(o) {
  const dag = o.dagen[o.dag]
  const eigen = o.split === 'eigen'
  const naarDag = i => { o.dag = i; wijzig(); scrollTo(0, 0) }
  // Toevoegen kan tot het standaardaantal van die kernoefening; buik altijd tot het maximum.
  const basis = eigen ? [...ALLE.filter(k => !isBuik(k)), 'Buik', 'Buik'] : SPLITS[o.split].dagen[o.dag][1]
  const aantalVan = (lijst, k) => lijst.filter(x => (k === 'Buik' ? isBuik(x) : x === k)).length
  const weg = [...new Set(basis)].filter(k => aantalVan(dag.items.map(i => i.kern), k) < (k === 'Buik' ? MAX_BUIK : aantalVan(basis, k)))
  const lijst = el('div')
  dag.items.forEach((it, i) => lijst.append(sleepRij(dag, it, i, lijst)))

  function verder() {
    const teveel = o.dagen.findIndex(d => d.items.filter(x => isBuik(x.kern)).length > MAX_BUIK)
    if (teveel >= 0) { o.dag = teveel; fout = `${o.dagen[teveel].naam}: maximaal ${MAX_BUIK} buikoefeningen. Haal er een paar weg met ✕.`; teken(); scrollTo(0, 0); return }
    const i = o.dagen.findIndex(d => !d.items.length || d.items.some(x => !x.oefening))
    if (i < 0 && o.aanpassen) return pasAan(o)
    if (i < 0) { o.stap = 'dagen'; if (!staat.trainingsdagen.length) staat.trainingsdagen = [...SPLITS[o.split].weekdagen]; fout = ''; wijzig(); scrollTo(0, 0); return }
    o.dag = i
    fout = `${o.dagen[i].naam}: kies bij elk onderdeel een oefening (of haal het weg met ✕).`
    teken(); scrollTo(0, 0)
  }

  return [el('h1', {}, o.aanpassen ? 'Oefeningen aanpassen' : 'Stap 1: je oefeningen'),
    el('p', { class: 'zacht' }, 'Houd je oefeningen het liefst 8 weken gelijk, zodat je vooruitgang kunt meten. Sleep aan ≡ voor de volgorde.'),
    eigen && el('label', {}, 'Naam van deze dag', el('input', { value: dag.naam, maxlength: 20, 'data-f': 'dagnaam', onchange: e => { dag.naam = e.target.value.trim() || `Dag ${o.dag + 1}`; wijzig() } })),
    el('h2', {}, `${dag.naam} (${o.dag + 1} van ${o.dagen.length})`),
    !dag.items.length && el('p', { class: 'melding' }, 'Deze dag is nog leeg. Voeg hieronder een onderdeel toe.'),
    dag.items.length > 8 && el('p', { class: 'melding' }, `${dag.items.length} oefeningen is veel om mee te beginnen: ongeveer ${minuten(dag.items, 3)} minuten bij 3 sets. Met 5 tot 8 is het beter vol te houden. Haal bijvoorbeeld een paar buikoefeningen weg.`),
    lijst,
    weg.length > 0 && el('label', {}, 'Onderdeel toevoegen', el('select', { 'data-f': 'toevoegen', onchange: e => { dag.items.push(item(e.target.value)); wijzig() } },
      el('option', { value: '' }, 'Kies…'), weg.map(k => el('option', {}, k)))),
    eigen && o.dagen.length < 7 && knop('+ Nog een trainingsdag', () => { o.dagen.push({ id: uid(), naam: `Dag ${o.dagen.length + 1}`, items: [] }); naarDag(o.dagen.length - 1) }, { class: 'breed' }),
    eigen && o.dagen.length > 1 && knop('Deze dag verwijderen', () => { if (confirm(`${dag.naam} verwijderen?`)) { o.dagen.splice(o.dag, 1); naarDag(0) } }, { class: 'breed gevaar' }),
    o.dag > 0 && knop(`Terug naar ${o.dagen[o.dag - 1].naam}`, () => naarDag(o.dag - 1), { class: 'breed' }),
    o.dag < o.dagen.length - 1
      ? knop(`Verder naar ${o.dagen[o.dag + 1].naam}`, () => naarDag(o.dag + 1), { class: 'breed hoofd' })
      : knop(o.aanpassen ? 'Wijzigingen opslaan' : 'Verder naar trainingsdagen', verder, { class: 'breed hoofd' }),
    knop(staat.schema ? 'Annuleren' : 'Ander soort schema', () => { staat.opzet = null; fout = ''; wijzig(); scrollTo(0, 0) }, { class: 'breed' })]
}

function pasAan(o) {
  // Niet-opgeslagen invoer hoort bij de oude oefeningen van een dag en kan dus niet mee.
  const anders = id => JSON.stringify(dagVan(id)?.items) !== JSON.stringify(o.dagen.find(d => d.id === id)?.items)
  const kwijt = Object.keys(staat.concept).filter(k => {
    const [datum, id] = k.split('|')
    return anders(id) && !staat.logs.some(l => l.datum === datum && l.dagId === id)
  })
  const ingevuld = kwijt.some(k => Object.entries(staat.concept[k]).some(([veld, v]) => veld.endsWith('-reps') && v))
  if (ingevuld && !confirm('Je hebt een niet-opgeslagen workout van een dag die je aanpast. Wat je daar invulde wordt gewist. Doorgaan?')) return
  kwijt.forEach(k => delete staat.concept[k])
  staat.schema.dagen = o.dagen
  staat.opzet = null; fout = ''; wijzig(); scrollTo(0, 0)
}

function sleepRij(dag, it, i, lijst) {
  const verplaats = naar => {
    if (naar < 0 || naar >= dag.items.length) return
    dag.items.splice(naar, 0, ...dag.items.splice(dag.items.indexOf(it), 1))
    wijzig('greep-' + naar)
  }
  const greep = knop('≡', null, {
    class: 'greep', 'data-f': 'greep-' + i, 'aria-label': `Verplaats ${it.kern} (slepen of pijltjestoetsen)`,
    onkeydown: e => {
      const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]
      if (d) { e.preventDefault(); verplaats(dag.items.indexOf(it) + d) }
    },
  })
  // Een oefening die al bij deze kernoefening gekozen is, niet nog eens aanbieden.
  const opties = k => KERNEN[k].opties.filter(o => o === it.oefening || !dag.items.some(x => x !== it && x.kern === k && x.oefening === o))
    .map(o => el('option', { value: isBuik(it.kern) ? `${k}|${o}` : o, selected: k === it.kern && o === it.oefening }, o))
  const kies = e => {
    if (isBuik(it.kern)) [it.kern, it.oefening = ''] = e.target.value ? e.target.value.split('|') : ['Buik']
    else it.oefening = e.target.value
    wijzig()
  }
  const rij = el('div', { class: 'rij' }, greep,
    el('label', {}, isBuik(it.kern) ? 'Buik' : it.kern, el('select', { 'data-f': 'kies-' + i, onchange: kies },
      el('option', { value: '' }, 'Kies je oefening'),
      isBuik(it.kern) ? BUIK.map(k => el('optgroup', { label: k.replace('Buik: ', '') }, opties(k))) : opties(it.kern))),
    knop('✕', () => { dag.items.splice(dag.items.indexOf(it), 1); wijzig('toevoegen') }, { 'aria-label': 'Verwijder ' + it.kern }))
  rij.item = it
  // De buren verschuiven, niet de gesleepte rij: anders verliest de greep de aanwijzer.
  const midden = r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 }
  greep.onpointerdown = e => greep.setPointerCapture(e.pointerId)
  greep.onpointermove = e => {
    if (!greep.hasPointerCapture(e.pointerId)) return
    let v
    while ((v = rij.previousElementSibling) && e.clientY < midden(v)) rij.after(v)
    while ((v = rij.nextElementSibling) && e.clientY > midden(v)) rij.before(v)
    // shortcut: scrolt alleen zolang je beweegt; een timer toevoegen als dat stroef voelt.
    if (e.clientY < 60) scrollBy(0, -12)
    if (e.clientY > innerHeight - 60) scrollBy(0, 12)
  }
  greep.onlostpointercapture = () => {
    if (!rij.isConnected) return
    dag.items = [...lijst.children].map(r => r.item)
    wijzig()
  }
  return rij
}

function weekdagKnoppen() {
  return el('div', { class: 'weekdagen' }, DAGNAMEN.map((n, i) => knop(n, () => {
    const t = staat.trainingsdagen
    staat.trainingsdagen = t.includes(i) ? t.filter(x => x !== i) : [...t, i].sort()
    wijzig()
  }, { 'aria-pressed': String(staat.trainingsdagen.includes(i)), 'data-f': 'wd' + i })))
}

function dagenStap(o) {
  const n = staat.trainingsdagen.length
  return [el('h1', {}, 'Stap 2: je kalender'),
    el('p', {}, 'Op welke dagen wil je trainen? Je workouts schuiven vanzelf door: mis je een dag, dan doe je die de volgende keer.'),
    weekdagKnoppen(),
    el('p', { class: 'zacht' }, `${n} ${n === 1 ? 'dag' : 'dagen'} per week. Als beginner is 2 tot 4 dagen ruim genoeg.`),
    o.split === 'ppl' && n < 6 && el('p', { class: 'zacht' }, 'Tip: met Push/Pull/Legs train je elke spiergroep pas bij 6 dagen twee keer per week. Heb je minder tijd, dan past Upper/Lower beter.'),
    el('div', { class: 'kaart' }, el('h3', {}, 'Voor je begint'),
      el('p', { class: 'zacht' }, 'Deze app geeft geen medisch advies. Pijn betekent stoppen. Heb je een blessure of gezondheidsklachten, overleg dan eerst met je huisarts of fysiotherapeut. Ben je jonger dan 18, train dan onder begeleiding.'),
      el('label', {}, el('input', { type: 'checkbox', checked: o.akkoord, 'data-f': 'akkoord', onchange: e => { o.akkoord = e.target.checked; wijzig() } }), 'Ik heb dit gelezen')),
    knop('Start mijn cyclus van 8 weken', () => {
      if (!staat.trainingsdagen.length || !o.akkoord) { fout = 'Kies minstens één trainingsdag en vink "Ik heb dit gelezen" aan.'; teken(); scrollTo(0, 0); return }
      staat.schema = { split: o.split, start: vandaag(), cyclus: (staat.schema?.cyclus || 0) + 1, dagen: o.dagen }
      staat.opzet = null; staat.plan = {}; staat.concept = {}; fout = ''
      navigator.storage?.persist?.()
      tab = 'vandaag'; wijzig(); scrollTo(0, 0)
    }, { class: 'breed hoofd' }),
    knop('Terug naar oefeningen', () => { o.stap = 'oefeningen'; wijzig(); scrollTo(0, 0) }, { class: 'breed' })]
}

// ---------- vandaag ----------
const week = datum => cyclusWeek(staat.schema.start, datum)
const cyclusKlaar = () => week(vandaag()) > CYCLUS_WEKEN
const dagVan = id => staat.schema.dagen.find(d => d.id === id)
const mooi = datum => new Date(datum + 'T12:00').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })
const regelVoor = it => regel(KERNEN[it.kern]?.soort || 'isolatie', it.oefening, staat.stappen?.[`${it.kern}|${it.oefening}`])

function weekKaart(nu) {
  const { deze, reeks } = weekStand(staat.logs, nu)
  const doel = staat.trainingsdagen.length
  return el('div', { class: 'kaart' }, el('h3', {}, `Deze week: ${deze} van ${doel}`),
    el('div', { class: 'stippen', 'aria-hidden': 'true' }, '●'.repeat(Math.min(deze, doel)) + '○'.repeat(Math.max(0, doel - deze))),
    el('p', { class: 'zacht' }, reeks > 1 ? `${reeks} weken op rij getraind. Mooi bezig!` : 'Regelmaat is belangrijker dan een perfecte training.'))
}

async function maakBackup() {
  if (!await download(JSON.stringify({ ...staat, backupBij: staat.logs.length }))) return
  staat.backupBij = staat.logs.length
  wijzig()
}

const minuten = (items, sets) => duur(items.map(i => KERNEN[i.kern]?.soort || 'isolatie'), sets)

function thuisScherm() {
  const gedaanInCyclus = cyclusKlaar() && staat.logs.filter(l => l.datum >= staat.schema.start).length
  if (cyclusKlaar()) return [el('h1', {}, `Cyclus ${staat.schema.cyclus} is klaar!`),
    el('p', {}, `${gedaanInCyclus} ${gedaanInCyclus === 1 ? 'workout' : 'workouts'} in deze cyclus. Van je eerste naar je laatste keer:`),
    el('table', {}, cyclusVerslag(staat.logs, staat.schema.start).map(v => el('tr', {}, el('td', {}, v.oefening),
      el('td', {}, `${nl(v.van.kg)} kg × ${toonReps(v.van)} → ${nl(v.naar.kg)} kg × ${toonReps(v.naar)}`)))),
    el('p', {}, 'Wat wil je in de volgende cyclus?'),
    knop('Zelfde oefeningen houden', () => { staat.schema.start = vandaag(); staat.schema.cyclus++; staat.concept = {}; wijzig() }, { class: 'breed hoofd' }),
    knop('Nieuwe oefeningen kiezen', () => { staat.opzet = { split: staat.schema.split, stap: 'oefeningen', dag: 0, akkoord: true, dagen: structuredClone(staat.schema.dagen) }; wijzig() }, { class: 'breed' }),
    knop('Ander soort schema', () => { staat.schema = null; staat.plan = {}; staat.concept = {}; wijzig() }, { class: 'breed' })]

  const nu = vandaag(), w = week(nu)
  const plan = planning(staat, nu, plusDagen(nu, 28))
  const volgende = Object.keys(plan)[0]
  const dag = volgende ? dagVan(plan[volgende]) : staat.schema.dagen[volgendeIndex(staat.schema.dagen, staat.logs)]
  const gedaan = staat.logs.filter(l => l.datum === nu)
  return [el('h1', {}, 'Vandaag'),
    el('p', { class: 'zacht' }, `${mooi(nu)} · cyclus ${staat.schema.cyclus}, week ${w} van ${CYCLUS_WEKEN}`),
    isDeload(w) && el('p', { class: 'melding' }, 'Deload-week: doe het rustig aan. Minder sets, zelfde gewicht, houd 3–4 herhalingen over.'),
    gedaan.map(l => el('p', { class: 'kaart' }, `✓ ${l.naam} is vandaag gedaan.`)),
    weekKaart(nu),
    !staat.logs.length && el('div', { class: 'kaart' }, el('h3', {}, 'Je eerste training'),
      el('ol', {}, ['Doe 5 minuten rustig cardio om warm te worden.', 'Begin bij elke oefening heel licht, ook als het te makkelijk voelt.', 'Verhoog per set tot je nog 2 à 3 herhalingen over hebt. Dat is je startgewicht.', 'Vul alles in; vanaf de tweede keer zegt de app wat je moet doen.'].map(t => el('li', {}, t)))),
    staat.logs.length - (staat.backupBij || 0) >= 8 && el('div', { class: 'melding' }, 'Je hebt al een tijdje geen back-up gemaakt.', knop('Back-up downloaden', maakBackup, { class: 'breed' })),
    el('div', { class: 'kaart' },
      el('h2', {}, `${volgende === nu ? 'Nu' : 'Volgende'}: ${dag.naam}`),
      el('p', { class: 'zacht' }, volgende ? (volgende === nu ? 'Staat voor vandaag gepland.' : `Gepland op ${mooi(volgende)}.`) : 'Niet ingepland.', ` Ongeveer ${minuten(dag.items, setsVoor(w))} minuten.`),
      knop(volgende === nu ? 'Start workout' : 'Toch vandaag trainen', () => start(nu, dag.id), { class: 'breed hoofd' }),
      el('table', {}, dag.items.map(it => {
        const a = advies(geschiedenis(staat.logs, it.kern, it.oefening), regelVoor(it))
        return el('tr', {}, el('td', {}, it.oefening, el('div', { class: a.soort === 'omhoog' && !isDeload(w) ? 'advies' : 'zacht' }, a.soort === 'start' || isDeload(w) ? it.kern : volgende === nu ? a.tekst.replace('Volgende keer', 'Vandaag') : a.tekst)), el('td', {}, `${setsVoor(w)} sets`))
      }))),
    staat.schema.dagen.length > 1 && el('label', {}, 'Liever een andere workout vandaag?', el('select', { onchange: e => start(nu, e.target.value) },
      el('option', { value: '' }, 'Kies…'), staat.schema.dagen.map(d => el('option', { value: d.id }, d.naam))))]
}

// ---------- workout invullen ----------
let slot
const open = new Set() // welke uitlegvakken openstaan
function start(datum, dagId) {
  open.clear()
  try { geluid ||= new AudioContext(); geluid.resume() } catch {}
  navigator.wakeLock?.request('screen').then(l => { slot = l }).catch(() => {})
  const log = staat.logs.find(l => l.datum === datum && l.dagId === dagId)
  training = { datum, dagId, log }
  teken(); scrollTo(0, 0)
}

const metStang = naam => /barbell|bankdrukken|back squat|front squat|conventional deadlift|stiff-leg deadlift|pendlay|floor press/i.test(naam) && !/dumbbell|smith|machine/i.test(naam)
function schijfTekst(kg) {
  const stang = staat.stang || 20
  const s = schijven(kg, stang)
  return s && el('p', { class: 'zacht' }, `Stang ${nl(stang)} kg, per kant: ${s.perKant.map(nl).join(' + ') || 'niets'}${s.rest ? ` (${nl(s.rest)} kg lukt niet precies)` : ''}`)
}

function trainingScherm() {
  if (training.klaar) return klaarScherm(training.klaar)
  const { datum, dagId, log } = training
  const w = week(datum)
  // Een al opgeslagen workout behoudt zijn eigen oefeningen, ook na een nieuwe cyclus.
  const dag = dagVan(dagId)
  const sleutel = `${datum}|${dagId}`
  const concept = staat.concept[sleutel] || {}
  // w0, w1, …: oefening die alleen vandaag is gewisseld.
  const items = [...(log ? log.oef : dag.items), ...(concept.bij || [])].map((it, i) => ({ ...it, oefening: concept['w' + i] || it.oefening }))
  const rijNummers = [] // per oefening welke setrijen er nog zijn
  const naam = log ? log.naam : dag.naam
  const deload = log ? !!log.deload : isDeload(w)
  const invoer = {}
  const live = !log && datum === vandaag() // oude workouts invullen: geen rusttimer
  const zet = (k, v) => { (staat.concept[sleutel] ||= {})[k] = v; bewaar() }

  const veld = (id, waarde, attrs) => (invoer[id] = el('input', {
    type: 'text', inputmode: 'decimal', autocomplete: 'off', value: concept[id] ?? waarde, 'data-f': id, ...attrs,
    oninput: e => zet(id, e.target.value),
  }))

  // Volgorde en weggelaten oefeningen gelden alleen voor deze workout; velden houden hun oorspronkelijke nummer i.
  const volgorde = [...new Set([...(concept.volgorde || []), ...items.keys()])].filter(i => items[i])
  const weg = concept.weg || []
  const zichtbaar = volgorde.filter(i => !weg.includes(i))
  const verplaats = (plek, d, focus) => {
    const v = [...volgorde], a = v.indexOf(zichtbaar[plek]), b = v.indexOf(zichtbaar[plek + d])
    ;[v[a], v[b]] = [v[b], v[a]]
    ;(staat.concept[sleutel] ||= {}).volgorde = v
    wijzig(focus)
  }
  const zetWeg = lijst => { (staat.concept[sleutel] ||= {}).weg = lijst; wijzig() }

  const wissel = (i, oefening) => {
    const c = (staat.concept[sleutel] ||= {})
    // Bij een nieuwe workout horen de ingevulde sets bij de oude oefening; bij een oude log verbeter je alleen de naam.
    if (!log) {
      if (rijNummers[i].some(j => invoer[`${i}-${j}-reps`].value) && !confirm('De ingevulde sets van deze oefening wissen?')) return teken()
      for (const k of Object.keys(c)) if (k.startsWith(`${i}-`)) delete c[k]
    }
    c['w' + i] = oefening
    wijzig(`wissel${i}`)
  }

  const kaarten = zichtbaar.map((i, plek) => {
    const it = items[i]
    const r = regelVoor(it)
    const eerder = geschiedenis(staat.logs, it.kern, it.oefening, datum)
    const a = advies(eerder, r)
    const vorige = eerder.at(-1)
    const zwaar = eerder.filter(x => !x.deload).at(-1)
    const basis = deload && zwaar ? topKg(zwaar.sets, r.assist) : a.kg
    const extra = concept['extra' + i] || 0
    const oud = log?.oef[i] // bestaat niet bij een net toegevoegde oefening
    const totaalRijen = (oud ? Math.max(1, oud.sets.length) : setsVoor(w)) + extra
    const wegSets = concept['ws' + i] || []
    rijNummers[i] = [...Array(totaalRijen).keys()].filter(j => !wegSets.includes(j))
    const aantal = rijNummers[i].length
    const verwijderSet = j => {
      if (invoer[`${i}-${j}-reps`].value && !confirm('Deze ingevulde set verwijderen?')) return
      ;(staat.concept[sleutel] ||= {})['ws' + i] = [...wegSets, j]
      wijzig(`set${i}`)
    }
    const rijen = []
    for (const [nr, j] of rijNummers[i].entries()) {
      const s = oud?.sets[j], v = vorige?.sets[j]
      rijen.push(el('span', {}, nr + 1),
        veld(`${i}-${j}-kg`, s ? nl(s.kg) : basis != null ? nl(basis) : '', { 'aria-label': `${it.oefening} set ${nr + 1} kg`, placeholder: v ? nl(v.kg) : 'kg' }),
        veld(`${i}-${j}-reps`, s ? toonReps(s) : '', { inputmode: 'text', autocapitalize: 'off', onchange: e => { if (live && leesReps(e.target.value).reps > 0 && staat.autoRust !== false) rust(r.rust) }, 'aria-label': `${it.oefening} set ${nr + 1} ${r.tijd ? 'seconden' : 'herhalingen'}`, placeholder: v ? toonReps(v) : r.tijd ? 'sec' : 'reps' }),
        knop('✕', () => verwijderSet(j), { 'aria-label': `${it.oefening} set ${nr + 1} verwijderen` }))
    }
    return el('div', { class: 'kaart' },
      // Andere oefening binnen dezelfde kernoefening; wat al in de workout staat valt af.
      el('h3', {}, el('select', { 'data-f': `wissel${i}`, 'aria-label': `Andere oefening voor ${it.kern}`, onchange: e => wissel(i, e.target.value) },
        [...new Set([it.oefening, ...(KERNEN[it.kern]?.opties || [])])]
          .filter(o => o === it.oefening || !items.some(x => x.kern === it.kern && x.oefening === o))
          .map(o => el('option', { selected: o === it.oefening }, o)))),
      el('div', { class: 'titel' }, el('span', { class: 'zacht' }, it.kern),
        knop('↑', () => verplaats(plek, -1, `op${i}`), { disabled: plek === 0, 'data-f': `op${i}`, 'aria-label': `${it.oefening} omhoog` }),
        knop('↓', () => verplaats(plek, 1, `neer${i}`), { disabled: plek === zichtbaar.length - 1, 'data-f': `neer${i}`, 'aria-label': `${it.oefening} omlaag` }),
        knop('✕', () => zetWeg([...weg, i]), { 'aria-label': `${it.oefening} vandaag overslaan` })),
      el('p', { class: 'zacht' }, `${aantal} × ${r.reps.join('–')} ${r.tijd ? 'sec' : ''}`),
      el('p', { class: a.soort === 'omhoog' ? 'advies' : 'zacht' }, deload ? 'Deload: neem je laatste gewicht en stop ruim op tijd.' : live ? a.tekst.replace('Volgende keer', 'Vandaag') : a.tekst),
      a.waarschuwing && el('p', { class: 'melding' }, a.waarschuwing),
      r.soort === 'zwaar' && !deload && opwarmen(basis).length > 0 && el('p', { class: 'zacht' }, 'Eerst opwarmen: ' + opwarmen(basis).map(x => `${nl(x.kg)} kg × ${toonReps(x)}`).join(', ')),
      metStang(it.oefening) && schijfTekst(basis),
      /dumbbell|hammer curl/i.test(it.oefening) && el('p', { class: 'zacht' }, 'Vul het gewicht van één dumbbell in.'),
      el('div', { class: 'sets' }, el('span', { class: 'zacht' }, 'Set'), el('span', { class: 'zacht' }, r.assist ? 'Hulp (kg)' : 'Kg'), el('span', { class: 'zacht' }, r.tijd ? 'Sec' : 'Reps'), el('span'), rijen),
      knop('+ Set toevoegen', () => { (staat.concept[sleutel] ||= {})['extra' + i] = extra + 1; wijzig(`set${i}`) }, { class: 'breed', 'data-f': `set${i}` }),
      live && knop(`Start rust (${nl(r.rust / 60)} min)`, () => rust(r.rust), { class: 'breed' }),
      el('details', { open: open.has(i), ontoggle: e => open[e.target.open ? 'add' : 'delete'](i) }, el('summary', {}, 'Uitleg en opties'),
        el('ul', {}, (UITLEG[it.kern] || []).map(t => el('li', {}, t))),
        el('a', { href: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(it.oefening + ' techniek'), target: '_blank', rel: 'noopener noreferrer' }, 'Zoek een voorbeeldvideo op YouTube'),
        el('label', {}, 'Gewichtsstap in jouw sportschool (kg)', el('select', { 'data-f': `stap${i}`, onchange: e => { (staat.stappen ||= {})[`${it.kern}|${it.oefening}`] = Number(e.target.value); wijzig() } },
          [...new Set([1, 1.25, 2, 2.5, 5, r.stap])].sort((x, y) => x - y).map(x => el('option', { value: String(x), selected: x === r.stap }, nl(x)))))))
  })

  const vorigeNotitie = staat.logs.filter(l => l.dagId === dagId && l.datum < datum).sort((a, b) => a.datum.localeCompare(b.datum)).at(-1)?.notitie

  function opslaan() {
    let slecht = null
    const oef = zichtbaar.map(i => {
      const it = items[i]
      const gepland = log?.oef[i] ? it.gepland : setsVoor(w)
      const sets = []
      for (const [nr, j] of rijNummers[i].entries()) {
        const kg = getal(invoer[`${i}-${j}-kg`].value), { reps, falen } = leesReps(invoer[`${i}-${j}-reps`].value)
        if (reps === null) continue
        if (!(Number.isInteger(reps) && reps > 0 && reps <= 1000) || Number.isNaN(kg) || kg > 1000) slecht = `${it.oefening}, set ${nr + 1}`
        sets.push({ kg: kg ?? 0, reps, rir: null, ...(falen && { falen }) })
      }
      return { kern: it.kern, oefening: it.oefening, gepland, sets }
    })
    if (slecht) { fout = `Controleer ${slecht}: gebruik alleen getallen (herhalingen heel en boven 0, eventueel met F of falen ervoor).` }
    else if (!oef.some(o => o.sets.length)) { fout = 'Vul eerst bij minstens één set het aantal herhalingen in.' }
    else {
      const nieuw = { datum, dagId, naam, deload, oef, notitie: (staat.concept[sleutel]?.notitie ?? log?.notitie ?? '').trim() }
      staat.logs = [...staat.logs.filter(l => !(l.datum === datum && l.dagId === dagId)), nieuw]
      delete staat.concept[sleutel]
      delete staat.plan[datum]
      fout = ''
      training = { datum, klaar: nieuw }
      wijzig(); scrollTo(0, 0)
      return
    }
    teken(); scrollTo(0, 0)
  }

  const terug = () => { training = null; fout = ''; teken(); scrollTo(0, 0) }

  return [el('div', { class: 'balk' }, knop('←', terug, { 'aria-label': 'Terug' }), knop('✓', opslaan, { class: 'hoofd', 'aria-label': 'Workout opslaan' })),
    el('h1', {}, naam),
    el('p', { class: 'zacht' }, `${mooi(datum)}. Vul per set het gewicht en de herhalingen in. Lege sets tellen niet mee.`),
    vorigeNotitie && el('p', { class: 'kaart' }, `Vorige keer noteerde je: ${vorigeNotitie}`),
    kaarten,
    weg.length > 0 && el('div', { class: 'kaart' }, el('h3', {}, 'Overgeslagen'),
      volgorde.filter(i => weg.includes(i)).map(i => knop(`Terugzetten: ${items[i].oefening}`, () => zetWeg(weg.filter(x => x !== i)), { class: 'breed' }))),
    el('label', {}, 'Oefening toevoegen', el('select', { 'data-f': 'extraoefening', onchange: e => {
      const [kern, oefening] = e.target.value.split('|')
      const c = (staat.concept[sleutel] ||= {})
      c.bij = [...(c.bij || []), { kern, oefening }]
      wijzig()
    } }, el('option', { value: '' }, 'Kies…'), ALLE.map(k => el('optgroup', { label: k },
      KERNEN[k].opties.filter(o => !items.some(x => x.kern === k && x.oefening === o)).map(o => el('option', { value: `${k}|${o}` }, o)))))),
    el('label', {}, 'Notitie (bijvoorbeeld: slecht geslapen, andere sportschool)', el('textarea', { rows: 2, maxlength: 300, value: concept.notitie ?? log?.notitie ?? '', 'data-f': 'notitie', oninput: e => zet('notitie', e.target.value) })),
    knop('Workout opslaan', opslaan, { class: 'breed hoofd' }),
    log && knop('Deze workout verwijderen', () => {
      if (!confirm(`${naam} van ${mooi(datum)} verwijderen? Dit kan niet ongedaan worden.`)) return
      staat.logs = staat.logs.filter(l => l !== log); delete staat.concept[sleutel]; training = null; wijzig(); scrollTo(0, 0)
    }, { class: 'breed gevaar' }),
    knop('Terug (ingevulde waarden blijven staan)', terug, { class: 'breed' })]
}

function klaarScherm(log) {
  return [el('h1', {}, 'Goed gedaan! 💪'),
    el('p', { class: 'kaart' }, `${totaal(log).sets} sets en ${Math.round(totaal(log).kg).toLocaleString('nl-NL')} kg verplaatst.`),
    el('p', {}, log.deload ? 'Rustige week afgerond.' : 'Dit doe je de volgende keer:'),
    !log.deload && log.oef.filter(o => o.sets.length).map(o => {
      const a = advies(geschiedenis(staat.logs, o.kern, o.oefening), regelVoor(o))
      return el('div', { class: 'kaart' }, el('h3', {}, o.oefening), isRecord(geschiedenis(staat.logs, o.kern, o.oefening, log.datum), o.sets) && el('p', { class: 'advies' }, '🏆 Nieuw record!'), el('p', { class: a.soort === 'omhoog' ? 'advies' : 'zacht' }, a.tekst), a.waarschuwing && el('p', { class: 'melding' }, a.waarschuwing))
    }),
    knop('Klaar', () => ga(tab), { class: 'breed hoofd' })]
}

let eindtijd = 0, tikker, geluid
// Geluid mag pas na een tik van de gebruiker; daarom maken we de context hier aan.
function piep() {
  try {
    geluid ||= new AudioContext()
    const toon = geluid.createOscillator(), sterkte = geluid.createGain()
    toon.frequency.value = 880
    sterkte.gain.value = 0.15
    toon.connect(sterkte).connect(geluid.destination)
    toon.start(); toon.stop(geluid.currentTime + 0.4)
  } catch {}
}
function rust(sec) {
  eindtijd = Date.now() + sec * 1000
  try { geluid ||= new AudioContext() } catch {}
  clearInterval(tikker)
  geluid?.resume()
  const tik = () => {
    const over = Math.max(0, Math.round((eindtijd - Date.now()) / 1000))
    $('tijd').textContent = over ? `Rust ${Math.floor(over / 60)}:${String(over % 60).padStart(2, '0')}` : 'Rust klaar, volgende set!'
    if (!over) { clearInterval(tikker); navigator.vibrate?.(300); piep() }
  }
  $('timer').hidden = false
  tik()
  tikker = setInterval(tik, 500)
}

// ---------- kalender ----------
function kalenderScherm() {
  const nu = vandaag()
  maand ||= nu.slice(0, 7)
  gekozenDatum ||= nu
  const eerste = maand + '-01'
  const vanaf = maandag(eerste)
  const plan = planning(staat, nu, plusDagen(vanaf, 42))
  const schuif = n => { const [j, m] = maand.split('-').map(Number); maand = datumStr(new Date(j, m - 1 + n, 1)).slice(0, 7); gekozenDatum = maand + '-01'; teken() }
  const cellen = []
  for (let d = vanaf, i = 0; i < 42; i++, d = plusDagen(d, 1)) {
    const datum = d
    const log = staat.logs.find(l => l.datum === datum)
    const naam = log ? '✓ ' + log.naam : plan[datum] ? dagVan(plan[datum]).naam : ''
    cellen.push(datum.slice(0, 7) !== maand ? el('span') : knop([String(Number(datum.slice(8))), el('small', {}, naam)],
      () => { gekozenDatum = datum; teken() }, { class: datum === nu ? 'vandaag' : '', 'data-f': datum, 'aria-pressed': String(datum === gekozenDatum), 'aria-label': `${mooi(datum)} ${naam}` }))
  }
  const d = gekozenDatum
  const logs = staat.logs.filter(l => l.datum === d)
  const gekozen = staat.plan[d] ?? 'auto'
  return [el('div', { class: 'kop' }, knop('‹', () => schuif(-1), { 'aria-label': 'Vorige maand' }),
      el('h1', {}, new Date(eerste + 'T12:00').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })),
      knop('›', () => schuif(1), { 'aria-label': 'Volgende maand' })),
    el('div', { class: 'kal' }, DAGNAMEN.map(n => el('span', { class: 'zacht' }, n)), cellen),
    el('div', { class: 'kaart' }, el('h3', {}, mooi(d)),
      logs.map(l => knop(`✓ ${l.naam}: bekijken of aanpassen`, () => start(d, l.dagId), { class: 'breed' })),
      d >= nu && !logs.length && el('label', {}, 'Gepland', el('select', { 'data-f': 'plan', onchange: e => { if (e.target.value === 'auto') delete staat.plan[d]; else staat.plan[d] = e.target.value; wijzig() } },
        [['auto', 'Volgens vaste dagen'], ['', 'Rustdag'], ...staat.schema.dagen.map(x => [x.id, x.naam])].map(([v, t]) => el('option', { value: v, selected: v === gekozen }, t)))),
      (d < nu || (d === nu && !cyclusKlaar())) && el('label', {}, 'Workout invullen', el('select', { onchange: e => start(d, e.target.value) },
        el('option', { value: '' }, 'Kies…'), staat.schema.dagen.map(x => el('option', { value: x.id }, x.naam))))),
    el('h2', {}, 'Vaste trainingsdagen'), weekdagKnoppen()]
}

// ---------- voortgang ----------
function grafiekSvg(punten) {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = (t, a, tekst) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (tekst) e.textContent = tekst; return e }
  const min = Math.min(...punten), max = Math.max(...punten), bereik = max - min || 1
  const xy = punten.map((p, i) => [punten.length > 1 ? (i / (punten.length - 1)) * 300 : 150, 100 - ((p - min) / bereik) * 80])
  const s = svg('svg', { viewBox: '-10 0 320 125', role: 'img', 'aria-label': `Verloop van ${nl(punten[0])} naar ${nl(punten.at(-1))}` })
  s.append(svg('polyline', { points: xy.join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }),
    ...xy.map(([cx, cy]) => svg('circle', { cx, cy, r: 4, fill: 'currentColor' })),
    svg('text', { x: 0, y: 12 }, `hoogste: ${nl(max)}`), svg('text', { x: 0, y: 120 }, `laagste: ${nl(min)}`))
  return s
}

const MATEN = { gewicht: 'Gewicht (kg)', taille: 'Taille (cm)', borst: 'Borst (cm)', arm: 'Bovenarm (cm)', been: 'Bovenbeen (cm)' }
let maat = 'gewicht'
function lichaam() {
  const velden = Object.entries(MATEN).map(([k, naam]) => [k, el('input', { type: 'text', inputmode: 'decimal', 'data-f': 'maat-' + k })])
  const opslaan = () => {
    const m = { datum: vandaag() }
    for (const [k, veld] of velden) {
      const n = getal(veld.value)
      if (Number.isNaN(n) || n > 500) { fout = `Controleer ${MATEN[k]}.`; teken(); scrollTo(0, 0); return }
      if (n !== null) m[k] = n
    }
    if (Object.keys(m).length === 1) return
    const oud = (staat.metingen ||= []).find(x => x.datum === m.datum)
    if (oud) Object.assign(oud, m); else staat.metingen.push(m)
    staat.metingen.sort((a, b) => a.datum.localeCompare(b.datum))
    fout = ''; wijzig()
  }
  const reeks = (staat.metingen || []).filter(m => m[maat] !== undefined)
  return [el('h2', {}, 'Mijn lichaam'),
    el('p', { class: 'zacht' }, 'Niet verplicht. Meet hooguit eens per week, op hetzelfde moment van de dag.'),
    el('details', { class: 'kaart' }, el('summary', {}, 'Meting toevoegen'),
      velden.map(([k, veld]) => el('label', {}, MATEN[k], veld)),
      knop('Meting opslaan', opslaan, { class: 'breed hoofd' })),
    staat.metingen?.length > 0 && el('label', {}, 'Toon', el('select', { 'data-f': 'maat', onchange: e => { maat = e.target.value; teken() } },
      Object.entries(MATEN).map(([k, n]) => el('option', { value: k, selected: k === maat }, n)))),
    reeks.length > 0 && grafiekSvg(reeks.map(m => m[maat])),
    reeks.length > 0 && el('table', {}, [...reeks].reverse().slice(0, 6).map(m => el('tr', {}, el('td', {}, m.datum.split('-').reverse().join('-')), el('td', {}, nl(m[maat])),
      el('td', {}, knop('✕', () => { delete m[maat]; if (Object.keys(m).length === 1) staat.metingen.splice(staat.metingen.indexOf(m), 1); wijzig() }, { 'aria-label': `Meting van ${m.datum} verwijderen` }))))) ]
}

function voortgangScherm() {
  // Sets per spiergroep in een week van het huidige schema; hulpspieren tellen half.
  const w = Math.min(week(vandaag()), CYCLUS_WEKEN)
  const { dagen } = staat.schema
  const keer = staat.trainingsdagen.length / dagen.length
  const volume = {}
  for (const d of dagen) for (const it of d.items)
    for (const [spier, deel] of Object.entries(KERNEN[it.kern]?.spieren || {})) volume[spier] = (volume[spier] || 0) + deel * setsVoor(w) * keer

  const oefeningen = [...new Map(staat.logs.flatMap(l => l.oef.filter(o => o.sets.length).map(o => [`${o.kern}|${o.oefening}`, o]))).entries()]
  // Wat er deze week (vanaf maandag) al gelogd is, op dezelfde manier geteld.
  const gedaan = {}
  for (const l of staat.logs.filter(l => maandag(l.datum) === maandag(vandaag())))
    for (const o of l.oef)
      for (const [spier, deel] of Object.entries(KERNEN[o.kern]?.spieren || {})) gedaan[spier] = (gedaan[spier] || 0) + deel * o.sets.length
  const half = n => nl(Math.round((n || 0) * 2) / 2)
  const inhoud = [el('h1', {}, 'Voortgang'), el('p', {}, `${staat.logs.length} workouts opgeslagen.`)]
  // Per hoofdspier (de eerste bij de kernoefening), in de volgorde van de oefeningenlijst.
  const spierVan = kern => Object.keys(KERNEN[kern]?.spieren || {})[0] || 'Overig'
  const perSpier = [...new Set([...ALLE.map(spierVan), 'Overig'])]
    .map(spier => [spier, oefeningen.filter(([, o]) => spierVan(o.kern) === spier).sort((a, b) => ALLE.indexOf(a[1].kern) - ALLE.indexOf(b[1].kern))])
    .filter(([, lijst]) => lijst.length)
  if (!oefeningen.length) inhoud.push(el('p', { class: 'kaart' }, 'Sla je eerste workout op; daarna zie je hier je gewichten stijgen.'))
  else {
    if (!oefeningen.some(([k]) => k === grafiek)) grafiek = perSpier[0][1][0][0]
    const [kern, oefening] = grafiek.split('|')
    const sessies = geschiedenis(staat.logs, kern, oefening)
    const r = regelVoor({ kern, oefening })
    const kg = sessies.some(s => s.sets.some(x => x.kg > 0))
    const waarde = s => Math.max(...s.sets.map(x => (kg ? x.kg : x.reps)))
    inhoud.push(el('label', {}, 'Oefening', el('select', { 'data-f': 'grafiek', onchange: e => { grafiek = e.target.value; teken() } },
        perSpier.map(([spier, lijst]) => el('optgroup', { label: spier },
          lijst.map(([k, o]) => el('option', { value: k, selected: k === grafiek }, o.oefening)))))),
      el('p', { class: 'zacht' }, kg ? (r.assist ? 'Hulpgewicht in kg (lager is beter)' : 'Zwaarste gewicht per workout in kg') : 'Meeste herhalingen of seconden per workout'),
      grafiekSvg(sessies.map(waarde)),
      el('table', {}, [...sessies].reverse().slice(0, 10).map(s => el('tr', {}, el('td', {}, s.datum.split('-').reverse().join('-')),
        el('td', {}, s.sets.map(x => `${nl(x.kg)} kg × ${toonReps(x)}`).join(', '))))))
  }
  const recent = [...staat.logs].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 8)
  if (recent.length) inhoud.push(el('h2', {}, 'Laatste workouts'),
    recent.map(l => knop(`${l.datum.split('-').reverse().join('-')} · ${l.naam} · ${totaal(l).sets} sets`, () => start(l.datum, l.dagId), { class: 'breed' })))
  inhoud.push(...lichaam(),
    el('h2', {}, 'Sets per spiergroep per week'),
    el('p', { class: 'zacht' }, `Week ${w}, bij ${staat.trainingsdagen.length} trainingsdagen. Richtlijn: begin rond 6–12 en bouw rustig op; boven 20 is zelden nodig. Hulpspieren tellen voor de helft.`),
    el('table', {}, el('tr', {}, ['Spiergroep', 'Gedaan deze week', 'Doel'].map(t => el('th', {}, t))),
      Object.keys({ ...volume, ...gedaan }).sort((a, b) => (volume[b] || 0) - (volume[a] || 0)).map(spier => el('tr', {}, el('td', {}, spier), el('td', {}, half(gedaan[spier])), el('td', {}, half(volume[spier]))))))
  return inhoud
}

// ---------- meer ----------
// Op een telefoon opent het deelmenu ("Bewaar in Bestanden"); elders wordt het een gewone download.
async function download(tekst) {
  const bestand = new File([tekst], `fitness-backup-${vandaag()}.json`, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [bestand] })) {
    try { await navigator.share({ files: [bestand] }); return true }
    catch (e) { if (e.name === 'AbortError') return false }
  }
  const a = el('a', { href: URL.createObjectURL(bestand), download: bestand.name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  return true
}

function wisAlles() {
  if (!confirm('Alles wissen, ook al je gelogde workouts? Dit kan niet ongedaan worden.')) return
  try { Object.keys(localStorage).filter(k => k.startsWith(SLEUTEL)).forEach(k => localStorage.removeItem(k)) } catch {}
  staat = leeg(); kapot = false; fout = ''; tab = 'vandaag'; training = null
  teken()
}

async function importeer(bestand) {
  try {
    const s = JSON.parse(await bestand.text())
    if (!geldig(s)) throw new Error()
    if (!confirm(`Back-up met ${s.logs.length} workouts terugzetten? Je huidige gegevens worden vervangen.`)) return
    staat = s; fout = ''; wijzig()
  } catch { fout = 'Dit bestand is geen back-up van deze app.'; teken() }
}

function meerScherm() {
  const klapuit = (titel, tekst) => el('details', { class: 'kaart' }, el('summary', {}, titel), el('p', {}, tekst))
  return [el('h1', {}, 'Meer'),
    el('h2', {}, 'Mijn schema'),
    el('p', { class: 'zacht' }, `${SPLITS[staat.schema.split]?.naam}. Aanpassen kan altijd; je cyclus loopt dan gewoon door.`),
    staat.schema.dagen.map(d => el('details', { class: 'kaart' }, el('summary', {}, d.naam), el('table', {}, d.items.map(i => el('tr', {}, el('td', {}, i.oefening), el('td', { class: 'zacht' }, i.kern)))))),
    knop('Oefeningen aanpassen', () => { staat.opzet = { split: staat.schema.split, stap: 'oefeningen', dag: 0, akkoord: true, aanpassen: true, dagen: structuredClone(staat.schema.dagen) }; wijzig(); scrollTo(0, 0) }, { class: 'breed' }),
    knop('Cyclus stoppen en nieuw schema kiezen', () => {
      if (!confirm('Cyclus stoppen? Je gelogde workouts blijven bewaard. Dit is bedoeld voor bijvoorbeeld een blessure of een andere sportschool.')) return
      staat.schema = null; staat.plan = {}; staat.concept = {}; wijzig(); scrollTo(0, 0)
    }, { class: 'breed' }),
    el('h2', {}, 'Instellingen'),
    el('label', {}, el('input', { type: 'checkbox', checked: staat.autoRust !== false, 'data-f': 'autorust', onchange: e => { staat.autoRust = e.target.checked; wijzig() } }), 'Rusttimer start vanzelf na een set'),
    el('label', {}, 'Gewicht van de stang (kg)', el('select', { 'data-f': 'stang', onchange: e => { staat.stang = Number(e.target.value); wijzig() } },
      [20, 15, 10].map(x => el('option', { value: String(x), selected: x === (staat.stang || 20) }, String(x))))),
    el('h2', {}, 'Uitleg'),
    klapuit('Hoe weet de app wanneer ik zwaarder moet?', 'Eerst meer herhalingen, dan meer gewicht. Haal je bij alle sets de bovengrens (bijvoorbeeld 12), dan gaat het gewicht de volgende keer omhoog: 2,5 kg bij grote oefeningen, 1 kg bij kleine. Heeft jouw sportschool andere stappen, neem dan de dichtstbijzijnde.'),
    klapuit('Waarom 8 weken dezelfde oefeningen?', 'Zo leer je de techniek en zie je eerlijk of je sterker wordt. Week 1–3 doe je 2 sets, week 4–7 3 sets, week 8 is een rustige week (deload).'),
    klapuit('Veiligheid', 'Begin licht en leer eerst de beweging. Vraag bij twijfel begeleiding in de sportschool. Pijn betekent stoppen. Deze app geeft geen medisch advies.'),
    klapuit('Begrippen', 'Set: een reeks herhalingen achter elkaar. Herhaling (rep): één keer de beweging. Compound: oefening met meerdere gewrichten, zoals squat. Isolatie: één gewricht, zoals curl. Deload: rustige week om te herstellen. Cyclus: 8 weken met dezelfde oefeningen.'),
    klapuit('Wat moet ik eten en hoe slaap ik?', 'Voor spiergroei helpen genoeg eiwit (richtlijn ongeveer 1,6 g per kg lichaamsgewicht per dag), genoeg eten en 7 tot 9 uur slaap. Heb je een medische aandoening, vraag dan een arts of diëtist.'),
    el('h2', {}, 'Mijn gegevens'),
    el('p', { class: 'zacht' }, 'Alles staat alleen in deze browser. Wis je de browsergegevens, dan ben je alles kwijt. Op een iPhone kan Safari gegevens ook zelf wissen als je een website een tijd niet opent: zet de app daarom op je beginscherm en maak af en toe een back-up.'),
    knop('Back-up downloaden', maakBackup, { class: 'breed' }),
    el('label', {}, 'Back-up terugzetten', el('input', { type: 'file', accept: '.json,application/json', onchange: e => e.target.files[0] && importeer(e.target.files[0]) })),
    knop('Alles wissen', wisAlles, { class: 'breed gevaar' })]
}

// ---------- start ----------
if (location.protocol.startsWith('http')) {
  document.head.append(el('link', { rel: 'manifest', href: 'manifest.webmanifest' }))
  navigator.serviceWorker?.register('sw.js').catch(() => {})
}
staat = laad()
if (!kapot) { neemOudeKeuzesOver(); ruimOudeSleutelsOp() }
$('stop').onclick = () => { clearInterval(tikker); $('timer').hidden = true }
teken()
