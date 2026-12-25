// Vértice • execução por série. A prescrição permanece intacta em items.
window.Player = (() => {
  "use strict";
  const units = {força:"reps", salto:"saltos", corrida:"m", tempo:"s"};
  const format = n => Number(n).toLocaleString("pt-BR", {maximumFractionDigits:3});
  const pad = n => String(n).padStart(2, "0");
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = "vp-" + cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(text, run, cls = "secondary") {
    const node = el("button", cls, text);
    node.type = "button";
    node.onclick = run;
    return node;
  }
  function number(label, value, min, max, step, set) {
    const field = el("input");
    Object.assign(field, {type:"number", min, max, step, value, required:true,
      inputMode:step === 1 ? "numeric" : "decimal"});
    field.setAttribute("aria-label", label);
    field.oninput = () => set(field.value);
    return field;
  }
  function open(ctx, session) {
    const dlg = el("dialog","player");
    dlg.setAttribute("aria-label",session.name);
    const top = el("div","top"), body = el("div","body"), foot = el("div","foot");
    const note = el("div","note"), controls = el("div","controls"), timer = el("div","timer");
    note.setAttribute("role","alert");
    const actions = el("div","actions");
    const title = el("div"), count = el("div","eyebrow"), meter = el("div","meter"), fill = el("div");
    const close = button("×", () => dlg.close(), "close");
    close.setAttribute("aria-label","Fechar treino");
    title.append(count, el("h2","title",session.name));
    meter.append(fill);
    count.setAttribute("aria-live","polite");
    top.append(title,close,actions,meter);
    foot.append(note,timer,controls);
    dlg.append(top,body,foot);
    document.body.append(dlg);
    const items = session.items || [];
    const key = "vertice-player:" + JSON.stringify([ctx.uid || "local", session.athleteId, session.id]);
    const signature = JSON.stringify([session.date, items, session.minutes]);
    let state = {signature,started:false,index:0,until:0,minutes:session.minutes,rpe:"",feedback:"",
      rows:items.map(item => Array.from({length:item.sets}, () => ({checked:false,reps:item.reps,kg:item.kg ?? 0})))};
    if (!session.done) {
      try {
        const draft = JSON.parse(localStorage.getItem(key));
        if (draft?.signature === signature && items[draft.index] &&
          items.every((x,i) => draft.rows[i].length === x.sets)) state = {...draft,started:draft.started ?? true};
      } catch { /* O treino continua disponível em memória. */ }
    }
    let busy = false, clock, observer;
    const blobs = new Set();
    const sections = [];
    let lastScroll = 0;
    function persist() {
      try { localStorage.setItem(key, JSON.stringify(state)); }
      catch { note.textContent = "Sem espaço para rascunho. Mantenha esta janela aberta."; }
    }
    function clearMedia() {
      observer?.disconnect();
      blobs.forEach(url=>URL.revokeObjectURL(url));
      blobs.clear();
    }
    dlg.oncancel = event => { if (busy) event.preventDefault(); };
    dlg.onclose = () => { clearInterval(clock); clearMedia(); dlg.remove(); };
    function reset() {
      clearMedia();
      actions.replaceChildren();
      sections.length = 0;
      note.textContent = "";
      body.replaceChildren();
      controls.replaceChildren();
      body.scrollTop = 0;
    }
    function rest(seconds) {
      clearInterval(clock);
      timer.replaceChildren();
      state.until = seconds > 0 ? Date.now() + seconds * 1000 : 0;
      persist();
      if (!state.until) return;
      const value = el("strong");
      const update = () => {
        const left = Math.max(0, Math.ceil((state.until - Date.now()) / 1000));
        value.textContent = "Pausa " + pad(Math.floor(left / 60)) + ":" + pad(left % 60);
        if (!left) {
          clearInterval(clock);
          timer.replaceChildren(el("strong", "", "Intervalo concluído"), button("OK", () => rest(0)));
        }
      };
      timer.append(value,button("+15 s", () => rest(Math.max(0,(state.until-Date.now())/1000)+15)),
        button("Pular", () => rest(0)));
      clock = setInterval(update,250);
      update();
    }
    const all = () => state.rows.flat();
    const completed = () => all().filter(row => row.checked).length;
    function progress() {
      if (!state.started) {
        fill.style.width = "0%";
        count.textContent = items.length + (items.length === 1 ? " exercício · " : " exercícios · ") + session.minutes + " min";
        return;
      }
      count.textContent = completed() + " de " + all().length + " séries";
      fill.style.width = (100 * completed() / Math.max(1,all().length)) + "%";
    }
    function describe(item) {
      return item.sets + " × " + format(item.reps) + " " + units[item.kind] +
        (item.kind === "força" ? " · " + format(item.kg ?? 0) + " kg" : "") +
        (item.rir != null ? " · RIR " + item.rir : "");
    }
    function media(card,item,exercise) {
      const source = item.videoUrl || exercise?.videoUrl;
      const path = item.video || exercise?.video;
      let external;
      try { if (source && new URL(source).protocol === "https:") external = new URL(source); } catch {}
      if (!path && !external) return;
      const box = el("div","media");
      card.append(box);
      function video(url) {
        const player = el("video");
        Object.assign(player,{controls:true,playsInline:true,preload:"metadata",src:url});
        player.setAttribute("aria-label","Demonstração de " + item.name);
        player.onplay = () => body.querySelectorAll("video").forEach(other => { if (other !== player) other.pause(); });
        player.onerror = () => {
          if (blobs.delete(url)) URL.revokeObjectURL(url);
          if (!player.isConnected) return;
          player.replaceWith(el("span","description","Não foi possível reproduzir o vídeo."));
          if (path) box.append(retry);
        };
        box.append(player);
      }
      if (external) {
        const host = external.hostname.replace(/^(www|m)\./,"");
        const id = host === "youtu.be" ? external.pathname.slice(1) :
          ["youtube.com","youtube-nocookie.com"].includes(host) ?
          external.searchParams.get("v") || external.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] : "";
        if (/^[a-zA-Z0-9_-]{11}$/.test(id || "")) {
          const embed = el("iframe");
          Object.assign(embed,{loading:"lazy",allowFullscreen:true,title:"Demonstração de " + item.name,
            src:"https://www.youtube-nocookie.com/embed/" + id + "?playsinline=1",referrerPolicy:"strict-origin-when-cross-origin"});
          box.append(embed);
        } else if (/\.(mp4|m4v|mov|webm|ogv)$/i.test(external.pathname)) video(external.href);
        const link = el("a","link","Abrir vídeo ↗");
        Object.assign(link,{href:external.href,target:"_blank",rel:"noopener noreferrer"});
        box.append(link);
      }
      const retry = button("Ver demonstração", async () => {
        if (retry.disabled) return;
        retry.disabled = true;
        retry.textContent = "Carregando vídeo…";
        try {
          const url = await ctx.video(path);
          if (!retry.isConnected) { if (url.startsWith("blob:")) URL.revokeObjectURL(url); return; }
          if (url.startsWith("blob:")) blobs.add(url);
          retry.remove();
          video(url);
        } catch { retry.textContent = "Vídeo indisponível · Tentar de novo"; }
        finally { retry.disabled = false; }
      });
      if (path) {
        box.append(retry);
        if (!external && observer) observer.observe(retry);
      }
    }
    function show() {
      reset();
      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver(entries => entries.forEach(entry => {
          if (entry.isIntersecting) { observer.unobserve(entry.target); entry.target.click(); }
        }), {root:body,rootMargin:"100px"});
      }
      const list = el("ol","exercises");
      items.forEach((item,index) => {
        const exercise = ctx.data.exercises.find(x => x.id === item.exerciseId);
        const card = el("li","exercise");
        const head = el("div","heading"), text = el("div");
        text.append(el("div","eyebrow",item.group),el("h3","name",item.name));
        head.append(el("span","index",pad(index+1)),text);
        const details = el("div","detail");
        details.append(el("span","dose",describe(item)),el("span","pause","Pausa " + (item.rest ?? 60) + " s"));
        card.append(head,details);
        for (const line of new Set([item.description || exercise?.description, item.note || item.notes])) {
          if (line) card.append(el("p","description",line));
        }
        media(card,item,exercise);
        sections.push(card);
        list.append(card);
      });
      body.append(list);
      progress();
      function start(index) {
        state.started = true;
        state.index = index;
        items.forEach((item,i)=>addSets(item,i));
        actions.replaceChildren(button("Finalizar", review, "cta"));
        progress();
        persist();
        if (lastScroll) body.scrollTop = lastScroll;
        else if (index > 0) sections[index].scrollIntoView({block:"start"});
      }
      if (state.started) start(state.index);
      else actions.append(button("Iniciar treino", () => {
        const top = body.getBoundingClientRect().top;
        const first = sections.findIndex(section=>section.getBoundingClientRect().bottom > top + 70);
        start(Math.max(0,first));
        sections[state.index].querySelector("summary").focus({preventScroll:true});
      },"cta"));
    }
    function addSets(item,index) {
      const pause = item.rest ?? 60;
      const group = el("details","sets"), summary = el("summary","toggle");
      const tally = el("span");
      const label = el("span","","Registrar séries");
      summary.append(label,tally);
      function update() {
        const done = state.rows[index].filter(x=>x.checked).length;
        tally.textContent = done + " / " + item.sets;
        label.textContent = done === item.sets ? "Séries concluídas" : "Registrar séries";
        summary.setAttribute("aria-label", label.textContent + " de " + item.name + ", " + tally.textContent);
      }
      update();
      group.open = index === state.index;
      group.ontoggle = () => { if (group.open) { state.index = index; persist(); } };
      const list = el("div","list");
      const strength = item.kind === "força";
      list.dataset.strength = strength;
      const labels = el("div","line");
      labels.append(el("span","","Série"),el("span","",units[item.kind]));
      if (strength) labels.append(el("span","","kg"));
      labels.append(el("span","","Feita"));
      list.append(labels);
      state.rows[index].forEach((row,j) => {
        const line = el("div","line");
        const check = button("✓", () => {
          if (!row.checked && fields.some(f => !f.reportValidity())) return;
          note.textContent = "";
          state.index = index;
          row.checked = !row.checked;
          update();
          repaint();
          progress();
          rest(row.checked && completed() < all().length ? pause : 0);
        },"check");
        check.setAttribute("aria-label", "Concluir série " + (j+1));
        const change = (name,v) => { state.index = index; row[name] = v; persist(); };
        const fields = [number(units[item.kind] + " série " + (j+1),row.reps,1,100000,
          item.kind === "corrida" ? "any" : 1, v=>change("reps",v))];
        if (strength) fields.push(number("Carga em kg série " + (j+1),row.kg,0,2000,"any",v=>change("kg",v)));
        function repaint() {
          check.setAttribute("aria-pressed",row.checked);
          fields.forEach(f => { f.readOnly = row.checked; });
          line.dataset.done = row.checked;
        }
        repaint();
        line.append(el("strong","",pad(j+1)),...fields,check);
        list.append(line);
      });
      group.append(summary,list);
      sections[index].append(group);
    }
    function review() {
      if (!completed()) { note.textContent = "Marque pelo menos uma série para finalizar."; return; }
      lastScroll = body.scrollTop;
      reset();
      rest(0);
      const card = el("div","card");
      card.append(el("h3","name","Como foi o treino?"));
      const missing = all().length - completed();
      card.append(el("p","description",missing ? missing + " série(s) pendente(s). Só as marcadas serão registradas." :
        "Você concluiu todas as séries."));
      const minutes = number("Duração em minutos",state.minutes,1,1440,1,v => {state.minutes=v;persist();});
      const pse = number("PSE",state.rpe,0,10,0.5,v => {state.rpe=v;persist();});
      pse.placeholder = "0 a 10";
      const feedback = el("textarea");
      Object.assign(feedback,{value:state.feedback,required:true,rows:3,maxLength:1000,placeholder:"O que gostaria de contar ao treinador?"});
      feedback.oninput = () => { state.feedback=feedback.value; feedback.setCustomValidity(""); persist(); };
      for (const [title, node] of [["Duração real (min)",minutes],["PSE · 0 sem esforço a 10 máximo",pse],["Feedback do treino",feedback]]) {
        const label = el("label","field",title);
        label.append(node);
        card.append(label);
      }
      body.append(card);
      const save = button("Salvar treino",async () => {
        if (busy) return;
        feedback.setCustomValidity(feedback.value.trim() ? "" : "Conte como foi o treino.");
        if (![minutes,pse,feedback].every(x=>x.reportValidity())) return;
        const actual = state.rows.flatMap((rows,i) => rows.flatMap((r,j) => r.checked ?
          [{...items[i],sets:1,kg:Number(r.kg),reps:Number(r.reps),setNumber:j+1,itemIndex:i}] : []));
        busy = true;
        dlg.inert = true;
        save.textContent = "Salvando…";
        try {
          await ctx.save("sessions",{...session,actual,planned:session.planned || {items,minutes:session.minutes},
            minutes:Number(minutes.value),rpe:Number(pse.value),feedback:feedback.value.trim(),done:true,
            completedAt:new Date().toISOString()});
          try {localStorage.removeItem(key);} catch {}
          dlg.close();
          ctx.refresh();
        } catch (err) { note.textContent = err.message || "Não foi possível salvar o treino."; }
        finally { busy=false; dlg.inert=false; save.textContent = "Salvar treino"; }
      },"cta");
      controls.append(button("Voltar",show),save);
      minutes.focus();
    }
    if (session.done) {
      count.textContent = "Treino concluído";
      fill.style.width = "100%";
      const card = el("div","card");
      card.append(el("h3","name",session.minutes + " min · PSE " + format(session.rpe)),
        el("p","description",session.feedback || "Sem feedback registrado."));
      body.append(card);
      (session.actual || items).forEach(item => {
        const line = el("div","result");
        line.append(el("strong","",item.name),el("span","",describe(item)));
        body.append(line);
      });
      controls.append(button("Fechar",()=>dlg.close(),"cta"));
    } else if (items.length) {
      show();
      if (state.until > Date.now()) rest((state.until-Date.now())/1000);
    } else { note.textContent = "Este treino ainda não tem exercícios."; }
    if (actions.firstChild) actions.firstChild.autofocus = true;
    dlg.showModal();
    return dlg;
  }
  return {open};
})();
