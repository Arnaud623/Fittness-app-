// Draai met: node test.js
const assert = require('assert')
const L = require('./logica.js')
const K = require('./data.js')

assert.equal(Object.keys(K).length, 22)
assert(Object.values(K).every(k => k.opties.length > 2))

assert.equal(L.maandag('2026-12-13'), '2026-12-07') // zondag
assert.equal(L.plusDagen('2026-03-28', 2), '2026-03-30') // zomertijd
assert.equal(L.datumStr(new Date(2026, 0, 1, 0, 30)), '2026-01-01')
assert.equal(L.cyclusWeek('2026-12-07', '2026-12-13'), 1)
assert.equal(L.cyclusWeek('2026-12-07', '2027-02-01'), 9)
assert.deepEqual([1, 3, 4, 7, 8].map(L.setsVoor), [2, 2, 3, 3, 2])

assert.equal(L.getal('62,5'), 62.5)
assert.equal(L.getal(''), null)
assert(Number.isNaN(L.getal('-3')) && Number.isNaN(L.getal('abc')))

const r = L.regel('compound', 'x')
const s = (kg, ...reps) => ({ gepland: reps.length, sets: reps.map(n => ({ kg, reps: n, rir: 1 })) })
assert.equal(L.advies([], r).kg, null)
assert.equal(L.advies([s(60, 12, 12)], r).kg, 62.5)
assert.equal(L.advies([s(60, 12, 11)], r).kg, 60)
assert.equal(L.advies([{ ...s(60, 12), gepland: 2 }], r).kg, 60) // niet alle sets gedaan
assert.equal(L.advies([s(60, 6, 5)], r).kg, 57.5)
assert.equal(L.advies([s(60, 12, 12), { ...s(40, 8, 8), deload: true }], r).kg, 62.5)
assert.equal(L.advies([s(20, 12, 12)], L.regel('compound', 'assisted pull-ups')).kg, 17.5)
assert.equal(L.advies([s(0, 12, 12)], r).kg, 0)
assert(L.advies([s(60, 11, 11), s(60, 10, 10), s(60, 9, 9)], r).waarschuwing)
assert.deepEqual(L.regel('isolatie', 'weighted plank').reps, [30, 60])

const staat = { plan: {}, trainingsdagen: [0, 3], logs: [], schema: { dagen: [{ id: 'a' }, { id: 'b' }] } }
assert.deepEqual(L.planning(staat, '2026-12-07', '2026-12-14'), { '2026-12-07': 'a', '2026-12-10': 'b', '2026-12-14': 'a' })
staat.logs = [{ datum: '2026-12-07', dagId: 'a' }]
staat.plan = { '2026-12-10': '' }
assert.deepEqual(L.planning(staat, '2026-12-07', '2026-12-14'), { '2026-12-14': 'b' })
assert(!L.geldig(null) && !L.geldig({ versie: 1 }))
assert.deepEqual(L.opwarmen(100).map(s => s.kg), [50, 70, 85])
assert.deepEqual(L.opwarmen(10), [])
assert.equal(L.advies([{ ...s(60, 12, 12, 8), gepland: 2 }], r).kg, 62.5) // extra set telt niet tegen
assert.equal(L.advies([s(60, 12, 12)], L.regel('compound', 'x', 5)).kg, 65)
assert(L.isRecord([s(60, 8)], s(62.5, 8).sets) && !L.isRecord([s(60, 8)], s(60, 8).sets) && !L.isRecord([], s(60, 8).sets))
const U = require('./uitleg.js')
assert(Object.keys(K).every(k => U[k]?.length === 3), 'uitleg ontbreekt')
assert.equal(Object.keys(U).length, 22)
const lg = d => ({ datum: d })
assert.deepEqual(L.weekStand([lg('2026-12-01'), lg('2026-12-08'), lg('2026-12-09')], '2026-12-10'), { deze: 2, reeks: 2 })
assert.deepEqual(L.weekStand([lg('2026-12-01')], '2026-12-10'), { deze: 0, reeks: 1 })
assert.deepEqual(L.weekStand([lg('2026-11-01')], '2026-12-10'), { deze: 0, reeks: 0 })
assert.deepEqual(L.schijven(62.5, 20), { perKant: [20, 1.25], rest: 0 })
assert.deepEqual(L.schijven(21, 20), { perKant: [], rest: 1 })
assert.equal(L.schijven(10, 20), null)
assert.deepEqual(L.totaal({ oef: [{ sets: [{ kg: 50, reps: 10 }, { kg: 50, reps: 8 }] }] }), { sets: 2, kg: 900 })
assert.equal(L.duur(['zwaar', 'isolatie'], 3), 25)
assert.equal(L.advies([], L.regel('zwaar', 'dips (borstgericht, voorover leunend)')).kg, 0)
assert(L.regel('compound', 'pull-ups').eigen && !L.regel('compound', 'assisted pull-ups (machine of band)').eigen && !L.regel('compound', 'barbell row').eigen)
const goed = { versie: 1, schema: null, opzet: null, trainingsdagen: [], plan: {}, logs: [], concept: {} }
assert(L.geldig(goed) && !L.geldig({ ...goed, stang: -1e12 }) && !L.geldig({ ...goed, opzet: { split: 'x' } }))
const cl = (datum, kg) => ({ datum, oef: [{ kern: 'k', oefening: 'o', gepland: 1, sets: [{ kg, reps: 8 }] }] })
assert.deepEqual(L.cyclusVerslag([cl('2026-12-01', 40), cl('2026-12-08', 50), cl('2026-12-15', 55)], '2026-12-07'), [{ oefening: 'o', van: { kg: 50, reps: 8 }, naar: { kg: 55, reps: 8 } }])
assert.deepEqual(L.cyclusVerslag([cl('2026-12-08', 50)], '2026-12-07'), [])
console.log('Alle tests geslaagd')

assert.deepEqual(['F8', 'f 8', 'Falen 8', '8', 'F', 'fa8'].map(t => L.leesReps(t)).map(x => [x.reps, x.falen]), [[8, true], [8, true], [8, true], [8, false], [NaN, false], [NaN, true]])
