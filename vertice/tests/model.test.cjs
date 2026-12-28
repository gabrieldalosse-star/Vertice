const test = require("node:test");
const assert = require("node:assert/strict");
require("../public/web/model.js");
const { range, chain, validateCycle, totals, demo } = globalThis.Model;
const seed = demo("2026-01-01");

test("a semana começa na segunda inclusive e atravessa o ano corretamente", () => {
  assert.deepEqual(range("2026-01-01", "semana"), { start: "2025-12-29", end: "2026-01-04" });
  assert.deepEqual(range("2024-02-13", "mês"), { start: "2024-02-01", end: "2024-02-29" });
  assert.deepEqual(range("2026-01-01", "dia"), { start: "2026-01-01", end: "2026-01-01" });
  assert.throws(() => range("2026-02-29", "dia"));
});

test("cada sessão de demonstração pertence aos três ciclos do mesmo atleta", () => {
  for (const s of seed.sessions) {
    const active = chain(seed.cycles, s.athleteId, s.date);
    for (const level of ["macro", "meso", "micro"]) assert.equal(active[level].id, s[level + "Id"]);
  }
  for (const c of seed.cycles) assert.equal(validateCycle(c, seed.cycles, seed.sessions), true);
});

test("recusa ciclos sobrepostos, limites fora do pai e vínculos com outro atleta", () => {
  const micro = seed.cycles.find(c => c.level === "micro");
  assert.throws(() => validateCycle({ ...micro, id: "overlap" }, seed.cycles), /intervalo/);
  assert.throws(() => validateCycle({ ...micro, end: "2099-01-01" }, seed.cycles), /inteiramente/);
  assert.throws(() => validateCycle({ ...micro, athleteId: "other" }, seed.cycles), /inteiramente/);
  assert.throws(() => validateCycle({ ...micro, end: micro.start }, seed.cycles, seed.sessions), /sessões/);
});

test("separa unidades e soma carga interna apenas para as sessões realizadas", () => {
  const items = [
    { kind: "força", sets: 3, reps: 8, kg: 42.5, group: "Quadríceps" },
    { kind: "salto", sets: 2, reps: 4 },
    { kind: "corrida", sets: 4, reps: 20 },
    { kind: "tempo", sets: 2, reps: 30 }
  ];
  assert.deepEqual(totals([
    { done: true, minutes: 50, rpe: 6, items },
    { done: false, minutes: 45, rpe: 7, items: [] }
  ]), { kg: 1020, sets: 3, jumps: 8, meters: 80, seconds: 60, au: 300, groups: { "Quadríceps": 3 } });
});

test("o snapshot da prescrição preserva o volume após edição do catálogo", () => {
  const data = demo("2026-02-01");
  const before = totals(data.sessions);
  data.exercises[0].group = "Outro grupo";
  data.exercises[0].kind = "tempo";
  assert.deepEqual(totals(data.sessions), before);
});

test("histórico conta exercícios diferentes, sem duplicar por série", () => {
  const session = {items:[{},{},{},{}],done:true,actual:[{itemIndex:0},{itemIndex:0},{itemIndex:3}]};
  assert.equal(Model.exerciseCount(session),"2 de 4 exercícios");
  assert.equal(Model.exerciseCount({...session,done:false}),"4 exercícios");
  assert.equal(Model.exerciseCount({items:[{}],done:true}),"1 exercício");
  assert.equal(Model.exerciseCount({...session,actual:session.items.map((_,itemIndex)=>({itemIndex}))}),"4 exercícios");
});
