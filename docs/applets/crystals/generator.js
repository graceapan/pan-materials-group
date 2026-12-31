(() => {
  'use strict';
  const $=id=>document.getElementById('cg-'+id);
  const root=document.getElementById('crystal-generator');
  const catalog=window.PAN_CRYSTALS;
  if(!catalog?.length || !window.PAN_ELEMENTS?.length) return;
  const maxElements = 5;
  const selected=new Set(), buttons=new Map(), layout=new Map();
  const colors=new Map(window.PAN_ELEMENTS.map(e=>[e.symbol,e.color]));
  // Limit the entire compound before counting or sampling, even with no selection.
  const index = catalog
    .map(([system, file, start, count]) => ({
      elements: system.split('-'), file: window.PAN_FILES[file], start, count
    }))
    .filter(group => group.elements.length <= maxElements);
  // Keep separately sourced structures out of the Materials Project snapshot.
  for (const record of window.PAN_SUPPLEMENTAL || []) {
    const elements = [...new Set(record.sites.map(site => site[0]))];
    if (elements.length <= maxElements) index.push({ elements, record, count: 1 });
  }
  const pending = new Map();
  const cache = new Map();
  const directory = new URL('structures/', document.currentScript.src);

  // Classic scripts work both on a web host and when index.html opens from Finder.
  function loadPart(file) {
    if (cache.has(file)) return Promise.resolve(cache.get(file));
    if (pending.has(file)) return pending.get(file);
    const part = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(file + '.js', directory).href;
      script.onload = () => {
        script.remove();
        const records = window.PAN_STRUCTURES[file];
        delete window.PAN_STRUCTURES[file];
        if (!records) {
          reject(new Error('Missing crystal data'));
          return;
        }
        // Avoid retaining the whole collection during long browsing sessions.
        if (cache.size >= 8) cache.delete(cache.keys().next().value);
        cache.set(file, records);
        resolve(records);
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Could not load crystal data'));
      };
      document.head.append(script);
    }).finally(() => pending.delete(file));
    pending.set(file, part);
    return part;
  }
  const table=$('periodic'),typeList=$('types').querySelector('div');
  const view=new window.PanCrystalView($('canvas'),colors);
  let matches = [];
  let count = 0;
  let current = null;
  let tabStop = null;
  let request = 0;

  const rows=[
    'H . . . . . . . . . . . . . . . . He',
    'Li Be . . . . . . . . . . B C N O F Ne',
    'Na Mg . . . . . . . . . . Al Si P S Cl Ar',
    'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr',
    'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
    'Cs Ba 57–71 Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn',
    'Fr Ra 89–103 Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og',
    '',
    '. . La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu',
    '. . Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr'
  ];
  for(const [row,content] of rows.entries()) {
    content.split(' ').forEach((symbol,col)=>{
      if(!symbol || symbol==='.')return;
      if(colors.has(symbol)) layout.set(symbol,{row,col});
      else {
        const marker=document.createElement('span');
        marker.className='cg-range';marker.textContent=symbol;marker.setAttribute('aria-hidden','true');
        marker.style.gridArea=(row+1)+' / '+(col+1);table.append(marker);
      }
    });
  }
  function focusSymbol(symbol) {
    if(tabStop) tabStop.tabIndex=-1;
    tabStop=buttons.get(symbol);tabStop.tabIndex=0;
  }
  for(const el of window.PAN_ELEMENTS) {
    const {row,col}=layout.get(el.symbol);
    const b=document.createElement('button');
    if ((el.number >= 84 && el.number <= 88) || el.number >= 95) b.className='cg-muted';
    b.type='button';b.textContent=el.symbol;b.tabIndex=-1;
    b.style.gridArea=(row+1)+' / '+(col+1);
    b.title=el.name+' ('+el.number+')';b.setAttribute('aria-label',el.name+' ('+el.symbol+')');
    b.setAttribute('aria-pressed','false');
    b.addEventListener('focus',()=>focusSymbol(el.symbol));
    b.addEventListener('click',()=>{
      if(selected.has(el.symbol)) selected.delete(el.symbol);
      else if(selected.size < maxElements) selected.add(el.symbol);
      else return;
      filter();
    });
    b.addEventListener('keydown',event=>{
      const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[event.key];
      if(!delta)return;
      const [dr,dc]=delta;
      const candidates=[...layout].filter(([,p])=>dr ? p.col===col && (p.row-row)*dr>0 : p.row===row && (p.col-col)*dc>0);
      candidates.sort(([,a],[,b])=>Math.abs(a.row-row)+Math.abs(a.col-col)-Math.abs(b.row-row)-Math.abs(b.col-col));
      if(candidates.length)buttons.get(candidates[0][0]).focus();
      event.preventDefault();
    });
    table.append(b);buttons.set(el.symbol,b);
  }
  focusSymbol('H');
  const spacer=document.createElement('span');
  spacer.className='cg-spacer';spacer.style.gridArea='8 / 1';table.append(spacer);

  function chemistryText(node,text) {
    node.replaceChildren();
    for(const token of text.match(/\d+|[^\d]+/g)||[]) {
      if(/^\d/.test(token)) {const sub=document.createElement('sub');sub.textContent=token;node.append(sub);}
      else node.append(token);
    }
  }
  function showTypes() {
    typeList.replaceChildren();
    for(const [type] of view.geometry.types) {
      const label=document.createElement('label'), check=document.createElement('input'), formula=document.createElement('span');
      check.type='checkbox';check.checked=view.selected.has(type);
      chemistryText(formula,type);
      check.addEventListener('change',()=>{
        if(check.checked)view.selected.add(type);else view.selected.delete(type);
        view.drawSoon();
      });
      label.append(check,formula);typeList.append(label);
    }
    if(!view.geometry.types.size)typeList.textContent='No complete coordination polyhedra in this view.';
    $('types').hidden=!view.polyhedra;
  }
  const display = [document.querySelector('.cg-topline'), $('canvas'),
    document.querySelector('.cg-options'), document.querySelector('.cg-camera')];
  const emptyMessage = $('empty').textContent;

  function showMessage(message) {
    for (const element of display) element.hidden = Boolean(message);
    $('empty').hidden = !message;
    $('empty').textContent = message;
    $('types').hidden = true;
    $('announcement').textContent = message;
  }

  // Weight each chemical system by its number of structures. Pick by index
  // without allocating a separate object for every crystal on every click.
  function randomPosition() {
    if (current === null || count === 1) return Math.floor(Math.random() * count);
    const position = Math.floor(Math.random() * (count - 1));
    return position >= current ? position + 1 : position;
  }

  async function generate(position = randomPosition()) {
    if (!count) return;
    const ticket = ++request;
    let offset = position;
    const group = matches.find(candidate => {
      if (offset < candidate.count) return true;
      offset -= candidate.count;
      return false;
    });
    const loading = setTimeout(() => {
      if (ticket === request) showMessage('Loading structure…');
    }, 180);
    try {
      const record = group.record ?? (await loadPart(group.file))[group.start + offset];
      if (ticket !== request) return;
      const geometry = window.PanCrystalGeometry.build(record);
      current = position;
      showMessage('');
      view.setGeometry(geometry);
      chemistryText($('formula'), record.formula);
      const source = record.source || 'Materials Project';
      $('formula').href = record.url || 'https://materialsproject.org/materials/' + record.id;
      $('formula').title = 'View structure on ' + source;
      $('formula').ariaLabel = record.formula + ' on ' + source + ', ' + record.id;
      $('canvas').setAttribute('aria-label', 'Rotatable crystal structure of ' + record.formula);
      $('announcement').textContent = 'Showing ' + record.formula + ', ' + record.id + '.';
      $('generate').disabled = count < 2;
      showTypes();
    } catch (error) {
      if (ticket !== request) return;
      showMessage("Could not load this structure. Press I’m Feeling Lucky to retry.");
      $('generate').disabled = false;
      console.error(error);
    } finally {
      clearTimeout(loading);
    }
  }

  function filter() {
    ++request;
    for (const [element, button] of buttons) {
      const chosen = selected.has(element);
      button.setAttribute('aria-pressed', String(chosen));
      button.setAttribute('aria-disabled', String(!chosen && selected.size >= maxElements));
    }
    const elements = [...selected];
    const exact = $('only').checked && elements.length > 0;
    matches = [];
    count = 0;
    current = null;
    let preferred;
    for (const group of index) {
      if (exact && group.elements.length !== elements.length) continue;
      if (!elements.every(element => group.elements.includes(element))) continue;
      // Binary records are sorted by energy above hull, then cell size.
      if (preferred === undefined && elements.length === 2 && group.elements.length === 2) {
        preferred = count;
      }
      matches.push(group);
      count += group.count;
    }
    const prefix = elements.length ? elements.join(' + ') + ' · ' : '';
    $('count').textContent = prefix + count.toLocaleString() + (count === 1 ? ' structure' : ' structures');
    $('generate').disabled = count < 2;
    $('clear').disabled = !elements.length;
    if (!count) {
      showMessage(exact ? 'No structure has exactly these elements. Change the selection or uncheck “only selected elements”.' : emptyMessage);
      return;
    }
    generate(preferred);
  }
  $('only').addEventListener('change', filter);
  $('generate').addEventListener('click', () => generate());
  $('clear').addEventListener('click',()=>{selected.clear();filter();});
  $('bonds').addEventListener('change',e=>{view.bonds=e.target.checked;view.drawSoon();});
  $('poly').addEventListener('change',e=>{view.polyhedra=e.target.checked;showTypes();view.drawSoon();});
  $('in').addEventListener('click',()=>view.changeZoom(1.2));
  $('out').addEventListener('click',()=>view.changeZoom(1/1.2));
  $('reset').addEventListener('click',()=>view.reset());
  root.hidden=false;
  filter();
})();
