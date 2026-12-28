// BEZERK • execução por exercício. A prescrição permanece intacta em items.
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
  const keyFor = (ctx,session) => "vertice-player:" + JSON.stringify([ctx.uid || "local", session.athleteId, session.id]);
  const signatureFor = session => JSON.stringify([session.date, session.items, session.minutes]);
  function draftFor(ctx,session) {
    if (session.done) return null;
    try {
      const saved = JSON.parse(localStorage.getItem(keyFor(ctx,session)));
      if (saved?.signature === signatureFor(session) && Number.isInteger(saved.index) && session.items[saved.index] && Array.isArray(saved.rows) && saved.rows.length === session.items.length &&
        session.items.every((x,i) => Array.isArray(saved.rows[i]) && saved.rows[i].length === x.sets && saved.rows[i].every(r=>r && typeof r.checked==="boolean"))) return saved;
    } catch {}
    return null;
  }
  const duration = state => Math.max(0, Math.floor(((state.finishedAt || Date.now()) - state.startedAt - (state.pausedMs || 0))/1000));
  function automaticMinutes(state){
    return Math.min(1440,Math.max(1,Math.round(duration(state)/60)));
  }
  function display(seconds){
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(":");
  }
  function active(ctx,session){
    const saved=draftFor(ctx,session);
    return saved?.started ? saved.startedAt || 1 : 0;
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
    const key = keyFor(ctx,session);
    const state = draftFor(ctx,session) || {signature:signatureFor(session),started:false,index:0,until:0,rpe:"",feedback:"",
      rows:items.map(item => Array.from({length:item.sets}, () => ({checked:false,reps:item.reps,kg:item.kg ?? 0})))};
    const elapsed=el("time","elapsed");
    elapsed.setAttribute("aria-label","Tempo de treino");
    function tick(){if(state.startedAt)elapsed.textContent=display(duration(state))}
    const ticker=setInterval(tick,500);
    document.addEventListener("visibilitychange",tick);
    window.addEventListener("pageshow",tick);
    let busy = false, clock, observer;
    const blobs = new Set();
    const sections = [];
    const previous=button("Anterior",()=>go(state.index-1),"previous");
    const following=button("Próximo",()=>go(state.index+1),"following");
    const picker=el("select","jump");
    picker.setAttribute("aria-label","Ir para exercício");
    const position=el("span","position");
    position.setAttribute("aria-live","polite");
    const jump=el("label","jumpwrap");
    jump.append(position,picker);
    const options=items.map((item,i)=>{
      const option=el("option");
      option.value=String(i);
      picker.append(option);
      return option;
    });
    picker.onchange=()=>go(Number(picker.value));
    function go(index){
      if(!sections[index])return;
      state.index=index;
      highlight();
      persist();
      sections[index].scrollIntoView({block:"start",behavior:"instant"});
    }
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
    dlg.onclose = () => { clearInterval(clock);clearInterval(ticker);
      document.removeEventListener("visibilitychange",tick);
      window.removeEventListener("pageshow",tick);
      clearMedia();dlg.remove();ctx.onClose?.(); };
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
          timer.replaceChildren(el("strong", "", "Intervalo concluído"), button("Fechar", () => rest(0)));
        }
      };
      timer.append(value,button("+15 s", () => rest(Math.max(0,(state.until-Date.now())/1000)+15)),
        button("Pular", () => rest(0)));
      clock = setInterval(update,250);
      update();
    }
    const all = () => state.rows;
    const completed = () => all().filter(rows => rows.every(row => row.checked)).length;
    function progress() {
      if (!state.started) {
        fill.style.width = "0%";
        count.textContent = items.length + (items.length === 1 ? " exercício · " : " exercícios · ") + session.minutes + " min";
        return;
      }
      count.textContent = completed() + " de " + all().length + " exercícios";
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
        state.startedAt ||= Date.now();
        if(state.finishedAt){
          state.pausedMs=(state.pausedMs||0)+Math.max(0,Date.now()-state.finishedAt);
          state.finishedAt=0;
        }
        state.index = index;
        items.forEach((item,i)=>addExercise(item,i));
        actions.replaceChildren(elapsed,button("Finalizar", review, "cta"));
        tick();
        progress();
        persist();
        if(items.length>1)controls.append(previous,jump,following);
        go(index);
      }
      if (state.started) start(state.index);
      else actions.append(button("Iniciar treino", () => {
        const top = body.getBoundingClientRect().top;
        const first = sections.findIndex(section=>section.getBoundingClientRect().bottom > top + 70);
        start(Math.max(0,first));
        sections[state.index].querySelector(".vp-select").focus({preventScroll:true});
      },"cta"));
    }
    function highlight(){
      previous.disabled=state.index===0;
      following.disabled=state.index===items.length-1;
      position.textContent=(state.index+1)+" / "+items.length;
      sections.forEach((card,i)=>{
        const selected=i===state.index;
        card.classList.toggle("vp-current",selected);
        if(selected)card.setAttribute("aria-current","step");
        else card.removeAttribute("aria-current");
        const label=(state.rows[i].every(row=>row.checked)?"✓ ":"")+(i+1)+". "+items[i].name;
        if(options[i].textContent!==label)options[i].textContent=label;
      });
      picker.value=String(state.index);
      picker.title=items[state.index].name;
    }
    function addExercise(item,index){
      const card=sections[index], rows=state.rows[index], strength=item.kind==="força";
      const head=card.querySelector(".vp-heading");
      const checked=()=>rows.every(row=>row.checked);
      const mark=button("",toggle,"select");
      head.append(mark);
      const tools=el("div","tools");
      const pause=item.rest??60;
      function selectHere(){if(state.index!==index){state.index=index;highlight();persist()}}
      if(pause>0) tools.append(button("Intervalo · "+pause+" s",()=>{selectHere();rest(pause)},"interval"));
      const group=el("details","sets");
      const summary=el("summary","toggle",strength?"Ajustar carga e reps":({salto:"Ajustar saltos",tempo:"Ajustar segundos",corrida:"Ajustar distância"})[item.kind]);
      group.ontoggle=()=>{if(group.open)selectHere()};
      const dose=card.querySelector(".vp-dose");
      function updateDose(){
        if(rows.some(r=>r.reps==="" || (strength&&r.kg===""))){dose.textContent="Ajuste pendente";return}
        const same=rows.every(r=>Number(r.kg)===Number(rows[0].kg)&&Number(r.reps)===Number(rows[0].reps));
        dose.textContent=same?describe({...item,reps:rows[0].reps,kg:rows[0].kg}):
          rows.map(r=>format(r.reps)+" "+units[item.kind]+(strength?" × "+format(r.kg)+" kg":"")).join(" · ");
      }
      updateDose();
      const list=el("div","list");
      list.dataset.strength=strength;
      const labels=el("div","line");
      labels.append(el("span","","Série"),el("span","",units[item.kind]));
      if(strength)labels.append(el("span","","kg"));
      list.append(labels);
      rows.forEach((row,j)=>{
        const line=el("div","line");
        const change=(field,value)=>{row[field]=value;selectHere();updateDose();persist()};
        line.append(el("strong","",pad(j+1)),number(units[item.kind]+" série "+(j+1),row.reps,1,100000,
          item.kind==="corrida"?"any":1,v=>change("reps",v)));
        if(strength)line.append(number("Carga em kg série "+(j+1),row.kg,0,2000,"any",v=>change("kg",v)));
        list.append(line);
      });
      group.append(summary,list);
      tools.append(group);
      card.append(tools);
      function paint(){
        const done=checked();
        mark.setAttribute("aria-pressed",String(done));
        mark.setAttribute("aria-label",(done?"Desmarcar ":"Concluir ")+item.name);
        mark.textContent=done?"✓":"";
        card.classList.toggle("vp-done",done);
      }
      function toggle(){
        const done=!checked();
        if(done&&!valid(card))return;
        rows.forEach(row=>row.checked=done);
        note.textContent="";
        group.open=false;
        let next=index;
        if(done){
          for(let offset=1;offset<items.length;offset++){
            const candidate=(index+offset)%items.length;
            if(!state.rows[candidate].every(row=>row.checked)){next=candidate;break}
          }
        }
        paint();progress();go(next);
        if(completed()===items.length) note.textContent="Todos os exercícios concluídos. Toque em Finalizar.";
      }
      card.onclick=event=>{
        if(event.target.closest("button,details,input,a,video,iframe,.vp-media,.vp-tools"))return;
        if(checked())go(index);
        else toggle();
      };
      paint();
    }
    function valid(card){
      for(const field of card.querySelectorAll("input")){
        if(!field.checkValidity()){
          field.closest("details").open=true;
          field.reportValidity();return false;
        }
      }
      return true;
    }
    function review(){
      if(!completed()){note.textContent="Selecione pelo menos um exercício para finalizar.";return}
      const invalid=sections.findIndex((card,i)=>state.rows[i].some(x=>x.checked)&&!valid(card));
      if(invalid>=0){go(invalid);return}

      state.finishedAt ||= Date.now();
      tick();
      const automatic=automaticMinutes(state);
      if(!state.manualMinutes||!Number.isInteger(Number(state.minutes))||Number(state.minutes)<1||Number(state.minutes)>1440){
        state.manualMinutes=false;
        state.minutes="";
      }
      reset();
      rest(0);
      const card=el("div","card");
      card.append(el("h3","name","Como foi o treino?"),el("p","detail","Tempo de treino · "+display(duration(state))));
      const missing=all().length-completed();
      card.append(el("p","description",missing?completed()+" de "+items.length+" exercícios completos. Apenas as séries dos exercícios marcados serão registradas.":"Você concluiu todos os exercícios."));
      const adjust=el("details","adjust");
      const adjustTitle=el("summary","toggle");
      const minutes=number("Duração em minutos (opcional)",state.minutes,1,1440,1,v=>{
        state.minutes=v;state.manualMinutes=v!=="";updateTime();persist()
      });
      minutes.required=false;
      minutes.placeholder=automatic+" min";
      function updateTime(){
        adjustTitle.textContent=(minutes.value!==""?"Duração ajustada · "+minutes.value:"Duração automática · "+automatic)+" min";
      }
      updateTime();
      const timeLabel=el("label","field","Ajustar minutos (opcional)");
      timeLabel.append(minutes);
      adjust.append(adjustTitle,timeLabel,button("Usar cronômetro",()=>{
        minutes.value="";minutes.oninput();adjust.open=false
      }));
      card.append(adjust);
      const pse = number("PSE",state.rpe,0,10,0.5,v => {state.rpe=v;persist();});
      pse.placeholder = "0 a 10";
      const feedback = el("textarea");
      Object.assign(feedback,{value:state.feedback,required:true,rows:3,maxLength:1000,placeholder:"O que gostaria de contar ao treinador?"});
      feedback.oninput = () => { state.feedback=feedback.value; feedback.setCustomValidity(""); persist(); };
      for (const [title, node] of [["Esforço percebido (PSE) · 0 a 10",pse],["Feedback do treino",feedback]]) {
        const label = el("label","field",title);
        label.append(node);
        card.append(label);
      }
      body.append(card);
      const save = button("Salvar treino",async () => {
        if (busy) return;
        feedback.setCustomValidity(feedback.value.trim() ? "" : "Conte como foi o treino.");
        if(!minutes.checkValidity()){adjust.open=true;minutes.reportValidity();return}
        if (![pse,feedback].every(x=>x.reportValidity())) return;
        const actual = state.rows.flatMap((rows,i) => rows.flatMap((r,j) => r.checked ?
          [{...items[i],sets:1,kg:Number(r.kg),reps:Number(r.reps),setNumber:j+1,itemIndex:i}] : []));
        busy = true;
        dlg.inert = true;
        save.textContent = "Salvando…";
        try {
          await ctx.save("sessions",{...session,actual,planned:session.planned || {items,minutes:session.minutes},
            minutes:minutes.value===""?automatic:Number(minutes.value),rpe:Number(pse.value),feedback:feedback.value.trim(),done:true,
            completedAt:new Date().toISOString()});
          try {localStorage.removeItem(key);} catch {}
          dlg.close();
          ctx.refresh();
        } catch (err) { note.textContent = err.message || "Não foi possível salvar o treino."; }
        finally { busy=false; dlg.inert=false; save.textContent = "Salvar treino"; }
      },"cta");
      controls.append(button("Voltar",show),save);
      controls.firstChild.focus({preventScroll:true});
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
      if(state.finishedAt && state.startedAt && completed()){
        progress();review();
      }else show();
      if (state.until > Date.now()) rest((state.until-Date.now())/1000);
    } else { note.textContent = "Este treino ainda não tem exercícios."; }
    if (!state.started && actions.firstChild) actions.firstChild.autofocus = true;
    dlg.showModal();
    if(state.started && sections[state.index])sections[state.index].scrollIntoView({block:"start"});
    return dlg;
  }
  return {open,active};
})();
