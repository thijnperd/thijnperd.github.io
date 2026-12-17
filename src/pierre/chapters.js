import { initDitherMascots } from '../ui/ditherMascots.js';
import { createGalleryReveal } from './galleryReveal.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mountScroll } from './scroll.js';
import './story.css';

const copy = {
  en: {
    title:'A day with Little Pierre', skip:'Skip projects', back:'Overview', all:'All tools',
    night:'End of the day', auto:'Follow scroll', close:'Close',
    scenes:['Four print styles','Review a flashcard','Explore the atlas','Exam checklist','Scope report'],
    intros:['At the desk','In the workshop','Side projects','Behind the tools','Under the hood','After hours'],
    prompts:['Can I dither an image without uploading it?', 'Why open five apps to study one subject?', 'What would my notes look like as a map?', 'What if our exam week came prefilled?', 'Which papers actually answer the question?']
  },
  nl: {
    title:'Een dag met Kleine Pierre', skip:'Projecten overslaan', back:'Overzicht', all:'Alles',
    night:'Einde van de dag', auto:'Volg scrollen', close:'Sluiten',
    scenes:['Vier drukstijlen','Een kaartje oefenen','De atlas bekijken','Toetschecklist','Selectierapport'],
    intros:['Aan het bureau','In de werkplaats','Zijprojecten','Achter de tools','Onder de motorkap','Na werktijd'],
    prompts:['Kan ik een foto rasteren zonder upload?', 'Waarom vijf apps openen voor één vak?', 'Hoe zien mijn notities eruit als kaart?', 'Wat als onze toetsweek al ingevuld was?', 'Welke artikelen beantwoorden echt de vraag?']
  },
  de: {
    title:'Ein Tag mit Little Pierre', skip:'Projekte überspringen', back:'Übersicht', all:'Alle',
    night:'Tagesausklang', auto:'Beim Scrollen', close:'Schließen',
    scenes:['Vier Druckstile','Lernkarte ansehen','Atlas erkunden','Prüfungscheckliste','Auswahlbericht'],
    intros:['Am Schreibtisch','In der Werkstatt','Nebenprojekte','Hinter den Tools','Unter der Haube','Nach Feierabend'],
    prompts:['Ein Bild rastern ohne Upload?', 'Warum fünf Apps für ein Fach öffnen?', 'Wie sähen meine Notizen als Karte aus?', 'Was wäre, wenn die Prüfungen schon eingetragen wären?', 'Welche Studien beantworten wirklich die Frage?']
  }
};

