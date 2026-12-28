/* BEZERK · editors. All athlete- and coach-authored strings use textContent. */
(() => {
  "use strict";
  const kinds = ["força", "salto", "corrida", "tempo"];
  const levels = { macro: "Macrociclo", meso: "Mesociclo", micro: "Microciclo" };
  const amountLabels = { "força": "Repetições", salto: "Saltos por série", corrida: "Metros por tiro", tempo: "Segundos por série" };
  const id = () => crypto.randomUUID();
  const nf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  function el(tag, cls, value) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined) n.textContent = value;
    return n;
  }
  function input(type, value, attrs = {}) {
    const i = el("input");
    i.type = type;
    i.value = value ?? "";
    for (const [k, v] of Object.entries(attrs)) i.setAttribute(k, v);
    return i;
  }
  function field(title, control, wide = false) {
    const l = el("label", wide ? "vf-field vf-wide" : "vf-field");
    l.append(el("span", "", title), control);
    return l;
  }
  function textInput(value, max = 100) {
    return input("text", value, { maxlength: max, required: "" });
  }
  function positive(value, max = 10000, min = 1, step = 1) {
    return input("number", value, { min, max, step, required: "" });
  }
  function select(options, current) {
    const node = el("select");
    for (const [value, name] of options) node.add(new Option(name, value));
    if (current !== undefined && current !== null) node.value = current;
    return node;
  }
  function textOf(node, label) {
    const value = node.value.trim();
    if (!value) throw new Error("Preencha o campo " + label + ".");
    return value;
  }
  function action(label, run, cls = "vf-secondary") {
    const b = el("button", cls, label);
    b.type = "button";
    b.addEventListener("click", run);
    return b;
  }
  function editor(title, submitLabel, after) {
    const dlg = el("dialog", "vf-dialog");
    const form = el("form", "vf-form");
    const top = el("header", "vf-top");
    const heading = el("h2", "", title);
    heading.id = "vf-" + id();
    dlg.setAttribute("aria-labelledby", heading.id);
    top.append(heading, action("Fechar", () => dlg.close(), "vf-close"));
    const fields = el("div", "vf-fields");
    const note = el("p", "vf-error");
    note.setAttribute("role", "alert");
    const foot = el("footer", "vf-foot");
    const commit = el("button", "vf-submit", submitLabel);
    commit.type = "submit";
    foot.append(action("Cancelar", () => dlg.close()), commit);
    form.append(top, fields, note, foot);
    dlg.append(form);
    document.body.append(dlg);
    let busy = false;
    dlg.addEventListener("cancel", e => { if (busy) e.preventDefault(); });
    dlg.addEventListener("close", () => dlg.remove(), { once: true });
    return {
      fields, note, dlg,
      show(save) {
        form.addEventListener("submit", async event => {
          event.preventDefault();
          if (busy) return;
          note.textContent = "";
          busy = true;
          form.inert = true;
          dlg.setAttribute("aria-busy", "true");
          commit.textContent = "Salvando…";
          try {
            await save();
            dlg.close();
            after?.();
          } catch (err) {
            note.textContent = err.message || "Falha ao salvar. Tente novamente.";
          } finally {
            busy = false;
            form.inert = false;
            dlg.removeAttribute("aria-busy");
            commit.textContent = submitLabel;
          }
        });
        dlg.showModal();
      }
    };
  }
  function athlete(ctx, existing) {
    const e = editor(existing ? "Editar atleta" : "Cadastrar atleta", "Salvar atleta", ctx.refresh);
    const name = textInput(existing?.name);
    const email = input("email", existing?.email ?? "", {maxlength:254});
    const sport = textInput(existing?.sport ?? "Preparação física");
    const team = input("text", existing?.team, { maxlength: 100 });
    const target = positive(existing?.target ?? 0, 1000, 0);
    e.fields.append(field("Nome do atleta", name, true), field(window.Cloud?.local?"E-mail (opcional)":window.Cloud?.firebase?"E-mail de acesso do aluno":"E-mail da conta ChatGPT do aluno", email, true), field("Modalidade", sport), field("Equipe ou categoria", team),
      field("Meta semanal de séries de força (0 para desativar)", target, true));
    e.show(() => ctx.save("athletes", { ...existing, id: existing?.id ?? id(), name: textOf(name, "nome"),
      email: email.value.trim().toLowerCase(), sport: textOf(sport, "modalidade"), team: team.value.trim(), target: Number(target.value) }));
  }
  function cycle(ctx, level = "macro") {
    if (!ctx.athlete) return athlete(ctx);
    if (!levels[level]) level = "macro";
    const e = editor("Novo " + levels[level].toLowerCase(), "Salvar ciclo", ctx.refresh);
    const parentLevel = { meso: "macro", micro: "meso" }[level];
    const parents = ctx.data.cycles.filter(c => c.level === parentLevel && c.athleteId === ctx.athlete.id);
    const initial = parents.find(c => c.start <= ctx.date && ctx.date <= c.end) || parents[0];
    const parent = select(parents.map(c => [c.id, c.name + " · " + c.start + " → " + c.end]), initial?.id);
    const name = textInput("");
    const start = input("date", ctx.date, { required: "" });
    const end = input("date", ctx.date, { required: "" });
    function setBounds() {
      const p = parents.find(c => c.id === parent.value);
      if (!p) return;
      for (const date of [start, end]) {
        date.min = p.start;
        date.max = p.end;
        if (date.value < p.start || date.value > p.end) date.value = p.start;
      }
    }
    parent.addEventListener("change", setBounds);
    setBounds();
    e.fields.append(field("Nome do ciclo", name, true));
    if (parentLevel) {
      parent.required = true;
      e.fields.append(field(levels[parentLevel] + " de referência", parent, true));
      if (!parents.length) e.note.textContent = "Cadastre primeiro um " + levels[parentLevel].toLowerCase() + " para este atleta.";
    }
    e.fields.append(field("Início", start), field("Fim", end));
    e.show(() => {
      const obj = { id: id(), athleteId: ctx.athlete.id, level, parentId: parentLevel ? parent.value : null,
        name: textOf(name, "nome do ciclo"), start: start.value, end: end.value };
      Model.validateCycle(obj, ctx.data.cycles);
      return ctx.save("cycles", obj);
    });
  }
  function exercise(ctx, existing) {
    const e = editor(existing ? "Editar exercício" : "Adicionar exercício", "Salvar exercício", ctx.refresh);
    const name = textInput(existing?.name);
    const group = textInput(existing?.group);
    const kind = select(kinds.map(k => [k, k[0].toUpperCase() + k.slice(1)]), existing?.kind);
    const desc = el("textarea");
    desc.rows = 3;
    desc.maxLength = 4000;
    desc.value = existing?.description ?? "";
    const urlField = input("url",existing?.videoUrl ?? "",{placeholder:"https://…",pattern:"https://.+"});
    const video = input("file", "", { accept: "video/mp4,video/webm,video/quicktime" });
    const media = el("div", "vf-media vf-wide");
    let path = existing?.video || "";
    let blobUrl;
    let preparedFile;
    let preparedPath;
    let generation = 0;
    function clear() {
      generation++;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = null;
      media.replaceChildren();
    }
    function player(url) {
      const node = el("video");
      node.controls = true;
      node.preload = "metadata";
      node.playsInline = true;
      node.src = url;
      media.replaceChildren(node, action("Remover vídeo", () => { path = ""; video.value = ""; clear(); }));
    }
    if (path) media.append(action("Ver vídeo atual", async () => {
      const rev = ++generation;
      try {
        const url = await ctx.video(path);
        if (rev === generation && e.dlg.isConnected) {
          if (url.startsWith("blob:")) blobUrl = url;
          player(url);
        } else if (url.startsWith("blob:")) URL.revokeObjectURL(url);
      } catch { e.note.textContent = "Não foi possível abrir o vídeo salvo."; }
    }), action("Remover vídeo", () => { path = ""; clear(); }));
    video.addEventListener("change", () => {
      clear();
      if (video.files[0]) {
        blobUrl = URL.createObjectURL(video.files[0]);
        player(blobUrl);
      }
    });
    e.dlg.addEventListener("close", clear, { once: true });
    e.fields.append(field("Nome do exercício", name, true), field("Tipo de exercício", kind),
      field("Grupamento principal", group), field("Descrição e instruções", desc, true),
      field("Link HTTPS do vídeo para o aluno",urlField,true),...(window.Cloud?.firebase?[]:[field("Vídeo para os treinos (MP4, WebM ou MOV · até 50 MiB)", video, true)]), media);
    e.show(async () => {
      const obj = { ...existing, id: existing?.id ?? id(), name: textOf(name, "nome"), group: textOf(group, "grupamento"),
        kind: kind.value, description: desc.value.trim(), videoUrl:urlField.value.trim(), video: path };
      const file = video.files[0];
      if (file) {
        if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type) || file.size === 0 || file.size > 50 * 1024 * 1024) {
          throw new Error("Escolha um vídeo MP4, WebM ou MOV de até 50 MiB.");
        }
        if (file !== preparedFile) {
          preparedPath = await ctx.upload(file);
          preparedFile = file;
        }
        obj.video = preparedPath;
      }
      await ctx.save("exercises", obj);
    });
  }
  function session(ctx, existing) {
    if (!ctx.athlete) return athlete(ctx);
    const e = editor(existing ? "Editar sessão" : "Montar sessão", "Salvar sessão", ctx.refresh);
    const name = textInput(existing?.name);
    const date = input("date", existing?.date ?? ctx.date, { required: "" });
    const minutes = positive(existing?.minutes ?? 45, 1440);
    const done = input("checkbox", "");
    done.checked = !!existing?.done;
    const rpe = positive(existing?.rpe ?? 5, 10, 0, 0.5);
    const path = el("p", "vf-chain vf-wide");
    const list = el("div", "vf-items vf-wide");
    const preview = el("output", "vf-preview vf-wide");
    const comparison = el("div", "vf-compare vf-wide");
    const plan = existing?.planned || (existing && !existing.done
      ? { items: existing.items, minutes: existing.minutes } : null);
    preview.setAttribute("aria-live", "polite");
    const options = ctx.data.exercises.map(x => [x.id, x.name]);
    const picker = select(options);
    const rows = [];
    function chain() {
      return Model.chain(ctx.data.cycles, ctx.athlete.id, date.value);
    }
    function update() {
      const c = date.value ? chain() : {};
      path.textContent = [c.macro?.name || "Macro a definir", c.meso?.name || "Meso a definir", c.micro?.name || "Micro a definir"].join("  ›  ");
      rpe.disabled = !done.checked;
      const totals = Model.totals([{ done: done.checked, minutes: Number(minutes.value), rpe: Number(rpe.value), items: rows.map(r => r.read()) }]);
      const values = [[totals.sets, "séries de força"], [totals.kg, "kg de volume"], [totals.jumps, "saltos"], [totals.meters, "m"], [totals.seconds, "s"], [totals.au, "UA"]];
      preview.textContent = values.filter(([v]) => v > 0).map(([v,u]) => nf.format(v) + " " + u).join("   ·   ") || "Adicione exercícios para calcular o volume.";
      comparison.replaceChildren();
      if (done.checked && plan) {
        const planned = Model.totals([plan]);
        const table = el("table");
        const header = table.createTHead().insertRow();
        ["Indicador", "Planejado", "Realizado"].forEach(t => header.append(el("th", "", t)));
        const body = table.createTBody();
        const metrics = [["Volume (kg)", planned.kg, totals.kg], ["Séries de força", planned.sets, totals.sets],
          ["Saltos", planned.jumps, totals.jumps], ["Distância (m)", planned.meters, totals.meters],
          ["Tempo de exercício (s)", planned.seconds, totals.seconds], ["Sessão (min)", plan.minutes, Number(minutes.value)]];
        for (const [label, before, now] of metrics) {
          if (!before && !now) continue;
          const row = body.insertRow();
          row.append(el("th", "", label), el("td", "", nf.format(before)), el("td", "", nf.format(now)));
        }
        comparison.append(table);
      }
    }
    function addRow(item) {
      const row = el("section", "vf-row");
      const title = el("div", "vf-row-title");
      const fields = el("div", "vf-row-inputs");
      const sets = positive(item.sets ?? 3, 999);
      const reps = positive(item.reps ?? 8, 100000, 1, item.kind === "corrida" ? "any" : 1);
      const kg = positive(item.kg ?? 0, 2000, 0, "any");
      const rest = positive(item.rest ?? 60, 7200, 0);
      const rir = input("number", item.rir ?? "", { min: 0, max: 10, step: 1, placeholder: "Opcional" });
      const note = input("text",item.note ?? "",{maxlength:300});
      const rowModel = { read: () => ({ ...item, description:ctx.data.exercises.find(x=>x.id===item.exerciseId)?.description ?? item.description ?? "", videoUrl:ctx.data.exercises.find(x=>x.id===item.exerciseId)?.videoUrl ?? item.videoUrl ?? "", note:note.value.trim(), sets: Number(sets.value), reps: Number(reps.value), kg: item.kind === "força" ? Number(kg.value) : 0,
        rest: Number(rest.value), rir: item.kind === "força" && rir.value !== "" ? Number(rir.value) : null }) };
      title.append(el("strong", "", item.name), action("Remover", () => { rows.splice(rows.indexOf(rowModel), 1); row.remove(); update(); }, "vf-remove"));
      fields.append(field(item.kind === "corrida" ? "Tiros" : "Séries", sets), field(amountLabels[item.kind], reps));
      if (item.kind === "força") fields.append(field("Carga externa (kg)", kg), field("Reps. em reserva", rir));
      fields.append(field("Pausa (s)", rest));
      const up = action("↑ Subir", () => {
        const i=rows.indexOf(rowModel);
        if(i>0){list.insertBefore(row,row.previousElementSibling);rows.splice(i,1);rows.splice(i-1,0,rowModel);update()}
      });
      title.append(up);
      row.append(title, fields, field("Orientações", note));
      list.append(row);
      rows.push(rowModel);
      update();
    }
    const add = action("Adicionar à sessão", () => {
      const ex = ctx.data.exercises.find(x => x.id === picker.value);
      if (ex) addRow({ exerciseId: ex.id, name: ex.name, group: ex.group, kind: ex.kind });
    });
    if (!options.length) {
      add.disabled = true;
      e.note.textContent = "Adicione um exercício à biblioteca antes de montar a sessão.";
    }
    const addGroup = el("div", "vf-picker vf-wide");
    addGroup.append(field("Biblioteca de exercícios", picker), add);
    const doneLabel = el("label", "vf-check vf-wide");
    doneLabel.append(done, document.createTextNode("Sessão realizada com os valores registrados"));
    e.fields.append(field("Nome da sessão", name, true), field("Data", date), field("Duração (min)", minutes),
      path, addGroup, list, doneLabel, field("PSE da sessão (0–10)", rpe), preview, comparison);
    for (const item of existing?.items ?? []) addRow(item);
    e.fields.addEventListener("input", update);
    update();
    e.show(() => {
      const { macro, meso, micro } = chain();
      
      if (!rows.length) throw new Error("Adicione pelo menos um exercício.");
      const obj = { ...existing, id: existing?.id ?? id(), athleteId: ctx.athlete.id, date: date.value, name: textOf(name, "nome"),
        macroId: macro?.id ?? null, mesoId: meso?.id ?? null, microId: micro?.id ?? null, minutes: Number(minutes.value),
        done: done.checked, rpe: done.checked ? Number(rpe.value) : 0, items: rows.map(r => r.read()),
        planned: done.checked ? plan : null };
      return ctx.save("sessions", obj);
    });
  }
  window.Forms = { athlete, cycle, session, exercise };
})();
