/* Pure calendar, prescription and workload functions shared by the app and tests. */
(() => {
  "use strict";

  function iso(date) {
    return date.toISOString().slice(0, 10);
  }

  function parseDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new Error("Informe a data no formato AAAA-MM-DD.");
    }
    const parsed = new Date(value + "T00:00:00Z");
    if (!Number.isFinite(parsed.getTime()) || iso(parsed) !== value) {
      throw new Error("Informe uma data válida.");
    }
    return parsed;
  }

  function shift(date, days) {
    const parsed = parseDate(date);
    parsed.setUTCDate(parsed.getUTCDate() + days);
    return iso(parsed);
  }

  function today() {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")].join("-");
  }

  function range(date, scale) {
    const parsed = parseDate(date);
    if (scale === "dia") return { start: date, end: date };
    if (scale === "semana") {
      const start = shift(date, -((parsed.getUTCDay() + 6) % 7));
      return { start, end: shift(start, 6) };
    }
    if (scale === "mês") {
      parsed.setUTCDate(1);
      const start = iso(parsed);
      parsed.setUTCMonth(parsed.getUTCMonth() + 1, 0);
      return { start, end: iso(parsed) };
    }
    throw new Error("Selecione dia, semana ou mês.");
  }

  function chain(cycles, athleteId, date) {
    parseDate(date);
    const active = cycles.filter(c =>
      c.athleteId === athleteId && c.start <= date && date <= c.end);
    const macro = active.find(c => c.level === "macro") || null;
    const meso = macro && active.find(c => c.level === "meso" && c.parentId === macro.id) || null;
    const micro = meso && active.find(c => c.level === "micro" && c.parentId === meso.id) || null;
    return { macro, meso, micro };
  }

  function validateCycle(cycle, cycles, sessions = []) {
    const { level, start, end, athleteId, parentId, id } = cycle;
    if (!athleteId || !cycle.name?.trim()) throw new Error("Informe o atleta e o nome do ciclo.");
    if (!["macro", "meso", "micro"].includes(level)) throw new Error("Nível de ciclo inválido.");
    parseDate(start);
    parseDate(end);
    if (start > end) throw new Error("A data final precisa ser igual ou posterior à inicial.");
    if (level === "macro") {
      if (parentId) throw new Error("O macrociclo ocupa o primeiro nível.");
    } else {
      const parent = cycles.find(c => c.id === parentId && c.athleteId === athleteId &&
        c.level === (level === "meso" ? "macro" : "meso"));
      if (!parent || parent.start > start || parent.end < end) {
        throw new Error("O ciclo precisa estar inteiramente dentro do ciclo superior do atleta.");
      }
    }
    const others = cycles.filter(c => c.athleteId === athleteId && c.id !== id);
    if (others.some(c => c.level === level && c.start <= end && c.end >= start)) {
      throw new Error("Já existe um ciclo desse nível no intervalo selecionado.");
    }
    if (id && others.some(c => c.parentId === id && (c.start < start || c.end > end))) {
      throw new Error("O intervalo deve incluir todos os ciclos vinculados.");
    }
    if (id && sessions.some(s => s.athleteId === athleteId && s[level + "Id"] === id &&
        (s.date < start || s.date > end))) {
      throw new Error("O intervalo deve incluir as sessões já vinculadas.");
    }
    return true;
  }

  function amount(value) {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function totals(sessions) {
    const result = { kg: 0, sets: 0, jumps: 0, meters: 0, seconds: 0, au: 0, groups: {} };
    const groups = new Map();
    for (const session of sessions) {
      const rpe = amount(session.rpe);
      if (session.done === true && rpe <= 10) result.au += amount(session.minutes) * rpe;
      for (const item of (session.done && session.actual) || session.items || []) {
        const sets = amount(item.sets);
        const repetitions = sets * amount(item.reps);
        switch (item.kind) {
          case "força": {
            result.sets += sets;
            result.kg += repetitions * amount(item.kg);
            const group = item.group || "Sem grupamento";
            groups.set(group, (groups.get(group) || 0) + sets);
            break;
          }
          case "salto": result.jumps += repetitions; break;
          case "corrida": result.meters += repetitions; break;
          case "tempo": result.seconds += repetitions; break;
        }
      }
    }
    result.groups = Object.fromEntries(groups);
    return result;
  }

  function demo(date = today()) {
    const athletes = [
      { id: "ath-lara", name: "Lara Nunes", sport: "Atletismo", team: "Adulto", target: 24 },
      { id: "ath-caio", name: "Caio Melo", sport: "Voleibol", team: "Sub-18 masculino", target: 28 },
      { id: "ath-ines", name: "Inês Prado", sport: "Voleibol", team: "Adulto feminino", target: 30 }
    ];
    const exercises = [
      ["squat", "Agachamento com barra", "Quadríceps", "força", "Registre a carga externa total, incluindo a barra."],
      ["row", "Remada baixa", "Costas", "força", "Ajuste o banco e mantenha o tronco estável."],
      ["rdl", "Levantamento romeno", "Posteriores da coxa", "força", "Conduza a barra junto ao corpo durante a flexão do quadril."],
      ["press", "Supino com halteres", "Peitoral", "força", "Informe a soma das cargas dos dois halteres."],
      ["jump", "Salto vertical com braços", "Membros inferiores", "salto", "Conte cada salto completo como uma repetição."],
      ["sprint", "Aceleração curta", "Corpo inteiro", "corrida", "Informe a distância percorrida por tiro, em metros."],
      ["plank", "Prancha frontal", "Tronco", "tempo", "Informe o tempo de sustentação de cada série, em segundos."]
    ].map(([id, name, group, kind, description]) => ({ id, name, group, kind, description, video: "" }));
    const byId = Object.fromEntries(exercises.map(e => [e.id, e]));
    function prescription(id, sets, reps, kg = 0) {
      const { name, group, kind } = byId[id];
      return { exerciseId: id, name, group, kind, sets, reps, kg };
    }
    const cycles = [];
    const sessions = [];
    const monday = range(date, "semana").start;
    const beginning = shift(monday, -35);
    const phases = ["Preparação geral", "Força e potência", "Preparação competitiva"];
    athletes.forEach((athlete, athleteIndex) => {
      const athleteId = athlete.id;
      const macroId = athleteId + "-season";
      cycles.push({ id: macroId, athleteId, level: "macro", parentId: null,
        name: "Preparação para o estadual", start: beginning, end: shift(beginning, 83) });
      phases.forEach((name, phase) => {
        const start = shift(beginning, 28 * phase);
        const mesoId = macroId + "-" + phase;
        cycles.push({ id: mesoId, athleteId, name, level: "meso", parentId: macroId, start, end: shift(start, 27) });
        for (let week = 0; week < 4; week++) {
          const weekStart = shift(start, 7 * week);
          const microId = mesoId + "-" + week;
          cycles.push({ id: microId, athleteId, level: "micro", parentId: mesoId,
            name: ["Introdução", "Desenvolvimento", "Intensificação", "Recuperação"][week],
            start: weekStart, end: shift(weekStart, 6) });
          [0, 2, 4].forEach((offset, index) => {
            const sessionDate = shift(weekStart, offset);
            const load = 30 + 5 * athleteIndex + 2 * week;
            const done = sessionDate < date;
            const strength = index === 1 ? "rdl" : "squat";
            const upper = index === 2 ? "press" : "row";
            const items = [
              prescription(strength, 3, 6 + index, load),
              prescription(upper, 3, 8, load - 8),
              index === 2 ? prescription("sprint", 4, 12) : prescription("jump", 3, 4 + index),
              prescription("plank", 2, 30)
            ];
            sessions.push({ id: microId + "-s" + offset, athleteId, date: sessionDate,
              name: ["Força de base", "Potência e velocidade", "Força e aceleração"][index],
              macroId, mesoId, microId, minutes: 45 + 5 * index, rpe: done ? 5 + index : null,
              done, items });
          });
        }
      });
    });
    return { athletes, cycles, sessions, exercises };
  }

  function exerciseCount(session) {
    const total = session.items.length;
    const label = total === 1 ? " exercício" : " exercícios";
    if (!session.done || !Array.isArray(session.actual)) return total + label;
    const count = new Set(session.actual.map(row => row.itemIndex)
      .filter(i => Number.isInteger(i) && i >= 0 && i < total)).size;
    return count < total ? count + " de " + total + label : total + label;
  }

  globalThis.Model = Object.freeze({ exerciseCount, demo, totals, chain, validateCycle, range, today, shift });
})();