const previews = [
  ['dither-portrait-quad','dither-screens','dither-desktop'],
  ['hilt-review','hilt-notes','hilt-plan'],
  ['cortex-atlas','cortex-graph','cortex-bento'],
  ['w3plan-checklist','w3plan-overview','w3plan-today'],
  ['papers-report','papers-explain','papers-pipeline']
];
const views = {
  en:[['Screen patterns','Desktop'],['Source notes','Schedule'],['Graph','Folders'],['Exam week','Today'],['Query','Search pipeline']],
  nl:[['Rasterpatronen','Desktop'],['Bronnotities','Planning'],['Graaf','Mappen'],['Toetsweek','Vandaag'],['Zoekopdracht','Zoekproces']],
  de:[['Rastermuster','Desktop'],['Quellen','Zeitplan'],['Graph','Ordner'],['Prüfungswoche','Heute'],['Suchanfrage','Suchablauf']]
};
const projectTech = [
  ['JavaScript','Canvas 2D','Electron','Dithering'],
  ['Rust','SwiftUI','Dioxus','SQLite','MCP'],
  ['Rust','axum','WebGL2'],
  ['TypeScript','React','Electron','MCP'],
  ['Python','CLI','MCP']
];
const find = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
function make(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function mountChapters(signal, resumeClock, automatic, setStoryTime) {
  const carousel = find('[data-work-carousel]');
  if (!carousel) return;
  const labels = copy[document.documentElement.lang] || copy.en;
  const runway = make('div','story-runway');
  const stage = make('div','story-stage');
  const head = find('#work .section__head');
  const archive = find('.archive');
  const panels = all('[data-carousel-panel]');
  const names = panels.map(p => p.querySelector('h3').textContent.trim());
  const projectPoses = ['dither-studio','study','cortex','w3plan','papersplease'];
  head.before(runway);
  runway.append(stage);
  stage.append(head,carousel);
  archive.id = 'experiments';
  const skip = make('a','story-skip',labels.skip+' ↓');
  skip.href = '#experiments';
  head.append(skip);

  const clock = make('button','story-clock',labels.auto);
  clock.type = 'button';
  clock.setAttribute('aria-pressed',automatic);
  clock.addEventListener('click', () => {
    resumeClock();
    clock.setAttribute('aria-pressed','true');
  },{signal});
  find('#work .section__aside').append(clock);

  const chapters = ['.hero__copy','#work-title','.archive__title-group','#about-title','#skills-title','#contact-title'];
  const times = ['06:36','10:00','15:00','18:15','21:00','23:00'];
  chapters.forEach((selector,i)=>{
    const label = make('span','chapter-stamp',times[i]+'  /  '+(i===0?labels.title:labels.intros[i]));
    label.setAttribute('aria-hidden','true');
    find(selector).prepend(label);
  });

  // Keep the chapter destinations accessible even during a pinned project.
  const rail = make('nav','story-rail');
  rail.setAttribute('aria-label',labels.title);
  const sections = ['top','work','experiments','about','skills','contact'];
  const destinations = sections.map((id,i)=>{
    const section = document.getElementById(id);
    const name = i ? section.querySelector('h2,h3').lastChild.textContent.trim() : 'Thijn Köhne';
    const link = make('a','');
    link.href = '#'+id;
    link.append(make('span','',times[i]+' · '+name));
    rail.append(link);
    return section;
  });
  find('#main').append(rail);
  function highlightChapter() {
      const current = destinations.findLastIndex(node=>node.getBoundingClientRect().top<=innerHeight*.42);
      for (const [i,link] of [...rail.children].entries()) {
        if (i===current) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      }
  }
  const railTrigger = ScrollTrigger.create({
    start:0, end:'max', onUpdate:highlightChapter, onRefresh:highlightChapter
  });

  const experiments = ['artist','cool','detective','hello','reading','confused'];
  all('.archive__row').forEach((row,i)=>{
    const portrait = make('canvas','experiment-pierre');
    portrait.dataset.ditherMascot = experiments[i];
    portrait.setAttribute('aria-hidden','true');
    row.prepend(portrait);
  });

  // Preserve the case-study links and the full project notes in every language.
  panels.forEach((panel,i)=>{
    const main = panel.querySelector('.project-panel__main');
    const why = panel.querySelector('.project__why');
    const summary = main.querySelector('.project__desc');
    const switcher = make('button','story-why',why.querySelector('span').textContent+' +');
    switcher.type = 'button';
    switcher.setAttribute('aria-expanded','false');
    why.id = 'why-'+i;
    switcher.setAttribute('aria-controls',why.id);
    main.querySelector('.project__eyebrow').append(switcher);
    summary.before(make('p','project-question',labels.prompts[i]));
    summary.after(why);
    why.hidden = true;
    switcher.addEventListener('click',()=>{
      why.hidden = !why.hidden;
      summary.hidden = !why.hidden;
      switcher.setAttribute('aria-expanded',!why.hidden);
      switcher.textContent = why.hidden ? why.querySelector('span').textContent+' +' : labels.back+' −';
    },{signal});
  });

  const dialog = make('dialog','story-dialog');
  const close = make('button','story-close',labels.close+' ×');
  const detail = make('img','story-detail');
  const title = make('h3','story-detail-title');
  const nav = make('div','story-filter story-views');
  const frame = make('div','story-frame');
  frame.append(detail);
  title.id = 'preview-title';
  dialog.setAttribute('aria-labelledby',title.id);
  const pose = make('canvas','story-pose');
  pose.setAttribute('aria-hidden','true');
  pose.dataset.ditherMascot = projectPoses[0];
  const destroyArt = initDitherMascots([...all('.experiment-pierre'),pose]);
  dialog.append(close,pose,title,nav,frame);
  document.body.append(dialog);
  close.onclick = () => dialog.close();
  dialog.onclick = e => { if(e.target === dialog) dialog.close(); };
  const zoom = make('button','story-preview');
  zoom.type = 'button';
  const visual = make('div','story-visual');
  const scroller = find('[data-carousel-scroller]');
  scroller.before(visual);
  visual.append(scroller,zoom);
  let current = 0;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  function show(index) {
    current = index;
    const bar = carousel.querySelector('.work-carousel__tabs');
    const tab = bar.children[index];
    if (tab && bar.scrollWidth > bar.clientWidth) {
      const offset = tab.getBoundingClientRect().left - bar.getBoundingClientRect().left;
      bar.scrollLeft += offset + (tab.clientWidth-bar.clientWidth)/2;
    }
    stage.dataset.chapter = index;
    zoom.textContent = '＋  '+labels.scenes[index];
    stage.style.setProperty('--completion',(index+1)/names.length);
    if (motion.matches) {
      gsap.fromTo(panels[index],{y:15,opacity:.35},{y:0,opacity:1,duration:.32,overwrite:true,clearProps:'transform,opacity'});
    }
  }
  show(0);
  carousel.addEventListener('projectchange',e=>show(e.detail),{signal});
  let openProject;
  const revealFrame = createGalleryReveal(frame,detail);
  dialog.addEventListener('close', () => {
    revealFrame.cancel();
    detail.removeAttribute('src');
    detail.alt = '';
  }, {signal});
  function selectView(i) {
    for (const [j,button] of [...nav.children].entries()) button.setAttribute('aria-pressed',j===i);
    revealFrame.show('/work/'+previews[openProject][i]+'.webp',
      names[openProject]+' / '+nav.children[i].textContent);
    dialog.scrollTop = 0;
  }
  zoom.onclick = ()=>{
    openProject = current;
    pose.dataset.ditherMascot = projectPoses[current];
    title.textContent = names[current];
    nav.replaceChildren();
    const namesForProject = (views[document.documentElement.lang] || views.en)[current];
    [labels.scenes[current],...namesForProject].forEach((label,i)=>{
      const button = make('button','',label);
      button.onclick=()=>selectView(i);
      nav.append(button);
    });
    dialog.showModal();
    selectView(0);
  };

  // Show verified technologies for each project alongside the complete stack.
  const filters = make('div','story-filter');
  const tools = make('div','story-tools');
  tools.setAttribute('aria-live','polite');
  const skills = find('#skills .skills');
  skills.before(filters,tools);
  [labels.all,...names].forEach((name,i)=>{
    const button = make('button','',name);
    button.type='button';
    button.setAttribute('aria-pressed',i===0);
    button.onclick=()=>{
      for (const other of filters.children) other.setAttribute('aria-pressed',other===button);
      skills.hidden = i!==0;
      tools.replaceChildren();
      for (const tech of projectTech[i-1] || []) tools.append(make('span','',tech));
      if (motion.matches && i) gsap.from(tools.children,{y:14,opacity:0,duration:.3,stagger:.05});
      ScrollTrigger.refresh();
    };
    filters.append(button);
  });
  const moon = make('div','story-moon');
  moon.setAttribute('aria-hidden','true');
  find('.footer-horizon').prepend(moon);
  const stars = make('div','night-sky');
  stars.setAttribute('aria-hidden','true');
  for(let i=0;i<32;i++){
    const star = make('i','',i%5===0?'✦':'·');
    star.style.left = (i*37%97+1)+'%';
    star.style.top = (i*i*13%56+2)+'%';
    stars.append(star);
  }
  find('.footer-horizon').prepend(stars);
  const destroyScroll = mountScroll(stage,runway,carousel);
  const media=gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)',()=>{
    let stops;
    function updateClock() {
      if (!stops) return;
      const end = stops.findIndex((y,i)=>i>0 && y>=scrollY);
      if (end < 0) return setStoryTime(.96);
      const hours = [6.6,10,15,18.25,21,23,23.5];
      const mix = gsap.utils.clamp(0,1,(scrollY-stops[end-1])/Math.max(1,stops[end]-stops[end-1]));
      setStoryTime((hours[end-1]+mix*(hours[end]-hours[end-1]))/24);
    }
    ScrollTrigger.create({
      start:0,end:'max',onUpdate:updateClock,
      onRefresh:()=>{
        stops = ['#top','#work','#experiments','#about','#skills','#contact'].map(
          id=>find(id).getBoundingClientRect().top+scrollY
        );
        stops.push(ScrollTrigger.maxScroll(window));
        updateClock();
      }
    });
    const reveal=(selector,trigger,options)=>gsap.from(selector,{
      ...options, duration:.64, ease:'power3.out',
      scrollTrigger:{trigger,start:'top 88%',once:true}
    });
    reveal('.archive__row',archive,{y:24,opacity:0,stagger:.07});
    reveal('.about__portrait picture','.about',{clipPath:'inset(100% 0 0 0)'});
    reveal('.about__text p','.about',{y:20,opacity:0,stagger:.09});
    reveal('.skill','#skills .story-filter',{y:28,opacity:0,stagger:.12});
    reveal('.contact__link','#contact .contact__links',{x:-25,opacity:0,stagger:.1});
    gsap.from('.night-sky i',{opacity:0,scale:.4,stagger:.025,scrollTrigger:{
      trigger:'.footer-horizon',start:'top bottom',end:'center bottom',scrub:.25
    }});
    gsap.from('.contact__title',{y:45,opacity:0,duration:.65,ease:'power3.out',
      scrollTrigger:{trigger:'#contact',start:'top 80%',once:true}});
    for (const cameo of all('#experiments canvas, #about .mascot-cameo, #skills .mascot-cameo')) {
      gsap.from(cameo,{y:25,rotation:-14,transformOrigin:'50% 100%',duration:.75,ease:'back.out(2.4)',
        scrollTrigger:{trigger:cameo,start:'top 85%',toggleActions:'play none none reverse'}});
    }
    gsap.from(moon,{y:150,ease:'none',scrollTrigger:{
      trigger:'.footer-horizon',start:'top bottom',end:'bottom bottom',scrub:true
    }});
    gsap.from('.footer-horizon__pierre',{yPercent:85,rotation:-7,ease:'power2.out',scrollTrigger:{
      trigger:'.footer-horizon',start:'top bottom',end:'bottom bottom',scrub:.25
    }});
  });
  ScrollTrigger.refresh();
  signal.addEventListener('abort',()=>{
    railTrigger.kill();
    media.revert();
    destroyScroll();
    revealFrame.cancel();
    destroyArt();
    dialog.remove();
  },{once:true});
}
