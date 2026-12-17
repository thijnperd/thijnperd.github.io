import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createPierreView, surfaces } from './view.js';
import { clips } from './pierre.js';

gsap.registerPlugin(ScrollTrigger);
const lighting = { dawn:'Dawn', day:'Daylight', dusk:'Sunset', night:'Midnight' };
const responses = [
  ['Celebrate','Happy'], ['Sit','Curious'], ['Jump','Surprised'],
  ['Run','Happy'], ['Idle','Curious']
];

export function mountJourney(hero, signal) {
  const marker = document.querySelector('#work .mascot-cameo--lean');
  if (!marker) return;
  const media = gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)', () => {
    const carousel = marker.closest('[data-work-carousel]');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'project-pierre';
    const view = createPierreView(canvas);
    view.resize(384,384);
    const [amount, pixel] = surfaces.Pierre;
    const state = { motion:'Idle', face:'Happy', angle:15, amount, pixel };
    // Two local scenes, no screen-space tracking. This one stays in the navigation.
    const host = document.createElement('span');
    host.className = 'project-companion';
    marker.before(host);
    host.append(marker,canvas);
    const controls = carousel.querySelector('.work-carousel__tabs');
    let index = [...controls.children].indexOf(controls.querySelector('.is-active'));
    let started = performance.now(), lastDraw = -Infinity;
    function react(event) {
      if (event.type === 'projectchange') index = event.detail;
      started = performance.now();
    }
    const preview = carousel.querySelector('.story-preview');
    carousel.addEventListener('projectchange', react);
    preview.addEventListener('pointerenter', react);
    host.addEventListener('pointerenter', react);

    function draw(now) {
      if (now-lastDraw < 1000/30) return;
      lastDraw = now;
      const elapsed = (now-started)/1000;
      const [motion,face] = responses[index] || responses[0];
      const active = elapsed < clips[motion]*(motion==='Run'?2:1);
      state.motion = active ? motion : 'Idle';
      state.face = active ? face : 'Happy';
      view.light(lighting[document.documentElement.dataset.phase] || 'Daylight');
      view.draw(state, (elapsed/clips[state.motion])%1);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) started = performance.now();
      view.animate(entry.isIntersecting ? draw : null);
    });
    observer.observe(host);
    gsap.to(hero, {storyZoom:1, ease:'power2.inOut', scrollTrigger:{
      trigger:hero.heroShell, start:'top top', end:'55% top', scrub:true
    }});
    return () => {
      observer.disconnect();
      hero.storyZoom = 0;
      carousel.removeEventListener('projectchange', react);
      preview.removeEventListener('pointerenter', react);
      host.replaceWith(marker);
      view.dispose();
    };
  });
  signal.addEventListener('abort', () => media.revert(), {once:true});
}
