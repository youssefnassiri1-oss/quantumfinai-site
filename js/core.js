
import { demo } from './config.js';

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
export const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch]);
export const date = value => value ? new Date(value).toLocaleDateString('en-US', {
  month:'short', day:'numeric', year:'numeric'
}) : '—';
export const time = value => value ? new Date(value).toLocaleString('en-US', {
  month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'
}) : '—';
export const readable = name => esc(String(name || '').replaceAll('_', ' '));
const fallback = new Map();
export const store = {
  get(key) { try { return localStorage.getItem(key) ?? fallback.get(key); } catch { return fallback.get(key); } },
  set(key, value) {
    try { localStorage.setItem(key, value); }
    catch { fallback.set(key, String(value)); }
  },
  remove(key) { fallback.delete(key); try { localStorage.removeItem(key); } catch {} },
  json(key) { try { return JSON.parse(this.get(key)) ?? null; } catch { return null; } }
};

import {method} from './rewards.js';
export {method, methods, minimum, usd, fmt} from './rewards.js';
export const icon = (code, size = 26) => {
  const item = method(code);
  if (!item) return '';
  if (item.image) return `<img src="${item.image}" width="${size}" height="${size}" alt="" loading="lazy">`;
  const words = item.label.replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/);
  const text = ((words[0]?.[0] || '') + (words[1]?.[0] || '')).toUpperCase();
  return `<span class="pay-badge" style="--s:${size}px" aria-hidden="true">${esc(text)}</span>`;
};
export const pause = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => pause.matches || document.documentElement.classList.contains('paused');
export const goTop = () => window.scrollTo({ top:0, behavior:'instant' });
export const modal = $('#modal');
export const close = () => { if (modal.open) modal.close(); };
const isSubmitting = () => !!modal.querySelector('button[aria-busy="true"][type="submit"]');
modal.addEventListener('cancel',event=>{if(isSubmitting()) event.preventDefault();});
export function panel(title, html, style = '') {
  modal.className = style;
  modal.innerHTML = `<div class="dialog-heading">
    <h2 id="modal-title" tabindex="-1">${esc(title)}</h2>
    <button class="icon-button" data-close aria-label="Close dialog"><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M6 18 18 6"/></svg></button>
    </div><div class="dialog-body">${html}</div><p class="error" role="alert"></p>`;
  if (!modal.open) modal.showModal();
  $('#modal-title').focus({preventScroll:true});
  modal.scrollTop = 0;
  return $('.dialog-body', modal);
}
modal.addEventListener('click', e => {
  if (isSubmitting()) return;
  if (e.target.closest('[data-close]')) close();
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  }
});
modal.addEventListener('close', () => { if (!modal.open) modal.replaceChildren(); });
let toastTimer;
export function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('active');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('active'), 4200);
}
export function fail(error) {
  const text = error?.message || 'Something went wrong. Please try again.';
  if (modal.open) $('.error', modal).textContent = text;
  else toast(text);
}
export async function busy(button, task) {
  if (!button || button.disabled || button.ariaBusy === 'true') return;
  if (modal.open) $('.error', modal).textContent = '';
  button.ariaBusy = 'true';
  button.disabled = true;
  try { return await task(); } catch (error) { fail(error); }
  finally { button.disabled = false; button.ariaBusy = 'false'; }
}
export function confirmAction(title, content, label, submit, danger = false) {
  const el = panel(title, `<form>${content}<div class="actions">
    <button class="btn secondary small" type="button" data-close>Cancel</button>
    <button class="btn small ${danger ? 'danger' : ''}" type="submit">${esc(label)}</button></div></form>`);
  $('form',el).onsubmit = e => {
    e.preventDefault();
    if (isSubmitting()) return;
    const data = new FormData(e.currentTarget);
    busy($('[type=submit]',el),async () => {
      await submit(data);
      if (el.isConnected) close();
    });
  };
}
export function sound() {
  // Sound files are not shipped with this build; kept as a no-op so callers stay unchanged.
}
export function download(filename, contents, type='application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contents], {type}));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to your clipboard.'); }
  catch { panel('Copy this text', `<input aria-label="Copy this text" readonly value="${esc(text)}">`); $('input',modal).select(); }
}
export const loadService = () => demo ? import('./demo.js') : import('./service.js');
export const badge = value => `<span class="tag ${['paid','verified','approved','normal','completed'].includes(value) ? 'good' : ''}">${readable(value)}</span>`;
export const list = (rows, render, empty='Nothing to show yet.') => rows?.length
  ? `<div class="rows">${rows.map(render).join('')}</div>` : `<p class="empty">${esc(empty)}</p>`;
export const row = (name, line, end) => `<div class="row"><div><strong>${name}</strong><small>${line || ''}</small></div><div>${end || ''}</div></div>`;



