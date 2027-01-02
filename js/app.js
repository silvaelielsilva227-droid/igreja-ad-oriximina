/* =====================================================================
   Sistema de Gestão — Igreja Assembleia de Deus · Extensão de Oriximiná
   Dados na nuvem (Firebase Auth + Cloud Firestore).
   ===================================================================== */
import { initializeApp, deleteApp } from './firebase/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  sendPasswordResetEmail, sendEmailVerification, updateProfile, setPersistence, browserLocalPersistence,
  browserSessionPersistence, reauthenticateWithCredential, EmailAuthProvider, updatePassword,
  GoogleAuthProvider, signInWithPopup, linkWithPopup, linkWithCredential, unlink,
} from './firebase/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, setDoc, updateDoc,
  collection, onSnapshot, writeBatch, query, orderBy, limit,
} from './firebase/firebase-firestore.js';
import { FIREBASE_CONFIG } from './firebase-config.js';
import * as Pasta from './pasta.js?v=4.8';
import * as Atualizar from './atualizar.js?v=4.8';

const fbApp = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(fbApp);
auth.languageCode = 'pt-BR';
let fs;
try { fs = initializeFirestore(fbApp, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { fs = initializeFirestore(fbApp, {}); }

/* ---------- Dados padrão da igreja (editáveis em Administração) ---------- */
const IGREJA_PADRAO = {
  nome: 'Igreja Assembleia de Deus',
  extensao: 'Extensão de Oriximiná',
  desde: 2012,
  endereco: 'Tv. Ten-Cel. Josino Cardoso Monteiro',
  bairro: 'Planalto',
  cidade: 'Curuá',
  uf: 'PA',
  cep: '68210-000',
  telefone: '(93) 99139-2286',
  email: '',
  pastor: '',
  pastora: '',
};

/* ---------- Tipos de culto ---------- */
const TIPOS_CULTO = {
  ebd:         { nome: 'Escola Bíblica Dominical', curto: 'EBD',               cor: '#2f6ea8', cor2: '#2f6ea8', ic: 'book' },
  senhoras:    { nome: 'Culto das Senhoras',       curto: 'Senhoras',          cor: '#a8487c', cor2: '#a8487c', ic: 'heart' },
  senhores:    { nome: 'Culto de Senhores',        curto: 'Senhores',          cor: '#4a5a9c', cor2: '#4a5a9c', ic: 'users' },
  celebracao:  { nome: 'Culto de Celebração',      curto: 'Celebração',        cor: '#b06a24', cor2: '#b06a24', ic: 'music' },
  ceia:        { nome: 'Culto de Ceia',            curto: 'Santa Ceia',        cor: '#9c2f3f', cor2: '#9c2f3f', ic: 'cup' },
  treinamento: { nome: 'Culto de Treinamento',     curto: 'Treinamento',       cor: '#6b5a9e', cor2: '#6b5a9e', ic: 'cap' },
  oracao:      { nome: 'Culto de Oração',          curto: 'Oração',            cor: '#2f7d6b', cor2: '#2f7d6b', ic: 'flame' },
  circulo:     { nome: 'Círculo de Oração',        curto: 'Círculo de Oração', cor: '#7d6a1f', cor2: '#7d6a1f', ic: 'sunrise' },
};

const TIPOS_ENTRADA = ['Dízimo', 'Oferta Especial', 'Oferta Evangelização', 'Doação', 'Voto', 'Oferta', 'Oferta Missionária', 'Campanha', 'Outros'];
const COR_ENTRADA = { 'Dízimo': '#1b4f8a', 'Oferta Especial': '#2f7d6b', 'Oferta Evangelização': '#6b5a9e', 'Doação': '#b06a24', 'Voto': '#a8487c', 'Oferta': '#2f6ea8', 'Oferta Missionária': '#7d6a1f', 'Campanha': '#9c2f3f', 'Outros': '#64748b' };
const FORMAS = ['Dinheiro', 'PIX', 'Cartão', 'Transferência'];
const COR_FORMA = { 'Dinheiro': '#10b981', 'PIX': '#06b6d4', 'Cartão': '#8b5cf6', 'Transferência': '#f59e0b' };
const CAT_DESPESA = ['Energia', 'Água', 'Aluguel', 'Manutenção', 'Limpeza', 'Material', 'Missões', 'Ação Social', 'Eventos', 'Custeio do pastor', 'Ajuda de custo', 'Outros'];
const CARGOS = ['Membro', 'Congregado', 'Auxiliar', 'Diácono', 'Diaconisa', 'Presbítero', 'Evangelista', 'Missionário', 'Missionária', 'Pastor', 'Pastora'];
const ESTADO_CIVIL = ['', 'Solteiro(a)', 'Casado(a)', 'Viúvo(a)', 'Divorciado(a)', 'União estável'];
const OBREIROS = ['Pastor', 'Pastora', 'Presbítero', 'Evangelista', 'Diácono', 'Diaconisa', 'Missionário', 'Missionária'];
const DEPTOS = ['Senhoras', 'Senhores', 'Jovens', 'Adolescentes', 'Crianças'];
const COR_DEPTO = { Senhoras: '#ec4899', Senhores: '#6366f1', Jovens: '#06b6d4', Adolescentes: '#f59e0b', 'Crianças': '#10b981' };
const PALETA = ['#8b5cf6', '#06b6d4', '#ec4899', '#f97316', '#10b981', '#3b82f6', '#f59e0b', '#f43f5e', '#14b8a6', '#a855f7', '#6366f1'];
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MESES_C = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const DIAS_C = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/* ---------- Perfis de acesso ---------- */
const PAPEIS = {
  admin:      { nome: 'Administrador',   cor: '#8b5cf6', desc: 'Acesso total, inclusive usuários e configurações.' },
  pastor:     { nome: 'Pastor / Pastora', cor: '#f97316', desc: 'Vê tudo, inclusive finanças; edita membros, eventos e cultos.' },
  tesoureiro: { nome: 'Tesoureiro(a)',   cor: '#10b981', desc: 'Dízimos, ofertas, despesas, relatórios e registro de cultos.' },
  secretario: { nome: 'Secretário(a)',   cor: '#06b6d4', desc: 'Membros, eventos e registro de cultos.' },
  leitor:     { nome: 'Membro (leitura)', cor: '#64748b', desc: 'Vê agenda, eventos, informações da igreja e o próprio perfil.' },
  pendente:   { nome: 'Aguardando aprovação', cor: '#f59e0b', desc: 'Conta criada, ainda sem acesso.' },
};
const ACESSO = {
  admin: '*',
  pastor: ['painel', 'cultos', 'financeiro', 'entradas', 'ofertas', 'despesas', 'relatorios', 'membros', 'aniversarios', 'criancas', 'eventos', 'igreja', 'historia', 'biografia', 'patrimonio', 'arquivos', 'config'],
  tesoureiro: ['painel', 'cultos', 'financeiro', 'entradas', 'ofertas', 'despesas', 'relatorios', 'eventos', 'igreja', 'historia', 'biografia', 'patrimonio', 'arquivos', 'config'],
  secretario: ['painel', 'cultos', 'membros', 'aniversarios', 'criancas', 'eventos', 'igreja', 'historia', 'biografia', 'patrimonio', 'arquivos', 'config'],
  leitor: ['painel', 'cultos', 'eventos', 'igreja', 'historia', 'biografia', 'arquivos', 'config'],
  pendente: [],
};
const EDITA = { admin: '*', pastor: ['membros', 'criancas', 'eventos', 'cultos'], tesoureiro: ['financeiro', 'despesas', 'cultos'], secretario: ['membros', 'criancas', 'eventos', 'cultos'], leitor: [], pendente: [] };

/* ---------- Ícones (traços no estilo Lucide) ---------- */
const ICONS = {
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/><path d="M5 3v4M3 5h4M19 17v4M17 19h4"/>',
  church: '<path d="M18 22V10l-6-5-6 5v12"/><path d="M12 2v3M10.5 3.5h3"/><path d="M2 22h20"/><path d="M10 22v-4a2 2 0 0 1 4 0v4"/><path d="M6 13H3v9M18 13h3v9"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  sidebar: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  chevrons: '<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  trendUp: '<path d="M22 7 13.5 15.5l-5-5L2 17"/><path d="M16 7h6v6"/>',
  trendDown: '<path d="M22 17 13.5 8.5l-5 5L2 7"/><path d="M16 17h6v-6"/>',
  edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  cake: '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C9 3 11 5 12 8c1-3 3-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  cap: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5M22 10v6"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  cup: '<path d="M8 22h8M12 15v7M7 2h10l-1 7a4 4 0 0 1-8 0Z"/>',
  sunrise: '<path d="M12 2v8M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M8 6l4-4 4 4M16 18a4 4 0 0 0-8 0"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  map: '<path d="M14.1 6 9.9 3.9a2 2 0 0 0-1.8 0L3.6 6.2A1 1 0 0 0 3 7.1v12.3a1 1 0 0 0 1.4.9l3.7-1.9a2 2 0 0 1 1.8 0l4.2 2.1a2 2 0 0 0 1.8 0l4.5-2.3a1 1 0 0 0 .6-.9V5.1a1 1 0 0 0-1.4-.9l-3.7 1.9a2 2 0 0 1-1.8 0Z"/><path d="M9 4v15M15 6v15"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- Utilitários ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const hoje = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
const fmtData = s => (s ? parse(s).toLocaleDateString('pt-BR') : '');
const fmtDM = s => (s ? `${pad(parse(s).getDate())}/${pad(parse(s).getMonth() + 1)}` : '');
const fmtDataHora = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); };
const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brlCurto = v => { v = Number(v) || 0; const a = Math.abs(v); if (a >= 1e6) return 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'; if (a >= 1e3) return 'R$ ' + (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil'; return 'R$ ' + Math.round(v); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const soma = arr => arr.reduce((s, x) => s + (Number(x.valor) || 0), 0);
const prefixoMes = (y, m) => `${y}-${pad(m + 1)}`;
const noMes = (arr, y, m) => arr.filter(x => x.data && x.data.startsWith(prefixoMes(y, m)));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const iniciais = n => { const p = String(n || '?').trim().split(/\s+/).filter(w => !/^(de|da|do|das|dos|e)$/i.test(w)); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
const nomeCurto = n => { const p = String(n || '').trim().split(/\s+/).filter(w => !/^(de|da|do|das|dos|e)$/i.test(w)); return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : (p[0] || ''); };
const corDe = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETA[h % PALETA.length]; };
const pctDelta = (a, b) => (b ? (a - b) / b * 100 : (a ? Infinity : 0));
const diasAte = ds => Math.round((parse(ds) - hoje()) / 86400000);

/* ---------- Armazenamento ---------- */
const KEY_PREF = 'adExtOrix.prefs.v3';
const vazio = () => ({ membros: [], criancas: [], entradas: [], despesas: [], eventos: [], cultos: {}, usuarios: [], log: [], historia: [], patrimonio: [], fotos: [], config: { saldoInicial: 0, meta: 0, ultimoBackup: '', igreja: { ...IGREJA_PADRAO } } });
function normalizar(d) {
  d = d && typeof d === 'object' ? d : {};
  const b = vazio(), out = { ...b, ...d };
  out.config = { ...b.config, ...(d.config || {}) };
  out.config.igreja = { ...IGREJA_PADRAO, ...((d.config && d.config.igreja) || {}) };
  if (d.config && d.config.pastor && !out.config.igreja.pastor) out.config.igreja.pastor = d.config.pastor;
  delete out.config.pastor;
  ['membros', 'criancas', 'entradas', 'despesas', 'eventos', 'usuarios', 'log', 'historia', 'patrimonio', 'fotos'].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
  if (!out.cultos || typeof out.cultos !== 'object') out.cultos = {};
  return out;
}
function lerJSON(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
function gravarJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
let db = normalizar({});

/* ---------- Sincronização com o Firestore ----------
   O app trabalha com o objeto `db` em memória. `salvar()` compara com a última
   versão vinda do servidor e envia só o que mudou (criar/alterar/apagar).       */
const estavel = v => (v && typeof v === 'object' && !Array.isArray(v)
  ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + estavel(v[k])).join(',') + '}'
  : Array.isArray(v) ? '[' + v.map(estavel).join(',') + ']' : JSON.stringify(v ?? null));
const COLECOES = ['membros', 'criancas', 'entradas', 'despesas', 'eventos', 'cultos', 'log', 'historia', 'patrimonio', 'fotos'];
// Estas três moram em documentos da coleção "config", com um prefixo no id
const PREFIXO = { historia: 'hist_', patrimonio: 'pat_', fotos: 'foto_' };
const carregado = new Set(); // coleções já recebidas do servidor
const baseVazia = () => ({ ...Object.fromEntries(COLECOES.map(c => [c, new Map()])), config: '' });
let base = baseVazia();
let unsubs = [];
const itensDe = col => (col === 'cultos' ? Object.entries(db.cultos) : db[col].map(x => [x.id, x]));
const podeGravar = col => ({ membros: edita('membros'), criancas: edita('criancas'), eventos: edita('eventos'), entradas: edita('financeiro'), despesas: edita('despesas'), cultos: edita('cultos'), log: !!usuario, historia: papel() === 'admin', patrimonio: papel() === 'admin', fotos: papel() === 'admin' })[col];
function restaurar(col) {
  const objs = [...base[col].entries()].map(([id, s]) => [id, JSON.parse(s)]);
  if (col === 'cultos') db.cultos = Object.fromEntries(objs); else db[col] = objs.map(([, o]) => o);
}
function salvar() {
  if (!usuario) return;
  const ops = [];
  COLECOES.forEach(col => {
    const atual = new Map(itensDe(col).map(([id, o]) => [id, estavel(o)]));
    let mudou = false;
    atual.forEach((s, id) => { if (base[col].get(id) !== s) mudou = true; });
    base[col].forEach((_, id) => { if (!atual.has(id)) mudou = true; });
    if (!mudou) return;
    if (!podeGravar(col)) { restaurar(col); return; }
    atual.forEach((s, id) => { if (base[col].get(id) !== s) ops.push(['set', col, id, JSON.parse(s)]); });
    base[col].forEach((_, id) => { if (!atual.has(id)) ops.push(['del', col, id]); });
    base[col] = atual;
  });
  // Só mexe na configuração depois de recebê-la do servidor, para nunca gravar o padrão por cima
  const cfg = estavel(db.config);
  if (carregado.has('config') && cfg !== base.config) {
    if (papel() === 'admin') { ops.push(['set', 'config', 'geral', JSON.parse(cfg)]); base.config = cfg; }
    else if (base.config) db.config = normalizarConfig(JSON.parse(base.config));
  }
  enviar(ops);
}
async function enviar(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const lote = writeBatch(fs);
    ops.slice(i, i + 400).forEach(([tipo, col, id, dados]) => {
      const ref = PREFIXO[col] ? doc(fs, 'config', PREFIXO[col] + id) : doc(fs, col, id);
      if (tipo === 'set') lote.set(ref, dados); else lote.delete(ref);
    });
    try { await lote.commit(); }
    catch (e) { console.error(e); toast(e.code === 'permission-denied' ? 'Sem permissão para salvar esta alteração.' : 'Não salvou na nuvem. Verifique a internet.', 'err'); }
  }
}
function normalizarConfig(d) { const b = vazio().config; const c = { ...b, ...(d || {}) }; c.igreja = { ...IGREJA_PADRAO, ...((d && d.igreja) || {}) }; return c; }
let renderTimer = 0, renderPendente = false;
function agendarRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    const a = document.activeElement;
    if (a && $('#view') && $('#view').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) { renderPendente = true; return; }
    if (usuario) { render(false); atualizarSino(); }
  }, 150);
}
document.addEventListener('focusout', () => { if (renderPendente) { renderPendente = false; agendarRender(); } });
function pararListeners() { unsubs.forEach(u => { try { u(); } catch (e) { /* ignorado */ } }); unsubs = []; carregado.clear(); Pasta.parar(); }
function iniciarListeners() {
  pararListeners();
  const erro = col => e => console.warn('Firestore', col, e.code);
  const chegou = (col, snap) => { if (!snap.metadata.fromCache) carregado.add(col); agendarRender(); Pasta.agendar(dadosPasta); if (col === 'config' || col === 'membros') guardarTesoureiros(); };
  const lista = col => snap => { db[col] = snap.docs.map(d => ({ ...d.data(), id: d.id })); base[col] = new Map(db[col].map(x => [x.id, estavel(x)])); chegou(col, snap); };
  const ouvir = (col, q) => unsubs.push(onSnapshot(q || collection(fs, col), lista(col), erro(col)));
  ouvir('membros'); ouvir('eventos');
  if (pode('criancas')) ouvir('criancas');
  if (pode('financeiro')) { ouvir('entradas'); ouvir('despesas'); }
  unsubs.push(onSnapshot(collection(fs, 'cultos'), snap => {
    db.cultos = {}; snap.docs.forEach(d => { db.cultos[d.id] = d.data(); });
    base.cultos = new Map(Object.entries(db.cultos).map(([k, v]) => [k, estavel(v)])); chegou('cultos', snap);
  }, erro('cultos')));
  // "config" guarda os dados da igreja (geral), a história (hist_…), o patrimônio (pat_…) e as fotos da igreja (foto_…)
  unsubs.push(onSnapshot(collection(fs, 'config'), snap => {
    const g = snap.docs.find(d => d.id === 'geral');
    if (g) { db.config = normalizarConfig(g.data()); base.config = estavel(db.config); }
    Object.entries(PREFIXO).forEach(([col, p]) => {
      db[col] = snap.docs.filter(d => d.id.startsWith(p)).map(d => ({ ...d.data(), id: d.id.slice(p.length) }));
      base[col] = new Map(db[col].map(x => [x.id, estavel(x)]));
    });
    aplicarFotos(!snap.metadata.fromCache);
    chegou('config', snap);
    if (!g && carregado.has('config') && papel() === 'admin') salvar();
  }, erro('config')));
  if (papel() === 'admin') {
    ouvir('log', query(collection(fs, 'log'), orderBy('t', 'desc'), limit(300)));
    unsubs.push(onSnapshot(collection(fs, 'users'), snap => { db.usuarios = snap.docs.map(d => ({ ...d.data(), id: d.id })); if (!snap.metadata.fromCache) carregado.add('users'); agendarRender(); guardarTesoureiros(); }, erro('users')));
  }
  unsubs.push(onSnapshot(doc(fs, 'users', usuario.id), s => {
    if (!s.exists()) return;
    const novo = { ...s.data(), id: s.id };
    const mudouPapel = novo.papel !== usuario.papel || novo.ativo !== usuario.ativo;
    const mudouGeral = !!novo.geral !== !!usuario.geral;
    usuario = novo; renderUser(); if (mudouGeral) agendarRender();
    if (mudouPapel) { if (!PAPEIS[novo.papel] || novo.papel === 'pendente' || novo.ativo === false) { pararListeners(); telaPendente(); } else { db = normalizar({}); iniciarListeners(); render(); } }
  }, erro('eu')));
}
let prefs = { tema: 'light', sidebar: 'aberta', lidas: [], notifNav: false, antecedencia: 30, notificados: {}, agenda: 'cal', ...lerJSON(KEY_PREF, {}) };
const salvarPrefs = () => gravarJSON(KEY_PREF, prefs);

const IG = () => db.config.igreja;
const enderecoCompleto = () => { const g = IG(); return `${g.endereco} – ${g.bairro}, ${g.cidade} – ${g.uf}, ${g.cep}`; };
const enderecoBusca = () => { const g = IG(); return `${g.endereco}, ${g.bairro}, ${g.cidade} - ${g.uf}, ${g.cep}`; };
const linkMaps = () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoBusca())}`;
const linkZap = tel => { const d = String(tel || '').replace(/\D/g, ''); return d.length >= 10 ? `https://wa.me/55${d}` : ''; };

/* ---------- Regras da agenda de cultos ----------
   Domingo 08:00–10:00  Escola Bíblica Dominical
   Domingo 19:30–21:00  1º Senhoras · 2º Senhores · 3º Celebração · 4º Ceia
                        (mês com 5 domingos: 3º e 4º Celebração, 5º Ceia)
   Quarta  19:30–21:00  Culto de Treinamento
   Sexta   19:30–21:00  Culto de Oração
   Sábado  07:00–08:00  Círculo de Oração                                   */
function domingosNoMes(y, m) { let c = 0; const d = new Date(y, m, 1); while (d.getMonth() === m) { if (d.getDay() === 0) c++; d.setDate(d.getDate() + 1); } return c; }
function tipoDomingoNoite(date) {
  const n = Math.floor((date.getDate() - 1) / 7) + 1;
  const seq = domingosNoMes(date.getFullYear(), date.getMonth()) >= 5
    ? ['senhoras', 'senhores', 'celebracao', 'celebracao', 'ceia']
    : ['senhoras', 'senhores', 'celebracao', 'ceia'];
  return seq[n - 1] || 'celebracao';
}
const cultosDoDia = date => programadosDoDia(date).map(ajustar);
function programadosDoDia(date) {
  const ds = iso(date), out = [];
  const add = (tipo, inicio, fim) => out.push({ key: `${ds}_${tipo}_${inicio.replace(':', '')}`, data: ds, tipo, inicio, fim, ...TIPOS_CULTO[tipo] });
  switch (date.getDay()) {
    case 0: add('ebd', '08:00', '10:00'); add(tipoDomingoNoite(date), '19:30', '21:00'); break;
    case 3: add('treinamento', '19:30', '21:00'); break;
    case 5: add('oracao', '19:30', '21:00'); break;
    case 6: add('circulo', '07:00', '08:00'); break;
  }
  return out;
}
function cultosDoMes(y, m) { const out = []; const d = new Date(y, m, 1); while (d.getMonth() === m) { out.push(...cultosDoDia(new Date(d))); d.setDate(d.getDate() + 1); } return out; }
const cultoPorKey = key => (key ? cultosDoDia(parse(key.slice(0, 10))).find(c => c.key === key) || null : null);
const horaEm = (ds, hhmm) => { const d = parse(ds); const [h, mi] = String(hhmm || '00:00').split(':').map(Number); d.setHours(h || 0, mi || 0, 0, 0); return d; };
const inicioDoCulto = c => horaEm(c.data, c.inicio);
const fimDoCulto = c => horaEm(c.data, c.fim);
function proximosCultos(n) {
  const agora = new Date(), out = [], d = hoje();
  for (let i = 0; i < 45 && out.length < n; i++) { for (const c of cultosValidos(new Date(d))) if (fimDoCulto(c) > agora) out.push(c); d.setDate(d.getDate() + 1); }
  return out.slice(0, n);
}
// No financeiro, um evento vale como um culto. O nome fica guardado no lançamento para não se perder se o evento for excluído
const chaveEvento = id => 'evento_' + id;
const eventoReuniao = e => ({ key: chaveEvento(e.id), data: e.data, inicio: e.inicio || '', nome: e.titulo, evento: true });
function reuniaoPorKey(key) {
  if (!String(key || '').startsWith('evento_')) return cultoPorKey(key);
  const e = db.eventos.find(x => chaveEvento(x.id) === key);
  return e ? eventoReuniao(e) : null;
}
const reunioesDoDia = ds => (ds ? [...db.eventos.filter(e => e.data === ds).map(eventoReuniao), ...cultosValidos(parse(ds))].sort((a, b) => a.inicio.localeCompare(b.inicio)) : []);
const nomeCulto = key => { if (!key) return ''; const c = reuniaoPorKey(key); return c ? c.nome : (db.entradas.find(e => e.cultoKey === key && e.evento) || {}).evento || ''; };
const marcaEvento = key => ({ evento: String(key || '').startsWith('evento_') ? nomeCulto(key) : undefined });
function relativo(d) {
  const ms = d - new Date();
  if (ms <= 0) return 'agora';
  const min = Math.round(ms / 60000);
  const dias = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - hoje()) / 86400000);
  if (min < 60) return `em ${min} min`;
  if (dias === 0) return `em ${Math.round(min / 60)} h`;
  if (dias === 1) return 'amanhã';
  return `em ${dias} dias`;
}

/* =====================================================================
   Autenticação (local, versão de teste)
   ===================================================================== */
let usuario = null;
const papel = () => (usuario ? usuario.papel : 'leitor');
const pode = rota => { const a = ACESSO[papel()] || []; return a === '*' || a.includes(rota); };
const edita = area => { const a = EDITA[papel()] || []; return a === '*' || a.includes(area); };
const ERROS_AUTH = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-login-credentials': 'E-mail ou senha incorretos.', 'auth/email-already-in-use': 'Este e-mail já tem conta. Use a opção "Entrar".',
  'auth/weak-password': 'Senha fraca: use pelo menos 6 caracteres.', 'auth/invalid-email': 'E-mail inválido.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.', 'auth/network-request-failed': 'Sem conexão com a internet.',
  'auth/operation-not-allowed': 'Esta forma de entrar ainda não foi ativada.', 'auth/requires-recent-login': 'Por segurança, saia e entre de novo antes de fazer isso.',
  'auth/missing-password': 'Informe a senha.', 'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere as janelas deste site e tente de novo.',
  'auth/credential-already-in-use': 'Essa conta Google já está ligada a outro usuário do sistema.', 'auth/provider-already-linked': 'Já existe uma conta Google vinculada.',
  'auth/account-exists-with-different-credential': 'Este e-mail já tem conta. Entre com a senha e vincule o Google em Configurações.', 'auth/unauthorized-domain': 'Este endereço não está liberado para entrar com o Google.',
  'auth/user-disabled': 'Esta conta foi desativada. Fale com o administrador.',
};
const msgAuth = e => ERROS_AUTH[e && e.code] || `Não foi possível concluir (${(e && e.code) || 'erro'}).`;
function registrar(acao, det = '') { db.log.unshift({ id: uid(), t: new Date().toISOString(), u: usuario ? usuario.nome : 'Sistema', acao, det }); if (db.log.length > 300) db.log.length = 300; }

/* =====================================================================
   Componentes de interface
   ===================================================================== */
/* Modal */
const modal = $('#modal'), mForm = $('#modalForm');
let mCtx = null;
function abrirModal({ titulo, corpo, rodape, aoSalvar, aoAbrir, acoes, largo }) {
  $('#modalTitle').textContent = titulo;
  $('#modalBody').innerHTML = corpo;
  $('#modalFoot').innerHTML = rodape ?? `<button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">${ic('check')} Salvar</button>`;
  modal.style.width = largo ? 'min(820px, calc(100vw - 24px))' : '';
  prepararListas(mForm);
  mCtx = { aoSalvar, acoes: acoes || {} };
  if (!modal.open) modal.showModal();
  $('#modalBody').scrollTop = 0;
  if (aoAbrir) aoAbrir(mForm);
}
function fecharModal() { if (modal.open) modal.close(); }
// O aviso de fechamento chega atrasado: se outra janela já abriu, não apaga a dela
modal.addEventListener('close', () => { if (!modal.open) mCtx = null; });
modal.addEventListener('click', e => { if (e.target === modal) fecharModal(); });
mForm.addEventListener('submit', async e => {
  e.preventDefault();
  if (!mCtx || !mCtx.aoSalvar) return fecharModal();
  const inv = mForm.querySelector('input:invalid, select:invalid, textarea:invalid'), pn = inv && inv.closest('[data-painel]');
  if (pn) mostrarPainel(pn.dataset.painel);
  if (!mForm.reportValidity()) return;
  const r = await mCtx.aoSalvar(Object.fromEntries(new FormData(mForm)), mForm);
  if (r !== false) fecharModal();
});
mForm.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { fecharModal(); return; }
  const a = e.target.closest('[data-mact]');
  if (a && mCtx && mCtx.acoes[a.dataset.mact]) { e.preventDefault(); mCtx.acoes[a.dataset.mact](Object.fromEntries(new FormData(mForm)), a); }
});

const campo = (rotulo, controle, cls = '') => `<label class="field ${cls}"><span class="fl">${rotulo}</span>${controle}</label>`;
const inp = (name, value = '', type = 'text', extra = '') => `<input name="${name}" type="${type}" value="${esc(value)}" ${extra}>`;
const sel = (name, opcoes, value, extra = '') => `<select name="${name}" ${extra}>${opcoes.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
const txt = (name, value = '', extra = '') => `<textarea name="${name}" ${extra}>${esc(value)}</textarea>`;
const pwField = (name, ac, extra = '') => `<span class="pw"><input name="${name}" type="password" minlength="6" autocomplete="${ac}" ${extra}><button type="button" data-act="verSenha" aria-label="Mostrar ou ocultar senha">${ic('eye')}</button></span>`;

/* Toasts */
function toast(msg, tipo = 'info') {
  const w = $('#toasts'), el = document.createElement('div');
  el.className = 'toast ' + tipo;
  el.innerHTML = `<span class="ti">${ic({ ok: 'check', err: 'x', warn: 'alert', info: 'bell' }[tipo] || 'bell')}</span><span>${esc(msg)}</span>`;
  w.appendChild(el);
  while (w.children.length > 4) w.firstChild.remove();
  // Fica por cima até de uma janela aberta
  if (w.showPopover) { w.popover = 'manual'; if (w.matches(':popover-open')) w.hidePopover(); w.showPopover(); }
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3600);
}

/* Tooltip */
const tipEl = $('#tip');
document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest('[data-tip]');
  const mini = document.body.classList.contains('sb-mini') && innerWidth > 900;
  if (!el || (el.hasAttribute('data-tip-mini') && !mini)) { tipEl.classList.remove('show'); return; }
  tipEl.textContent = el.getAttribute('data-tip');
  tipEl.classList.add('show');
  const r = el.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
  let x, y;
  if (el.closest('.sidebar')) { x = r.right + 12; y = r.top + r.height / 2 - th / 2; }
  else { x = r.left + r.width / 2 - tw / 2; y = r.top - th - 8; if (y < 8) y = r.bottom + 8; }
  tipEl.style.left = Math.max(8, Math.min(innerWidth - tw - 8, x)) + 'px';
  tipEl.style.top = Math.max(8, y) + 'px';
});
addEventListener('scroll', () => tipEl.classList.remove('show'), true);

/* Componentes pequenos */
const avatar = (nome, cls = '', foto = '') => `<span class="av ${cls}" >${foto && /^data:image\//.test(foto) ? `<img src="${esc(foto)}" alt="">` : esc(iniciais(nome))}</span>`;
const fotoDe = nome => { const mb = db.membros.find(x => x.nome === nome); return mb ? mb.foto || '' : ''; };
function imprimirHtml(html) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  f.onload = () => setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Não foi possível imprimir aqui.', 'warn'); } setTimeout(() => f.remove(), 3000); }, 350);
  f.srcdoc = html;
}
/* Reduz a foto para caber no banco (JPEG ~320px) */
function reduzirFoto(file) {
  return new Promise((ok, falha) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const lado = 320, s = Math.min(img.width, img.height), c = document.createElement('canvas');
      c.width = c.height = lado;
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, lado, lado);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
    img.src = url;
  });
}
const pill = (t, cor) => `<span class="pill" style="--p:${cor}"><i></i>${esc(t)}</span>`;
const vazioHtml = (icone, texto, extra = '') => `<div class="empty">${ic(icone)}<span>${texto}</span>${extra}</div>`;
const cardH = (_i, titulo, _a, _b, extra = '') => `<div class="card-h"><h2>${titulo}</h2><span class="sp"></span>${extra}</div>`;
const navMes = () => `
  <div class="month-nav">
    <button data-act="mesAnt" aria-label="Mês anterior">${ic('left')}</button>
    <strong>${MESES[ui.m]} ${ui.y}</strong>
    <button data-act="mesProx" aria-label="Próximo mês">${ic('right')}</button>
  </div>
  <button class="btn sm" data-act="mesAtual">Hoje</button>`;

/* Animação de números */

/* Contagem regressiva + relógio */

/* ---------- Gráficos (SVG próprios, funcionam offline) ---------- */
const niceMax = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };

/* ---------- Cartão de culto ---------- */
function statusCulto(c) {
  const agora = new Date(), ini = inicioDoCulto(c), fim = fimDoCulto(c), reg = temRegistro(db.cultos[c.key]);
  if (c.cancelado) return ['cancel', 'Não vai ter'];
  if (agora >= ini && agora < fim) return ['live', 'Ao vivo'];
  if (agora >= fim) return reg ? ['done', 'Realizado'] : ['miss', 'Sem registro'];
  if (c.data === iso(hoje())) return ['today', `Hoje · ${relativo(ini)}`];
  return ['', relativo(ini)];
}

/* =====================================================================
   Estado da interface
   ===================================================================== */
const ui = { y: hoje().getFullYear(), m: hoje().getMonth(), f: { tipo: '', busca: '', cat: '', depto: '', evt: 'proximos', mbusca: '', ames: '', abusca: '', cbusca: '', cano: '', log: '' }, adminTab: 'usuarios' };
let rotaAtual = 'painel';

function resumoMes(y, m) {
  const e = noMes(db.entradas, y, m), d = noMes(db.despesas, y, m);
  const diz = soma(e.filter(x => x.tipo === 'Dízimo')), tot = soma(e), des = soma(d);
  return { e, d, diz, ofe: tot - diz, tot, des, saldo: tot - des };
}
const mesesAtras = (n, y, m) => [...Array(n)].map((_, i) => { const d = new Date(y, m - (n - 1) + i, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
function saldoAte(y, m) { const lim = prefixoMes(y, m) + '-99'; return (Number(db.config.saldoInicial) || 0) + soma(db.entradas.filter(e => e.data <= lim)) - soma(db.despesas.filter(d => d.data <= lim)); }

/* =====================================================================
   PAINEL
   ===================================================================== */
const VERSICULOS = [
  ['Alegrei-me quando me disseram: Vamos à casa do Senhor.', 'Salmos 122.1'], ['O Senhor é o meu pastor; nada me faltará.', 'Salmos 23.1'],
  ['Servi ao Senhor com alegria e apresentai-vos a ele com canto.', 'Salmos 100.2'], ['Posso todas as coisas naquele que me fortalece.', 'Filipenses 4.13'],
  ['Oh! Quão bom e quão suave é que os irmãos vivam em união!', 'Salmos 133.1'], ['Orai sem cessar.', '1 Tessalonicenses 5.17'],
  ['Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia.', 'Salmos 46.1'], ['Até aqui nos ajudou o Senhor.', '1 Samuel 7.12'],
  ['Este é o dia que fez o Senhor; regozijemo-nos e alegremo-nos nele.', 'Salmos 118.24'], ['Eu e a minha casa serviremos ao Senhor.', 'Josué 24.15'],
];
function vPainel() {
  const t = hoje(), agora = new Date(), y = t.getFullYear(), m = t.getMonth(), fin = pode('financeiro');
  const dias = [...Array(7)].map((_, i) => { const d = new Date(t); d.setDate(d.getDate() + i); return { d, itens: itensDoDia(d), fora: cultosDoDia(d).filter(c => c.cancelado) }; });
  // Próximo compromisso, com o que já se sabe dele
  const diaP = dias.find(x => x.itens.some(i => i.ate > agora)), prox = diaP && diaP.itens.find(i => i.ate > agora), n = diaP ? diasAte(iso(diaP.d)) : 0;
  const reg = prox && prox.key ? db.cultos[prox.key] || {} : {};
  const ja = prox && prox.ini <= agora, falta = '<i>A definir</i>';
  const quando = !prox ? '' : ja ? 'Acontecendo agora' : `${n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : DIAS[diaP.d.getDay()]}${prox.hora ? ` às ${prox.hora}` : ''}`;
  const obs = !prox ? '' : [!ja && n === 0 && relativo(prox.ini), prox.fim && `termina às ${prox.fim}`].filter(Boolean).join(', ');
  const ficha = !prox ? [] : [[`Próximo ${prox.key ? 'culto' : 'evento'}`, esc(prox.nome)], ['Quando', quando, obs], ...(prox.key ? [['Pregador', esc(reg.pregador || '') || falta], ['Dirigente', esc(reg.dirigente || '') || falta]] : [['Local', esc(prox.local || '') || falta]])];
  const g = IG(), v = VERSICULOS[Math.floor(t.getTime() / 86400000) % VERSICULOS.length];
  const atalhos = [edita('financeiro') && ['novaEntrada', 'Novo recibo', 'receipt'], edita('financeiro') && ['lancarOferta', 'Lançar oferta', 'wallet'], edita('membros') && ['novoMembro', 'Novo membro', 'users'], edita('eventos') && ['novoEvento', 'Novo evento', 'calendar']].filter(Boolean);
  // Números
  const ativos = db.membros.filter(x => x.ativo !== false), novos = ativos.filter(x => String(x.desde || '').startsWith(String(y))).length;
  const d30 = new Date(t); d30.setDate(d30.getDate() - 30);
  const recentes = Object.entries(db.cultos).filter(([k, r]) => k.slice(0, 10) >= iso(d30) && k.slice(0, 10) <= iso(t) && !r.cancelado), com = recentes.filter(([, r]) => Number(r.presentes) > 0);
  const media = com.length ? Math.round(com.reduce((s, [, r]) => s + Number(r.presentes), 0) / com.length) : 0, visit = recentes.reduce((s, [, r]) => s + (Number(r.visitantes) || 0), 0);
  const r = fin ? resumoMes(y, m) : null, mes = MESES[m].toLowerCase();
  const nums = [pode('membros') && ['Membros ativos', ativos.length, novos ? `${novos} ${novos === 1 ? 'entrou' : 'entraram'} em ${y}` : ''],
    ['Presença por culto', media || '–', media ? 'média de 30 dias' : 'sem registro em 30 dias'], ['Visitantes', visit, 'em 30 dias'],
    r && ['Dízimos', brl(r.diz), `em ${mes}`], r && ['Ofertas', brl(r.ofe), `em ${mes}`], r && ['Saldo em caixa', brl(saldoAte(y, m)), `até ${mes}`, saldoAte(y, m) < 0 ? 'neg' : '']].filter(Boolean);
  // Últimos cultos
  const ult = []; for (let i = 0; i < 21 && ult.length < 6; i++) { const d = new Date(t); d.setDate(d.getDate() - i); cultosValidos(d).filter(c => fimDoCulto(c) < agora).reverse().forEach(c => ult.length < 6 && ult.push(c)); }
  const linhaC = c => { const g = db.cultos[c.key], tem = temRegistro(g), of = fin ? soma(ofertasDe(c.key)) : 0, d = parse(c.data); return `<tr class="clic" data-act="abrirCulto" data-key="${c.key}"><td><b>${fmtDM(c.data)}</b> <span class="muted">${DIAS_C[d.getDay()]}</span></td><td>${esc(c.nome)}${tem && g.pregador ? `<small>${esc(g.pregador)}</small>` : ''}</td>${tem ? `<td class="num ${Number(g.presentes) ? 'uc-p' : ''}">${Number(g.presentes) || '–'}</td>` : `<td class="num">${edita('cultos') ? `<button class="lnk" data-act="abrirCulto" data-key="${c.key}">Registrar</button>` : '–'}</td>`}${fin ? `<td class="num">${of ? brl(of) : '–'}</td>` : ''}</tr>`; };
  const pend = pendencias().filter(([, , a]) => !a.includes('abrirCulto'));
  const aniv = pessoasAniv().filter(x => diasProxAniv(x.nascimento) <= 14).sort((a, b) => diasProxAniv(a.nascimento) - diasProxAniv(b.nascimento));
  const evs = db.eventos.filter(e => e.data >= iso(t)).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 4);
  return `<div class="painel">
  <header class="capa"><div class="capa-t"><p>${DIAS[t.getDay()]}, ${t.getDate()} de ${mes} de ${y}</p><h1>${esc(g.nome)}</h1><p class="capa-s">${[esc(g.extensao), g.cidade && `em ${esc(g.cidade)}`, g.desde && `desde ${esc(g.desde)}`].filter(Boolean).join(', ')}${g.pastor ? `<br>Pastor ${esc(g.pastor.replace(/^pr\.?\s+|^pastor\s+/i, ''))}` : ''}</p><p class="capa-v">${v[0]} <span>${v[1]}</span></p></div>
    ${prox ? `<button class="capa-p" ${prox.alvo}>${ficha.map(([l, x, o]) => `<span class="cp"><small>${l}</small><b>${x}</b>${o ? `<small>${o}</small>` : ''}</span>`).join('')}</button>` : '<div class="capa-p"><span class="cp"><b>Nada marcado nos próximos sete dias</b></span></div>'}</header>
  ${atalhos.length ? `<nav class="atalhos" aria-label="Atalhos">${atalhos.map(([a, l, i]) => `<button data-act="${a}">${ic(i)}<span>${l}</span></button>`).join('')}</nav>` : ''}
  ${pend.length ? `<section class="quadro avisar"><h2>Para resolver</h2><ul class="pend">${pend.slice(0, 4).map(([x, b, a]) => `<li><span>${esc(x)}</span><button class="btn sm" ${a}>${b}</button></li>`).join('')}</ul></section>` : ''}
  <section><h2>Próximos sete dias</h2><div class="semana7">${dias.map(({ d, itens, fora }, i) => `<div class="s7 ${i === 0 ? 'hoje' : ''} ${itens.length + fora.length ? '' : 'nada'}"><div class="s7-d"><span>${i === 0 ? 'Hoje' : DIAS_C[d.getDay()]}</span><b>${d.getDate()}</b></div><div>${itens.map(x => `<button class="s7-i ${x.ate < agora ? 'foi' : ''}" style="--c:${x.cor}" ${x.alvo}><span>${esc(x.hora)}</span>${esc(x.curto || x.nome)}</button>`).join('')}${fora.map(c => `<button class="s7-i fora" data-act="abrirCulto" data-key="${c.key}"><span>Não vai ter</span><s>${esc(c.curto)}</s></button>`).join('')}</div></div>`).join('')}</div></section>
  <section class="n6">${numeros(nums)}</section>
  <div class="duas inicio">
    <div>
      <section class="quadro"><h2>Últimos cultos</h2>${ult.length ? `<div class="table-wrap"><table class="uc"><thead><tr><th>Dia</th><th>Culto</th><th class="num">Presentes</th>${fin ? '<th class="num">Oferta</th>' : ''}</tr></thead><tbody>${ult.map(linhaC).join('')}</tbody></table></div>` : '<p class="muted">Ainda não houve culto.</p>'}<p><a href="#cultos">Ver a agenda</a></p></section>
      ${fin ? `<section class="quadro"><h2>Caixa nos últimos seis meses <span class="chave"><i class="b-e"></i>Entrou <i class="b-s"></i>Saiu</span></h2>${barrasAno(mesesAtras(6, y, m).map(x => { const k = resumoMes(x.y, x.m); return { l: MESES_C[x.m], e: k.tot, s: k.des }; }))}<p><a href="#financeiro">Abrir o financeiro</a></p></section>` : ''}
    </div>
    <div>
      <section class="quadro"><h2>Próximos eventos</h2>${evs.length ? `<ul class="pend evs">${evs.map(e => `<li><button class="ev-l" data-act="editarEvento" data-id="${e.id}"><span class="ev-d"><b>${parse(e.data).getDate()}</b>${MESES_C[parse(e.data).getMonth()]}</span><span><b>${esc(e.titulo)}</b><small>${[DIAS[parse(e.data).getDay()], e.inicio && `às ${esc(e.inicio)}`].filter(Boolean).join(' ')}</small></span></button></li>`).join('')}</ul>` : `<p class="muted">Nenhum evento marcado.</p>${edita('eventos') ? '<p><button class="lnk" data-act="novoEvento">Marcar um evento</button></p>' : ''}`}</section>
      <section class="quadro"><h2>Aniversariantes</h2>${aniv.length ? `<ul class="pend">${aniv.slice(0, 6).map(x => { const k = diasProxAniv(x.nascimento), z = linkZap(x.telefone); return `<li><span class="who-cell">${avatar(x.nome, '', x.foto)}<span><b>${esc(x.nome)}</b><small>${k === 0 ? 'É hoje' : k === 1 ? 'Amanhã' : `Dia ${fmtDM(x.nascimento)}`}</small></span></span>${z ? `<a class="btn sm" href="${z}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted">Ninguém faz aniversário nos próximos quinze dias.</p>'}${pode('aniversarios') ? '<p><a class="lnk" href="#aniversarios">Ver todos os aniversariantes</a></p>' : ''}</section>
    </div>
  </div></div>`;
}

/* =====================================================================
   AGENDA DE CULTOS
   ===================================================================== */
function vCultos() {
  const y = ui.y, m = ui.m, hIso = iso(hoje()), modo = prefs.agenda === 'lista' ? 'lista' : 'cal';
  const evs = {}; db.eventos.forEach(e => { (evs[e.data] = evs[e.data] || []).push(e); });
  const lista = cultosDoMes(y, m).map(c => { const r = db.cultos[c.key], [st, tx] = statusCulto(c); return `<tr class="clic ${c.cancelado ? 'cancelado' : ''}" data-act="abrirCulto" data-key="${c.key}"><td><b>${fmtDM(c.data)}</b> <span class="muted">${DIAS_C[parse(c.data).getDay()]}, ${c.inicio}</span></td><td>${pill(c.nome, c.cor)}</td><td class="opc">${esc((r && r.pregador) || '')}</td><td class="num opc">${(r && r.presentes) || ''}</td><td class="muted ${st === 'miss' ? 'falta' : ''}">${esc(tx)}</td></tr>`; }).join('');
  const tabela = `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Culto</th><th class="opc">Pregador</th><th class="num opc">Presentes</th><th>Situação</th></tr></thead><tbody>${lista}</tbody></table></div>`;
  let cells = DIAS_C.map(d => `<div class="dow">${d}</div>`).join('');
  const ini = new Date(y, m, 1 - new Date(y, m, 1).getDay()), ult = new Date(y, m + 1, 0), fim = new Date(y, m + 1, 6 - ult.getDay());
  for (let d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) {
    const ds = iso(d);
    cells += `<div class="day ${d.getMonth() !== m ? 'out' : ''} ${ds === hIso ? 'is-today' : ''}"><span class="n">${d.getDate()}</span>${cultosDoDia(new Date(d)).map(c => `<button class="ev-chip ${c.cancelado ? 'cancelado' : ''}" style="--c:${c.cor}" data-act="abrirCulto" data-key="${c.key}" data-tip="${esc(c.nome)}, ${c.cancelado ? `não vai ter${c.motivo ? `: ${esc(c.motivo)}` : ''}` : `${c.inicio} às ${c.fim}`}">${c.inicio} ${esc(c.curto)}</button>`).join('')}${(evs[ds] || []).map(e => `<button class="ev-chip evt" data-act="editarEvento" data-id="${e.id}" data-tip="${esc(e.titulo)}">${esc(e.inicio || '')} ${esc(e.titulo)}</button>`).join('')}</div>`;
  }
  return `
  ${cab('Agenda', edita('eventos') ? `<button class="btn primary" data-act="novoEvento">Novo evento</button>` : '', 'agenda')}
  <div class="toolbar no-print">${navMes()}<span class="sp"></span><div class="seg-c so-pc"><button class="${modo === 'cal' ? 'on' : ''}" data-act="agendaModo" data-modo="cal">Mês</button><button class="${modo === 'lista' ? 'on' : ''}" data-act="agendaModo" data-modo="lista">Lista</button></div></div>
  ${modo === 'cal' ? `<div class="cal">${cells}</div><div class="cal-list">${tabela}</div>` : tabela}`;
}

/* Dízimos e ofertas de um culto ou evento, com os botões para lançar */
function entradasDaReuniao(key, oque, aviso = '') {
  if (!pode('financeiro')) return '';
  const ents = key ? db.entradas.filter(e => e.cultoKey === key) : [];
  return `<div class="reuniao"><div class="sec-t">Dízimos e ofertas ${oque}</div>${edita('financeiro') ? `<div class="toolbar"><button type="button" class="btn" data-mact="oferta">${key && ofertasDe(key).length ? 'Abrir a oferta' : 'Lançar oferta'}</button><button type="button" class="btn" data-mact="dizimo">Lançar dízimo</button></div>` : ''}${ents.length ? `<div class="table-wrap"><table><thead><tr><th>Tipo</th><th>Nome</th><th class="num">Valor</th></tr></thead><tbody>${ents.map(e => `<tr><td>${pill(e.tipo === 'Oferta' ? 'Oferta' : rotuloTipo(e.tipo), COR_ENTRADA[e.tipo] || '#64748b')}</td><td>${ehOferta(e) ? '—' : esc(e.nome || '—')}</td><td class="num">${brl(e.valor)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2">Total arrecadado</td><td class="num">${brl(soma(ents))}</td></tr></tfoot></table></div>` : `<p class="muted">${aviso || 'Nada lançado ainda.'}</p>`}</div>`;
}
function abrirCulto(key) {
  const c = cultoPorKey(key); if (!c) return;
  const r = db.cultos[key] || {}, d = parse(c.data), ro = !edita('cultos');
  const pregadores = db.membros.filter(mb => OBREIROS.includes(mb.cargo)).map(mb => mb.nome);
  const fin = entradasDaReuniao(key, 'deste culto');
  const [st, stTxt] = statusCulto(c);
  const mudar = ro ? '' : '<button type="button" class="btn sm" data-mact="mudar">Mudar ou cancelar</button>';
  if (c.cancelado) {
    return abrirModal({
      titulo: 'Culto',
      corpo: `<div class="culto-head" style="--c1:${c.cor}"><div><b>${esc(c.nome)}</b><small>${DIAS[d.getDay()]}, ${fmtData(c.data)}</small></div></div><div class="aviso"><b>Não vai ter culto neste dia</b>${c.motivo ? `<p>${esc(c.motivo)}</p>` : ''}</div>`,
      rodape: `${ro ? '' : '<button type="button" class="btn" data-mact="mudar">Mudar</button>'}<span class="sp"></span><button type="button" class="btn primary" data-close>Fechar</button>`,
      acoes: { mudar: () => abrirAjuste(key) },
    });
  }
  abrirModal({
    titulo: 'Culto',
    corpo: `
      <div class="culto-head" style="--c1:${c.cor};--c2:${c.cor2}"><span class="cc-ic">${ic(c.ic)}</span><div style="flex:1"><b>${esc(c.nome)}</b><small>${DIAS[d.getDay()]}, ${fmtData(c.data)} · ${c.inicio} às ${c.fim}</small></div><span class="cc-st ${st === 'today' ? '' : st}">${esc(stTxt)}</span>${mudar}</div>
      <fieldset class="fs" ${ro ? 'disabled' : ''}><div class="form-grid">
        ${campo('Dirigente', inp('dirigente', r.dirigente, 'text', 'list="lstPreg"'))}
        ${campo('Pregador / Preletor', inp('pregador', r.pregador, 'text', 'list="lstPreg"'))}
        ${campo('Tema / Texto bíblico', inp('tema', r.tema, 'text', 'placeholder="Ex.: João 3:16"'), 'full')}
        ${campo('Presentes', inp('presentes', r.presentes, 'number', 'min="0" inputmode="numeric"'))}
        ${campo('Visitantes', inp('visitantes', r.visitantes, 'number', 'min="0" inputmode="numeric"'))}
        ${campo('Observações', txt('obs', r.obs), 'full')}
      </div></fieldset>
      <datalist id="lstPreg">${pregadores.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
      ${fin}`,
    rodape: ro ? `<button type="button" class="btn" data-close>Fechar</button>` : `
      ${temRegistro(db.cultos[key]) ? `<button type="button" class="btn danger" data-mact="limpar">${ic('trash')} Limpar</button>` : ''}
      <span class="sp"></span><button type="button" class="btn" data-close>Fechar</button>
      <button type="submit" class="btn primary">${ic('check')} Salvar registro</button>`,
    aoSalvar: dados => { salvarCulto(key, dados); registrar('Registrou culto', `${c.nome} ${fmtDM(c.data)}`); salvar(); toast('Registro do culto salvo.', 'ok'); render(); },
    acoes: {
      mudar: dados => { salvarCulto(key, dados, true); salvar(); abrirAjuste(key); },
      oferta: dados => { salvarCulto(key, dados, true); salvar(); abrirOferta(key); },
      dizimo: dados => { salvarCulto(key, dados, true); salvar(); abrirEntrada(null, { cultoKey: key, data: c.data }); },
      limpar: () => { if (confirm('Apagar o registro deste culto?')) { const aj = ajustesDe(db.cultos[key]); if (Object.keys(aj).length) db.cultos[key] = aj; else delete db.cultos[key]; registrar('Limpou registro de culto', `${c.nome} ${fmtDM(c.data)}`); salvar(); fecharModal(); render(); toast('Registro removido.', 'ok'); } },
    },
  });
}
function salvarCulto(key, d, silencioso) {
  const reg = { dirigente: (d.dirigente || '').trim(), pregador: (d.pregador || '').trim(), tema: (d.tema || '').trim(), presentes: d.presentes === '' || d.presentes == null ? '' : Number(d.presentes), visitantes: d.visitantes === '' || d.visitantes == null ? '' : Number(d.visitantes), obs: (d.obs || '').trim() };
  const aj = ajustesDe(db.cultos[key]);
  if (temRegistro(reg) || Object.keys(aj).length) db.cultos[key] = { ...reg, ...aj }; else if (!silencioso) delete db.cultos[key];
}

/* =====================================================================
   DÍZIMOS E OFERTAS
   ===================================================================== */
function vFinanceiro() {
  const y = ui.y, m = ui.m, r = resumoMes(y, m);
  const doze = mesesAtras(12, y, m).map(x => { const k = resumoMes(x.y, x.m); return { l: MESES_C[x.m], e: k.tot, s: k.des }; });
  const tipo = TIPOS_ENTRADA.map(t => [rotuloTipo(t), soma(r.e.filter(e => e.tipo === t))]).filter(p => p[1] > 0).sort((a, b) => b[1] - a[1]);
  const cat = CAT_DESPESA.map(c => [c, soma(r.d.filter(d => d.categoria === c))]).filter(p => p[1] > 0).sort((a, b) => b[1] - a[1]);
  const meta = Number(db.config.meta) || 0;
  return `
  ${cab('Financeiro', '', 'financeiro')}
  <div class="toolbar no-print">${navMes()}</div>
  ${numeros([['Entrou', brl(r.tot), meta ? `${Math.round(r.tot / meta * 100)}% da meta de ${brl(meta)}` : ''], ['Saiu', brl(r.des)], ['Resultado do mês', brl(r.saldo), '', r.saldo < 0 ? 'neg' : ''], ['Saldo em caixa', brl(saldoAte(y, m)), `até o fim de ${MESES[m].toLowerCase()}`]])}
  <section><h2>Últimos doze meses <span class="chave"><i class="b-e"></i>Entrou <i class="b-s"></i>Saiu</span></h2>${barrasAno(doze)}</section>
  <div class="duas iguais"><section><h2>De onde veio</h2>${barrasH(tipo)}</section><section><h2>Para onde foi</h2>${barrasH(cat)}</section></div>`;
}
function tabEntradas() {
  const q = norm(ui.f.busca), ed = edita('financeiro');
  const linhas = noMes(db.entradas, ui.y, ui.m).filter(e => !ehOferta(e) && (!ui.f.tipo || e.tipo === ui.f.tipo) && (!q || norm(`${e.nome} ${e.numero || ''}`).includes(q)));
  if (!linhas.length) return vazioHtml('wallet', ui.f.tipo || q ? 'Nenhum recibo com esse filtro.' : `Nenhum recibo em ${MESES[ui.m].toLowerCase()} de ${ui.y}.`);
  const grupos = new Map(); linhas.forEach(e => { const k = e.recibo || e.id; grupos.set(k, [...(grupos.get(k) || []), e]); });
  const rows = [...grupos.values()].sort((a, b) => b[0].data.localeCompare(a[0].data) || (b[0].numero || 0) - (a[0].numero || 0));
  return `<div class="table-wrap"><table>
    <thead><tr><th class="opc">Recibo</th><th>Data</th><th>Recebido de</th><th class="opc">Referente a</th><th class="opc">Forma</th><th class="num">Valor</th><th><span class="sr">Ações</span></th></tr></thead>
    <tbody>${rows.map(g => { const e = g[0]; return `<tr><td class="opc muted">${e.numero ? numRecibo(e.numero) : ''}</td><td>${fmtDM(e.data)}</td><td>${e.membroId && pode('membros') ? `<a href="#membro/${e.membroId}">${esc(e.nome)}</a>` : esc(e.nome || 'Anônimo')}<small class="so-cel">${g.map(x => esc(rotuloTipo(x.tipo))).join(', ')}</small></td><td class="opc">${g.map(x => esc(rotuloTipo(x.tipo))).join(', ')}</td><td class="opc muted">${esc(e.forma)}</td><td class="num"><b>${brl(soma(g))}</b></td>
      <td class="actions"><button class="btn ico" data-act="recibo" data-id="${e.id}" data-tip="Imprimir recibo" aria-label="Imprimir recibo">${ic('printer')}</button>${ed ? `<button class="btn ico" data-act="editarEntrada" data-id="${e.id}" data-tip="Editar" aria-label="Editar">${ic('edit')}</button><button class="btn ico" data-act="excluirEntrada" data-id="${e.id}" data-tip="Excluir" aria-label="Excluir">${ic('trash')}</button>` : ''}</td></tr>`; }).join('')}</tbody>
    <tfoot><tr><td class="opc"></td><td colspan="2">${rows.length === 1 ? '1 recibo' : `${rows.length} recibos`}</td><td class="opc"></td><td class="opc"></td><td class="num">${brl(soma(linhas))}</td><td></td></tr></tfoot></table></div>`;
}
const ultimaDoDia = ds => { const l = reunioesDoDia(ds); return l.length ? l[l.length - 1].key : ''; };
function opcoesCultos(ds, selecionado) {
  const lista = reunioesDoDia(ds);
  // O que já estava escolhido continua na lista, mesmo se mudou de dia, foi cancelado ou excluído
  if (selecionado && !lista.some(c => c.key === selecionado)) { const c = reuniaoPorKey(selecionado) || { key: selecionado, inicio: '', nome: nomeCulto(selecionado) }; if (c.nome) lista.push(c); }
  return `<option value="">Nenhum culto ou evento</option>` + lista.map(c => `<option value="${esc(c.key)}" ${c.key === selecionado ? 'selected' : ''}>${esc(c.nome)}${c.inicio ? ` (${esc(c.inicio)})` : ''}</option>`).join('');
}
/* ---------- Tesoureiros (arrecadador do recibo) ----------
   Vale quem está marcado na ficha de membro e quem tem acesso de tesoureiro no sistema.
   Só o administrador enxerga as contas, então ele deixa os nomes em config.tesoureiros para os outros. */
const nomeDaConta = u => String((db.membros.find(m => m.id && m.id === u.membroId) || u).nome || '').trim();
const contasTesoureiro = () => db.usuarios.filter(u => u.papel === 'tesoureiro' && u.ativo !== false).map(nomeDaConta).filter(Boolean).sort((a, b) => a.localeCompare(b));
function tesoureiros() {
  const nomes = [...db.membros.filter(m => m.tesoureiro && m.ativo !== false).map(m => m.nome), ...(papel() === 'admin' ? contasTesoureiro() : db.config.tesoureiros || []), ...(papel() === 'tesoureiro' ? [nomeDaConta(usuario)] : [])];
  const vistos = new Set();
  return nomes.filter(n => { const k = norm(n); if (!k || vistos.has(k)) return false; vistos.add(k); return true; }).sort((a, b) => a.localeCompare(b));
}
function guardarTesoureiros() {
  if (papel() !== 'admin' || !carregado.has('config') || !carregado.has('users') || !carregado.has('membros')) return;
  const n = contasTesoureiro(); if (JSON.stringify(n) === JSON.stringify(db.config.tesoureiros || [])) return;
  db.config.tesoureiros = n; salvar();
}
function abrirEntrada(id, pre = {}) {
  if (!edita('financeiro')) return;
  const e = id ? db.entradas.find(x => x.id === id) : { data: iso(hoje()), forma: 'Dinheiro', ...pre };
  if (!e) return;
  const grupo = id ? doRecibo(e) : [], numero = e.numero || proximoRecibo();
  // Um tesoureiro só: já vem preenchido. Mais de um: vem quem está usando, se for um deles; senão, a pessoa marca
  const tes = tesoureiros(), eu = tes.find(n => norm(n) === norm(nomeDaConta(usuario)));
  const arrecadador = id ? e.arrecadador || '' : tes.length === 1 ? tes[0] : eu || '';
  const de = t => grupo.find(x => x.tipo === t) || {};
  // Nomes repetidos ganham o telefone ao lado, para o dízimo ir para a pessoa certa
  const conta = {}; db.membros.forEach(m => { conta[m.nome] = (conta[m.nome] || 0) + 1; });
  const opcoes = new Map(db.membros.filter(m => m.ativo !== false || m.id === e.membroId).sort((a, b) => a.nome.localeCompare(b.nome)).map(m => [conta[m.nome] > 1 ? `${m.nome} (${m.telefone || m.cargo || m.id})` : m.nome, m.id]));
  const nomeAtual = ([...opcoes].find(([, i]) => i === e.membroId) || [e.nome || ''])[0];
  const linha = ([t, r]) => { const l = de(t); return `<div class="tl"><label class="tl-r" for="v_${t}">${r}</label><input name="obs_${t}" value="${esc(l.obs || '')}" aria-label="Detalhe de ${r}" autocomplete="off"><span class="tl-v"><span>R$</span><input id="v_${t}" name="val_${t}" value="${l.valor ? dinheiroBR(l.valor) : ''}" inputmode="decimal" autocomplete="off" data-valor></span></div>`; };
  abrirModal({
    titulo: id ? `Recibo nº ${numRecibo(numero)}` : 'Novo recibo',
    largo: true,
    corpo: `<div class="talao">
      ${cabTela('TESOURARIA GERAL', 'Nº ' + numRecibo(numero))}
      <div class="tl tl-de"><label class="tl-r" for="r_nome">Recebi de</label><input id="r_nome" name="nome" value="${esc(nomeAtual)}" list="lstRecibo" autocomplete="off" placeholder="Nome do membro ou visitante"><datalist id="lstRecibo">${[...opcoes.keys()].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
      <p class="tl-ref">Referente a sua contribuição de:</p>
      ${LINHAS_RECIBO.map(linha).join('')}
      ${OUTRAS_LINHAS.filter(([t]) => de(t).id).map(linha).join('')}
      <div class="tl-total"><span>Total</span><output id="r_total">R$ 0,00</output></div>
      <div class="tl-pe">${campo('Data', inp('data', e.data, 'date', 'required'))}${campo('Forma de pagamento', sel('forma', FORMAS, e.forma))}${campo('Culto ou evento', `<select name="cultoKey">${opcoesCultos(e.data, e.cultoKey)}</select>`)}<div class="field"><label class="fl" for="r_arr">Arrecadador</label><input id="r_arr" name="arrecadador" value="${esc(arrecadador)}" autocomplete="off" placeholder="${tes.length > 1 ? 'Marque ou escreva um nome' : 'Escreva o nome'}">${tes.length ? `<div class="tes" role="group" aria-label="Tesoureiros">${tes.map(n => `<button type="button" data-tes="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}</div></div>
    </div>`,
    rodape: '<button type="button" class="btn" data-close>Cancelar</button><span class="sp"></span><button type="button" class="btn" data-mact="imprimir">Salvar e imprimir</button><button type="submit" class="btn primary">Salvar recibo</button>',
    acoes: { imprimir: () => { mForm.dataset.imprimir = '1'; mForm.requestSubmit(); } },
    aoAbrir: f => {
      delete f.dataset.imprimir;
      const somar = () => { $('#r_total').textContent = brl($$('[data-valor]', f).reduce((s, i) => s + (lerValor(i.value) || 0), 0)); };
      $$('[data-valor]', f).forEach(i => {
        i.addEventListener('input', () => { i.removeAttribute('aria-invalid'); somar(); });
        i.addEventListener('blur', () => { const v = lerValor(i.value); if (v) i.value = dinheiroBR(v); });
      });
      f.data.addEventListener('change', () => { f.cultoKey.innerHTML = opcoesCultos(f.data.value, id ? '' : ultimaDoDia(f.data.value)); });
      if (!id && !e.cultoKey) f.cultoKey.value = ultimaDoDia(e.data);
      const marcar = () => $$('[data-tes]', f).forEach(b => b.setAttribute('aria-pressed', norm(b.dataset.tes) === norm(f.arrecadador.value)));
      $$('[data-tes]', f).forEach(b => b.addEventListener('click', () => { f.arrecadador.value = b.dataset.tes; marcar(); }));
      f.arrecadador.addEventListener('input', marcar); marcar();
      somar();
      if (!id) f.nome.focus();
    },
    aoSalvar: f => {
      const imprimir = mForm.dataset.imprimir === '1'; delete mForm.dataset.imprimir;
      const linhas = [...LINHAS_RECIBO, ...OUTRAS_LINHAS].map(([t]) => ({ t, txt: String(f['val_' + t] || '').trim(), obs: String(f['obs_' + t] || '').trim() }));
      const ruim = linhas.find(l => l.txt && !(lerValor(l.txt) > 0));
      if (ruim) { const i = mForm.elements['val_' + ruim.t]; i.setAttribute('aria-invalid', 'true'); i.focus(); toast(`O valor de ${rotuloTipo(ruim.t)} não é um número.`, 'warn'); return false; }
      const cheias = linhas.filter(l => l.txt);
      if (!cheias.length) { toast('Preencha pelo menos um valor.', 'warn'); mForm.elements.val_Dízimo.focus(); return false; }
      const digitado = f.nome.trim(), membroId = opcoes.get(digitado) || '', mb = db.membros.find(x => x.id === membroId);
      const recibo = e.recibo || uid(), nome = mb ? mb.nome : digitado || 'Anônimo';
      const novas = cheias.map(l => ({ id: de(l.t).id || uid(), recibo, numero, data: f.data, tipo: l.t, membroId, nome, valor: lerValor(l.txt), forma: f.forma, cultoKey: f.cultoKey || '', ...marcaEvento(f.cultoKey), obs: l.obs, arrecadador: f.arrecadador.trim() }));
      const antigos = new Set(grupo.map(x => x.id));
      db.entradas = [...db.entradas.filter(x => !antigos.has(x.id)), ...novas];
      registrar(id ? 'Editou recibo' : 'Lançou recibo', `nº ${numRecibo(numero)}, ${nome}, ${brl(soma(novas))}`);
      salvar(); toast(`Recibo nº ${numRecibo(numero)} salvo: ${brl(soma(novas))}.`, 'ok');
      if (rotaAtual === 'entradas') { const [yy, mm] = f.data.split('-').map(Number); ui.y = yy; ui.m = mm - 1; }
      render();
      if (imprimir) imprimirRecibo(novas[0].id);
    },
  });
}
function recibo(id) { imprimirRecibo(id); }

/* =====================================================================
   DESPESAS
   ===================================================================== */
function vDespesas() {
  return `
  ${cab('Financeiro', edita('despesas') ? `<button class="btn primary" data-act="novaDespesa">Lançar despesa</button>` : '', 'financeiro')}
  <div class="toolbar no-print">${navMes()}<span class="sp"></span>${sel('fcat', [['', 'Todas as categorias'], ...CAT_DESPESA], ui.f.cat, 'data-filter="cat" aria-label="Filtrar por categoria"')}</div>
  <div id="part">${tabDespesas()}</div>`;
}
function tabDespesas() {
  const ed = edita('despesas');
  const rows = noMes(db.despesas, ui.y, ui.m).filter(d => !ui.f.cat || d.categoria === ui.f.cat).sort((a, b) => b.data.localeCompare(a.data));
  if (!rows.length) return vazioHtml('receipt', `Nenhuma despesa em ${MESES[ui.m].toLowerCase()} de ${ui.y}.`);
  return `<div class="table-wrap"><table>
    <thead><tr><th>Data</th><th>Descrição</th><th class="opc">Categoria</th><th class="opc">Forma</th><th class="num">Valor</th><th><span class="sr">Ações</span></th></tr></thead>
    <tbody>${rows.map(d => `<tr><td>${fmtDM(d.data)}</td><td>${esc(d.descricao)}<small class="so-cel">${esc(d.categoria)}</small></td><td class="opc">${esc(d.categoria)}</td><td class="opc muted">${esc(d.forma)}</td><td class="num"><b>${brl(d.valor)}</b></td><td class="actions">${ed ? `<button class="btn ico" data-act="editarDespesa" data-id="${d.id}" data-tip="Editar" aria-label="Editar">${ic('edit')}</button><button class="btn ico" data-act="excluirDespesa" data-id="${d.id}" data-tip="Excluir" aria-label="Excluir">${ic('trash')}</button>` : ''}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="2">Total</td><td class="opc"></td><td class="opc"></td><td class="num">${brl(soma(rows))}</td><td></td></tr></tfoot></table></div>`;
}
function abrirDespesa(id) {
  if (!edita('despesas')) return;
  const d = id ? db.despesas.find(x => x.id === id) : { data: iso(hoje()), categoria: 'Energia', forma: 'Dinheiro' };
  if (!d) return;
  abrirModal({
    titulo: id ? 'Editar despesa' : 'Nova despesa',
    corpo: `<div class="form-grid">
      ${campo('Data *', inp('data', d.data, 'date', 'required'))}
      ${campo('Categoria', sel('categoria', CAT_DESPESA, d.categoria))}
      ${campo('Descrição *', inp('descricao', d.descricao || '', 'text', 'required placeholder="Ex.: Conta de energia – outubro"'), 'full')}
      ${campo('Valor (R$) *', inp('valor', d.valor ?? '', 'number', 'required min="0.01" step="0.01" inputmode="decimal"'))}
      ${campo('Forma de pagamento', sel('forma', FORMAS, d.forma))}
    </div>`,
    aoSalvar: f => {
      const valor = Number(f.valor); if (!(valor > 0)) { toast('Informe um valor maior que zero.', 'warn'); return false; }
      const reg = { id: id || uid(), data: f.data, categoria: f.categoria, descricao: f.descricao.trim(), valor: Math.round(valor * 100) / 100, forma: f.forma };
      if (id) db.despesas[db.despesas.findIndex(x => x.id === id)] = reg; else db.despesas.push(reg);
      registrar(id ? 'Editou despesa' : 'Lançou despesa', `${reg.descricao} ${brl(reg.valor)}`);
      salvar(); toast('Despesa salva.', 'ok'); render();
    },
  });
}

/* =====================================================================
   MEMBROS
   ===================================================================== */
function vMembros() {
  return `
  ${cab('Membros', edita('membros') ? `<button class="btn primary" data-act="novoMembro">Cadastrar membro</button>` : '', 'membros')}
  <div class="toolbar no-print">
    <input type="search" class="cresce" placeholder="Buscar por nome, telefone ou cargo" value="${esc(ui.f.mbusca)}" data-filter="mbusca" aria-label="Buscar membro">
    ${sel('fdep', [['', 'Todos os departamentos'], ...DEPTOS], ui.f.depto, 'data-filter="depto" aria-label="Departamento"')}
    ${sel('fsit', [['ativos', 'Ativos'], ['inativos', 'Inativos'], ['todos', 'Ativos e inativos']], ui.f.sit || 'ativos', 'data-filter="sit" aria-label="Situação"')}
  </div>
  <div id="part">${tabMembros()}</div>`;
}
function filtrarMembros() {
  const q = norm(ui.f.mbusca), s = ui.f.sit || 'ativos';
  return db.membros.filter(mb => (s === 'todos' || (mb.ativo !== false) === (s === 'ativos')) && (!ui.f.depto || mb.departamento === ui.f.depto) && (!q || norm(`${mb.nome} ${mb.telefone} ${mb.cargo}`).includes(q))).sort((a, b) => a.nome.localeCompare(b.nome));
}
const idade = ds => { if (!ds) return null; const n = parse(ds), t = hoje(); let a = t.getFullYear() - n.getFullYear(); if (t.getMonth() < n.getMonth() || (t.getMonth() === n.getMonth() && t.getDate() < n.getDate())) a--; return a; };
const anosDesde = ds => { const a = idade(ds); return a === null ? null : Math.max(0, a); };
function diasProxAniv(ds) {
  if (!ds) return null;
  const n = parse(ds), t = hoje();
  let p = new Date(t.getFullYear(), n.getMonth(), n.getDate());
  if (p < t) p = new Date(t.getFullYear() + 1, n.getMonth(), n.getDate());
  return Math.round((p - t) / 86400000);
}
function tabMembros() {
  const rows = filtrarMembros();
  if (!rows.length) return vazioHtml('users', db.membros.length ? 'Ninguém com esse filtro.' : 'Nenhum membro cadastrado ainda. Cada membro que você cadastrar ganha uma pasta própria no computador.');
  return `<div class="table-wrap"><table>
    <thead><tr><th>Nome</th><th class="opc">Cargo</th><th class="opc">Departamento</th><th class="opc">Telefone</th></tr></thead>
    <tbody>${rows.map(mb => `<tr class="clic" data-act="irPara" data-v="membro/${mb.id}"><td><a class="who-cell" href="#membro/${mb.id}">${avatar(mb.nome, '', mb.foto)}<span><b>${esc(mb.nome)}</b>${mb.ativo === false ? '<small>Inativo</small>' : `<small class="so-cel">${esc(mb.cargo || '')}</small>`}</span></a></td><td class="opc">${esc(mb.cargo || '')}</td><td class="opc">${esc(mb.departamento || '')}</td><td class="opc">${esc(mb.telefone || '')}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted conta">${rows.length === 1 ? '1 pessoa' : `${rows.length} pessoas`}</p>`;
}

/* ---------- Perfil do membro ---------- */
function vPerfil(id) {
  const mb = db.membros.find(x => x.id === id);
  if (!mb) return vazioHtml('user', db.membros.length ? 'Este membro não existe mais.' : 'Carregando…', '<a class="btn" href="#membros">Ver membros</a>');
  const zap = linkZap(mb.telefone), ed = edita('membros'), fin = pode('financeiro'), anos = idade(mb.nascimento);
  const guias = [['dados', 'Dados'], ['igreja', 'Vida na igreja'], ...(fin ? [['contribuicoes', 'Contribuições']] : []), ['cultos', 'Cultos'], ...(pode('membros') ? [['arquivos', 'Arquivos']] : [])];
  const guia = guias.some(g => g[0] === rotaSub) ? rotaSub : 'dados';
  const linhas = l => `<dl class="ficha">${l.map(([r, v]) => `<div><dt>${r}</dt><dd>${v ? esc(v) : '<span class="muted">Não informado</span>'}</dd></div>`).join('')}</dl>`;
  const corpo = {
    dados: () => linhas([['Nascimento', mb.nascimento ? `${fmtData(mb.nascimento)} (${anos} anos)` : ''], ['Sexo', mb.sexo], ['Estado civil', mb.estadoCivil], ['Cônjuge', mb.conjuge], ['Profissão', mb.profissao], ['Telefone', mb.telefone], ['E-mail', mb.email], ['Endereço', mb.endereco]]) + (mb.obs ? `<h3>Observações</h3><p class="texto">${esc(mb.obs)}</p>` : ''),
    igreja: () => {
      const tempo = [[mb.conversao, 'Conversão'], [mb.batismo, 'Batismo nas águas'], [mb.batismoES, 'Batismo no Espírito Santo'], [mb.desde, 'Entrou para a igreja']].filter(x => x[0]).sort((a, b) => a[0].localeCompare(b[0]));
      return linhas([['Cargo', mb.cargo], ['Função', mb.tesoureiro ? 'Tesouraria' : ''], ['Departamento', mb.departamento], ['Ministérios', mb.ministerios]]) + `<h3>Caminhada</h3>${tempo.length ? `<ol class="linha">${tempo.map(([d, t]) => `<li><time>${fmtData(d)}</time><b>${t}</b></li>`).join('')}</ol>` : '<p class="muted">Sem datas de conversão ou batismo.</p>'}`;
    },
    contribuicoes: () => {
      const l = db.entradas.filter(e => e.membroId === mb.id).sort((a, b) => b.data.localeCompare(a.data)), ano = String(hoje().getFullYear());
      return l.length ? `${numeros([[`Dízimos em ${ano}`, brl(soma(l.filter(e => e.tipo === 'Dízimo' && e.data.startsWith(ano))))], ['Último lançamento', fmtData(l[0].data)]])}<div class="table-wrap"><table><thead><tr><th>Data</th><th>Tipo</th><th class="opc">Forma</th><th class="num">Valor</th></tr></thead><tbody>${l.slice(0, 60).map(e => `<tr><td>${fmtData(e.data)}</td><td>${esc(rotuloTipo(e.tipo))}</td><td class="opc">${esc(e.forma)}</td><td class="num">${brl(e.valor)}</td></tr>`).join('')}</tbody></table></div>` : vazioHtml('wallet', 'Nenhuma contribuição registrada.');
    },
    cultos: () => {
      const l = Object.entries(db.cultos).filter(([, r]) => r.pregador === mb.nome || r.dirigente === mb.nome).map(([k, r]) => [cultoPorKey(k), r]).filter(x => x[0]).sort((a, b) => b[0].data.localeCompare(a[0].data));
      return l.length ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Culto</th><th>Participação</th><th class="opc">Tema</th></tr></thead><tbody>${l.map(([c, r]) => `<tr class="clic" data-act="abrirCulto" data-key="${c.key}"><td>${fmtData(c.data)}</td><td>${esc(c.nome)}</td><td>${r.pregador === mb.nome ? 'Pregou' : 'Dirigiu'}</td><td class="opc">${esc(r.tema || '')}</td></tr>`).join('')}</tbody></table></div>` : vazioHtml('calendar', 'Ainda não pregou nem dirigiu nos cultos registrados.');
    },
    arquivos: () => '<div id="arqs"><p class="muted">Abrindo a pasta…</p></div>',
  }[guia]();
  return `
  ${pode('membros') ? `<a class="voltar no-print" href="#membros">${ic('left')} Membros</a>` : ''}
  <header class="pessoa">${avatar(mb.nome, 'xl', mb.foto)}<div><h1>${esc(mb.nome)}</h1><p>${esc(mb.cargo || 'Membro')}${mb.departamento ? `, ${esc(mb.departamento)}` : ''}${mb.ativo === false ? ' (inativo)' : ''}</p></div>
    <div class="cab-a no-print">${zap ? `<a class="btn" href="${zap}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<button class="btn" data-act="imprimirFicha" data-id="${mb.id}">Imprimir ficha</button>${ed ? `<button class="btn primary" data-act="editarMembro" data-id="${mb.id}">Editar</button>` : ''}</div></header>
  <div class="pasta"><nav class="guias" aria-label="Pasta do membro">${guias.map(([k, l]) => `<a href="#membro/${mb.id}/${k}" ${guia === k ? 'class="on" aria-current="page"' : ''}>${l}</a>`).join('')}</nav><div class="pasta-c">${corpo}</div></div>
  ${ed && guia === 'dados' ? `<p class="no-print"><button class="lnk perigo" data-act="excluirMembro" data-id="${mb.id}">Excluir este membro</button></p>` : ''}`;
}
function fichaMembro(id) {
  const mb = db.membros.find(x => x.id === id); if (!mb) return;
  const l = (r, v) => `<tr><th>${r}</th><td>${esc(v || '—')}</td></tr>`;
  imprimirHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha</title><style>body{font-family:Segoe UI,Arial,sans-serif;margin:28px;color:#111}${CSS_CAB}.p{display:flex;gap:18px;align-items:center;margin-bottom:12px}.f{width:110px;height:110px;border-radius:14px;object-fit:cover;border:1px solid #ccc}table{width:100%;border-collapse:collapse}th{text-align:left;width:34%;color:#444;font-weight:600}th,td{padding:7px 8px;border-bottom:1px solid #ddd;font-size:14px}h2{margin:0}</style></head><body>
  ${htmlCab('FICHA DE MEMBRO')}
  <div class="p">${mb.foto ? `<img class="f" src="${esc(mb.foto)}" alt="">` : ''}<div><h2>${esc(mb.nome)}</h2><div>${esc(mb.cargo || 'Membro')}${mb.departamento ? ' · ' + esc(mb.departamento) : ''} · ${mb.ativo !== false ? 'Ativo' : 'Inativo'}</div></div></div>
  <table>${l('Data de nascimento', fmtData(mb.nascimento))}${l('Sexo', mb.sexo)}${l('Estado civil', mb.estadoCivil)}${l('Cônjuge', mb.conjuge)}${l('Profissão', mb.profissao)}${l('Telefone', mb.telefone)}${l('E-mail', mb.email)}${l('Endereço', mb.endereco)}${l('Conversão', fmtData(mb.conversao))}${l('Batismo nas águas', fmtData(mb.batismo))}${l('Batismo no Espírito Santo', fmtData(mb.batismoES))}${l('Membro desde', fmtData(mb.desde))}${l('Ministérios', mb.ministerios)}${l('Observações', mb.obs)}</table>
  <p style="margin-top:40px;text-align:center">_______________________________________<br>Secretaria</p></body></html>`);
}
function abrirMembro(id) {
  const mb = id ? db.membros.find(x => x.id === id) : { cargo: 'Membro', ativo: true, departamento: '' };
  if (!mb) return;
  if (!edita('membros')) { if (id) location.hash = '#membro/' + id; return; }
  const painel = (k, html) => `<div data-painel="${k}" ${k === 'pessoal' ? '' : 'hidden'}><div class="form-grid">${html}</div></div>`;
  abrirModal({
    titulo: id ? `Editar ${esc(nomeCurto(mb.nome))}` : 'Cadastrar membro',
    corpo: `
      <div class="seg-c m-abas">${[['pessoal', 'Pessoal'], ['contato', 'Contato'], ['igreja', 'Igreja']].map(([k, l]) => `<button type="button" data-aba="${k}" class="${k === 'pessoal' ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${painel('pessoal', `
        <div class="foto-up full"><span id="fotoPrev">${avatar(mb.nome || '?', 'xl', mb.foto)}</span><div class="toolbar"><label class="btn sm">Escolher foto<input type="file" accept="image/*" id="fotoFile" hidden></label><button type="button" class="btn sm" id="fotoDel">Remover foto</button></div><input type="hidden" name="foto" value="${esc(mb.foto || '')}"></div>
        ${campo('Nome completo', inp('nome', mb.nome || '', 'text', 'required'), 'full')}
        ${campo('Nascimento', inp('nascimento', mb.nascimento || '', 'date'))}
        ${campo('Sexo', sel('sexo', ['', 'Masculino', 'Feminino'], mb.sexo || ''))}
        ${campo('Estado civil', sel('estadoCivil', ESTADO_CIVIL, mb.estadoCivil || ''))}
        ${campo('Cônjuge', inp('conjuge', mb.conjuge || '', 'text', 'list="lstMembros"'))}
        ${campo('Profissão', inp('profissao', mb.profissao || ''), 'full')}`)}
      ${painel('contato', `
        ${campo('Telefone ou WhatsApp', inp('telefone', mb.telefone || '', 'tel', 'placeholder="(93) 90000-0000"'))}
        ${campo('E-mail', inp('email', mb.email || '', 'email'))}
        ${campo('Endereço', inp('endereco', mb.endereco || ''), 'full')}
        ${campo('Observações', txt('obs', mb.obs || ''), 'full')}`)}
      ${painel('igreja', `
        ${campo('Cargo', sel('cargo', CARGOS, mb.cargo))}
        ${campo('Departamento', sel('departamento', [['', 'Nenhum'], ...DEPTOS], mb.departamento))}
        ${campo('Conversão', inp('conversao', mb.conversao || '', 'date'))}
        ${campo('Batismo nas águas', inp('batismo', mb.batismo || '', 'date'))}
        ${campo('Batismo no Espírito Santo', inp('batismoES', mb.batismoES || '', 'date'))}
        ${campo('Entrou para a igreja em', inp('desde', mb.desde || '', 'date'))}
        ${campo('Ministérios, separados por vírgula', inp('ministerios', mb.ministerios || '', 'text', 'placeholder="Louvor, recepção"'), 'full')}
        <label class="switch full"><input type="checkbox" name="ativo" ${mb.ativo !== false ? 'checked' : ''}> Membro ativo</label>
        <label class="switch full"><input type="checkbox" name="tesoureiro" ${mb.tesoureiro ? 'checked' : ''}> É da tesouraria (aparece como arrecadador no recibo)</label>`)}
      <datalist id="lstMembros">${db.membros.filter(x => x.id !== id).map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>`,
    aoAbrir: f => {
      const atualizar = () => { $('#fotoPrev').innerHTML = avatar(f.nome.value || '?', 'xl', f.foto.value); };
      $$('[data-aba]', f).forEach(b => b.addEventListener('click', () => mostrarPainel(b.dataset.aba)));
      $('#fotoFile').addEventListener('change', async ev => { const file = ev.target.files[0]; if (!file) return; try { f.foto.value = await reduzirFoto(file); atualizar(); } catch (e) { toast('Esta imagem não abriu. Use uma foto JPG ou PNG.', 'err'); } });
      $('#fotoDel').addEventListener('click', () => { f.foto.value = ''; atualizar(); });
      if (!id) f.nome.focus();
    },
    aoSalvar: f => {
      const campos = ['nome', 'telefone', 'email', 'nascimento', 'sexo', 'estadoCivil', 'conjuge', 'profissao', 'cargo', 'departamento', 'conversao', 'batismo', 'batismoES', 'desde', 'ministerios', 'endereco', 'obs', 'foto'];
      const reg = { id: id || uid(), ativo: f.ativo === 'on', ...(f.tesoureiro === 'on' ? { tesoureiro: true } : {}) };
      campos.forEach(k => { reg[k] = String(f[k] ?? '').trim(); });
      if (!reg.nome) { mostrarPainel('pessoal'); toast('Escreva o nome do membro.', 'warn'); return false; }
      if (id) {
        const antigo = mb.nome;
        db.membros[db.membros.findIndex(x => x.id === id)] = reg;
        db.entradas.forEach(e => { if (e.membroId === id) e.nome = reg.nome; });
        // Mantém a ligação com os cultos quando o nome é corrigido
        if (antigo !== reg.nome) Object.values(db.cultos).forEach(r => { if (r.pregador === antigo) r.pregador = reg.nome; if (r.dirigente === antigo) r.dirigente = reg.nome; });
      } else db.membros.push(reg);
      registrar(id ? 'Editou membro' : 'Cadastrou membro', reg.nome);
      salvar(); toast(id ? 'Membro salvo.' : 'Membro cadastrado.', 'ok');
      if (!id) location.hash = '#membro/' + reg.id; else render();
    },
  });
}

/* =====================================================================
   ANIVERSARIANTES
   ===================================================================== */
// Membros ativos e crianças apresentadas com até 11 anos. Quem está nos dois cadastros aparece uma vez só
function pessoasAniv() {
  const chave = x => norm(x.nome) + x.nascimento, tem = new Set(db.membros.map(chave));
  return [
    ...db.membros.filter(mb => mb.ativo !== false && mb.nascimento).map(mb => ({ id: mb.id, nome: mb.nome, nascimento: mb.nascimento, telefone: mb.telefone || '', foto: mb.foto || '' })),
    ...db.criancas.filter(c => c.nascimento && idade(c.nascimento) < 12 && !tem.has(chave(c))).map(c => ({ id: c.id, nome: c.nome, nascimento: c.nascimento, telefone: c.telefone || '', foto: '', crianca: true })),
  ];
}
const porDia = (a, b) => a.nascimento.slice(5).localeCompare(b.nascimento.slice(5)) || a.nome.localeCompare(b.nome);
const mesDe = ds => Number(ds.slice(5, 7)) - 1;
const fazAnos = (ds, ano) => { const n = ano - Number(ds.slice(0, 4)); return n < 1 ? '' : n === 1 ? '1 ano' : `${n} anos`; };
function vAniversarios() {
  return `
  ${cab('Membros', pessoasAniv().length ? '<button class="btn" data-act="imprimirAniversarios">Imprimir lista</button>' : '', 'membros')}
  <div class="toolbar no-print">
    <input type="search" class="cresce" placeholder="Buscar por nome" value="${esc(ui.f.abusca)}" data-filter="abusca" aria-label="Buscar aniversariante">
    ${sel('fames', [['', 'Ano todo'], ...MESES.map((m, i) => [String(i), m])], ui.f.ames, 'data-filter="ames" aria-label="Mês"')}
  </div>
  <div id="part">${tabAniversarios()}</div>`;
}
function tabAniversarios() {
  const q = norm(ui.f.abusca), todos = pessoasAniv(), t = hoje(), m0 = t.getMonth();
  const l = todos.filter(p => (ui.f.ames === '' || mesDe(p.nascimento) === Number(ui.f.ames)) && (!q || norm(p.nome).includes(q))).sort(porDia);
  const sem = db.membros.filter(mb => mb.ativo !== false && !mb.nascimento).sort((a, b) => a.nome.localeCompare(b.nome));
  const faltam = sem.length ? `<details class="sem-data no-print"><summary>${sem.length === 1 ? '1 membro está sem a data de nascimento' : `${sem.length} membros estão sem a data de nascimento`}</summary><p>Abra a ficha e preencha a data para a pessoa aparecer aqui.</p><ul>${sem.map(mb => `<li><a href="#membro/${mb.id}">${esc(mb.nome)}</a></li>`).join('')}</ul></details>` : '';
  if (!l.length) return vazioHtml('cake', todos.length ? 'Ninguém com esse filtro.' : 'Nenhum aniversário ainda. As datas vêm do cadastro dos membros e da apresentação das crianças.') + faltam;
  // Começa no mês atual e dá a volta no ano
  const meses = [...Array(12)].map((_, i) => (m0 + i) % 12).filter(m => l.some(p => mesDe(p.nascimento) === m));
  const linha = (p, m) => {
    const k = diasProxAniv(p.nascimento), z = linkZap(p.telefone), anos = fazAnos(p.nascimento, t.getFullYear() + (m < m0 ? 1 : 0));
    const quando = k === 0 ? 'É hoje' : k === 1 ? 'Amanhã' : '';
    return `<tr class="clic ${k === 0 ? 'hoje' : ''}" data-act="${p.crianca ? 'editarCrianca' : 'irPara'}" ${p.crianca ? `data-id="${p.id}"` : `data-v="membro/${p.id}"`}><td class="dia"><b>${fmtDM(p.nascimento)}</b>${quando ? `<small>${quando}</small>` : ''}</td><td><span class="who-cell">${avatar(p.nome, '', p.foto)}<span><b>${esc(p.nome)}</b>${p.crianca ? '<small>Criança apresentada</small>' : ''}${anos ? `<small class="so-cel">Faz ${anos}</small>` : ''}</span></span></td><td class="opc">${anos}</td><td class="opc">${esc(p.telefone)}</td><td class="num no-print">${z ? `<a class="btn sm" href="${z}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</td></tr>`;
  };
  return `<div class="table-wrap"><table class="aniv"><thead><tr><th>Dia</th><th>Nome</th><th class="opc">Faz</th><th class="opc">Telefone</th><th class="no-print"></th></tr></thead>
    ${meses.map(m => { const d = l.filter(p => mesDe(p.nascimento) === m); return `<tbody><tr class="mes"><th colspan="5" scope="rowgroup">${MESES[m]} <span>${d.length === 1 ? '1 pessoa' : `${d.length} pessoas`}</span></th></tr>${d.map(p => linha(p, m)).join('')}</tbody>`; }).join('')}</table></div>
    <p class="muted conta">${l.length === 1 ? '1 pessoa' : `${l.length} pessoas`}</p>${faltam}`;
}
const CSS_LISTA = `body{font:14px "Segoe UI",Arial,sans-serif;margin:28px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{text-align:left;padding:7px 6px;border-bottom:1px solid #ccc;vertical-align:top}tr{break-inside:avoid}h2{margin:22px 0 0;font-size:16px;break-after:avoid}`;
const docLista = (titulo, corpo) => imprimirHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo}</title><style>${CSS_LISTA}${CSS_CAB}</style></head><body>${htmlCab(titulo.toUpperCase())}${corpo}</body></html>`);
function imprimirAniversarios() {
  const um = ui.f.ames === '' ? null : Number(ui.f.ames), l = pessoasAniv().filter(p => um === null || mesDe(p.nascimento) === um).sort(porDia);
  if (!l.length) { toast('Nenhum aniversariante neste mês.', 'warn'); return; }
  docLista('Aniversariantes', MESES.map((m, i) => { const d = l.filter(p => mesDe(p.nascimento) === i); return d.length ? `<h2>${m}</h2><table>${d.map(p => `<tr><td style="width:60px"><b>${fmtDM(p.nascimento)}</b></td><td>${esc(p.nome)}</td><td style="width:140px">${esc(p.telefone)}</td></tr>`).join('')}</table>` : ''; }).join(''));
}

/* =====================================================================
   APRESENTAÇÃO DE CRIANÇAS
   Segue os certificados usados nas Assembleias de Deus: criança, nascimento,
   pai, mãe e pastor.
   ===================================================================== */
const filhoDe = c => [c.pai, c.mae].filter(Boolean).join(' e ');
const filtrarCriancas = () => {
  const q = norm(ui.f.cbusca);
  return db.criancas.filter(c => (!ui.f.cano || c.data.startsWith(ui.f.cano)) && (!q || norm(`${c.nome} ${c.pai} ${c.mae}`).includes(q))).sort((a, b) => b.data.localeCompare(a.data) || a.nome.localeCompare(b.nome));
};
function vCriancas() {
  const anos = [...new Set(db.criancas.map(c => c.data.slice(0, 4)))].sort().reverse();
  if (ui.f.cano && !anos.includes(ui.f.cano)) ui.f.cano = '';
  return `
  ${cab('Membros', `${db.criancas.length ? '<button class="btn" data-act="imprimirCriancas">Imprimir lista</button>' : ''}${edita('criancas') ? '<button class="btn primary" data-act="novaCrianca">Registrar apresentação</button>' : ''}`, 'membros')}
  ${db.criancas.length ? `<div class="toolbar no-print"><input type="search" class="cresce" placeholder="Buscar pela criança, pelo pai ou pela mãe" value="${esc(ui.f.cbusca)}" data-filter="cbusca" aria-label="Buscar criança">${sel('fcano', [['', 'Todos os anos'], ...anos], ui.f.cano, 'data-filter="cano" aria-label="Ano da apresentação"')}</div>` : ''}
  <div id="part">${tabCriancas()}</div>`;
}
function tabCriancas() {
  const l = filtrarCriancas();
  if (!l.length) return vazioHtml('users', db.criancas.length ? 'Nenhuma criança com esse filtro.' : 'Nenhuma apresentação registrada ainda. Registre o dia, o nome da criança e o nome dos pais. Depois você pode imprimir o certificado.');
  return `<div class="table-wrap"><table>
    <thead><tr><th>Criança</th><th class="opc">Pai</th><th class="opc">Mãe</th><th>Apresentada em</th></tr></thead>
    <tbody>${l.map(c => `<tr class="clic" data-act="editarCrianca" data-id="${c.id}"><td><span class="who-cell">${avatar(c.nome)}<span><b>${esc(c.nome)}</b>${c.nascimento ? `<small>Nasceu em ${fmtData(c.nascimento)}</small>` : ''}<small class="so-cel">${esc(filhoDe(c))}</small></span></span></td><td class="opc">${esc(c.pai || '')}</td><td class="opc">${esc(c.mae || '')}</td><td>${fmtData(c.data)}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted conta">${l.length === 1 ? '1 criança' : `${l.length} crianças`}</p>`;
}
function abrirCrianca(id) {
  const c = id ? db.criancas.find(x => x.id === id) : { data: iso(hoje()), pastor: IG().pastor || '' };
  if (!c || !edita('criancas')) return;
  const nomes = [...new Set(db.membros.map(mb => mb.nome))].sort((a, b) => a.localeCompare(b)).map(n => `<option value="${esc(n)}"></option>`).join('');
  const ler = f => ({ ...(id ? c : {}), id: id || uid(), nome: f.nome.trim(), sexo: f.sexo, nascimento: f.nascimento, pai: f.pai.trim(), mae: f.mae.trim(), data: f.data, pastor: f.pastor.trim(), telefone: f.telefone.trim(), obs: f.obs.trim() });
  abrirModal({
    titulo: id ? 'Apresentação de criança' : 'Registrar apresentação',
    corpo: `<div class="form-grid">
      ${campo('Nome da criança', inp('nome', c.nome || '', 'text', 'required autocomplete="off"'), 'full')}
      ${campo('Nome do pai', inp('pai', c.pai || '', 'text', 'list="dlPai" autocomplete="off"'))}
      ${campo('Nome da mãe', inp('mae', c.mae || '', 'text', 'list="dlMae" autocomplete="off"'))}
      ${campo('Dia da apresentação', inp('data', c.data, 'date', 'required'))}
      ${campo('Data de nascimento', inp('nascimento', c.nascimento || '', 'date'))}
      ${campo('Menino ou menina', sel('sexo', [['', 'Não informado'], 'Menino', 'Menina'], c.sexo || ''))}
      ${campo('Telefone da família', inp('telefone', c.telefone || '', 'tel'))}
      ${campo('Pastor que apresentou', inp('pastor', c.pastor || ''), 'full')}
      ${campo('Observações', txt('obs', c.obs || ''), 'full')}
    </div><datalist id="dlPai">${nomes}</datalist><datalist id="dlMae">${nomes}</datalist>`,
    rodape: `${id ? '<button type="button" class="btn danger" data-mact="excluir">Excluir</button><button type="button" class="btn" data-mact="certificado">Certificado</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">Salvar</button>`,
    acoes: {
      excluir: () => { if (!confirm(`Excluir o registro de ${c.nome}?`)) return; db.criancas = db.criancas.filter(x => x.id !== id); registrar('Excluiu apresentação de criança', c.nome); salvar(); fecharModal(); render(); toast('Registro excluído.', 'ok'); },
      certificado: () => {
        const f = ler(Object.fromEntries(new FormData(mForm)));
        if (Object.keys(f).some(k => f[k] !== (c[k] || ''))) { toast('Salve as mudanças antes de imprimir o certificado.', 'warn'); return; }
        imprimirCertificado(id);
      },
    },
    aoSalvar: f => {
      const reg = ler(f);
      if (!reg.nome) { toast('Escreva o nome da criança.', 'warn'); return false; }
      if (!reg.pai && !reg.mae) { toast('Escreva o nome do pai ou da mãe.', 'warn'); return false; }
      if (reg.nascimento && reg.nascimento > reg.data) { toast('A data de nascimento está depois do dia da apresentação.', 'warn'); return false; }
      if (id) db.criancas[db.criancas.findIndex(x => x.id === id)] = reg; else db.criancas.push(reg);
      registrar(id ? 'Editou apresentação de criança' : 'Registrou apresentação de criança', reg.nome);
      salvar(); toast(id ? 'Registro salvo.' : 'Apresentação registrada.', 'ok'); render();
    },
  });
}
function imprimirCriancas() {
  const l = filtrarCriancas(); if (!l.length) { toast('Nenhuma criança para imprimir.', 'warn'); return; }
  docLista('Apresentação de crianças', `<table><tr><th>Dia</th><th>Criança</th><th>Nascimento</th><th>Pai</th><th>Mãe</th></tr>${[...l].reverse().map(c => `<tr><td>${fmtData(c.data)}</td><td>${esc(c.nome)}</td><td>${fmtData(c.nascimento)}</td><td>${esc(c.pai)}</td><td>${esc(c.mae)}</td></tr>`).join('')}</table>`);
}
const htmlCertificado = c => {
  const g = IG(), o = c.sexo === 'Menina' ? 'a' : c.sexo === 'Menino' ? 'o' : 'o(a)';
  const ass = [[c.pastor, 'Pastor'], c.pai && [c.pai, 'Pai'], c.mae && [c.mae, 'Mãe']].filter(Boolean);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Certificado de ${esc(c.nome)}</title><style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; } html, body { margin: 0; }
  body { font: 19px/1.6 Georgia, "Times New Roman", serif; color: #1c2733; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .q { display: flex; flex-direction: column; align-items: center; height: 188mm; padding: 9mm 18mm 8mm; border: 2px solid #1f4866; outline: 1px solid #1f4866; outline-offset: -7px; text-align: center; }
  .q img { height: 25mm; } .ig { margin: 2mm 0 0; font-size: 16px; line-height: 1.35; color: #1f4866; } .ig b { display: block; font-size: 19px; }
  h1 { margin: 5mm 0 4mm; font-size: 33px; font-weight: 400; line-height: 1.2; color: #1f4866; }
  p { margin: 0; max-width: 215mm; } .nome { margin: 2mm 0 3mm; font-size: 32px; line-height: 1.25; font-weight: 700; }
  .dt { margin-top: 4mm; }
  .as { display: flex; gap: 12mm; width: 100%; margin-top: auto; } .as div { flex: 1; padding-top: 2mm; border-top: 1px solid #1c2733; font-size: 15px; line-height: 1.35; } .as small { display: block; color: #445160; font-size: 14px; }
  </style></head><body><div class="q">
  <img src="${new URL('img/emblema-azul.png', location.href).href}" alt=""><p class="ig"><b>${esc(g.nome)}</b>${esc(g.extensao)}</p>
  <h1>Certificado de apresentação de criança</h1>
  <p>Certificamos que</p><p class="nome">${esc(c.nome)}</p>
  <p>${[c.nascimento && `nascid${o} em ${dataTexto(c.nascimento)}`, `filh${o} de ${esc(filhoDe(c))}`].filter(Boolean).join(', ')}, foi apresentad${o} ao Senhor nesta igreja no dia ${dataTexto(c.data)}, conforme Lucas 2.22.</p>
  <p class="dt">${esc(g.cidade)} – ${esc(g.uf)}, ${dataTexto(c.data)}</p>
  <div class="as">${ass.map(([n, r]) => `<div>${esc(n || '') || '&nbsp;'}<small>${r}</small></div>`).join('')}</div>
  </div></body></html>`;
};
function imprimirCertificado(id) { const c = db.criancas.find(x => x.id === id); if (c) imprimirHtml(htmlCertificado(c)); }

/* =====================================================================
   EVENTOS
   ===================================================================== */
function vEventos() {
  const h = iso(hoje()), f = ui.f.evt;
  const evs = db.eventos.filter(e => (f === 'passados' ? e.data < h : e.data >= h)).sort((a, b) => (a.data + (a.inicio || '')).localeCompare(b.data + (b.inicio || '')) * (f === 'passados' ? -1 : 1));
  return `
  ${cab('Agenda', edita('eventos') ? `<button class="btn primary" data-act="novoEvento">Novo evento</button>` : '', 'agenda')}
  <div class="toolbar no-print"><div class="seg-c"><button class="${f !== 'passados' ? 'on' : ''}" data-act="filtroEvt" data-v="proximos">Próximos</button><button class="${f === 'passados' ? 'on' : ''}" data-act="filtroEvt" data-v="passados">Passados</button></div></div>
  ${evs.length ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Evento</th><th class="opc">Local</th><th class="opc">Responsável</th></tr></thead><tbody>${evs.map(e => `<tr class="clic" data-act="editarEvento" data-id="${e.id}"><td><b>${fmtData(e.data)}</b><small>${DIAS[parse(e.data).getDay()]}${e.inicio ? `, ${esc(e.inicio)}` : ''}</small></td><td><b>${esc(e.titulo)}</b>${e.descricao ? `<small>${esc(e.descricao)}</small>` : ''}</td><td class="opc">${esc(e.local || '')}</td><td class="opc">${esc(e.responsavel || '')}</td></tr>`).join('')}</tbody></table></div>` : vazioHtml('calendar', f === 'passados' ? 'Nenhum evento passado.' : 'Nenhum evento marcado. Congressos, batismos e ensaios aparecem aqui.')}`;
}
function abrirEvento(id) {
  const e = id ? db.eventos.find(x => x.id === id) : { data: iso(hoje()), inicio: '19:30', local: 'Templo – ' + IG().cidade };
  if (!e) return;
  const ro = !edita('eventos');
  if (ro && !id) return;
  const chave = id ? chaveEvento(id) : '';
  const gravar = f => {
    const reg = { id: id || uid(), titulo: f.titulo.trim(), data: f.data, inicio: f.inicio, fim: f.fim, local: f.local.trim(), responsavel: f.responsavel.trim(), descricao: f.descricao.trim() };
    if (id) { if (estavel(reg) === estavel(e)) return reg; db.eventos[db.eventos.findIndex(x => x.id === id)] = reg; } else db.eventos.push(reg);
    registrar(id ? 'Editou evento' : 'Criou evento', reg.titulo); salvar(); render();
    return reg;
  };
  // Lançar direto daqui: guarda o evento primeiro, para a oferta e o dízimo já saírem ligados a ele
  const lancar = abrir => dados => { if (!ro && !mForm.reportValidity()) return; const reg = ro ? e : gravar(dados); if (!id) toast('Evento salvo.', 'ok'); abrir(chaveEvento(reg.id), reg.data); };
  abrirModal({
    titulo: id ? (ro ? 'Evento' : 'Editar evento') : 'Novo evento',
    corpo: `<fieldset class="fs" ${ro ? 'disabled' : ''}><div class="form-grid">
      ${campo('Título *', inp('titulo', e.titulo || '', 'text', 'required placeholder="Ex.: Congresso de Jovens"'), 'full')}
      ${campo('Data *', inp('data', e.data, 'date', 'required'))}
      ${campo('Local', inp('local', e.local || ''))}
      ${campo('Início', inp('inicio', e.inicio || '', 'time'))}
      ${campo('Término', inp('fim', e.fim || '', 'time'))}
      ${campo('Responsável', inp('responsavel', e.responsavel || ''), 'full')}
      ${campo('Descrição', txt('descricao', e.descricao || ''), 'full')}
    </div></fieldset>${entradasDaReuniao(chave, 'deste evento', id ? '' : 'Ao lançar por aqui, o evento já fica salvo.')}`,
    rodape: ro ? '<button type="button" class="btn" data-close>Fechar</button>' : `${id ? `<button type="button" class="btn danger" data-mact="excluir">${ic('trash')} Excluir</button>` : ''}<span class="sp"></span><button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">${ic('check')} Salvar</button>`,
    acoes: { oferta: lancar(k => abrirOferta(k)), dizimo: lancar((k, data) => abrirEntrada(null, { cultoKey: k, data })), excluir: () => { if (confirm(`Excluir este evento?${db.entradas.some(x => x.cultoKey === chave) ? ' Os dízimos e ofertas lançados nele continuam no caixa.' : ''}`)) { db.eventos = db.eventos.filter(x => x.id !== id); registrar('Excluiu evento', e.titulo); salvar(); fecharModal(); render(); toast('Evento excluído.', 'ok'); } } },
    aoSalvar: f => { gravar(f); toast('Evento salvo.', 'ok'); },
  });
}

/* =====================================================================
   RELATÓRIOS
   ===================================================================== */
function vRelatorios() {
  const y = ui.y, m = ui.m, r = resumoMes(y, m), g = IG(), hIso = iso(hoje());
  const grupo = (l, k) => Object.entries(l.reduce((o, x) => { o[x[k]] = (o[x[k]] || 0) + Number(x.valor); return o; }, {})).sort((a, b) => b[1] - a[1]);
  const tab = (l, tot) => `<table class="mini"><tbody>${l.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${brl(v)}</td></tr>`).join('')}<tr><td><b>Total</b></td><td class="num"><b>${brl(tot)}</b></td></tr></tbody></table>`;
  const diz = grupo(r.e.filter(e => e.tipo === 'Dízimo'), 'nome').sort((a, b) => a[0].localeCompare(b[0]));
  const cultos = cultosDoMes(y, m).filter(c => !c.cancelado && temRegistro(db.cultos[c.key]) && c.data <= hIso);
  return `
  ${cab('Financeiro', `<button class="btn primary" data-act="imprimir">Imprimir</button>`, 'financeiro')}
  <div class="toolbar no-print">${navMes()}</div>
  <article class="folha">
    ${cabTela(`RELATÓRIO DE ${MESES[m].toUpperCase()} DE ${y}`)}
    <div class="duas iguais"><section><h3>Entradas</h3>${tab(grupo(r.e, 'tipo').map(([t, v]) => [rotuloTipo(t), v]), r.tot)}</section><section><h3>Saídas</h3>${tab(grupo(r.d, 'categoria'), r.des)}</section></div>
    <section><h3>Fechamento</h3><table class="mini"><tbody><tr><td>Resultado do mês</td><td class="num">${brl(r.saldo)}</td></tr><tr><td><b>Saldo em caixa no fim do mês</b></td><td class="num"><b>${brl(saldoAte(y, m))}</b></td></tr></tbody></table></section>
    ${diz.length ? `<section><h3>Dizimistas (${diz.length})</h3>${tab(diz, r.diz)}</section>` : ''}
    ${cultos.length ? `<section><h3>Cultos realizados</h3><table class="mini"><thead><tr><th>Data</th><th>Culto</th><th>Pregador</th><th class="num">Presentes</th></tr></thead><tbody>${cultos.map(c => { const k = db.cultos[c.key]; return `<tr><td>${fmtDM(c.data)}</td><td>${esc(c.nome)}</td><td>${esc(k.pregador || '')}</td><td class="num">${k.presentes ?? ''}</td></tr>`; }).join('')}</tbody></table></section>` : ''}
  </article>`;
}

/* =====================================================================
   A IGREJA
   ===================================================================== */
function vIgreja() {
  const g = IG(), zap = linkZap(g.telefone), mapa = `https://maps.google.com/maps?q=${encodeURIComponent(enderecoBusca())}&z=16&output=embed`;
  const hor = [['Domingo', '08:00 às 10:00', 'Escola Bíblica Dominical'], ['Domingo', '19:30 às 21:00', 'Culto da noite'], ['Quarta-feira', '19:30 às 21:00', 'Culto de Treinamento'], ['Sexta-feira', '19:30 às 21:00', 'Culto de Oração'], ['Sábado', '07:00 às 08:00', 'Círculo de Oração']];
  return `
  ${cab('Igreja', papel() === 'admin' ? `<button class="btn" data-act="irAdminFotos">Trocar fotos</button><button class="btn" data-act="irAdminIgreja">Editar dados</button>` : '', 'igreja')}
  <img class="fachada" src="${fotoIgreja('templo').url}" style="object-position:center ${fotoIgreja('templo').y}%" alt="Foto da igreja">
  <div class="duas iguais">
    <section><h2>${esc(g.nome)}</h2><dl class="ficha"><div><dt>Vínculo</dt><dd>${esc(g.extensao)}</dd></div><div><dt>Fundação</dt><dd>${esc(g.desde)}</dd></div><div><dt>Pastor</dt><dd>${g.pastor ? esc(g.pastor) : '<span class="muted">Não informado</span>'}</dd></div><div><dt>Pastora</dt><dd>${g.pastora ? esc(g.pastora) : '<span class="muted">Não informado</span>'}</dd></div><div><dt>Telefone</dt><dd>${zap ? `<a href="${zap}" target="_blank" rel="noopener">${esc(g.telefone)}</a>` : esc(g.telefone)}</dd></div><div><dt>Endereço</dt><dd>${esc(enderecoCompleto())}</dd></div></dl></section>
    <section><h2>Horários dos cultos</h2><table class="mini"><tbody>${hor.map(([d, h, n]) => `<tr><td>${d}</td><td>${h}</td><td>${n}</td></tr>`).join('')}</tbody></table>
      <h3>Domingo à noite</h3><table class="mini"><tbody><tr><td>1º domingo</td><td>Culto das Senhoras</td></tr><tr><td>2º domingo</td><td>Culto de Senhores</td></tr><tr><td>3º domingo</td><td>Culto de Celebração</td></tr><tr><td>Último domingo</td><td>Culto de Ceia</td></tr></tbody></table><p class="muted">Em mês com cinco domingos, a Celebração acontece no 3º e no 4º.</p></section>
  </div>
  <section><h2>Como chegar</h2><iframe class="map" src="${mapa}" loading="lazy" title="Mapa da igreja" referrerpolicy="no-referrer-when-downgrade"></iframe><p><a href="${linkMaps()}" target="_blank" rel="noopener">Abrir no Google Maps</a></p></section>`;
}

/* =====================================================================
   CONFIGURAÇÕES (de cada usuário)
   ===================================================================== */
function vConfig() {
  const antes = googleOk; conferirGoogle().then(ok => { if (ok !== antes && rotaAtual === 'config') render(); });
  const guia = ui.cfgAba || 'conta', perm = 'Notification' in window ? Notification.permission : 'x';
  const corpo = {
    conta: () => `<div class="duas iguais"><form data-form="conta"><h2>Seu nome</h2>${campo('Como aparece no sistema', inp('nome', usuario.nome, 'text', 'required'))}<p class="muted">${esc(usuario.email || '')}, ${usuario.geral ? 'administrador geral' : PAPEIS[usuario.papel].nome.toLowerCase()}</p><button class="btn primary" type="submit">Salvar nome</button></form>
      ${temForma('password') ? `<form data-form="senha"><h2>Trocar a senha</h2>${campo('Senha atual', pwField('atual', 'current-password', 'required'))}${campo('Nova senha, com 6 letras ou mais', pwField('nova', 'new-password', 'required'))}${campo('Repita a nova senha', pwField('nova2', 'new-password', 'required'))}<button class="btn primary" type="submit">Trocar senha</button></form>` : `<form data-form="criarSenha"><h2>Criar uma senha</h2>${campo('Senha, com 6 letras ou mais', pwField('nova', 'new-password', 'required'))}${campo('Repita a senha', pwField('nova2', 'new-password', 'required'))}<button class="btn primary" type="submit">Criar senha</button></form>`}</div>${formasDeEntrar()}`,
    avisos: () => `<form data-form="notif" class="estreito"><h2>Avisos de culto e evento</h2><label class="switch"><input type="checkbox" name="notifNav" ${prefs.notifNav ? 'checked' : ''}> Mostrar aviso na tela do computador</label>${perm === 'denied' ? '<p class="aviso">Os avisos estão bloqueados neste aparelho.</p>' : ''}${campo('Quando avisar', sel('antecedencia', [[15, '15 minutos antes'], [30, '30 minutos antes'], [60, '1 hora antes'], [120, '2 horas antes'], [1440, '1 dia antes']], prefs.antecedencia))}<p class="muted">Os avisos aparecem enquanto o sistema está aberto.</p><div class="toolbar"><button type="submit" class="btn primary">Salvar avisos</button><button type="button" class="btn" data-act="testarNotif">Testar</button></div></form>`,
    aparencia: () => `<section class="estreito"><h2>Tema</h2><div class="seg-c"><button class="${prefs.tema !== 'dark' ? 'on' : ''}" data-act="tema" data-v="light">Claro</button><button class="${prefs.tema === 'dark' ? 'on' : ''}" data-act="tema" data-v="dark">Escuro</button></div><h2>Menu lateral</h2><div class="seg-c">${[['aberta', 'Aberto'], ['mini', 'Só ícones'], ['oculta', 'Escondido']].map(([v, l]) => `<button class="${prefs.sidebar === v ? 'on' : ''}" data-act="sidebarModo" data-v="${v}">${l}</button>`).join('')}</div></section>`,
    aplicativo: () => `<section class="estreito"><h2>Versão do aplicativo</h2><p id="verAtual" class="muted">Verificando…</p><p class="muted">Quando sai uma versão nova, o aplicativo avisa ao abrir. Ao atualizar, você continua conectado e não perde nada.</p><button class="btn primary" data-act="procurarAtualizacao">Procurar atualização</button></section>`,
  }[guia]();
  if (guia === 'aplicativo') Atualizar.atual().then(v => { const e = $('#verAtual'); if (e) e.textContent = `Você está usando a versão ${v.versao}.`; }).catch(() => {});
  return `${cab('Configurações')}<nav class="abas">${[['conta', 'Minha conta'], ['avisos', 'Avisos'], ['aparencia', 'Aparência'], ...(Atualizar.disponivel() ? [['aplicativo', 'Aplicativo']] : [])].map(([k, l]) => `<button class="${guia === k ? 'on' : ''}" data-act="cfgAba" data-v="${k}">${l}</button>`).join('')}</nav>${corpo}`;
}

/* =====================================================================
   ADMINISTRAÇÃO
   ===================================================================== */
function vAdmin() {
  const t = ui.adminTab, tabs = [['usuarios', 'Usuários'], ['igreja', 'Dados da igreja'], ['fotos', 'Fotos'], ['financeiro', 'Caixa e meta'], ['dados', 'Backup'], ['log', 'Atividades']];
  return `${cab('Administração', t === 'usuarios' ? '<button class="btn primary" data-act="novoUsuario">Criar usuário</button>' : '')}<nav class="abas no-print">${tabs.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-act="adminTab" data-tab="${k}">${l}</button>`).join('')}</nav>${({ usuarios: admUsuarios, igreja: admIgreja, fotos: admFotos, financeiro: admFin, dados: admDados, log: admLog }[t] || admUsuarios)()}`;
}
function admUsuarios() {
  const l = [...db.usuarios].sort((a, b) => (b.papel === 'pendente') - (a.papel === 'pendente') || String(a.nome).localeCompare(String(b.nome)));
  return `<div class="table-wrap"><table><thead><tr><th>Nome</th><th>Acesso</th><th class="opc">Última vez</th><th><span class="sr">Ações</span></th></tr></thead><tbody>${l.map(u => `<tr><td><b>${esc(u.nome || '')}</b>${u.id === usuario.id ? ' (você)' : ''}<small>${esc(u.email || '')}</small></td><td>${u.geral ? 'Administrador geral' : (PAPEIS[u.papel] || PAPEIS.pendente).nome}${u.ativo === false ? '<small>Desativado</small>' : ''}</td><td class="opc muted">${u.ultimoAcesso ? fmtDataHora(u.ultimoAcesso) : 'Nunca entrou'}</td><td class="actions"><button class="btn sm ${u.papel === 'pendente' ? 'primary' : ''}" data-act="editarUsuario" data-id="${u.id}">${u.papel === 'pendente' ? 'Liberar acesso' : 'Editar'}</button>${u.email ? `<button class="btn sm" data-act="resetSenha" data-id="${u.id}">Nova senha</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
  ${usuario.geral ? `<section class="estreito"><h2>Administrador geral</h2><p>É você. Ninguém pode tirar o acesso desta conta. Se outra pessoa for assumir, passe para a conta dela.</p><button class="btn" data-act="transferirGeral">Transferir para outra conta</button></section>` : ''}
  <details><summary>O que cada tipo de acesso pode fazer</summary><dl class="ficha">${Object.entries(PAPEIS).filter(([k]) => k !== 'pendente').map(([, p]) => `<div><dt>${p.nome}</dt><dd>${p.desc}</dd></div>`).join('')}</dl></details>`;
}
function admIgreja() {
  const g = IG();
  return `<form class="card" data-form="igreja">${cardH('church', 'Dados da igreja', '#8b5cf6', '#06b6d4', '<small>Aparecem no painel, recibos, relatórios e na tela de login.</small>')}
    <div class="form-grid">
      ${campo('Nome da igreja', inp('nome', g.nome, 'text', 'required'))}
      ${campo('Vínculo / extensão', inp('extensao', g.extensao))}
      ${campo('Endereço (rua/travessa e número)', inp('endereco', g.endereco, 'text', 'required'), 'full')}
      ${campo('Bairro', inp('bairro', g.bairro))}
      ${campo('Cidade', inp('cidade', g.cidade))}
      ${campo('UF', inp('uf', g.uf, 'text', 'maxlength="2"'))}
      ${campo('CEP', inp('cep', g.cep))}
      ${campo('Telefone / WhatsApp', inp('telefone', g.telefone, 'tel'))}
      ${campo('E-mail', inp('email', g.email, 'email'))}
      ${campo('Pastor responsável', inp('pastor', g.pastor))}
      ${campo('Pastora (esposa do pastor)', inp('pastora', g.pastora))}
      ${campo('Fundada em (ano)', inp('desde', g.desde, 'number', 'min="1900" max="2100"'))}
    </div>
    <div class="form-actions"><button type="button" class="btn" data-act="restaurarIgreja">Restaurar padrão</button><button type="submit" class="btn primary">${ic('check')} Salvar dados</button></div>
  </form>`;
}
/* ---------- Fotos da igreja ----------
   Cada lugar do sistema pode ter a sua foto. Sem foto escolhida, vale a que vem com o aplicativo.
   A foto da tela de entrada também fica guardada no aparelho, porque aparece antes de a pessoa entrar. */
const LUGARES_FOTO = { entrada: ['Tela de entrada', 38, 'Aparece antes de entrar com a senha'], inicio: ['Início', 21, 'Aparece no alto da primeira página'], templo: ['Página Igreja', 34, 'Aparece com os dados e os horários'] };
const FOTO_ENTRADA = 'adExtOrix.fotoEntrada', urlsFoto = new Map();
const fotoSegura = f => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f || '');
const alturaFoto = y => Math.min(100, Math.max(0, Number.isFinite(Number(y)) ? Number(y) : 50));
function urlDaFoto(lugar, img) {
  const ja = urlsFoto.get(lugar);
  if (ja && ja.img === img) return ja.url;
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(img.split(',')[1]), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
  if (ja) setTimeout(() => URL.revokeObjectURL(ja.url), 5000);
  urlsFoto.set(lugar, { img, url });
  return url;
}
const fotoPropria = lugar => db.fotos.find(f => f.id === lugar && fotoSegura(f.img));
function fotoIgreja(lugar) { const f = fotoPropria(lugar); return f ? { url: urlDaFoto(lugar, f.img), y: alturaFoto(f.y) } : { url: 'img/igreja.jpg', y: LUGARES_FOTO[lugar][1] }; }
function usarFoto(lugar, f) {
  const r = document.documentElement;
  r.toggleAttribute('data-foto-' + lugar, !!f);
  if (f) { r.style.setProperty('--foto-' + lugar, `url("${urlDaFoto(lugar, f.img)}")`); r.style.setProperty(`--foto-${lugar}-y`, alturaFoto(f.y) + '%'); }
  else { r.style.removeProperty('--foto-' + lugar); r.style.removeProperty(`--foto-${lugar}-y`); }
}
function aplicarFotos(doServidor) {
  ['inicio', 'entrada'].forEach(l => { const f = fotoPropria(l); if (f || doServidor) usarFoto(l, f); });
  const e = fotoPropria('entrada');
  if (e) gravarJSON(FOTO_ENTRADA, { img: e.img, y: e.y }); else if (doServidor) localStorage.removeItem(FOTO_ENTRADA);
}
function aplicarFotoGuardada() { const f = lerJSON(FOTO_ENTRADA, null); if (f && fotoSegura(f.img)) usarFoto('entrada', f); }
function admFotos() {
  return `<section><h2>Fotos da igreja</h2><p class="muted">Quando você troca uma foto, ela muda para todos que usam o sistema.</p><div class="fotos-l">${Object.entries(LUGARES_FOTO).map(([k, [nome, , onde]]) => { const f = fotoIgreja(k); return `<article><img src="${f.url}" style="object-position:center ${f.y}%" alt="Foto atual: ${nome}"><h3>${nome}</h3><p class="muted">${onde}</p><button class="btn" data-act="trocarFoto" data-lugar="${k}">Trocar foto</button></article>`; }).join('')}</div></section>`;
}
/* Foto grande: reduz até ficar leve para abrir no celular e caber no banco */
async function prepararFoto(file) {
  let img = '';
  for (const [max, q] of [[1600, .8], [1600, .66], [1280, .7], [1024, .62], [800, .55]]) { img = await reduzirImagem(file, max, q); if (img.length < 560000) break; }
  if (!fotoSegura(img) || img.length > 900000) throw new Error('imagem');
  return img;
}
function abrirFoto(lugar) {
  if (papel() !== 'admin' || !LUGARES_FOTO[lugar]) return;
  if (!carregado.has('config')) { toast('Espere um instante: as fotos ainda estão chegando.', 'warn'); return; }
  const [nome, yPadrao] = LUGARES_FOTO[lugar], atual = fotoPropria(lugar);
  let img = atual ? atual.img : '', y = atual ? alturaFoto(atual.y) : yPadrao;
  abrirModal({
    titulo: `Foto: ${nome}`,
    corpo: `<img class="foto-prev" id="ftPrev" alt="Como a foto vai ficar">
      <div class="toolbar"><label class="btn">Escolher foto<input type="file" accept="image/*" id="ftArq" class="sr"></label><button type="button" class="btn" data-mact="original" id="ftOrig">Voltar à foto original</button></div>
      <label class="field" id="ftAlt"><span class="fl">Subir ou descer a foto</span><input type="range" min="0" max="100" name="y" aria-label="Subir ou descer a foto"></label>
      <label class="check"><input type="checkbox" name="todas"> Usar também nas outras telas</label>`,
    aoAbrir: f => {
      const mostrar = () => { const p = $('#ftPrev'); p.src = img || 'img/igreja.jpg'; p.style.objectPosition = `center ${img ? y : yPadrao}%`; $('#ftAlt').hidden = $('#ftOrig').hidden = !img; f.y.value = y; };
      f.y.addEventListener('input', () => { y = alturaFoto(f.y.value); $('#ftPrev').style.objectPosition = `center ${y}%`; });
      $('#ftArq').addEventListener('change', async ev => {
        const a = ev.target.files[0]; ev.target.value = ''; if (!a) return;
        try { img = await prepararFoto(a); y = 50; mostrar(); } catch (e) { toast('Esta imagem não abriu. Use uma foto JPG ou PNG.', 'err'); }
      });
      mCtx.acoes.original = () => { img = ''; y = yPadrao; mostrar(); };
      mostrar();
    },
    aoSalvar: f => {
      const quais = f.todas ? Object.keys(LUGARES_FOTO) : [lugar];
      db.fotos = [...db.fotos.filter(x => !quais.includes(x.id)), ...(img ? quais.map(id => ({ id, img, y })) : [])];
      registrar(img ? 'Trocou foto da igreja' : 'Voltou à foto original', quais.map(k => LUGARES_FOTO[k][0]).join(', '));
      salvar(); aplicarFotos(true); render(); toast(img ? 'Foto trocada.' : 'Foto original de volta.', 'ok');
    },
  });
}
function admDados() {
  return `<section class="estreito"><h2>Cópia de segurança</h2><p>Os dados ficam na nuvem e, no programa do Windows, também na pasta ${Pasta.NOME_RAIZ}, em Backup. Se quiser guardar uma cópia em outro lugar, baixe aqui.</p><div class="toolbar"><button class="btn primary" data-act="exportar">Baixar backup</button><label class="btn">Restaurar um backup<input type="file" accept="application/json,.json" id="importFile" hidden></label></div></section>
  <details><summary>Dados de exemplo e limpeza</summary><p>Os dados de exemplo servem só para conhecer o sistema e <b>substituem</b> membros, crianças apresentadas, lançamentos, cultos e eventos.</p><div class="toolbar"><button class="btn" data-act="carregarDemo">Carregar dados de exemplo</button><button class="btn perigo" data-act="apagarTudo">Apagar todos os dados</button></div></details>`;
}
function admLog() {
  return `<div class="card">${cardH('activity', 'Histórico de atividades', '#06b6d4', '#8b5cf6', `<input type="search" placeholder="Filtrar…" value="${esc(ui.f.log)}" data-filter="log" style="width:220px" aria-label="Filtrar atividades">`)}<div id="part">${admLogTabela()}</div></div>`;
}
function admLogTabela() {
  const q = norm(ui.f.log);
  const rows = db.log.filter(l => !q || norm(`${l.u} ${l.acao} ${l.det}`).includes(q)).slice(0, 200);
  if (!rows.length) return vazioHtml('activity', 'Nenhuma atividade registrada.');
  return `<div class="table-wrap"><table><thead><tr><th>Quando</th><th>Usuário</th><th>Ação</th><th>Detalhe</th></tr></thead><tbody>${rows.map(l => `<tr><td><small>${fmtDataHora(l.t)}</small></td><td><div class="who-cell">${avatar(l.u)}<b>${esc(l.u)}</b></div></td><td>${esc(l.acao)}</td><td class="muted">${esc(l.det || '')}</td></tr>`).join('')}</tbody></table></div>`;
}
function abrirUsuario(id) {
  if (papel() !== 'admin') return;
  const u = id ? db.usuarios.find(x => x.id === id) : { papel: 'secretario', ativo: true };
  if (!u) return;
  const papeis = Object.entries(PAPEIS).filter(([k]) => k !== 'pendente' || u.papel === 'pendente').map(([k, p]) => [k, p.nome]);
  abrirModal({
    titulo: id ? 'Editar usuário' : 'Novo usuário',
    corpo: `<div class="form-grid">
      ${campo('Nome *', inp('nome', u.nome || '', 'text', 'required'), 'full')}
      ${campo('E-mail (login) *', inp('email', u.email || '', 'email', `required autocomplete="off" ${id ? 'readonly' : ''}`), 'full')}
      ${u.geral ? `<div class="note info full">${ic('shield')}<span>Esta é a conta de <b>Administrador geral</b>: ela não pode perder o acesso de administrador.</span></div>` : campo('Perfil de acesso', sel('papel', papeis, u.papel))}
      ${campo('Vincular ao perfil de membro', sel('membroId', [['', '— Nenhum —'], ...[...db.membros].sort((a, b) => a.nome.localeCompare(b.nome)).map(m => [m.id, m.nome])], u.membroId || ''))}
      ${id ? '' : campo('Senha inicial * (mín. 6)', pwField('senha', 'new-password', 'required'), 'full')}
      ${u.geral ? '' : `<label class="switch full"><input type="checkbox" name="ativo" ${u.ativo !== false ? 'checked' : ''}> Conta ativa</label>`}
      <div class="note info full">${ic('info')}<span>${id ? 'Para trocar a senha deste usuário, use o botão de chave na lista: ele recebe um e-mail para criar uma nova senha.' : 'A pessoa entra com este e-mail e a senha inicial, e pode trocar a senha depois em Configurações.'}</span></div>
    </div>`,
    aoSalvar: async f => {
      const nome = f.nome.trim(), email = String(f.email || '').trim().toLowerCase();
      const papelNovo = u.geral ? 'admin' : f.papel, ativo = u.geral ? true : f.ativo === 'on';
      if (!nome) { toast('Informe o nome.', 'warn'); return false; }
      if (!id && (!/^\S+@\S+\.\S+$/.test(email) || (f.senha || '').length < 6)) { toast('Informe um e-mail válido e senha com pelo menos 6 caracteres.', 'warn'); return false; }
      try {
        if (id) {
          await updateDoc(doc(fs, 'users', id), { nome, papel: papelNovo, ativo, membroId: f.membroId || '' });
        } else {
          // Cria a conta numa instância separada para não deslogar o administrador
          const sec = initializeApp(FIREBASE_CONFIG, 'cadastro-' + Date.now());
          try {
            const cred = await createUserWithEmailAndPassword(getAuth(sec), email, f.senha);
            localStorage.setItem('adUltimaForma', 'email');
      await updateProfile(cred.user, { displayName: nome });
            await setDoc(doc(fs, 'users', cred.user.uid), { nome, email, papel: papelNovo, ativo, geral: false, membroId: f.membroId || '', criado: new Date().toISOString(), ultimoAcesso: '' });
            await signOut(getAuth(sec));
          } finally { deleteApp(sec).catch(() => {}); }
        }
      } catch (e) { console.error(e); toast(e.code && e.code.startsWith('auth/') ? msgAuth(e) : 'Sem permissão ou sem internet para salvar o usuário.', 'err'); return false; }
      registrar(id ? 'Editou usuário' : 'Criou usuário', `${nome} (${PAPEIS[papelNovo].nome})`); salvar();
      toast(id ? 'Usuário atualizado.' : 'Usuário criado.', 'ok');
    },
  });
}

function transferirGeral() {
  if (!usuario.geral) return;
  const contas = db.usuarios.filter(u => u.id !== usuario.id && u.ativo !== false && u.papel !== 'pendente' && PAPEIS[u.papel]).sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  if (!contas.length) { toast('Ainda não há outra conta liberada. Crie ou libere a conta da pessoa primeiro.', 'warn'); return; }
  abrirModal({
    titulo: 'Transferir o administrador geral',
    corpo: `<div class="form-grid">
      ${campo('Quem vai ser o administrador geral', sel('para', [['', 'Escolha a conta'], ...contas.map(u => [u.id, `${u.nome} (${u.email})`])], ''), 'full')}
      <div class="note full"><span>Essa pessoa passa a ter acesso total, e ninguém poderá tirar. Você continua como administrador comum. Depois, só ela pode devolver.</span></div>
      ${campo('Sua senha, para confirmar', pwField('senha', 'current-password', 'required'), 'full')}
    </div>`,
    rodape: '<button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">Transferir</button>',
    aoSalvar: async f => {
      const novo = contas.find(u => u.id === f.para), b = $('#modalFoot [type=submit]'); if (b.disabled) return false;
      if (!novo) { toast('Escolha a conta que vai receber.', 'warn'); return false; }
      if (!navigator.onLine) { toast('Conecte à internet para transferir.', 'warn'); return false; }
      b.disabled = true;
      try {
        await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, f.senha));
        // As duas contas mudam juntas: ou troca tudo, ou não troca nada
        const lote = writeBatch(fs);
        lote.update(doc(fs, 'users', novo.id), { geral: true, papel: 'admin' });
        lote.update(doc(fs, 'users', usuario.id), { geral: false, geralPara: novo.id });
        await lote.commit();
      } catch (e) { console.error(e); b.disabled = false; toast(e.code && e.code.startsWith('auth/') ? msgAuth(e) : 'Não deu para transferir. Nada mudou.', 'err'); return false; }
      registrar('Transferiu o administrador geral', novo.nome); salvar();
      toast(`${novo.nome} agora é o administrador geral.`, 'ok');
    },
  });
}

/* =====================================================================
   NOTIFICAÇÕES
   ===================================================================== */
let notifs = [];
function coletarNotificacoes() {
  const out = [], agora = new Date(), h = hoje(), hIso = iso(h), am = new Date(h); am.setDate(am.getDate() + 1);
  [...cultosValidos(h), ...cultosValidos(am)].forEach(c => {
    const ini = inicioDoCulto(c), fim = fimDoCulto(c); if (fim < agora) return;
    const live = agora >= ini;
    out.push({ id: 'c:' + c.key, ic: c.ic, c1: c.cor, c2: c.cor2, t: live ? `${c.nome} está acontecendo agora` : `${c.nome} ${c.data === hIso ? 'hoje' : 'amanhã'} às ${c.inicio}`, s: live ? `Até ${c.fim}` : `Começa ${relativo(ini)}`, quando: +ini, act: 'abrirCulto', ref: c.key });
  });
  db.eventos.forEach(e => { const d = diasAte(e.data); if (d >= 0 && d <= 7) out.push({ id: `e:${e.id}:${e.data}`, ic: 'sparkles', c1: '#ec4899', c2: '#f97316', t: e.titulo, s: `${d === 0 ? 'Hoje' : d === 1 ? 'Amanhã' : `Em ${d} dias`}${e.inicio ? ' às ' + e.inicio : ''}${e.local ? ' · ' + e.local : ''}`, quando: +horaEm(e.data, e.inicio), act: 'editarEvento', ref: e.id }); });
  const md = hIso.slice(5);
  pessoasAniv().filter(p => p.nascimento.slice(5) === md).forEach(p => out.push({ id: `a:${p.id}:${hIso}`, ic: 'cake', c1: '#f59e0b', c2: '#ec4899', t: `Aniversário de ${p.nome}`, s: 'Hoje · mande uma mensagem de parabéns', quando: +h, act: p.crianca ? 'aniversarios' : 'zap', ref: p.id }));
  if (papel() === 'admin') {
    const ub = db.config.ultimoBackup, dias = ub ? Math.floor((Date.now() - new Date(ub)) / 86400000) : null;
    if ((db.membros.length || db.entradas.length) && (dias === null || dias >= 7)) out.push({ id: 'b:' + hIso, ic: 'database', c1: '#8b5cf6', c2: '#06b6d4', t: 'Faça um backup dos dados', s: ub ? `Último backup há ${dias} dias` : 'Nenhum backup feito ainda', quando: +h + 1, act: 'irAdminDados' });
  }
  return out.sort((a, b) => a.quando - b.quando);
}
function atualizarSino() {
  if (!usuario) return;
  notifs = coletarNotificacoes();
  const n = notifs.filter(x => !prefs.lidas.includes(x.id)).length;
  const b = $('#bellBadge'); b.hidden = !n; b.textContent = n > 9 ? '9+' : n;
  if (!$('#notifPanel').hidden) desenharNotif();
}
function desenharNotif() {
  const p = $('#notifPanel'), perm = 'Notification' in window ? Notification.permission : 'x';
  p.innerHTML = `
    <div class="np-head"><b>Notificações</b>${notifs.length ? '<button class="btn sm" data-act="lerTodas">Marcar como lidas</button>' : ''}</div>
    <div class="np-list">${notifs.length ? notifs.map(x => `<button class="np-it ${prefs.lidas.includes(x.id) ? '' : 'unread'}" data-act="notifAbrir" data-id="${esc(x.id)}"><span class="np-ic" style="--c1:${x.c1};--c2:${x.c2}">${ic(x.ic)}</span><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></button>`).join('') : vazioHtml('bell', 'Tudo em dia! Nenhuma notificação.')}</div>
    <div class="np-foot"><span>${prefs.notifNav && perm === 'granted' ? `${ic('check')} Avisos na tela ativos` : 'Avisos na tela desligados'}</span><a href="#config" data-act="fecharNotif">Configurar</a></div>`;
}
function verificarAlertas() {
  if (!usuario) return;
  const agora = new Date(), ant = (Number(prefs.antecedencia) || 30) * 60000, h = hoje(), am = new Date(h); am.setDate(am.getDate() + 1);
  const cand = [...cultosValidos(h), ...cultosValidos(am)].map(c => ({ k: 'c:' + c.key, ini: inicioDoCulto(c), t: c.nome, local: IG().nome }))
    .concat(db.eventos.filter(e => e.inicio).map(e => ({ k: 'e:' + e.id + ':' + e.data + e.inicio, ini: horaEm(e.data, e.inicio), t: e.titulo, local: e.local || '' })));
  cand.forEach(x => {
    const diff = x.ini - agora;
    if (diff > 0 && diff <= ant && !prefs.notificados[x.k]) {
      prefs.notificados[x.k] = Date.now();
      const quando = diff < 3600000 ? `em ${Math.max(1, Math.round(diff / 60000))} min` : `às ${pad(x.ini.getHours())}:${pad(x.ini.getMinutes())}`;
      toast(`${x.t} começa ${quando}`, 'info');
      if (prefs.notifNav && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification(x.t, { body: `Começa ${quando}${x.local ? ' · ' + x.local : ''}`, icon: 'img/emblema.png', tag: x.k }); } catch (e) { /* alguns navegadores exigem service worker */ }
      }
    }
  });
  const limite = Date.now() - 3 * 86400000;
  Object.keys(prefs.notificados).forEach(k => { if (prefs.notificados[k] < limite) delete prefs.notificados[k]; });
  salvarPrefs();
  atualizarSino();
}

/* =====================================================================
   BUSCA RÁPIDA (Ctrl+K)
   ===================================================================== */
let palItens = [], palIdx = 0;
function abrirPaleta() { const d = $('#paleta'); if (d.open || !usuario) return; d.showModal(); $('#palInput').value = ''; filtrarPaleta(); $('#palInput').focus(); }
function fontePaleta() {
  const it = [];
  Object.entries(ROTAS).forEach(([r, x]) => { if (r !== 'membro' && pode(r)) it.push({ ic: (NAV.find(n => n[3].includes(r)) || [0, 'sliders'])[1], t: x.t, s: 'Ir para a página', run: () => { location.hash = '#' + r; } }); });
  if (edita('financeiro')) it.push({ ic: 'receipt', t: 'Novo recibo de entrada', s: 'Dízimo, oferta especial, doação ou voto', run: () => abrirEntrada(null) }, { ic: 'wallet', t: 'Lançar oferta de culto ou evento', s: 'Dia, quantidade e valor', run: () => abrirOferta() });
  if (edita('despesas')) it.push({ ic: 'receipt', t: 'Nova despesa', s: 'Ação rápida', run: () => abrirDespesa(null) });
  if (edita('membros')) it.push({ ic: 'user', t: 'Novo membro', s: 'Ação rápida', run: () => abrirMembro(null) });
  if (edita('criancas')) it.push({ ic: 'user', t: 'Registrar apresentação de criança', s: 'Ação rápida', run: () => abrirCrianca(null) });
  if (edita('eventos')) it.push({ ic: 'sparkles', t: 'Novo evento', s: 'Ação rápida', run: () => abrirEvento(null) });
  if (papel() === 'admin') it.push({ ic: 'church', t: 'Trocar fotos da igreja', s: 'Administração', run: () => ACT.irAdminFotos() });
  it.push({ ic: prefs.tema === 'dark' ? 'sun' : 'moon', t: 'Alternar tema claro/escuro', s: 'Aparência', run: () => ACT.tema({}) });
  it.push({ ic: 'sidebar', t: 'Esconder / mostrar menu lateral', s: 'Aparência', run: () => ACT.menu() });
  proximosCultos(6).forEach(c => it.push({ ic: c.ic, cor: c.cor, t: c.nome, s: `Culto · ${DIAS_C[parse(c.data).getDay()]} ${fmtDM(c.data)} às ${c.inicio}`, run: () => abrirCulto(c.key) }));
  if (pode('membros')) db.membros.forEach(mb => it.push({ av: mb.nome, t: mb.nome, s: `Membro · ${mb.cargo}${mb.departamento ? ' · ' + mb.departamento : ''}`, run: () => { location.hash = '#membro/' + mb.id; }, busca: true }));
  if (pode('criancas')) db.criancas.forEach(c => it.push({ av: c.nome, t: c.nome, s: `Criança apresentada · ${fmtData(c.data)}`, run: () => abrirCrianca(c.id), busca: true }));
  if (pode('eventos')) db.eventos.forEach(e => it.push({ ic: 'sparkles', t: e.titulo, s: `Evento · ${fmtData(e.data)}`, run: () => abrirEvento(e.id), busca: true }));
  it.push({ ic: 'logout', t: 'Sair do sistema', s: 'Conta', run: () => ACT.sair() });
  return it;
}
function filtrarPaleta() {
  const q = norm($('#palInput').value.trim()), all = fontePaleta();
  palItens = (q ? all.filter(x => norm(x.t + ' ' + x.s).includes(q)) : all.filter(x => !x.busca)).slice(0, 14);
  palIdx = 0; desenharPaleta();
}
function desenharPaleta() {
  $('#palList').innerHTML = palItens.length ? palItens.map((x, i) => `<button type="button" class="pal-it ${i === palIdx ? 'on' : ''}" data-pi="${i}">${x.av ? avatar(x.av) : `<span class="pi" ${x.cor ? `style="color:${x.cor}"` : ''}>${ic(x.ic)}</span>`}<span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></button>`).join('') : vazioHtml('search', 'Nada encontrado.');
  const on = $('#palList .on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function executarPaleta(i) { const x = palItens[i]; if (!x) return; $('#paleta').close(); x.run(); }
$('#palInput').addEventListener('input', filtrarPaleta);
$('#palInput').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); palIdx = Math.min(palItens.length - 1, palIdx + 1); desenharPaleta(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); palIdx = Math.max(0, palIdx - 1); desenharPaleta(); }
  else if (e.key === 'Enter') { e.preventDefault(); executarPaleta(palIdx); }
});
$('#palList').addEventListener('click', e => { const b = e.target.closest('[data-pi]'); if (b) executarPaleta(Number(b.dataset.pi)); });
$('#paleta').addEventListener('click', e => { if (e.target.id === 'paleta') $('#paleta').close(); });

/* =====================================================================
   DADOS DE EXEMPLO (fictícios)
   ===================================================================== */
function gerarDemo() {
  let s = 2012;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const ri = (a, b) => Math.floor(a + rnd() * (b - a + 1));
  const pick = arr => arr[ri(0, arr.length - 1)];
  const t = hoje(), agora = new Date();
  const novo = vazio();
  novo.usuarios = db.usuarios; novo.historia = db.historia; novo.patrimonio = db.patrimonio; novo.fotos = db.fotos; novo.log = db.log; novo.config = db.config;
  const base = [
    ['Antônio Carlos Ferreira', 'Pastor', 'Senhores'], ['Maria do Socorro Ferreira', 'Pastora', 'Senhoras'],
    ['José Raimundo Lima', 'Presbítero', 'Senhores'], ['Raimunda Nonata Lima', 'Membro', 'Senhoras'],
    ['Francisco das Chagas Souza', 'Diácono', 'Senhores'], ['Ana Lúcia Souza', 'Diaconisa', 'Senhoras'],
    ['Pedro Henrique Batista', 'Evangelista', 'Senhores'], ['Joana Batista dos Santos', 'Membro', 'Senhoras'],
    ['Lucas Gabriel Santos', 'Auxiliar', 'Jovens'], ['Ana Beatriz Costa', 'Membro', 'Jovens'],
    ['Marcos Vinícius Pereira', 'Membro', 'Jovens'], ['Sebastiana Correia', 'Membro', 'Senhoras'],
    ['Manoel Messias Oliveira', 'Diácono', 'Senhores'], ['Kauã Oliveira', 'Membro', 'Adolescentes'],
    ['Maria Eduarda Pereira', 'Congregado', 'Adolescentes'], ['Benedito Gomes', 'Membro', 'Senhores'],
    ['Davi Lucas Correia', 'Membro', 'Crianças'], ['Rebeca Lima', 'Membro', 'Crianças'],
  ];
  novo.membros = base.map(([nome, cargo, departamento], i) => {
    const anoNasc = departamento === 'Crianças' ? ri(2015, 2019) : departamento === 'Adolescentes' ? ri(2009, 2012) : departamento === 'Jovens' ? ri(1998, 2006) : ri(1955, 1990);
    const mesNasc = i < 3 ? t.getMonth() : ri(0, 11);
    const dia = i === 0 ? t.getDate() : ri(1, 28);
    return { id: 'm' + i, nome, cargo, departamento, ativo: i !== 15, sexo: /Senhoras|^Ana|^Maria|^Joana|^Rebeca|^Raimunda|^Sebastiana/.test(departamento + nome) && !/Senhores/.test(departamento) ? 'Feminino' : 'Masculino',
      estadoCivil: ['Senhoras', 'Senhores'].includes(departamento) ? 'Casado(a)' : 'Solteiro(a)', conjuge: i === 0 ? 'Maria do Socorro Ferreira' : i === 1 ? 'Antônio Carlos Ferreira' : '', ministerios: i < 3 ? 'Ministério da Palavra' : i % 4 === 0 ? 'Louvor' : '', telefone: `(93) 9${ri(8000, 9999)}-${ri(1000, 9999)}`, nascimento: `${anoNasc}-${pad(mesNasc + 1)}-${pad(dia)}`, batismo: departamento === 'Crianças' ? '' : `${ri(2005, 2023)}-${pad(ri(1, 12))}-${pad(ri(1, 28))}`, desde: `${ri(2012, 2024)}-${pad(ri(1, 12))}-01`, endereco: IG().cidade + ' – ' + IG().uf, obs: '' };
  });
  const dizimistas = novo.membros.filter((mb, i) => mb.ativo && i % 5 !== 4 && mb.departamento !== 'Crianças').map(mb => ({ mb, valor: pick([50, 60, 80, 100, 120, 150, 200, 250, 300]) }));
  const pregadores = novo.membros.filter(mb => OBREIROS.includes(mb.cargo)).map(mb => mb.nome);
  for (let k = 2; k >= 0; k--) {
    const ref = new Date(t.getFullYear(), t.getMonth() - k, 1), y = ref.getFullYear(), m = ref.getMonth();
    const cultos = cultosDoMes(y, m).filter(c => fimDoCulto(c) <= agora);
    const domNoite = cultos.filter(c => parse(c.data).getDay() === 0 && c.tipo !== 'ebd');
    cultos.forEach(c => {
      const faixa = { ebd: [35, 60], circulo: [10, 22], treinamento: [25, 45], oracao: [25, 45] }[c.tipo] || [55, 95];
      novo.cultos[c.key] = { dirigente: pick(pregadores), pregador: pick(pregadores), tema: '', presentes: ri(...faixa), visitantes: ri(0, c.tipo === 'circulo' ? 1 : 7), obs: '' };
      const vOf = { ebd: [2000, 6000], circulo: [1000, 3500], treinamento: [3000, 9000], oracao: [3000, 8000] }[c.tipo] || [12000, 32000];
      novo.entradas.push({ id: uid(), data: c.data, tipo: 'Oferta', membroId: '', nome: 'Oferta do culto', valor: ri(...vOf) / 100, forma: rnd() < 0.2 ? 'PIX' : 'Dinheiro', cultoKey: c.key, obs: '' });
      if (c.tipo === 'ceia') novo.entradas.push({ id: uid(), data: c.data, tipo: 'Oferta Missionária', membroId: '', nome: 'Oferta missionária', valor: ri(5000, 15000) / 100, forma: 'Dinheiro', cultoKey: c.key, obs: '' });
    });
    if (domNoite.length) dizimistas.forEach(({ mb, valor }) => { if (rnd() < 0.12) return; const c = pick(domNoite); novo.entradas.push({ id: uid(), data: c.data, tipo: 'Dízimo', membroId: mb.id, nome: mb.nome, valor, forma: rnd() < 0.35 ? 'PIX' : 'Dinheiro', cultoKey: c.key, obs: '' }); });
    if (k === 1 && domNoite.length) novo.entradas.push({ id: uid(), data: domNoite[0].data, tipo: 'Campanha', membroId: '', nome: 'Campanha da reforma', valor: 640, forma: 'PIX', cultoKey: domNoite[0].key, obs: '' });
    const desp = [[10, 'Energia', 'Conta de energia', ri(18000, 32000)], [12, 'Água', 'Conta de água', ri(4000, 8000)], [5, 'Limpeza', 'Material de limpeza', ri(5000, 12000)], [20, 'Missões', 'Repasse missionário', 15000], [15, 'Ajuda de custo', 'Ajuda de custo – obreiros', 30000]];
    if (k === 1) desp.push([18, 'Manutenção', 'Reparo no ventilador do templo', 18500]);
    desp.forEach(([dia, categoria, descricao, cent]) => { const data = `${y}-${pad(m + 1)}-${pad(dia)}`; if (data <= iso(t)) novo.despesas.push({ id: uid(), data, categoria, descricao, valor: cent / 100, forma: pick(['Dinheiro', 'PIX']) }); });
  }
  const rel = n => { const d = hoje(); d.setDate(d.getDate() + n); return iso(d); };
  const local = 'Templo – ' + IG().cidade;
  const filho = (nome, sexo, pai, mae, nasc, dias) => ({ id: uid(), nome, sexo, pai, mae, nascimento: rel(-nasc), data: rel(-dias), pastor: IG().pastor || '', telefone: '', obs: '' });
  novo.criancas = [filho('Ester Vitória Pereira', 'Menina', 'Marcos Vinícius Pereira', 'Juliana Pereira', 120, 40), filho('Samuel Oliveira Gomes', 'Menino', '', 'Raquel Oliveira', 420, 330), filho('Isaque Lima Correia', 'Menino', 'Daniel Correia', 'Ana Lima', 800, 700)];
  novo.eventos = [
    { id: uid(), titulo: 'Congresso de Senhoras', data: rel(14), inicio: '19:00', fim: '21:30', local, responsavel: 'Dep. de Senhoras', descricao: 'Exemplo de evento.' },
    { id: uid(), titulo: 'Batismo nas Águas', data: rel(22), inicio: '08:00', fim: '11:00', local: 'Rio Curuá', responsavel: 'Pastor', descricao: 'Candidatos devem participar da aula preparatória.' },
    { id: uid(), titulo: 'Ensaio do Coral', data: rel(1), inicio: '17:00', fim: '18:30', local, responsavel: 'Jovens', descricao: '' },
    { id: uid(), titulo: 'Cantata de Natal', data: `${t.getFullYear()}-12-24`, inicio: '19:30', fim: '21:30', local, responsavel: 'Jovens e Adolescentes', descricao: '' },
    { id: uid(), titulo: 'Culto de Ação de Graças', data: `${t.getFullYear()}-12-31`, inicio: '20:00', fim: '23:59', local, responsavel: 'Ministério', descricao: 'Virada de ano.' },
    { id: uid(), titulo: 'Confraternização da EBD', data: rel(-20), inicio: '10:00', fim: '12:00', local, responsavel: 'Superintendência da EBD', descricao: '' },
  ].filter(e => e.data >= rel(-60));
  return novo;
}

/* =====================================================================
   AÇÕES
   ===================================================================== */
function baixar(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function aplicarTema() { document.documentElement.dataset.theme = prefs.tema === 'dark' ? 'dark' : 'light'; const b = $('#themeBtn'); if (b) b.innerHTML = ic(prefs.tema === 'light' ? 'moon' : 'sun'); $('meta[name=theme-color]').content = prefs.tema === 'light' ? '#eef2fb' : '#060914'; }
function aplicarSidebar() { document.body.classList.toggle('sb-mini', prefs.sidebar === 'mini'); document.body.classList.toggle('sb-hidden', prefs.sidebar === 'oculta'); }
function fecharNotif() { $('#notifPanel').hidden = true; }

function dadosPasta() {
  const precisa = ['membros', 'eventos', 'cultos', 'config', ...(pode('financeiro') ? ['entradas', 'despesas'] : [])];
  if (!usuario || !precisa.every(c => carregado.has(c))) return null;
  const copia = { ...db }; delete copia.usuarios; delete copia.log;
  return { membros: db.membros, criancas: carregado.has('criancas') ? db.criancas : null, aniversariantes: pode('aniversarios') ? pessoasAniv() : null, entradas: db.entradas, despesas: db.despesas, eventos: db.eventos, cultos: db.cultos, historia: db.historia, patrimonio: pode('patrimonio') ? db.patrimonio : null, igreja: IG(), nomeCulto, dataTexto, relatorio: db.historia.length ? htmlRelatorio() : '', pode: { membros: pode('membros'), financeiro: pode('financeiro') }, backup: papel() === 'admin' ? JSON.stringify(copia) : '' };
}
function reduzirImagem(file, max = 1100, qualidade = 0.75) {
  return new Promise((ok, falha) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', qualidade));
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
    img.src = url;
  });
}

/* =====================================================================
   PEÇAS COMUNS DAS TELAS
   ===================================================================== */
function abas(grupo) {
  const itens = ABAS[grupo].filter(([r]) => pode(r));
  return itens.length > 1 ? `<nav class="abas no-print" aria-label="${grupo}">${itens.map(([r, l]) => `<a href="#${r}" ${rotaAtual === r ? 'class="on" aria-current="page"' : ''}>${l}</a>`).join('')}</nav>` : '';
}
function cab(titulo, acoes = '', grupo = '') {
  return `<header class="cab"><h1>${titulo}</h1><div class="cab-a no-print">${acoes}</div></header>${grupo ? abas(grupo) : ''}`;
}
function numeros(itens) {
  return `<dl class="nums">${itens.map(([l, v, s, cls]) => `<div><dt>${l}</dt><dd class="${cls || ''}">${v}</dd>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</dl>`;
}
function barrasH(pares) {
  const total = pares.reduce((s, p) => s + p[1], 0), max = Math.max(...pares.map(p => p[1]), 1);
  if (!total) return '<p class="muted">Nada lançado neste mês.</p>';
  return `<table class="bh"><tbody>${pares.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="bh-b"><i style="width:${(v / max * 100).toFixed(1)}%"></i></td><td class="num">${brl(v)}</td><td class="num muted">${(v / total * 100).toFixed(0)}%</td></tr>`).join('')}</tbody></table>`;
}
function barrasAno(meses) {
  const W = 760, H = 230, pl = 64, pb = 26, pt = 10, max = niceMax(Math.max(...meses.flatMap(m => [m.e, m.s]), 1)), y = v => pt + (H - pt - pb) * (1 - v / max), g = (W - pl) / meses.length, w = Math.min(16, g / 3);
  const grade = [0, .25, .5, .75, 1].map(k => `<line x1="${pl}" x2="${W}" y1="${y(max * k)}" y2="${y(max * k)}" class="gl"/><text x="${pl - 8}" y="${y(max * k) + 4}" text-anchor="end" class="gt">${brlCurto(max * k)}</text>`).join('');
  const b = meses.map((m, i) => { const x = pl + g * i + g / 2; return `<g data-tip="${m.l}: entrou ${brl(m.e)}, saiu ${brl(m.s)}"><rect x="${pl + g * i}" y="${pt}" width="${g}" height="${H - pt - pb}" class="hit"/><rect x="${x - w - 1}" y="${y(m.e)}" width="${w}" height="${y(0) - y(m.e)}" class="b-e"/><rect x="${x + 1}" y="${y(m.s)}" width="${w}" height="${y(0) - y(m.s)}" class="b-s"/><text x="${x}" y="${H - 7}" text-anchor="middle" class="gt">${m.l}</text></g>`; }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas e saídas por mês">${grade}${b}</svg>`;
}
function itensDoDia(d) {
  const ds = iso(d);
  return [
    ...cultosValidos(d).map(c => ({ hora: c.inicio, fim: c.fim, nome: c.nome, curto: c.curto, key: c.key, local: '', cor: c.cor, alvo: `data-act="abrirCulto" data-key="${c.key}"`, ini: inicioDoCulto(c), ate: fimDoCulto(c) })),
    ...db.eventos.filter(e => e.data === ds).map(e => ({ hora: e.inicio || '', fim: e.fim || '', nome: e.titulo, local: e.local || '', cor: '#1b4f8a', alvo: `data-act="editarEvento" data-id="${e.id}"`, ini: horaEm(ds, e.inicio), ate: horaEm(ds, e.fim || '23:59') })),
  ].sort((a, b) => a.hora.localeCompare(b.hora));
}

/* =====================================================================
   INÍCIO: só o que importa hoje
   ===================================================================== */
function pendencias() {
  const out = [], agora = new Date();
  if (papel() === 'admin') {
    const n = db.usuarios.filter(u => u.papel === 'pendente').length;
    if (n) out.push([n === 1 ? 'Uma pessoa pediu acesso ao sistema' : `${n} pessoas pediram acesso ao sistema`, 'Liberar', 'data-act="irAdminUsuarios"']);
    if (!IG().pastor && carregado.has('config')) out.push(['Falta o nome do pastor nos dados da igreja', 'Preencher', 'data-act="irAdminIgreja"']);
  }
  if (Pasta.estado.fase === 'escolher') out.push(['Escolha onde guardar a pasta AD Oriximiná neste computador', 'Escolher', 'data-act="irPara" data-v="arquivos"']);
  if (Pasta.estado.fase === 'reconectar') out.push(['A pasta AD Oriximiná precisa ser liberada de novo', 'Liberar', 'data-act="pastaReconectar"']);
  if (edita('cultos')) {
    for (let i = 0; i < 7; i++) { const d = hoje(); d.setDate(d.getDate() - i); cultosValidos(d).filter(c => fimDoCulto(c) < agora && !temRegistro(db.cultos[c.key])).reverse().forEach(c => out.push([`${c.nome}, ${DIAS[d.getDay()].toLowerCase()} ${fmtDM(c.data)}, sem registro`, 'Registrar', `data-act="abrirCulto" data-key="${c.key}"`])); }
  }
  return out;
}
/* ---------- Ofertas dos cultos ----------
   Uma linha por culto. Não têm recibo: só o dia, o culto, a quantidade e o valor.
   Oferta com nome de membro ou dentro de um recibo fica na tela de dízimos. */
const ehOferta = e => !e.recibo && !e.membroId && OUTRAS_LINHAS.some(([t]) => t === e.tipo);
const loteOferta = e => e.cultoKey || e.lote || e.id;
const ofertasDe = lote => db.entradas.filter(e => ehOferta(e) && loteOferta(e) === lote);
const somaQtd = l => l.reduce((s, e) => s + (Number(e.qtd) || 0), 0);
function vOfertas() {
  return `
  ${cab('Financeiro', edita('financeiro') ? '<button class="btn primary" data-act="lancarOferta">Lançar oferta</button>' : '', 'financeiro')}
  <div class="toolbar no-print">${navMes()}<span class="sp"></span><button class="btn" data-act="exportarCSV">Baixar planilha</button></div>
  <div id="part">${tabOfertas()}</div>`;
}
function tabOfertas() {
  const y = ui.y, m = ui.m, ed = edita('financeiro'), hIso = iso(hoje()), linhas = new Map();
  cultosDoMes(y, m).filter(c => !c.cancelado && c.data <= hIso).forEach(c => linhas.set(c.key, { lote: c.key, data: c.data, hora: c.inicio, nome: c.nome, l: [] }));
  db.eventos.filter(e => e.data.startsWith(prefixoMes(y, m)) && e.data <= hIso).map(eventoReuniao).forEach(c => { if (!ofertasDe(c.key).some(e => !e.data.startsWith(prefixoMes(y, m)))) linhas.set(c.key, { lote: c.key, data: c.data, hora: c.inicio, nome: c.nome, l: [] }); });
  noMes(db.entradas, y, m).filter(ehOferta).forEach(e => {
    const k = loteOferta(e), c = reuniaoPorKey(e.cultoKey);
    if (!linhas.has(k)) linhas.set(k, { lote: k, data: e.data, hora: c ? c.inicio : '', nome: nomeCulto(e.cultoKey) || 'Fora de culto', l: [] });
    linhas.get(k).l.push(e);
  });
  const todas = [...linhas.values()].sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  if (!todas.length) return vazioHtml('wallet', `Ainda não houve culto nem evento em ${MESES[m].toLowerCase()} de ${y}.`);
  const semanas = new Map();
  todas.forEach(x => { const d = parse(x.data), ini = d.getDate() - d.getDay(); semanas.set(ini, [...(semanas.get(ini) || []), x]); });
  const ult = new Date(y, m + 1, 0).getDate(), tot = todas.flatMap(x => x.l), q = somaQtd(tot);
  const linha = x => { const n = somaQtd(x.l), dia = parse(x.data); return `<tr ${ed ? `class="clic" data-act="lancarOferta" data-lote="${esc(x.lote)}"` : ''}><td><b>${fmtDM(x.data)}</b> <span class="muted">${DIAS_C[dia.getDay()]}</span></td><td>${esc(x.nome)}${x.l.length > 1 ? `<small>${x.l.map(e => `${esc(rotuloTipo(e.tipo))} ${brl(e.valor)}`).join(', ')}</small>` : x.l.length && x.l[0].tipo !== 'Oferta' ? `<small>${esc(rotuloTipo(x.l[0].tipo))}</small>` : ''}</td><td class="num">${n || ''}</td><td class="num">${x.l.length ? `<b>${brl(soma(x.l))}</b>` : ed ? `<button class="lnk" data-act="lancarOferta" data-lote="${esc(x.lote)}">Lançar</button>` : '<span class="muted">Não informada</span>'}</td></tr>`; };
  return `<div class="table-wrap"><table class="ofertas">
    <thead><tr><th>Dia</th><th>Culto<span class="so-pc"> ou evento</span></th><th class="num">Quantidade</th><th class="num">Total</th></tr></thead>
    ${[...semanas].map(([ini, xs]) => { const a = Math.max(1, ini), b = Math.min(ult, ini + 6), l = xs.flatMap(x => x.l); return `<tbody><tr class="semana"><th colspan="2" scope="rowgroup">${a === b ? `Dia ${a}` : `Semana de ${a} a ${b}`}</th><td class="num">${somaQtd(l) || ''}</td><td class="num">${brl(soma(l))}</td></tr>${xs.map(linha).join('')}</tbody>`; }).join('')}
    <tfoot><tr><td colspan="2">Total de ${MESES[m].toLowerCase()}</td><td class="num">${q || ''}</td><td class="num">${brl(soma(tot))}</td></tr></tfoot></table></div>`;
}
function abrirOferta(lote) {
  if (!edita('financeiro')) return;
  const grupo = lote ? ofertasDe(lote) : [], c = reuniaoPorKey(lote) || (grupo[0] && reuniaoPorKey(grupo[0].cultoKey)), chave = c ? c.key : (grupo[0] && grupo[0].cultoKey) || '';
  const data = grupo[0] ? grupo[0].data : c ? c.data : iso(hoje()), forma = grupo[0] ? grupo[0].forma : 'Dinheiro';
  const de = t => grupo.filter(e => e.tipo === t);
  const linha = ([t, r]) => { const l = de(t), n = somaQtd(l), v = soma(l); return `<div class="of-l"><span>${t === 'Oferta' ? 'Oferta' : r}</span><input name="qtd_${t}" type="number" min="0" step="1" inputmode="numeric" value="${n || ''}" aria-label="Quantidade, ${r}" placeholder="Quantas"><span class="of-v"><span>R$</span><input name="val_${t}" value="${v ? dinheiroBR(v) : ''}" inputmode="decimal" autocomplete="off" data-valor aria-label="Valor, ${r}"></span></div>`; };
  abrirModal({
    titulo: grupo.length ? (chave.startsWith('evento_') ? 'Oferta do evento' : 'Oferta do culto') : 'Lançar oferta',
    corpo: `<div class="form-grid">${campo('Dia', inp('data', data, 'date', 'required'))}${campo('Culto ou evento', `<select name="cultoKey">${opcoesCultos(data, chave)}</select>`)}</div>
      <div class="of"><div class="of-l of-c"><span>Oferta</span><span>Quantidade</span><span>Valor</span></div>${OUTRAS_LINHAS.map(linha).join('')}
      <div class="of-l of-t"><span>Total</span><output id="o_qtd"></output><output id="o_total"></output></div></div>
      ${campo('Forma de pagamento', sel('forma', FORMAS, forma))}`,
    rodape: `${grupo.length ? '<button type="button" class="btn danger" data-mact="excluir">Excluir</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">Salvar oferta</button>`,
    acoes: { excluir: () => {
      const q = `${nomeCulto(chave) || 'oferta fora de culto'}, ${fmtData(data)}, ${brl(soma(grupo))}`;
      if (!confirm(`Excluir a oferta: ${q}?`)) return;
      const ids = new Set(grupo.map(e => e.id)); db.entradas = db.entradas.filter(e => !ids.has(e.id)); registrar('Excluiu oferta', q); salvar(); fecharModal(); render(); toast('Oferta excluída.', 'ok');
    } },
    aoAbrir: f => {
      const somar = () => { $('#o_total').textContent = brl($$('[data-valor]', f).reduce((s, i) => s + (lerValor(i.value) || 0), 0)); $('#o_qtd').textContent = $$('[name^="qtd_"]', f).reduce((s, i) => s + (Number(i.value) || 0), 0) || ''; };
      $$('.of input', f).forEach(i => i.addEventListener('input', () => { i.removeAttribute('aria-invalid'); somar(); }));
      $$('[data-valor]', f).forEach(i => i.addEventListener('blur', () => { const v = lerValor(i.value); if (v) i.value = dinheiroBR(v); }));
      // Este culto já tem oferta lançada: abre a que existe, em vez de lançar outra
      const conferir = () => { const k = f.cultoKey.value; if (k && k !== lote && ofertasDe(k).length) { toast(`Já existe oferta de ${nomeCulto(k)}. Abri a que estava lançada.`); abrirOferta(k); } };
      const daData = () => { f.cultoKey.innerHTML = opcoesCultos(f.data.value, ultimaDoDia(f.data.value)); conferir(); };
      f.data.addEventListener('change', daData); f.cultoKey.addEventListener('change', conferir);
      somar(); if (!lote) daData();
      if (lote || !grupo.length) f.elements.val_Oferta.focus();
    },
    aoSalvar: f => {
      const ls = OUTRAS_LINHAS.map(([t]) => ({ t, txt: String(f['val_' + t] || '').trim(), qtd: Number(f['qtd_' + t]) || 0 }));
      const ruim = ls.find(l => (l.txt || l.qtd) && !(lerValor(l.txt) > 0));
      if (ruim) { const i = mForm.elements['val_' + ruim.t]; i.setAttribute('aria-invalid', 'true'); i.focus(); toast(ruim.txt ? `O valor de ${rotuloTipo(ruim.t)} não é um número.` : `Falta o valor de ${rotuloTipo(ruim.t)}.`, 'warn'); return false; }
      const cheias = ls.filter(l => l.txt);
      if (!cheias.length) { toast('Preencha o valor da oferta.', 'warn'); mForm.elements.val_Oferta.focus(); return false; }
      const novoLote = f.cultoKey ? {} : { lote: (grupo[0] && grupo[0].lote) || uid() };
      const novas = cheias.flatMap(l => {
        const antes = de(l.t), valor = lerValor(l.txt), comum = { data: f.data, cultoKey: f.cultoKey || '', ...marcaEvento(f.cultoKey), ...novoLote, ...(l.t === 'Oferta' ? { nome: String(f.cultoKey || '').startsWith('evento_') ? 'Oferta do evento' : rotuloTipo(l.t) } : {}) };
        // Nada mudou no valor: mantém os lançamentos como estavam, só acompanha o dia e o culto
        if (antes.length && Math.abs(soma(antes) - valor) < .005 && somaQtd(antes) === l.qtd && f.forma === forma) return antes.map(e => ({ ...e, ...comum }));
        return [{ id: uid(), membroId: '', nome: rotuloTipo(l.t), obs: '', ...(antes[0] || {}), ...comum, tipo: l.t, valor, qtd: l.qtd, forma: f.forma }];
      });
      const ids = new Set(grupo.map(e => e.id)); db.entradas = [...db.entradas.filter(e => !ids.has(e.id)), ...novas];
      registrar(grupo.length ? 'Editou oferta' : 'Lançou oferta', `${nomeCulto(f.cultoKey) || 'Fora de culto'}, ${fmtDM(f.data)}, ${brl(soma(novas))}`);
      salvar(); toast(`Oferta salva: ${brl(soma(novas))}.`, 'ok');
      if (rotaAtual === 'ofertas') { const [yy, mm] = f.data.split('-').map(Number); ui.y = yy; ui.m = mm - 1; }
      render();
    },
  });
}

function vEntradas() {
  return `
  ${cab('Financeiro', edita('financeiro') ? `<button class="btn primary" data-act="novaEntrada">Novo recibo</button>` : '', 'financeiro')}
  <div class="toolbar no-print">${navMes()}<span class="sp"></span>
    <input type="search" placeholder="Buscar por nome ou número" value="${esc(ui.f.busca)}" data-filter="busca" aria-label="Buscar por nome">
    ${sel('ftipo', [['', 'Todas as contribuições'], ...LINHAS_RECIBO], ui.f.tipo, 'data-filter="tipo" aria-label="Filtrar por tipo"')}
    <button class="btn" data-act="exportarCSV">Baixar planilha</button>
  </div>
  <div id="part">${tabEntradas()}</div>`;
}
function mostrarPainel(k) {
  $$('[data-painel]', mForm).forEach(p => { p.hidden = p.dataset.painel !== k; });
  $$('[data-aba]', mForm).forEach(b => b.classList.toggle('on', b.dataset.aba === k));
}

/* =====================================================================
   ARQUIVOS: a pasta AD Oriximiná neste aparelho
   ===================================================================== */
function vArquivos() {
  const s = Pasta.estado, acao = { escolher: ['pastaEscolher', 'Escolher onde guardar'], reconectar: ['pastaReconectar', 'Liberar a pasta'] }[s.fase];
  const desc = [['Membros', pode('membros') ? 'Uma pasta para cada membro, com ficha, foto e documentos' : 'Fica vazia no seu perfil de acesso'], ['História da igreja', 'A biografia da igreja e uma pasta para cada pastorado'], ['Patrimônio', pode('patrimonio') ? 'Lista dos utensílios e objetos, com fotos' : 'Fica vazia no seu perfil de acesso'], ['Financeiro', pode('financeiro') ? 'Entradas, despesas e resumo, separados por mês' : 'Fica vazia no seu perfil de acesso'], ['Cultos', 'Presença e pregadores, separados por mês'], ['Eventos', 'Lista dos eventos'], ['Backup', papel() === 'admin' ? 'Cópia de segurança de tudo, uma por dia da semana' : 'Só no computador do administrador']];
  const situacao = {
    pronto: `<p>Tudo que é cadastrado no sistema fica guardado também neste ${s.tipo === 'celular' ? 'celular' : 'computador'}, em:</p><p class="local">${esc(s.local)}</p><p class="muted">${s.gravando ? 'Atualizando agora…' : s.ultima ? `Atualizada ${new Date(s.ultima).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'A primeira atualização começa em instantes.'} Ela se atualiza sozinha enquanto o sistema está aberto.</p>`,
    escolher: `<p>Escolha um lugar, como Documentos. O sistema cria ali a pasta ${Pasta.NOME_RAIZ} e passa a guardar tudo dentro dela.</p>`,
    reconectar: '<p>O navegador pede sua permissão de novo cada vez que é aberto. No programa do Windows isso não acontece.</p>',
    indisponivel: '<p>Este navegador não consegue criar pastas. Use o programa do Windows, o aplicativo do Android, ou abra o site no Chrome ou Edge do computador.</p><p><a href="https://github.com/silvaelielsilva227-droid/igreja-ad-oriximina/releases/latest" target="_blank" rel="noopener">Baixar o programa</a></p>',
  }[s.fase];
  return `
  ${cab('Arquivos', s.fase === 'pronto' ? `${s.tipo === 'app' ? '<button class="btn" data-act="pastaEscolher">Mudar de lugar</button>' : ''}<button class="btn" data-act="pastaAtualizar">Atualizar agora</button>${s.tipo === 'app' ? '<button class="btn primary" data-act="abrirPasta" data-p="[]">Abrir a pasta</button>' : ''}` : acao ? `<button class="btn primary" data-act="${acao[0]}">${acao[1]}</button>` : '')}
  <section>${situacao}</section>
  ${s.falhas.length ? `<div class="aviso"><b>${s.falhas.length === 1 ? 'Um arquivo não foi atualizado' : `${s.falhas.length} arquivos não foram atualizados`}</b><p>Feche os arquivos que estiverem abertos no Word ou Excel e clique em Atualizar agora.</p><small>${esc(s.falhas.slice(0, 3).map(f => f[0]).join(', '))}</small></div>` : ''}
  <section><h2>O que fica em cada pasta</h2><ul class="arvore">${desc.map(([n, d]) => `<li>${ic('folder')}<span><b>${n}</b><small>${d}</small></span>${s.fase === 'pronto' && s.tipo === 'app' ? `<button class="btn sm" data-act="abrirPasta" data-p="${esc(JSON.stringify([n]))}">Abrir</button>` : ''}</li>`).join('')}</ul></section>
  <p class="muted">Há dados pessoais nesta pasta. Proteja o computador com senha e não a copie para quem não precisa.</p>`;
}
async function preencherArquivos(id) {
  const alvo = $('#arqs'); if (!alvo) return;
  const s = Pasta.estado;
  if (s.fase !== 'pronto') { alvo.innerHTML = vazioHtml('folder', s.fase === 'indisponivel' ? 'Este navegador não consegue criar pastas. Use o programa do Windows.' : 'A pasta da igreja ainda não foi ligada neste computador.', '<a class="btn" href="#arquivos">Ver Arquivos</a>'); return; }
  try {
    const p = await Pasta.pastaDoMembro(id);
    if (!p) { alvo.innerHTML = '<p class="muted">Criando a pasta deste membro…</p>'; return; }
    const linha = (pp, f) => `<li>${ic('file')}<span><b>${esc(f.nome)}</b><small>${f.tamanho > 1048576 ? (f.tamanho / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.tamanho / 1024)) + ' KB'}</small></span>${s.tipo !== 'celular' ? `<button class="btn sm" data-act="abrirPasta" data-p="${esc(JSON.stringify([...pp, f.nome]))}">Abrir</button>` : ''}</li>`;
    const doSistema = (await Pasta.listar(p)).filter(f => !f.pasta), docs = (await Pasta.listar([...p, 'Documentos'])).filter(f => !f.pasta);
    if (!alvo.isConnected) return;
    alvo.innerHTML = `<div class="toolbar"><p class="local">${esc([Pasta.NOME_RAIZ, ...p].join(' › '))}</p><span class="sp"></span>${s.tipo === 'app' ? `<button class="btn" data-act="abrirPasta" data-p="${esc(JSON.stringify(p))}">Abrir a pasta</button>` : ''}<label class="btn primary">Guardar documento<input type="file" id="docFile" multiple hidden></label></div>
      <h3>Documentos guardados</h3>${docs.length ? `<ul class="arvore">${docs.map(f => linha([...p, 'Documentos'], f)).join('')}</ul>` : '<p class="muted">Guarde aqui RG, certidões, certificado de batismo, cartas de recomendação. Eles ficam só neste aparelho, não vão para a nuvem.</p>'}
      <h3>Criados pelo sistema</h3><ul class="arvore">${doSistema.map(f => linha(p, f)).join('')}</ul>`;
    $('#docFile').addEventListener('change', async ev => {
      try { for (const f of ev.target.files) await Pasta.guardar([...p, 'Documentos'], f); toast('Documento guardado na pasta do membro.', 'ok'); } catch (e) { toast(`Não guardou: ${e.message.replace(/^Error invoking.*?Error: /, '')}`, 'err'); }
      preencherArquivos(id);
    });
  } catch (e) { alvo.innerHTML = `<p class="muted">A pasta não abriu: ${esc(e.message)}</p>`; }
}

/* =====================================================================
   HISTÓRIA: uma biografia única da igreja
   ===================================================================== */
const fotoOk = f => (f && /^data:image\//.test(f) ? f : '');
const pastores = () => db.historia.filter(h => h.tipo === 'pastor').sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
const periodo = p => (p.inicio && p.fim ? `De ${dataTexto(p.inicio)} a ${dataTexto(p.fim)}` : p.inicio ? `Desde ${dataTexto(p.inicio)}` : p.fim ? `Até ${dataTexto(p.fim)}` : 'Período não informado');
/* ---------- Datas que podem ter só o ano, o mês e o ano, ou o dia exato ----------
   Guardadas como "2012", "2012-03" ou "2012-03-12": a ordem do texto é a ordem do tempo. */
const dataTexto = s => { const [a, m, d] = String(s || '').split('-'); return d ? `${Number(d) === 1 ? '1º' : Number(d)} de ${MESES[m - 1].toLowerCase()} de ${a}` : m ? `${MESES[m - 1].toLowerCase()} de ${a}` : a || ''; };
const emData = s => (String(s).length === 10 ? 'No dia ' : 'Em ') + dataTexto(s);
const campoData = (rotulo, nome, v, dica = '') => {
  const [a = '', m = '', d = ''] = String(v || '').split('-');
  return `<fieldset class="data3"><legend class="fl">${rotulo}</legend>
    <input name="${nome}_d" type="number" min="1" max="31" inputmode="numeric" placeholder="Dia" aria-label="${rotulo}: dia" value="${d ? Number(d) : ''}">
    ${sel(nome + '_m', [['', 'Mês'], ...MESES.map((x, i) => [pad(i + 1), x])], m, `aria-label="${rotulo}: mês"`)}
    <input name="${nome}_a" type="number" min="1900" max="2100" inputmode="numeric" placeholder="Ano" aria-label="${rotulo}: ano" value="${a}">
    ${dica ? `<span class="hint">${dica}</span>` : ''}</fieldset>`;
};
// Devolve a data, '' se tudo ficou vazio, ou null (com aviso) se não fecha
function lerData(f, nome, oque) {
  const d = f[nome + '_d'], m = f[nome + '_m'], a = f[nome + '_a'];
  if (!d && !m && !a) return '';
  if (!a) { toast(`Escreva o ano em que ${oque}.`, 'warn'); return null; }
  if (d && !m) { toast(`Escolha o mês em que ${oque}.`, 'warn'); return null; }
  if (d && Number(d) > new Date(Number(a), Number(m), 0).getDate()) { toast(`${MESES[m - 1]} de ${a} não tem dia ${d}.`, 'warn'); return null; }
  return [a, m, d && pad(Number(d))].filter(Boolean).join('-');
}
function tempoEntre(i, f) {
  if (!i || !f) return '';
  const [a1, m1, d1] = i.split('-').map(Number), [a2, m2, d2] = f.split('-').map(Number), pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  if (!m1 || !m2) return a2 > a1 ? pl(a2 - a1, 'ano', 'anos') : '';
  const t = (a2 - a1) * 12 + m2 - m1 - (d1 && d2 && d2 < d1 ? 1 : 0), an = Math.floor(t / 12), me = t % 12;
  return [an && pl(an, 'ano', 'anos'), me && pl(me, 'mês', 'meses')].filter(Boolean).join(' e ');
}

/* ---------- Relatório da história: tudo junto, em forma de texto ----------
   O texto nasce dos registros. Só o que alguém reescreve fica guardado
   (config/hist_relatorio), então um registro novo entra sozinho no relatório. */
const momentos = () => db.historia.filter(h => !['origem', 'pastor', 'relatorio'].includes(h.tipo)).sort((a, b) => String(a.data).localeCompare(String(b.data)));
const nomesPastor = p => [p.nome && `Pastor ${p.nome}`, p.pastora && `Pastora ${p.pastora}`].filter(Boolean).join(' e ');
function textoPastor(p, i, ultimo) {
  const dois = p.nome && p.pastora, v = (um, mais) => (dois ? mais : um), fem = !p.nome;
  const quem = [p.nome && `o Pastor ${p.nome}`, p.pastora && `a Pastora ${p.pastora}`].filter(Boolean).join(' e '), Quem = quem[0].toUpperCase() + quem.slice(1);
  const comeco = (p.inicio ? `${emData(p.inicio)}, ${quem} ${v('assumiu', 'assumiram')} o cuidado desta igreja.` : `${Quem} ${v('cuidou', 'cuidaram')} desta igreja.`)
    + (i === 0 ? ` ${v(fem ? 'Foi a primeira pastora' : 'Foi o primeiro pastor', 'Foram os primeiros pastores')} desta casa.` : ` ${v('Recebeu', 'Receberam')} uma obra que já tinha história e ${v('seguiu', 'seguiram')} adiante com ela.`);
  const t = tempoEntre(p.inicio, p.fim), depois = t ? `, depois de ${t}` : '';
  const adeus = [
    `${v('encerrou', 'encerraram')} seu tempo à frente da igreja. Ficam a gratidão e o carinho de um povo que não esquece quem cuidou dele.`,
    `${v('entregou', 'entregaram')} a igreja a quem viria depois. O que foi plantado naqueles dias continua dando fruto.`,
    `${v('se despediu', 'se despediram')} do pastorado. A despedida passou, e a marca do serviço ficou.`,
  ][i % 3];
  const final = p.fim ? `${emData(p.fim)}${depois}, ${adeus}` : ultimo ? `${v('Segue', 'Seguem')} à frente da igreja até hoje.` : '';
  return [comeco, p.texto, final].filter(Boolean).join('\n\n');
}
function relatorioHistoria() {
  const g = IG(), r = db.historia.find(h => h.tipo === 'relatorio') || {}, tx = r.textos || {}, o = db.historia.find(h => h.tipo === 'origem'), ps = pastores();
  const auto = {
    titulo: 'A história da nossa igreja',
    abertura: `Uma igreja começa muito antes do templo. Começa em oração, em portas que se abrem e em gente simples que acredita no que ainda não vê.\n\nEm ${g.desde}, em ${g.cidade}, nasceu a ${g.extensao} da Assembleia de Deus. Desde então, muitas mãos serviram, muitas vozes louvaram e muitas vidas encontraram aqui uma família.\n\nEstas páginas guardam a memória de quem plantou, de quem cuidou e de quem continua caminhando. São uma forma de agradecer e de não esquecer.`,
    encerramento: 'Esta história não termina aqui. Ela continua em cada culto, em cada visita e em cada pessoa que entra pela porta pela primeira vez.\n\nA todos que fizeram parte dela, com o nome escrito nestas páginas ou guardado somente no coração de Deus, o nosso muito obrigado.',
    versiculo: 'Até aqui nos ajudou o Senhor. (1 Samuel 7.12)',
    h_origem: 'Como tudo começou', h_pastores: 'Quem cuidou desta igreja', h_momentos: 'Dias que ficaram na memória', extraTitulo: '', extra: '',
  };
  const parte = (id, titulo, sub, foto, texto) => { auto[id] = texto; return { id, titulo, sub, foto: fotoOk(foto), texto: tx[id] ?? texto }; };
  const v = k => tx[k] ?? auto[k];
  const origem = o && o.texto ? parte('origem', v('h_origem'), '', o.foto, o.texto) : null;
  const dosPastores = ps.map((p, i) => parte(p.id, nomesPastor(p), periodo(p), p.foto, textoPastor(p, i, i === ps.length - 1)));
  const dosMomentos = momentos().map(h => parte(h.id, h.titulo, dataTexto(h.data), h.foto, h.texto || ''));
  return { titulo: v('titulo'), abertura: v('abertura'), encerramento: v('encerramento'), versiculo: v('versiculo'), hPastores: v('h_pastores'), hMomentos: v('h_momentos'), extraTitulo: v('extraTitulo'), extra: v('extra'), origem, pastores: dosPastores, momentos: dosMomentos, auto, mudado: Object.keys(tx).length > 0 };
}
function corpoRelatorio(r, edita = false) {
  const ed = (k, o) => (edita ? `<button type="button" class="btn sm rh-ed no-print" data-act="editarRelatorio" data-k="${esc(k)}" aria-label="Editar ${esc(o)}">${ic('edit')}Editar</button>` : '');
  const p = t => String(t).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('');
  const bloco = x => `<section class="rh-p">${ed(x.id, x.titulo)}<h3>${esc(x.titulo)}</h3>${x.sub ? `<p class="rh-d">${esc(x.sub)}</p>` : ''}${x.foto ? `<img src="${esc(x.foto)}" alt="">` : ''}${p(x.texto)}</section>`;
  return `<h1>${esc(r.titulo)}</h1><div class="rh-a">${ed('abertura', 'a abertura')}${p(r.abertura)}</div>
    ${r.origem ? `<h2>${esc(r.origem.titulo)}</h2><section class="rh-p">${ed('origem', r.origem.titulo)}${r.origem.foto ? `<img src="${esc(r.origem.foto)}" alt="">` : ''}${p(r.origem.texto)}</section>` : ''}
    ${r.pastores.length ? `<h2>${esc(r.hPastores)}</h2>${r.pastores.map(bloco).join('')}` : ''}
    ${r.momentos.length ? `<h2>${esc(r.hMomentos)}</h2>${r.momentos.map(bloco).join('')}` : ''}
    ${r.extra ? `${r.extraTitulo ? `<h2>${esc(r.extraTitulo)}</h2>` : ''}<section class="rh-p">${ed('extra', 'o trecho extra')}${p(r.extra)}</section>` : ''}
    <div class="rh-f">${ed('encerramento', 'o encerramento')}${p(r.encerramento)}${r.versiculo ? `<blockquote>${esc(r.versiculo)}</blockquote>` : ''}</div>`;
}
const CSS_RELATORIO = `h1 { margin: 6px 0 20px; font-size: 32px; line-height: 1.15; text-wrap: balance; } h2 { margin: 38px 0 14px; padding-bottom: 7px; border-bottom: 1.5px solid; font-size: 22px; break-after: avoid; }
  h3 { margin: 0; font-size: 18px; break-after: avoid; } p { margin: 0 0 12px; orphans: 3; widows: 3; }
  .rh-a { font-size: 1.12em; } .rh-p { display: flow-root; margin-bottom: 26px; } .rh-p img { float: right; width: 40%; margin: 4px 0 14px 22px; border-radius: 4px; break-inside: avoid; }
  .rh-d { margin: 2px 0 10px; font-style: italic; } .rh-f { margin-top: 38px; padding-top: 20px; border-top: 1.5px solid #1f4866; break-inside: avoid; } blockquote { margin: 22px 0 0; font-size: 1.25em; font-style: italic; text-align: center; }`;
const htmlRelatorio = () => {
  const r = relatorioHistoria();
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(r.titulo)}</title><style>@page { size: A4; margin: 18mm 20mm; }
  ${CSS_CAB}
  body { max-width: 760px; margin: 0 auto; font: 15.5px/1.6 Georgia, "Times New Roman", serif; color: #222; } h1, h2, h3, .rh-d, blockquote { color: #1f4866; }
  ${CSS_RELATORIO}</style></head><body>${htmlCab('HISTÓRIA DA IGREJA')}${corpoRelatorio(r)}</body></html>`;
};
function vBiografia() {
  const adm = papel() === 'admin', r = relatorioHistoria(), falta = [!r.origem && 'como tudo começou', !r.pastores.length && 'os pastores e pastoras'].filter(Boolean);
  return `
  ${cab('Relatório da história', `<a class="btn" href="#historia">Voltar</a>${adm ? `<button class="btn" data-act="editarRelatorio">${ic('edit')}Editar relatório</button>` : ''}<button class="btn primary" data-act="imprimirRelatorio">Imprimir ou salvar em PDF</button>`)}
  ${adm && falta.length ? `<p class="muted">Ainda falta registrar ${falta.join(' e ')}. Assim que você registrar na tela <a href="#historia">História</a>, aparece aqui.</p>` : ''}
  <article class="folha rh">${cabTela('HISTÓRIA DA IGREJA')}${corpoRelatorio(r, adm)}</article>`;
}
function abrirRelatorio(alvo = '') {
  if (papel() !== 'admin') return;
  const r = relatorioHistoria(), partes = [r.origem, ...r.pastores, ...r.momentos].filter(Boolean);
  const area = (rotulo, k, v, linhas) => campo(rotulo, `<textarea name="t_${k}" rows="${linhas || Math.min(14, 3 + Math.ceil(v.length / 85))}">${esc(v)}</textarea>`, 'full');
  abrirModal({
    titulo: 'Editar o relatório da história', largo: true,
    corpo: `<p class="muted">Mude o que quiser. Deixe uma linha em branco entre um parágrafo e outro. Para voltar uma parte ao texto automático, apague tudo o que está nela. Nomes, datas e fotos você muda na tela História.</p><div class="form-grid">
      ${campo('Título', inp('t_titulo', r.titulo), 'full')}
      ${area('Abertura', 'abertura', r.abertura)}
      ${r.origem ? campo('Título da parte do começo', inp('t_h_origem', r.origem.titulo), 'full') : ''}
      ${r.pastores.length ? campo('Título da parte dos pastores', inp('t_h_pastores', r.hPastores), 'full') : ''}
      ${r.momentos.length ? campo('Título da parte dos acontecimentos', inp('t_h_momentos', r.hMomentos), 'full') : ''}
      ${partes.map(x => area(esc(x.titulo) + (x.sub ? `, ${esc(x.sub[0].toLowerCase() + x.sub.slice(1))}` : ''), x.id, x.texto)).join('')}
      ${campo('Título de um trecho extra, se quiser', inp('t_extraTitulo', r.extraTitulo, 'text', 'placeholder="Agradecimentos"'), 'full')}
      ${area('Texto do trecho extra', 'extra', r.extra)}
      ${area('Encerramento', 'encerramento', r.encerramento)}
      ${campo('Versículo final', inp('t_versiculo', r.versiculo), 'full')}</div>`,
    rodape: `${r.mudado ? '<button type="button" class="btn" data-mact="auto">Voltar tudo ao automático</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">Salvar relatório</button>`,
    aoAbrir: f => { const c = alvo && f.elements['t_' + alvo]; if (c) { c.scrollIntoView({ block: 'center' }); c.focus({ preventScroll: true }); } },
    acoes: { auto: () => { if (!confirm('Descartar o que foi reescrito e voltar ao texto automático?')) return; db.historia = db.historia.filter(h => h.tipo !== 'relatorio'); registrar('Atualizou a história da igreja', 'Relatório'); salvar(); fecharModal(); render(); toast('Texto automático de volta.', 'ok'); } },
    aoSalvar: f => {
      const limpo = s => String(s).replace(/\r\n/g, '\n').trim(), antigos = (db.historia.find(h => h.tipo === 'relatorio') || {}).textos || {}, textos = {};
      Object.keys(r.auto).forEach(k => { if (f['t_' + k] === undefined) { if (antigos[k]) textos[k] = antigos[k]; return; } const v = limpo(f['t_' + k]); if (v && v !== limpo(r.auto[k])) textos[k] = v; });
      const tinha = Object.keys(antigos).length;
      db.historia = db.historia.filter(h => h.tipo !== 'relatorio');
      if (Object.keys(textos).length) db.historia.push({ id: 'relatorio', tipo: 'relatorio', titulo: 'Relatório', data: iso(hoje()), texto: '', textos });
      if (tinha || Object.keys(textos).length) { registrar('Atualizou a história da igreja', 'Relatório'); salvar(); }
      toast('Relatório salvo.', 'ok'); render();
    },
  });
}

function vHistoria() {
  const adm = papel() === 'admin', g = IG(), o = db.historia.find(h => h.tipo === 'origem'), ps = pastores();
  const fatos = momentos();
  const editar = (h, acao) => (adm ? `<button class="lnk no-print" data-act="${acao}" data-id="${h.id}">Editar</button>` : '');
  const nomes = p => [p.nome && `Pastor ${esc(p.nome)}`, p.pastora && `Pastora ${esc(p.pastora)}`].filter(Boolean).join(' e ');
  return `
  ${cab('Igreja', o || ps.length || fatos.length ? '<a class="btn primary" href="#biografia">Relatório da história</a>' : '', 'igreja')}
  <article class="bio">
    <section><h2>Como tudo começou</h2>
      ${o ? `${fotoOk(o.foto) ? `<img src="${esc(o.foto)}" alt="">` : ''}<p class="texto">${esc(o.texto)}</p>${editar(o, 'editarOrigem')}`
      : `<p class="muted">${adm ? `Conte quem começou o trabalho em ${esc(g.cidade)}, onde eram os primeiros cultos e como o templo foi construído.` : 'Esta parte ainda não foi escrita.'}</p>${adm ? '<button class="btn primary" data-act="editarOrigem">Escrever a história</button>' : ''}`}
    </section>
    <section><h2>Pastores e pastoras</h2>
      ${ps.length ? `<ol class="pastores">${ps.map((p, i) => `<li>${fotoOk(p.foto) ? `<img src="${esc(p.foto)}" alt="">` : avatar(p.nome || p.pastora, 'xl')}<div><h3>${nomes(p)}</h3><p class="muted">${i === 0 ? 'Primeiro pastorado. ' : ''}${esc(periodo(p))}</p>${p.texto ? `<p class="texto">${esc(p.texto)}</p>` : ''}${editar(p, 'editarPastor')}</div></li>`).join('')}</ol>` : `<p class="muted">${adm ? 'Comece pelo primeiro pastor e pela primeira pastora, e siga com os que vieram depois.' : 'Ainda não há pastores registrados.'}</p>`}
      ${adm ? `<button class="btn ${o && !ps.length ? 'primary' : ''} no-print" data-act="editarPastor">${ps.length ? 'Registrar outro pastor' : 'Registrar o primeiro pastor'}</button>` : ''}
    </section>
    ${fatos.length || (adm && o) ? `<section><h2>Momentos marcantes</h2>
      ${fatos.length ? `<ol class="historia">${fatos.map(h => `<li><time datetime="${h.data}"><b>${h.data.slice(0, 4)}</b>${fmtDM(h.data)}</time><div><h3>${esc(h.titulo)}</h3>${fotoOk(h.foto) ? `<img src="${esc(h.foto)}" alt="">` : ''}<p class="texto">${esc(h.texto)}</p>${editar(h, 'editarHistoria')}</div></li>`).join('')}</ol>` : '<p class="muted">Batismos, reformas, congressos e outras datas que merecem ser lembradas.</p>'}
      ${adm ? '<button class="btn no-print" data-act="novaHistoria">Registrar momento</button>' : ''}</section>` : ''}
  </article>`;
}
function campoFoto(foto) {
  return `<div class="full"><span class="fl">Foto</span><div class="toolbar"><label class="btn sm">Escolher foto<input type="file" accept="image/*" id="hFoto" hidden></label><button type="button" class="btn sm" id="hTira">Remover foto</button></div><div id="hPrev">${fotoOk(foto) ? `<img class="h-prev" src="${esc(foto)}" alt="">` : ''}</div><input type="hidden" name="foto" value="${esc(foto || '')}"></div>`;
}
function ligarFoto(f, max) {
  $('#hFoto').addEventListener('change', async ev => {
    const a = ev.target.files[0]; if (!a) return;
    try { f.foto.value = await reduzirImagem(a, max); $('#hPrev').innerHTML = `<img class="h-prev" src="${f.foto.value}" alt="">`; } catch (e) { toast('Esta imagem não abriu. Use uma foto JPG ou PNG.', 'err'); }
  });
  $('#hTira').addEventListener('click', () => { f.foto.value = ''; $('#hPrev').innerHTML = ''; });
}
function guardarHistoria(reg, novo, msg) {
  if (novo) db.historia.push(reg); else db.historia[db.historia.findIndex(x => x.id === reg.id)] = reg;
  registrar('Atualizou a história da igreja', reg.nome || reg.titulo || 'Como tudo começou'); salvar(); toast(msg, 'ok'); render();
}
const rodapeExcluir = id => `${id ? '<button type="button" class="btn danger" data-mact="excluir">Excluir</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">Salvar</button>`;
function excluirDe(lista, id, nome) {
  if (!confirm(`Excluir ${nome}? Os arquivos na pasta do computador continuam lá.`)) return;
  db[lista] = db[lista].filter(x => x.id !== id); registrar('Excluiu', nome); salvar(); fecharModal(); render(); toast('Excluído.', 'ok');
}
function abrirOrigem() {
  if (papel() !== 'admin') return;
  const o = db.historia.find(h => h.tipo === 'origem') || {};
  abrirModal({
    titulo: 'Como tudo começou', largo: true,
    corpo: `<div class="form-grid">${campo('A história', txt('texto', o.texto || '', 'rows="14" required placeholder="A igreja começou em 2012, com cultos na casa de…"'), 'full')}${campoFoto(o.foto)}</div>`,
    aoAbrir: f => ligarFoto(f),
    // id fixo: existe uma única história de origem
    aoSalvar: f => { const novo = !o.id; guardarHistoria({ id: o.id || 'origem', tipo: 'origem', texto: f.texto.trim(), foto: f.foto || '' }, novo, 'História salva.'); },
  });
}
function abrirPastor(id) {
  if (papel() !== 'admin') return;
  const p = id ? db.historia.find(x => x.id === id) : {};
  if (!p) return;
  abrirModal({
    titulo: id ? 'Editar pastorado' : 'Registrar pastorado', largo: true,
    corpo: `<div class="form-grid">
      ${campo('Pastor', inp('nome', p.nome || '', 'text', 'list="lstMembros"'))}
      ${campo('Pastora', inp('pastora', p.pastora || '', 'text', 'list="lstMembros"'))}
      ${campoData('Começou em', 'inicio', p.inicio, 'Se não souber o dia, preencha só o ano.')}
      ${campoData('Terminou em', 'fim', p.fim, 'Deixe vazio se ainda está na igreja.')}
      ${campo('Biografia', txt('texto', p.texto || '', 'rows="8" placeholder="De onde veio, o que fez pela igreja, para onde foi"'), 'full')}
      ${campoFoto(p.foto)}</div>
      <datalist id="lstMembros">${db.membros.map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>`,
    rodape: rodapeExcluir(id),
    acoes: { excluir: () => excluirDe('historia', id, p.nome || p.pastora) },
    aoAbrir: f => ligarFoto(f, 700),
    aoSalvar: f => {
      const inicio = lerData(f, 'inicio', 'começou'); if (inicio === null) return false;
      const fim = lerData(f, 'fim', 'terminou'); if (fim === null) return false;
      const reg = { id: id || uid(), tipo: 'pastor', nome: f.nome.trim(), pastora: f.pastora.trim(), inicio, fim, texto: f.texto.trim(), foto: f.foto || '' };
      if (!reg.nome && !reg.pastora) { toast('Escreva o nome do pastor ou da pastora.', 'warn'); return false; }
      const n = Math.min(inicio.length, fim.length);
      if (n && fim.slice(0, n) < inicio.slice(0, n)) { toast('A data em que terminou vem antes da data em que começou.', 'warn'); return false; }
      guardarHistoria(reg, !id, 'Pastorado salvo.');
    },
  });
}
function abrirHistoria(id) {
  if (papel() !== 'admin') return;
  const h = id ? db.historia.find(x => x.id === id) : { data: iso(hoje()) };
  if (!h) return;
  abrirModal({
    titulo: id ? 'Editar momento' : 'Registrar momento',
    corpo: `<div class="form-grid">${campo('O que aconteceu', inp('titulo', h.titulo || '', 'text', 'required placeholder="Primeiro batismo nas águas"'), 'full')}${campo('Data', inp('data', h.data, 'date', 'required'))}${campo('Conte como foi', txt('texto', h.texto || '', 'rows="6"'), 'full')}${campoFoto(h.foto)}</div>`,
    rodape: rodapeExcluir(id),
    acoes: { excluir: () => excluirDe('historia', id, h.titulo) },
    aoAbrir: f => ligarFoto(f),
    aoSalvar: f => { if (!f.titulo.trim()) { toast('Escreva o que aconteceu.', 'warn'); return false; } guardarHistoria({ id: id || uid(), tipo: 'fato', data: f.data, titulo: f.titulo.trim(), texto: f.texto.trim(), foto: f.foto || '' }, !id, 'Momento salvo.'); },
  });
}

/* =====================================================================
   PATRIMÔNIO: utensílios e objetos da igreja
   ===================================================================== */
const CAT_PATRIMONIO = ['Som e instrumentos', 'Móveis', 'Santa Ceia', 'Cozinha', 'Eletrônicos e ventiladores', 'Limpeza', 'Bíblias e livros', 'Ferramentas', 'Decoração', 'Veículos', 'Outros'];
const ESTADOS_ITEM = ['Novo', 'Bom', 'Usado', 'Precisa de conserto', 'Fora de uso'];
const numItem = n => String(n || 0).padStart(3, '0');
const filtrarPatrimonio = () => {
  const q = norm(ui.f.pbusca);
  return db.patrimonio.filter(p => (!ui.f.pcat || p.categoria === ui.f.pcat) && (!ui.f.pest || p.estado === ui.f.pest) && (!q || norm(`${p.nome} ${p.local} ${numItem(p.numero)} ${p.obs}`).includes(q))).sort((a, b) => a.nome.localeCompare(b.nome));
};
function vPatrimonio() {
  const adm = papel() === 'admin';
  return `
  ${cab('Igreja', `${db.patrimonio.length ? '<button class="btn" data-act="imprimirPatrimonio">Imprimir lista</button>' : ''}${adm ? '<button class="btn primary" data-act="editarItem">Registrar objeto</button>' : ''}`, 'igreja')}
  ${db.patrimonio.length ? `<div class="toolbar no-print"><input type="search" class="cresce" placeholder="Buscar por nome, número ou lugar" value="${esc(ui.f.pbusca)}" data-filter="pbusca" aria-label="Buscar objeto">${sel('fpc', [['', 'Todas as categorias'], ...CAT_PATRIMONIO], ui.f.pcat, 'data-filter="pcat" aria-label="Categoria"')}${sel('fpe', [['', 'Qualquer estado'], ...ESTADOS_ITEM], ui.f.pest, 'data-filter="pest" aria-label="Estado"')}</div>` : ''}
  <div id="part">${tabPatrimonio()}</div>`;
}
function tabPatrimonio() {
  const l = filtrarPatrimonio(), adm = papel() === 'admin';
  if (!l.length) return vazioHtml('gift', db.patrimonio.length ? 'Nenhum objeto com esse filtro.' : adm ? 'Registre tudo que é da igreja: cadeiras, caixas de som, instrumentos, panelas, bandejas da Ceia. Cada objeto recebe um número para você etiquetar.' : 'Nenhum objeto registrado ainda.');
  const valor = l.reduce((s, p) => s + (Number(p.valor) || 0) * (Number(p.quantidade) || 1), 0), n = l.reduce((s, p) => s + (Number(p.quantidade) || 1), 0);
  return `<div class="table-wrap"><table>
    <thead><tr><th>Objeto</th><th class="num">Quant.</th><th class="opc">Categoria</th><th class="opc">Onde fica</th><th>Estado</th></tr></thead>
    <tbody>${l.map(p => `<tr class="clic" data-act="editarItem" data-id="${p.id}"><td><span class="who-cell">${fotoOk(p.foto) ? `<img class="mini-foto" src="${esc(p.foto)}" alt="">` : '<span class="mini-foto"></span>'}<span><b>${esc(p.nome)}</b><small>Nº ${numItem(p.numero)}</small></span></span></td><td class="num">${esc(p.quantidade || 1)}</td><td class="opc">${esc(p.categoria)}</td><td class="opc">${esc(p.local || '')}</td><td class="${p.estado === 'Precisa de conserto' ? 'falta' : ''}">${esc(p.estado)}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted conta">${n === 1 ? '1 objeto' : `${n} objetos`}${valor ? `, valor estimado de ${brl(valor)}` : ''}</p>`;
}
function abrirItem(id) {
  const p = id ? db.patrimonio.find(x => x.id === id) : { quantidade: 1, estado: 'Bom', categoria: CAT_PATRIMONIO[0], origem: 'Comprado' }, ro = papel() !== 'admin';
  if (!p || (ro && !id)) return;
  abrirModal({
    titulo: id ? `${esc(p.nome)}, nº ${numItem(p.numero)}` : 'Registrar objeto',
    corpo: `<fieldset class="fs" ${ro ? 'disabled' : ''}><div class="form-grid">
      ${campo('O que é', inp('nome', p.nome || '', 'text', 'required placeholder="Caixa de som JBL"'), 'full')}
      ${campo('Categoria', sel('categoria', CAT_PATRIMONIO, p.categoria))}
      ${campo('Quantidade', inp('quantidade', p.quantidade || 1, 'number', 'required min="1" step="1"'))}
      ${campo('Onde fica', inp('local', p.local || '', 'text', 'placeholder="Púlpito, cozinha, depósito"'))}
      ${campo('Estado', sel('estado', ESTADOS_ITEM, p.estado))}
      ${campo('Como chegou', sel('origem', ['Comprado', 'Doado', 'Emprestado', 'Não sei'], p.origem))}
      ${campo('Quando chegou', inp('data', p.data || '', 'date'))}
      ${campo('Valor de cada um (R$)', inp('valor', p.valor || '', 'number', 'min="0" step="0.01"') + '<span class="hint">Pode ser um valor aproximado.</span>')}
      ${campo('Quem doou ou vendeu', inp('quem', p.quem || ''))}
      ${campo('Observações', txt('obs', p.obs || '', 'placeholder="Número de série, defeito, quem está com a chave"'), 'full')}
      ${ro ? (fotoOk(p.foto) ? `<img class="h-prev full" src="${esc(p.foto)}" alt="">` : '') : campoFoto(p.foto)}</div></fieldset>`,
    rodape: ro ? '<button type="button" class="btn" data-close>Fechar</button>' : rodapeExcluir(id),
    acoes: { excluir: () => excluirDe('patrimonio', id, p.nome) },
    aoAbrir: f => { if (!ro) ligarFoto(f, 700); },
    aoSalvar: f => {
      const reg = { id: id || uid(), numero: p.numero || Math.max(0, ...db.patrimonio.map(x => Number(x.numero) || 0)) + 1, nome: f.nome.trim(), categoria: f.categoria, quantidade: Math.max(1, Math.round(Number(f.quantidade)) || 1), local: f.local.trim(), estado: f.estado, origem: f.origem, data: f.data, valor: Number(f.valor) || 0, quem: f.quem.trim(), obs: f.obs.trim(), foto: f.foto || '' };
      if (!reg.nome) { toast('Escreva o que é o objeto.', 'warn'); return false; }
      if (id) db.patrimonio[db.patrimonio.findIndex(x => x.id === id)] = reg; else db.patrimonio.push(reg);
      registrar(id ? 'Editou objeto' : 'Registrou objeto', `${reg.nome} (nº ${numItem(reg.numero)})`); salvar();
      toast(id ? 'Objeto salvo.' : `Objeto registrado com o nº ${numItem(reg.numero)}.`, 'ok'); render();
    },
  });
}
function imprimirPatrimonio() {
  const l = filtrarPatrimonio();
  imprimirHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Patrimônio</title><style>body{font:14px "Segoe UI",Arial,sans-serif;margin:28px}${CSS_CAB}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{text-align:left;padding:7px 6px;border-bottom:1px solid #ccc}</style></head><body>${htmlCab('PATRIMÔNIO DA IGREJA')}<p>Lista de ${new Date().toLocaleDateString('pt-BR')}.</p><table><tr><th>Nº</th><th>Objeto</th><th>Quant.</th><th>Categoria</th><th>Onde fica</th><th>Estado</th></tr>${l.map(p => `<tr><td>${numItem(p.numero)}</td><td>${esc(p.nome)}</td><td>${esc(p.quantidade)}</td><td>${esc(p.categoria)}</td><td>${esc(p.local)}</td><td>${esc(p.estado)}</td></tr>`).join('')}</table></body></html>`);
}

/* ---------- Talão da tesouraria ----------
   Um recibo reúne várias contribuições da mesma pessoa. Cada linha continua sendo
   um lançamento próprio (os relatórios somam por tipo), ligada pelo campo "recibo". */
const LINHAS_RECIBO = [['Dízimo', 'Dízimos'], ['Oferta Especial', 'Ofertas especiais'], ['Oferta Evangelização', 'Ofertas p/ Sec. de Evangelização'], ['Doação', 'Doação'], ['Voto', 'Voto']];
const OUTRAS_LINHAS = [['Oferta', 'Oferta do culto'], ['Oferta Missionária', 'Oferta missionária'], ['Campanha', 'Campanha'], ['Outros', 'Outros']];
const rotuloTipo = t => ([...LINHAS_RECIBO, ...OUTRAS_LINHAS].find(l => l[0] === t) || [t, t])[1];
const cabRecibo = () => { const g = IG(); return { nome: g.nome.replace(/^Igreja\s+/i, ''), extensao: g.extensao, desde: g.desde }; };
const numRecibo = n => (n ? String(n).padStart(4, '0') : '');
const proximoRecibo = () => Math.max(0, ...db.entradas.map(x => Number(x.numero) || 0)) + 1;
const doRecibo = e => (e.recibo ? db.entradas.filter(x => x.recibo === e.recibo) : [e]);
const dinheiroBR = v => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Aceita 150 | 150,5 | 1.500,00 | 1500.50 | R$ 20
function lerValor(s) {
  let t = String(s || '').replace(/R\$|\s/g, ''); if (!t) return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t) * 100) / 100 : NaN;
}
const CSS_CAB = `* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .cb { display: flex; align-items: center; gap: 11px; color: #1f4866; }
  .cb img { width: 78px; height: 78px; }
  .cb .n { flex: 1; padding-left: 11px; border-left: 1.5px solid #1f4866; font-family: Georgia, "Times New Roman", serif; line-height: 1.2; }
  .cb .n b { display: block; font-size: 21px; font-weight: 700; text-transform: uppercase; } .cb .n span { font-size: 14px; text-transform: uppercase; }
  .fx { display: flex; justify-content: center; position: relative; margin: 18px 0 22px; padding: 8px 14px; background: #cfe2ec; color: #1f4866; font-size: 18px; font-weight: 700; }
  .fx small { position: absolute; right: 14px; font-size: 16px; }`;
const htmlCab = (titulo, num = '') => {
  const c = cabRecibo(), img = new URL('img/emblema-azul.png', location.href).href;
  return `<header class="cb"><img src="${img}" alt=""><div class="n"><b>${esc(c.nome)}</b><b>${esc(c.extensao)}</b><span>Desde ${esc(c.desde)}</span></div></header><div class="fx"><span>${titulo}</span>${num ? `<small>${num}</small>` : ''}</div>`;
};
function imprimirRecibo(id) {
  const e = db.entradas.find(x => x.id === id); if (!e) return;
  const g = doRecibo(e), [a, m, d] = e.data.split('-');
  const linhas = [...LINHAS_RECIBO, ...OUTRAS_LINHAS.filter(([t]) => g.some(x => x.tipo === t))];
  imprimirHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Recibo ${numRecibo(e.numero)}</title><style>
  @page { size: A5 portrait; margin: 12mm; }
  ${CSS_CAB}
  body { margin: 0; font: 15px/1.35 "Segoe UI", Arial, sans-serif; color: #1f4866; }
  .l { display: flex; align-items: baseline; gap: 7px; margin-bottom: 15px; }
  .l i { flex: 1; min-width: 20px; min-height: 21px; padding: 0 5px; border-bottom: 1px solid #1f4866; font-style: normal; color: #111; }
  .l i.v { flex: 0 0 108px; text-align: right; }
  .t { justify-content: flex-end; font-weight: 700; } .t i { font-weight: 700; }
  p { margin: 0 0 15px; } .d { text-align: right; margin-top: 24px; color: #111; }
  .a { width: 64%; margin: 46px auto 0; padding-top: 4px; border-top: 1px solid #1f4866; text-align: center; } .a small { display: block; color: #111; }
  </style></head><body>
  ${htmlCab('TESOURARIA GERAL', e.numero ? 'Nº ' + numRecibo(e.numero) : '')}
  <div class="l">Recebi de <i>${esc(e.nome || 'Anônimo')}</i></div>
  <p>Referente a sua contribuição de:</p>
  ${linhas.map(([t, r]) => { const x = g.find(y => y.tipo === t); return `<div class="l">${r} <i>${esc((x && x.obs) || '')}</i> R$ <i class="v">${x ? dinheiroBR(x.valor) : ''}</i></div>`; }).join('')}
  <div class="l t">Total R$ <i class="v">${dinheiroBR(soma(g))}</i></div>
  <div class="d">${d} / ${m} / ${a}</div>
  <div class="a">${e.arrecadador ? `<small>${esc(e.arrecadador)}</small>` : ''}Assinatura do arrecadador</div>
  </body></html>`);
}
function admFin() {
  return `<form class="estreito" data-form="fin"><h2>Caixa e meta</h2>
      ${campo('Saldo inicial do caixa (R$)', inp('saldoInicial', db.config.saldoInicial || 0, 'number', 'step="0.01"') + '<span class="hint">Quanto havia em caixa antes do primeiro lançamento.</span>')}
      ${campo('Meta de entradas por mês (R$)', inp('meta', db.config.meta || 0, 'number', 'step="0.01" min="0"') + '<span class="hint">Aparece no resumo do financeiro. Use 0 para não ter meta.</span>')}
      <button type="submit" class="btn primary">Salvar caixa e meta</button></form>`;
}
function excluirRecibo(id) {
  const e = db.entradas.find(x => x.id === id); if (!e || !edita('financeiro')) return;
  const g = doRecibo(e), q = `${e.numero ? `o recibo nº ${numRecibo(e.numero)}` : 'o lançamento'} de ${e.nome}, ${brl(soma(g))}`;
  if (!confirm(`Excluir ${q}?`)) return;
  const ids = new Set(g.map(x => x.id)); db.entradas = db.entradas.filter(x => !ids.has(x.id));
  registrar('Excluiu recibo', `${numRecibo(e.numero)}, ${e.nome}, ${brl(soma(g))}`); salvar(); render(); toast('Recibo excluído.', 'ok');
}

/* ---------- Ajustes de um culto programado (só naquele dia) ----------
   O culto continua identificado pela programação original (key), então o
   registro e os recibos não se perdem quando o tipo ou o horário muda. */
const CAMPOS_AJUSTE = ['cancelado', 'motivo', 'tipoNovo', 'nomeNovo', 'inicio', 'fim'];
const ajustesDe = r => Object.fromEntries(CAMPOS_AJUSTE.filter(k => r && r[k]).map(k => [k, r[k]]));
const temRegistro = r => !!r && ['dirigente', 'pregador', 'tema', 'presentes', 'visitantes', 'obs'].some(k => r[k] !== undefined && r[k] !== '');
function ajustar(c) {
  const r = db.cultos[c.key]; if (!r) return c;
  const t = TIPOS_CULTO[r.tipoNovo], n = { ...c, programado: c.nome };
  if (t) Object.assign(n, t, { tipo: r.tipoNovo });
  if (r.nomeNovo) Object.assign(n, { nome: r.nomeNovo, curto: r.nomeNovo, cor: '#526171', cor2: '#526171' });
  if (r.inicio) n.inicio = r.inicio;
  if (r.fim) n.fim = r.fim;
  n.cancelado = !!r.cancelado; n.motivo = r.motivo || '';
  return n;
}
const cultosValidos = d => cultosDoDia(d).filter(c => !c.cancelado);
function cabTela(titulo, num = '') {
  const c = cabRecibo();
  return `<header class="tl-cab"><img src="img/emblema-azul.png" alt=""><div class="tl-nome"><b>${esc(c.nome)}</b><b>${esc(c.extensao)}</b><span>Desde ${esc(c.desde)}</span></div></header><div class="tl-faixa"><span>${titulo}</span>${num ? `<small>${num}</small>` : ''}</div>`;
}
function abrirAjuste(key) {
  const c = cultoPorKey(key); if (!c || !edita('cultos')) return;
  const r = db.cultos[key] || {}, d = parse(c.data), atual = r.nomeNovo ? 'outro' : c.tipo;
  const original = c.programado || c.nome, mudou = Object.keys(ajustesDe(r)).length > 0;
  abrirModal({
    titulo: 'Mudar a programação',
    corpo: `<p class="muted">${DIAS[d.getDay()]}, ${fmtData(c.data)}. Programado: ${esc(original)}. A mudança vale só para este dia.</p>
      <div class="escolha">
        <label><input type="radio" name="tem" value="sim" ${c.cancelado ? '' : 'checked'}><span>Vai ter culto</span></label>
        <label><input type="radio" name="tem" value="nao" ${c.cancelado ? 'checked' : ''}><span>Não vai ter culto</span></label>
      </div>
      <div id="ajSim" class="form-grid">
        ${campo('Qual culto', sel('tipo', [...Object.entries(TIPOS_CULTO).map(([k, t]) => [k, t.nome]), ['outro', 'Outro, vou escrever o nome']], atual), 'full')}
        ${campo('Nome do culto', inp('nomeNovo', r.nomeNovo || '', 'text', 'placeholder="Culto de Jovens"'), 'full')}
        ${campo('Começa', inp('inicio', c.inicio, 'time', 'required'))}
        ${campo('Termina', inp('fim', c.fim, 'time', 'required'))}
      </div>
      <div id="ajNao">${campo('Motivo, se quiser contar', inp('motivo', r.motivo || '', 'text', 'placeholder="Viagem, chuva, reforma no templo"'))}</div>`,
    rodape: `${mudou ? '<button type="button" class="btn" data-mact="voltar">Voltar ao programado</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-close>Cancelar</button><button type="submit" class="btn primary">Salvar mudança</button>`,
    acoes: { voltar: () => { gravarAjuste(key, {}); toast(`Voltou para ${original}.`, 'ok'); fecharModal(); } },
    aoAbrir: f => {
      const ver = () => { const sim = f.tem.value === 'sim'; $('#ajSim').hidden = !sim; $('#ajNao').hidden = sim; f.nomeNovo.closest('.field').hidden = f.tipo.value !== 'outro'; };
      $$('[name=tem], [name=tipo]', f).forEach(i => i.addEventListener('change', ver)); ver();
      // Mudou o início: o término acompanha, com a mesma duração
      const min = h => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)), dura = min(c.fim) - min(c.inicio);
      f.inicio.addEventListener('change', () => { if (!f.inicio.value) return; const t = Math.min(min(f.inicio.value) + dura, 1439); f.fim.value = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; });
    },
    aoSalvar: f => {
      if (f.tem === 'nao') { gravarAjuste(key, { cancelado: true, motivo: f.motivo.trim(), ...(r.tipoNovo ? { tipoNovo: r.tipoNovo } : {}), ...(r.nomeNovo ? { nomeNovo: r.nomeNovo } : {}) }); toast('Culto cancelado neste dia.', 'ok'); return; }
      if (f.tipo === 'outro' && !f.nomeNovo.trim()) { toast('Escreva o nome do culto.', 'warn'); mForm.elements.nomeNovo.focus(); return false; }
      if (f.fim <= f.inicio) { toast('O culto precisa terminar depois de começar.', 'warn'); return false; }
      const [, tipoBase, h] = key.split('_'), fimBase = programadosDoDia(d).find(x => x.key === key).fim, a = {};
      if (f.tipo === 'outro') a.nomeNovo = f.nomeNovo.trim(); else if (f.tipo !== tipoBase) a.tipoNovo = f.tipo;
      if (f.inicio.replace(':', '') !== h) a.inicio = f.inicio;
      if (f.fim !== fimBase) a.fim = f.fim;
      gravarAjuste(key, a); toast('Programação mudada neste dia.', 'ok');
    },
  });
}
function gravarAjuste(key, a) {
  const r = { ...(db.cultos[key] || {}) }; CAMPOS_AJUSTE.forEach(k => delete r[k]); Object.assign(r, a);
  if (temRegistro(r) || Object.keys(a).length) db.cultos[key] = r; else delete db.cultos[key];
  const c = cultoPorKey(key);
  registrar(a.cancelado ? 'Cancelou culto' : 'Mudou a programação', `${c.nome} ${fmtDM(c.data)}`); salvar(); render();
}

/* ---------- Caixas de seleção próprias ----------
   O <select> e a lista de nomes continuam sendo campos normais do formulário;
   só a caixa que abre é desenhada aqui. */
let caixa = null;
function prepararListas(raiz) { $$('input[list]', raiz).forEach(c => { c.dataset.lista = c.getAttribute('list'); c.removeAttribute('list'); c.autocomplete = 'off'; }); }
function fecharCaixa() { if (!caixa) return; caixa.el.remove(); caixa.campo.setAttribute('aria-expanded', 'false'); caixa.campo.removeAttribute('aria-activedescendant'); caixa = null; }
function abrirCaixa(alvo) {
  if (alvo.disabled) return;
  fecharCaixa();
  const lista = alvo.tagName !== 'SELECT';
  const el = document.createElement('div'); el.className = 'caixa'; el.id = 'caixaOpcoes'; el.setAttribute('role', 'listbox');
  (alvo.closest('dialog') || document.body).append(el);
  caixa = { el, campo: alvo, lista, ops: [], i: -1, tecla: '', t: 0 };
  if (lista) alvo.setAttribute('role', 'combobox');
  alvo.setAttribute('aria-expanded', 'true'); alvo.setAttribute('aria-controls', 'caixaOpcoes');
  encherCaixa(true);
}
function encherCaixa(primeira) {
  const { el, campo: c, lista } = caixa;
  if (lista) {
    const q = norm(c.value), todas = [...(document.getElementById(c.dataset.lista) || { options: [] }).options].map(o => ({ v: o.value, t: o.value }));
    // Ao abrir com um nome já escolhido, mostra todos; ao digitar, filtra
    const inteira = primeira && todas.some(o => o.v === c.value);
    // Primeiro quem começa com o texto, depois quem tem um sobrenome assim, depois o resto
    const ordem = o => { const n = norm(o.t); return n.startsWith(q) ? 0 : n.includes(' ' + q) ? 1 : 2; };
    caixa.ops = (q && !inteira ? todas.filter(o => norm(o.t).includes(q)).sort((a, b) => ordem(a) - ordem(b)) : todas).slice(0, 60);
    // Nada fica marcado enquanto digita: Enter não pode trocar um visitante por um membro
    caixa.i = caixa.ops.findIndex(o => o.v === c.value);
  } else { caixa.ops = [...c.options].map(o => ({ v: o.value, t: o.textContent || 'Não informado', off: o.disabled })); caixa.i = c.selectedIndex; }
  if (!caixa.ops.length) { if (!c.value.trim()) return fecharCaixa(); el.innerHTML = '<p>Ninguém com esse nome. Pode continuar assim mesmo.</p>'; return posicionarCaixa(); }
  const porNome = lista ? new Map(db.membros.map(m => [m.nome, m])) : null;
  el.innerHTML = caixa.ops.map((o, i) => { const m = porNome && porNome.get(o.v.replace(/ \([^)]*\)$/, '')); return `<div role="option" id="op${i}" data-op="${i}" aria-selected="${i === caixa.i}">${m ? `${avatar(m.nome, '', m.foto)}<span>${esc(o.t)}<small>${esc(m.cargo || '')}</small></span>` : `<span>${esc(o.t)}</span>`}${!lista && i === c.selectedIndex ? ic('check') : ''}</div>`; }).join('');
  posicionarCaixa(); marcarCaixa(caixa.i);
}
function posicionarCaixa() {
  const { el, campo: c } = caixa, r = c.getBoundingClientRect(), abaixo = innerHeight - r.bottom - 14, acima = r.top - 14, sobe = abaixo < 220 && acima > abaixo;
  const larg = Math.min(Math.max(r.width, 200), innerWidth - 16);
  Object.assign(el.style, { width: larg + 'px', left: Math.max(8, Math.min(r.left, innerWidth - larg - 8)) + 'px', maxHeight: Math.min(320, sobe ? acima : abaixo) + 'px', top: sobe ? 'auto' : r.bottom + 6 + 'px', bottom: sobe ? innerHeight - r.top + 6 + 'px' : 'auto' });
}
function marcarCaixa(i) {
  caixa.i = i; const ops = $$('[data-op]', caixa.el); ops.forEach((o, k) => o.setAttribute('aria-selected', k === i));
  if (ops[i]) { ops[i].scrollIntoView({ block: 'nearest' }); caixa.campo.setAttribute('aria-activedescendant', 'op' + i); } else caixa.campo.removeAttribute('aria-activedescendant');
}
function escolherCaixa(i) {
  const o = caixa && caixa.ops[i], c = caixa && caixa.campo; if (!o || o.off) return;
  const mudou = c.value !== o.v; c.value = o.v; fecharCaixa(); c.focus();
  if (mudou) { c.dataset.pronto = '1'; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); delete c.dataset.pronto; }
}
document.addEventListener('mousedown', e => {
  const op = e.target.closest('[data-op]'); if (op && caixa) { e.preventDefault(); return; }
  if (caixa && e.target.closest('.caixa')) return;
  const s = e.target.closest('select');
  if (s && !s.disabled) { e.preventDefault(); s.focus(); if (caixa && caixa.campo === s) fecharCaixa(); else abrirCaixa(s); return; }
  if (caixa && e.target !== caixa.campo) fecharCaixa();
});
document.addEventListener('click', e => {
  const op = e.target.closest('[data-op]'); if (op && caixa) { e.stopPropagation(); escolherCaixa(Number(op.dataset.op)); return; }
  const c = e.target.closest('input[data-lista]'); if (c && !caixa) abrirCaixa(c);
}, true);
document.addEventListener('focusin', e => {
  const c = e.target;
  if (caixa && c !== caixa.campo && !caixa.el.contains(c)) fecharCaixa();
});
document.addEventListener('input', e => { const c = e.target; if (!c.dataset || !c.dataset.lista || c.dataset.pronto) return; if (!caixa || caixa.campo !== c) abrirCaixa(c); if (caixa) encherCaixa(false); });
document.addEventListener('keydown', e => {
  const c = e.target; if (!c.matches || !c.matches('select, input[data-lista]')) return;
  const aberta = caixa && caixa.campo === c, sele = c.tagName === 'SELECT';
  if (!aberta) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (sele && (e.key === 'Enter' || e.key === ' '))) { e.preventDefault(); abrirCaixa(c); } return; }
  const n = caixa.ops.length;
  if (e.key === 'ArrowDown') { e.preventDefault(); if (n) marcarCaixa((caixa.i + 1) % n); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); if (n) marcarCaixa((caixa.i - 1 + n) % n); }
  else if (e.key === 'Enter' || (sele && e.key === ' ')) { e.preventDefault(); if (caixa.i >= 0) escolherCaixa(caixa.i); else fecharCaixa(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharCaixa(); }
  else if (e.key === 'Tab') fecharCaixa();
  else if (sele && e.key.length === 1) { e.preventDefault(); caixa.tecla = (Date.now() - caixa.t < 700 ? caixa.tecla : '') + norm(e.key); caixa.t = Date.now(); const k = caixa.ops.findIndex(o => norm(o.t).startsWith(caixa.tecla)); if (k >= 0) marcarCaixa(k); }
}, true);
addEventListener('resize', fecharCaixa);
document.addEventListener('scroll', e => {
  if (!caixa || caixa.el.contains(e.target)) return;
  const r = caixa.campo.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) fecharCaixa(); else posicionarCaixa();
}, true);
document.addEventListener('close', fecharCaixa, true);

const ACT = {
  mesAnt: () => { ui.m--; if (ui.m < 0) { ui.m = 11; ui.y--; } render(); },
  mesProx: () => { ui.m++; if (ui.m > 11) { ui.m = 0; ui.y++; } render(); },
  mesAtual: () => { ui.y = hoje().getFullYear(); ui.m = hoje().getMonth(); render(); },
  agendaModo: d => { prefs.agenda = d.modo; salvarPrefs(); render(); },
  filtroDepto: d => { ui.f.depto = d.v; render(); },
  filtroEvt: d => { ui.f.evt = d.v; render(); },
  imprimir: () => window.print(),
  imprimirRelatorio: () => imprimirHtml(htmlRelatorio()),
  editarRelatorio: d => abrirRelatorio(d.k),
  procurarAtualizacao: () => verAtualizacao(true),
  transferirGeral: () => transferirGeral(),
  abrirCulto: d => abrirCulto(d.key),
  lancarOferta: d => abrirOferta(d.lote),
  novaEntrada: d => abrirEntrada(null, d.tipo ? { tipo: d.tipo } : {}),
  editarEntrada: d => abrirEntrada(d.id),
  excluirEntrada: d => excluirRecibo(d.id),
  recibo: d => recibo(d.id),
  novaDespesa: () => abrirDespesa(null),
  editarDespesa: d => abrirDespesa(d.id),
  excluirDespesa: d => { const x = db.despesas.find(z => z.id === d.id); if (x && edita('despesas') && confirm(`Excluir a despesa "${x.descricao}"?`)) { db.despesas = db.despesas.filter(z => z.id !== d.id); registrar('Excluiu despesa', `${x.descricao} ${brl(x.valor)}`); salvar(); render(); toast('Despesa excluída.', 'ok'); } },
  novoMembro: () => abrirMembro(null),
  novaCrianca: () => abrirCrianca(null),
  editarCrianca: d => abrirCrianca(d.id),
  imprimirAniversarios: () => imprimirAniversarios(),
  imprimirCriancas: () => imprimirCriancas(),
  editarMembro: d => abrirMembro(d.id),
  excluirMembro: d => {
    const mb = db.membros.find(x => x.id === d.id); if (!mb || !edita('membros')) return;
    if (confirm(`Excluir ${mb.nome}? \n\nOs lançamentos dele continuam no financeiro e a pasta no computador não é apagada.\n\nSe a pessoa saiu da igreja, prefira editar e desmarcar Membro ativo.`)) {
      db.membros = db.membros.filter(x => x.id !== d.id); db.entradas.forEach(e => { if (e.membroId === d.id) e.membroId = ''; });
      registrar('Excluiu membro', mb.nome); salvar(); location.hash = '#membros'; render(); toast('Membro excluído.', 'ok');
    }
  },
  novoEvento: () => abrirEvento(null),
  editarEvento: d => abrirEvento(d.id),
  adminTab: d => { ui.adminTab = d.tab; render(); },
  irAdminLog: () => { ui.adminTab = 'log'; location.hash = '#admin'; render(); },
  irAdminDados: () => { ui.adminTab = 'dados'; location.hash = '#admin'; render(); },
  irAdminIgreja: () => { ui.adminTab = 'igreja'; location.hash = '#admin'; render(); },
  irAdminFotos: () => { ui.adminTab = 'fotos'; location.hash = '#admin'; render(); },
  trocarFoto: d => abrirFoto(d.lugar),
  irAdminUsuarios: () => { ui.adminTab = 'usuarios'; location.hash = '#admin'; render(); },
  irPara: d => { location.hash = '#' + d.v; },
  cfgAba: d => { ui.cfgAba = d.v; render(); },
  novaHistoria: () => abrirHistoria(null),
  editarHistoria: d => abrirHistoria(d.id),
  editarOrigem: () => abrirOrigem(),
  editarPastor: d => abrirPastor(d.id),
  editarItem: d => abrirItem(d.id),
  imprimirPatrimonio: () => imprimirPatrimonio(),
  pastaEscolher: async () => { try { if (await Pasta.escolher()) { await Pasta.atualizar(dadosPasta(), true); toast('Pasta AD Oriximiná pronta.', 'ok'); render(); } } catch (e) { toast('O sistema não conseguiu usar esse lugar. Escolha outro, como Documentos.', 'err'); } },
  pastaReconectar: async () => { try { if (await Pasta.reconectar()) { await Pasta.atualizar(dadosPasta()); render(); } } catch (e) { toast('A pasta não foi encontrada. Escolha de novo onde guardar.', 'err'); await Pasta.escolher().catch(() => {}); render(); } },
  pastaAtualizar: async () => { await Pasta.atualizar(dadosPasta(), true); toast(Pasta.estado.falhas.length ? 'Alguns arquivos não foram atualizados.' : 'Pasta atualizada.', Pasta.estado.falhas.length ? 'warn' : 'ok'); render(); },
  abrirPasta: async d => { try { await Pasta.abrir(JSON.parse(d.p)); } catch (e) { toast('Isso ainda não existe na pasta. Clique em Atualizar agora.', 'warn'); } },
  novoUsuario: () => abrirUsuario(null),
  editarUsuario: d => abrirUsuario(d.id),
  resetSenha: async d => {
    const u = db.usuarios.find(x => x.id === d.id); if (!u || !u.email || papel() !== 'admin') return;
    if (!confirm(`Enviar para ${u.email} um e-mail com o link para criar uma nova senha?`)) return;
    try { await sendPasswordResetEmail(auth, u.email); registrar('Enviou redefinição de senha', u.email); salvar(); toast('E-mail de redefinição enviado.', 'ok'); }
    catch (e) { toast(msgAuth(e), 'err'); }
  },
  imprimirFicha: d => fichaMembro(d.id),
  restaurarIgreja: () => { if (confirm('Restaurar os dados padrão da igreja?')) { db.config.igreja = { ...IGREJA_PADRAO }; registrar('Restaurou dados da igreja'); salvar(); render(); toast('Dados restaurados.', 'ok'); } },
  carregarDemo: () => {
    if (papel() !== 'admin') return;
    if ((db.membros.length || db.entradas.length) && !confirm('Isso vai SUBSTITUIR membros, lançamentos, eventos e cultos por dados de exemplo. Os usuários são mantidos. Continuar?')) return;
    db = gerarDemo(); registrar('Carregou dados de exemplo'); salvar(); render(); toast('Dados de exemplo carregados.', 'ok');
  },
  apagarTudo: () => {
    if (papel() !== 'admin') return;
    if (confirm('Apagar membros, lançamentos, despesas, eventos e registros de culto? Os usuários e configurações são mantidos.\n\nEsta ação não pode ser desfeita. Baixe um backup antes.')) {
      db = { ...vazio(), usuarios: db.usuarios, log: db.log, historia: db.historia, patrimonio: db.patrimonio, fotos: db.fotos, config: db.config }; registrar('Apagou todos os dados'); salvar(); render(); toast('Dados apagados.', 'ok');
    }
  },
  exportar: () => {
    const copia = { ...db }; delete copia.usuarios;
    baixar(`backup-igreja-${iso(new Date())}.json`, JSON.stringify(copia, null, 2), 'application/json');
    db.config.ultimoBackup = new Date().toISOString(); registrar('Baixou backup'); salvar(); render(); toast('Backup gerado.', 'ok');
  },
  exportarCSV: () => {
    const rows = noMes(db.entradas, ui.y, ui.m).sort((a, b) => a.data.localeCompare(b.data));
    const linhas = [['Recibo', 'Data', 'Tipo', 'Nome', 'Culto ou evento', 'Forma', 'Quantidade', 'Valor'], ...rows.map(e => [e.numero ? numRecibo(e.numero) : '', fmtData(e.data), rotuloTipo(e.tipo), e.nome, nomeCulto(e.cultoKey), e.forma, e.qtd || '', Number(e.valor).toFixed(2).replace('.', ',')])];
    const csv = '﻿' + linhas.map(l => l.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    baixar(`entradas-${prefixoMes(ui.y, ui.m)}.csv`, csv, 'text/csv;charset=utf-8'); toast('Planilha CSV gerada.', 'ok');
  },
  tema: d => { prefs.tema = d && d.v ? d.v : (prefs.tema === 'light' ? 'dark' : 'light'); salvarPrefs(); aplicarTema(); if (rotaAtual === 'config') render(); },
  sidebarMini: () => { prefs.sidebar = prefs.sidebar === 'mini' ? 'aberta' : 'mini'; salvarPrefs(); aplicarSidebar(); if (rotaAtual === 'config') render(); },
  sidebarModo: d => { prefs.sidebar = d.v; salvarPrefs(); aplicarSidebar(); render(); },
  menu: () => {
    if (innerWidth <= 900) { document.body.classList.toggle('menu-open'); return; }
    prefs.sidebar = prefs.sidebar === 'oculta' ? 'aberta' : 'oculta'; salvarPrefs(); aplicarSidebar(); if (rotaAtual === 'config') render();
  },
  sino: () => { const p = $('#notifPanel'); p.hidden = !p.hidden; if (!p.hidden) desenharNotif(); },
  fecharNotif: () => { fecharNotif(); location.hash = '#config'; },
  lerTodas: () => { prefs.lidas = [...new Set([...prefs.lidas, ...notifs.map(x => x.id)])].slice(-300); salvarPrefs(); atualizarSino(); desenharNotif(); },
  notifAbrir: d => {
    const x = notifs.find(n => n.id === d.id); if (!x) return;
    if (!prefs.lidas.includes(x.id)) { prefs.lidas.push(x.id); prefs.lidas = prefs.lidas.slice(-300); salvarPrefs(); }
    fecharNotif(); atualizarSino();
    if (x.act === 'abrirCulto') abrirCulto(x.ref);
    else if (x.act === 'editarEvento') abrirEvento(x.ref);
    else if (x.act === 'irAdminDados') ACT.irAdminDados();
    else if (x.act === 'aniversarios') location.hash = '#aniversarios';
    else if (x.act === 'zap') { const mb = db.membros.find(z => z.id === x.ref), l = mb && linkZap(mb.telefone); if (l) window.open(l, '_blank', 'noopener'); else if (mb) abrirMembro(mb.id); }
  },
  testarNotif: () => {
    toast('Assim aparecem os avisos de culto dentro do sistema.', 'info');
    if (prefs.notifNav && 'Notification' in window && Notification.permission === 'granted') { try { new Notification('Teste de aviso', { body: `${IG().nome} – ${IG().extensao}`, icon: 'img/emblema.png' }); } catch (e) { /* ignorado */ } }
    else if ('Notification' in window && Notification.permission !== 'denied') toast('Ative os avisos na tela e salve para receber pop-ups.', 'warn');
  },
  verSenha: (d, el) => { const i = el.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; },
  abrirPaleta: () => abrirPaleta(),
  entrarGoogle: (d, el) => entrarGoogle(el),
  vincularGoogle: () => vincularGoogle(),
  desvincularGoogle: () => desvincularGoogle(),
  sair: async () => { if (usuario) { registrar('Saiu do sistema'); salvar(); } fecharNotif(); if (modal.open) modal.close(); pararListeners(); usuario = null; await signOut(auth); },
  authModo: d => telaAuth(d.v),
  reenviarVerif: async () => { try { await sendEmailVerification(auth.currentUser); toast('E-mail de confirmação reenviado. Veja também a caixa de spam.', 'ok'); } catch (e) { toast(msgAuth(e), 'err'); } },
  jaConfirmei: async () => { try { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); await entrarComo(auth.currentUser); } catch (e) { toast(msgAuth(e), 'err'); } },
};

/* ---------- Formulários (submit) ---------- */
const erroAuth = msg => { const e = $('#authErr'); if (e) e.textContent = msg; return false; };
const FORMS = {
  async criar(d) {
    const nome = d.nome.trim(), email = d.email.trim().toLowerCase();
    if (!nome) return erroAuth('Informe seu nome.');
    if (d.senha.length < 6) return erroAuth('A senha precisa ter pelo menos 6 caracteres.');
    if (d.senha !== d.senha2) return erroAuth('As senhas não conferem.');
    nomeCadastro = nome;
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, email, d.senha);
      await updateProfile(cred.user, { displayName: nome });
      try { await sendEmailVerification(cred.user); } catch (e) { /* tenta de novo na tela seguinte */ }
    } catch (e) { return erroAuth(msgAuth(e)); }
  },
  async login(d) {
    try {
      await setPersistence(auth, d.lembrar === 'on' ? browserLocalPersistence : browserSessionPersistence);
      await signInWithEmailAndPassword(auth, d.email.trim(), d.senha);
      localStorage.setItem('adUltimaForma', 'email');
    } catch (e) { const m = msgAuth(e); return erroAuth(googleOk && /incorretos/.test(m) ? m + ' Se você criou a conta pelo Google, use o botão do Google.' : m); }
  },
  async esqueci(d) {
    try { await sendPasswordResetEmail(auth, d.email.trim()); toast('Se o e-mail estiver cadastrado, você receberá um link para criar nova senha.', 'ok'); telaAuth('login'); }
    catch (e) { return erroAuth(msgAuth(e)); }
  },
  igreja(d) {
    if (papel() !== 'admin') return;
    db.config.igreja = { ...IG(), ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v).trim()])) };
    db.config.igreja.uf = db.config.igreja.uf.toUpperCase();
    registrar('Atualizou dados da igreja', enderecoCompleto()); salvar(); toast('Dados da igreja atualizados.', 'ok'); render();
  },
  fin(d) {
    if (papel() !== 'admin') return;
    db.config.saldoInicial = Number(d.saldoInicial) || 0; db.config.meta = Math.max(0, Number(d.meta) || 0);
    registrar('Atualizou configurações financeiras', `Saldo inicial ${brl(db.config.saldoInicial)} · Meta ${brl(db.config.meta)}`); salvar(); toast('Configurações financeiras salvas.', 'ok');
  },
  async conta(d) {
    const nome = d.nome.trim(); if (!nome) return;
    try { await updateDoc(doc(fs, 'users', usuario.id), { nome }); await updateProfile(auth.currentUser, { displayName: nome }); }
    catch (e) { return toast('Não foi possível salvar o nome.', 'err'); }
    usuario.nome = nome; registrar('Alterou o próprio nome', nome); salvar(); renderUser(); render(); toast('Nome atualizado.', 'ok');
  },
  async criarSenha(d, f) {
    if (d.nova.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres.', 'warn');
    if (d.nova !== d.nova2) return toast('As senhas não conferem.', 'warn');
    try { await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, d.nova)); }
    catch (e) { return toast(msgAuth(e), 'err'); }
    registrar('Criou senha de acesso'); salvar(); render(); toast('Senha criada. Agora você também entra com e-mail e senha.', 'ok');
  },
  async senha(d, f) {
    if (d.nova.length < 6) return toast('A nova senha precisa ter pelo menos 6 caracteres.', 'warn');
    if (d.nova !== d.nova2) return toast('As senhas não conferem.', 'warn');
    try {
      await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, d.atual));
      await updatePassword(auth.currentUser, d.nova);
    } catch (e) { return toast(e.code === 'auth/invalid-credential' || e.code === 'auth/wrong-password' ? 'Senha atual incorreta.' : msgAuth(e), 'err'); }
    registrar('Alterou a própria senha'); salvar(); f.reset(); toast('Senha alterada com sucesso.', 'ok');
  },
  async notif(d) {
    prefs.antecedencia = Number(d.antecedencia) || 30;
    prefs.notifNav = d.notifNav === 'on';
    if (prefs.notifNav && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) { /* ignorado */ }
    }
    if (prefs.notifNav && (!('Notification' in window) || Notification.permission !== 'granted')) toast('Este aparelho não permitiu os avisos na tela. Os avisos dentro do sistema continuam funcionando.', 'warn');
    else toast('Preferências de notificação salvas.', 'ok');
    salvarPrefs(); render(); verificarAlertas();
  },
};

/* =====================================================================
   ESTRUTURA, ROTAS E INICIALIZAÇÃO
   ===================================================================== */
const NAV = [
  ['painel', 'home', 'Início', ['painel']],
  ['cultos', 'calendar', 'Agenda', ['cultos', 'eventos']],
  ['membros', 'users', 'Membros', ['membros', 'membro', 'aniversarios', 'criancas']],
  ['financeiro', 'wallet', 'Financeiro', ['financeiro', 'entradas', 'ofertas', 'despesas', 'relatorios']],
  ['igreja', 'church', 'Igreja', ['igreja', 'historia', 'biografia', 'patrimonio']],
  ['arquivos', 'folder', 'Arquivos', ['arquivos']],
  ['admin', 'shield', 'Administração', ['admin']],
];
const ABAS = {
  membros: [['membros', 'Membros'], ['aniversarios', 'Aniversariantes'], ['criancas', 'Crianças']],
  agenda: [['cultos', 'Cultos'], ['eventos', 'Eventos']],
  financeiro: [['financeiro', 'Resumo'], ['entradas', 'Dízimos'], ['ofertas', 'Ofertas'], ['despesas', 'Despesas'], ['relatorios', 'Relatório']],
  igreja: [['igreja', 'Informações'], ['historia', 'História'], ['patrimonio', 'Patrimônio']],
};
const ROTAS = {
  painel:     { t: 'Início', v: vPainel },
  cultos:     { t: 'Cultos', v: vCultos },
  eventos:    { t: 'Eventos', v: vEventos },
  membros:    { t: 'Membros', v: vMembros, part: tabMembros },
  aniversarios: { t: 'Aniversariantes', v: vAniversarios, part: tabAniversarios },
  criancas:   { t: 'Apresentação de crianças', v: vCriancas, part: tabCriancas },
  membro:     { t: 'Membro', v: () => vPerfil(rotaParam) },
  financeiro: { t: 'Financeiro', v: vFinanceiro },
  entradas:   { t: 'Dízimos', v: vEntradas, part: tabEntradas },
  ofertas:    { t: 'Ofertas', v: vOfertas, part: tabOfertas },
  despesas:   { t: 'Despesas', v: vDespesas, part: tabDespesas },
  relatorios: { t: 'Relatório', v: vRelatorios },
  igreja:     { t: 'Igreja', v: vIgreja },
  historia:   { t: 'História da igreja', v: vHistoria },
  biografia:  { t: 'Relatório da história', v: vBiografia },
  patrimonio: { t: 'Patrimônio', v: vPatrimonio, part: tabPatrimonio },
  arquivos:   { t: 'Arquivos', v: vArquivos },
  config:     { t: 'Configurações', v: vConfig },
  admin:      { t: 'Administração', v: vAdmin, part: () => (ui.adminTab === 'log' ? admLogTabela() : '') },
};
let rotaParam = '', rotaSub = '';
function renderNav() {
  const grupoDe = r => (NAV.find(n => n[3].includes(r)) || [])[0];
  const meu = usuario.membroId && db.membros.some(m => m.id === usuario.membroId) ? [['membro/' + usuario.membroId, 'user', 'Meu perfil', []]] : [];
  $('#nav').innerHTML = [...NAV.filter(n => pode(n[0])), ...meu].map(([r, i, l]) => {
    const meuPerfil = rotaAtual === 'membro' && rotaParam === usuario.membroId && meu.length;
    const on = r.startsWith('membro/') ? meuPerfil : grupoDe(rotaAtual) === r && !meuPerfil;
    return `<a href="#${r}" class="nav-a ${on ? 'active' : ''}" ${on ? 'aria-current="page"' : ''} data-tip="${l}" data-tip-mini>${ic(i)}<span class="lbl">${l}</span></a>`;
  }).join('');
}
function renderUser() {
  if (!usuario) return;
  const mb = db.membros.find(x => x.id === usuario.membroId);
  $('#sbUser').innerHTML = `<a class="who-cell" href="#config" data-tip="Configurações" data-tip-mini>${avatar(usuario.nome, '', mb && mb.foto)}<span class="who"><b>${esc(usuario.nome)}</b><small>Configurações</small></span></a><button class="icon-btn" data-act="sair" data-tip="Sair" aria-label="Sair do sistema">${ic('logout')}</button>`;
}
function render(animar = true) {
  if (!usuario) return;
  let [nome, param = '', sub = ''] = (location.hash.slice(1) || 'painel').split('/');
  if (!ROTAS[nome]) nome = 'painel';
  const permitido = nome === 'membro' ? (pode('membros') || (param && param === usuario.membroId)) : pode(nome);
  if (!permitido) { nome = 'painel'; param = sub = ''; history.replaceState(null, '', '#painel'); }
  rotaAtual = nome; rotaParam = param; rotaSub = sub;
  const mb = nome === 'membro' ? db.membros.find(x => x.id === param) : null, y = scrollY;
  document.title = `${mb ? mb.nome : ROTAS[nome].t} | AD Oriximiná`;
  renderNav(); renderUser();
  $('#view').innerHTML = ROTAS[nome].v();
  if (!animar) scrollTo(0, y);
  atualizarSino();
  if (nome === 'membro' && sub === 'arquivos') preencherArquivos(param);
  const imp = $('#importFile'); if (imp) imp.addEventListener('change', importar);
}
function importar(ev) {
  const file = ev.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const d = JSON.parse(reader.result);
      if (!d || !Array.isArray(d.membros) || !Array.isArray(d.entradas)) throw new Error('formato');
      if (!confirm('Restaurar este backup? Os dados atuais serão substituídos. As contas de usuário atuais são mantidas.')) return;
      const { usuarios, historia, patrimonio, criancas, fotos } = db; db = normalizar(d); db.usuarios = usuarios;
      // Backups antigos não têm história, patrimônio, crianças nem fotos: mantém os atuais
      if (!Array.isArray(d.criancas)) db.criancas = criancas;
      if (!Array.isArray(d.fotos)) db.fotos = fotos;
      if (!Array.isArray(d.historia)) db.historia = historia;
      if (!Array.isArray(d.patrimonio)) db.patrimonio = patrimonio;
      registrar('Restaurou backup', file.name); salvar(); aplicarFotos(true); render(); toast('Backup restaurado.', 'ok');
    } catch (e) { toast('Arquivo de backup inválido.', 'err'); }
  };
  reader.readAsText(file);
}
/* ---------- Entrar com Google ----------
   O Google não aceita login dentro de aplicativos (.exe e .apk), só no navegador.
   O botão só aparece se o Google estiver ativado no Firebase. */
const noAplicativo = () => !!window.adPasta || !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
let googleOk = !noAplicativo() && localStorage.getItem('adGoogle') === '1', conferiuGoogle = null;
const conferirGoogle = () => {
  if (noAplicativo()) return Promise.resolve(false);
  conferiuGoogle = conferiuGoogle || fetch(`https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${FIREBASE_CONFIG.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ providerId: 'google.com', continueUri: `https://${FIREBASE_CONFIG.authDomain}/__/auth/handler` }) })
    .then(r => { googleOk = r.ok; localStorage.setItem('adGoogle', r.ok ? '1' : '0'); return googleOk; }).catch(() => { conferiuGoogle = null; return googleOk; });
  return conferiuGoogle;
};
const G_GOOGLE = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const temForma = id => !!(auth.currentUser && (auth.currentUser.providerData || []).some(p => p.providerId === id));
async function entrarGoogle(btn) {
  btn.disabled = true; erroAuth('');
  try { await setPersistence(auth, browserLocalPersistence); await signInWithPopup(auth, new GoogleAuthProvider()); localStorage.setItem('adUltimaForma', 'google'); }
  catch (e) { if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) erroAuth(msgAuth(e)); }
  finally { btn.disabled = false; }
}
async function vincularGoogle() {
  try { await linkWithPopup(auth.currentUser, new GoogleAuthProvider()); registrar('Vinculou a conta Google'); salvar(); toast('Conta Google vinculada. Agora você pode entrar com ela.', 'ok'); render(); }
  catch (e) { if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) toast(msgAuth(e), 'err'); }
}
async function desvincularGoogle() {
  if (!temForma('password')) return toast('Crie uma senha antes, para não ficar sem forma de entrar.', 'warn');
  if (!confirm('Desvincular a conta Google? Você continua entrando com e-mail e senha.')) return;
  try { await unlink(auth.currentUser, 'google.com'); registrar('Desvinculou a conta Google'); salvar(); toast('Conta Google desvinculada.', 'ok'); render(); } catch (e) { toast(msgAuth(e), 'err'); }
}
function formasDeEntrar() {
  const g = (auth.currentUser && auth.currentUser.providerData || []).find(p => p.providerId === 'google.com'), s = temForma('password');
  const linha = (icone, nome, det, acao) => `<li>${icone}<div><b>${nome}</b><small>${det}</small></div>${acao}</li>`;
  return `<section class="formas"><h2>Formas de entrar</h2><ul>
    ${linha(ic('user'), 'E-mail e senha', s ? esc(usuario.email || '') : 'Você ainda não tem senha. Crie uma para entrar também pelos aplicativos.', '')}
    ${noAplicativo() ? '' : linha(G_GOOGLE, 'Conta Google', g ? esc(g.email || 'Vinculada') : googleOk ? 'Entre com um toque, sem digitar senha.' : 'Ainda não disponível.',
      g ? '<button class="btn" data-act="desvincularGoogle">Desvincular</button>' : googleOk ? '<button class="btn" data-act="vincularGoogle">Vincular</button>' : '')}</ul></section>`;
}
function mostrarAuth(html, modo = 'forma') {
  const c = cabRecibo();
  $('#app').hidden = true;
  const a = $('#auth'); a.hidden = false; a.className = 'auth ' + modo;
  a.innerHTML = `<main class="auth-c"><header class="auth-m"><img src="img/emblema-azul.png" alt=""><div><b>${esc(c.nome)}</b><span>${esc(c.extensao)}, desde ${esc(c.desde)}</span></div></header>${html}</main>`;
  // No celular não abre o teclado sozinho por cima da tela
  const f = a.querySelector('input'); if (f && matchMedia('(pointer: fine)').matches) f.focus();
}
const ultimaForma = () => localStorage.getItem('adUltimaForma') || '';
const LEGAIS = {
  privacidade: ['Política de privacidade', [
    ['Para que serve', 'Este sistema guarda os dados de que a secretaria e a tesouraria da igreja precisam: ficha dos membros, cultos, eventos, dízimos, ofertas, despesas, história e patrimônio.'],
    ['Que dados ficam guardados', 'Da sua conta: nome, e-mail e a data do último acesso. Se você entra com o Google, recebemos só o nome, o e-mail e a foto da conta, nunca a senha. Dos membros: o que a secretaria preencher na ficha.'],
    ['Quem pode ver', 'Só pessoas liberadas pelo administrador, e cada uma vê o que o seu cargo permite. Os valores de dízimos e ofertas aparecem apenas para o administrador, o pastor e a tesouraria.'],
    ['Onde ficam', 'No Firebase, serviço do Google. Quem ativa a pasta AD Oriximiná guarda também uma cópia no próprio aparelho.'],
    ['Seus direitos', 'Você pode pedir para ver, corrigir ou apagar os seus dados. Fale com o pastor ou com a secretaria da igreja.'],
  ]],
  termos: ['Termos de uso', [
    ['Quem pode usar', 'O sistema é para o trabalho interno da igreja. O acesso precisa ser liberado por um administrador, que também pode retirá-lo.'],
    ['Sua conta', 'Não empreste sua senha. O que for feito com a sua conta fica registrado no seu nome.'],
    ['Cuidado com as informações', 'Dados de membros, dízimos e ofertas são assunto reservado. Não copie nem divulgue fora do trabalho da igreja.'],
    ['Lançamentos', 'Quem lança é responsável por conferir os valores. O recibo é um comprovante interno da tesouraria.'],
  ]],
};
function telaAuth(modo = 'inicio') {
  if (LEGAIS[modo]) {
    const [t, partes] = LEGAIS[modo];
    return mostrarAuth(`<h1>${t}</h1><div class="auth-legal">${partes.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join('')}</div><button class="btn lg auth-v" data-act="authModo" data-v="inicio">Voltar</button>`, 'legal');
  }
  const selo = f => (ultimaForma() === f ? '<span class="auth-selo">Último usado</span>' : '');
  if (modo === 'inicio') {
    mostrarAuth(`<h1 class="sr">Entrar no sistema</h1><div class="auth-op">
      ${googleOk ? `<button type="button" class="btn lg claro" data-act="entrarGoogle">${G_GOOGLE}Continuar com o Google${selo('google')}</button>` : ''}
      <button type="button" class="btn lg ${googleOk ? 'vidro' : 'claro'}" data-act="authModo" data-v="login">Continuar com e-mail${selo('email')}</button>
      <button type="button" class="btn lg ${googleOk ? 'texto' : 'vidro'}" data-act="authModo" data-v="criar">Criar conta</button></div>
      <div class="auth-err" id="authErr" role="alert"></div>
      <p class="auth-leg"><button class="lnk" data-act="authModo" data-v="privacidade">Política de privacidade</button><button class="lnk" data-act="authModo" data-v="termos">Termos de uso</button></p>`, 'inicio');
    // Descobriu agora que o Google está ativado (ou foi desativado): refaz a tela
    const antes = googleOk;
    conferirGoogle().then(ok => { if (ok !== antes && !$('#auth').hidden && $('#auth').classList.contains('inicio')) telaAuth('inicio'); });
    return;
  }
  const T = { login: ['Entrar com e-mail', '', 'Entrar'], criar: ['Criar conta', 'Depois de criar, um administrador libera seu acesso.', 'Criar conta'], esqueci: ['Esqueci a senha', 'Você recebe por e-mail um link para criar outra.', 'Enviar link'] }[modo];
  mostrarAuth(`
    <h1>${T[0]}</h1>${T[1] ? `<p class="muted">${T[1]}</p>` : ''}
    <form data-form="${modo}" autocomplete="on">
      ${modo === 'criar' ? campo('Nome completo', inp('nome', '', 'text', 'required autocomplete="name"')) : ''}
      ${campo('E-mail', inp('email', '', 'email', 'required autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="nome@exemplo.com"'))}
      ${modo !== 'esqueci' ? campo(modo === 'criar' ? 'Senha, com 6 letras ou mais' : 'Senha', pwField('senha', modo === 'criar' ? 'new-password' : 'current-password', 'required')) : ''}
      ${modo === 'criar' ? campo('Repita a senha', pwField('senha2', 'new-password', 'required')) : ''}
      <p class="auth-caps" id="authCaps" hidden>A tecla Caps Lock está ligada.</p>
      ${modo === 'login' ? '<div class="auth-l"><label class="check"><input type="checkbox" name="lembrar" checked> Continuar conectado</label><button type="button" class="lnk" data-act="authModo" data-v="esqueci">Esqueci a senha</button></div>' : ''}
      <div class="auth-err" id="authErr" role="alert"></div>
      <button class="btn claro lg" type="submit">${T[2]}</button>
    </form>
    <button type="button" class="btn lg texto auth-v" data-act="authModo" data-v="${modo === 'esqueci' ? 'login' : 'inicio'}">Voltar</button>`);
}
function telaPendente() {
  const u = auth.currentUser; if (!u) return telaAuth();
  mostrarAuth(`
    <h1>Falta liberar seu acesso</h1>
    <p>A conta ${esc(u.email)} ${usuario && usuario.ativo === false ? 'está desativada. Fale com o administrador.' : 'foi criada. Um administrador da igreja precisa liberar.'}</p>
    ${u.emailVerified ? '' : '<p>Confirme também seu e-mail pelo link que enviamos. Ele pode estar no spam.</p>'}
    <div class="auth-err" id="authErr" role="alert"></div>
    <button class="btn claro lg" data-act="jaConfirmei">Verificar de novo</button>
    <div class="auth-links">${u.emailVerified ? '' : '<button class="lnk" data-act="reenviarVerif">Reenviar o e-mail</button>'}<button class="lnk" data-act="sair">Sair</button></div>`);
}
let nomeCadastro = '';
async function entrarComo(user) {
  const ref = doc(fs, 'users', user.uid);
  let snap;
  try { snap = await getDoc(ref); } catch (e) { mostrarAuth(`<h1>Sem conexão</h1><p>Não foi possível falar com o servidor (${esc(e.code || 'erro')}).</p><button class="btn claro lg" data-act="jaConfirmei">Tentar de novo</button><button class="btn lg texto" data-act="sair">Sair</button>`); return; }
  const agora = new Date().toISOString();
  const basico = { nome: nomeCadastro || user.displayName || user.email.split('@')[0], email: user.email, ativo: true, membroId: '', criado: agora, ultimoAcesso: agora };
  if (!snap.exists()) {
    await setDoc(ref, { ...basico, papel: 'pendente', geral: false });
    snap = await getDoc(ref);
  }
  nomeCadastro = '';
  usuario = { ...snap.data(), id: user.uid };
  if (!PAPEIS[usuario.papel] || usuario.papel === 'pendente' || usuario.ativo === false) { pararListeners(); telaPendente(); return; }
  updateDoc(ref, { ultimoAcesso: agora }).catch(() => {});
  db = normalizar({});
  base = baseVazia();
  const ultimo = snap.data().ultimoAcesso;
  iniciarListeners();
  if (!ultimo || Date.now() - new Date(ultimo) > 3600000) { registrar('Entrou no sistema'); salvar(); }
  iniciarApp();
}
function iniciarApp() {
  const a = $('#auth'); a.hidden = true; a.innerHTML = '';
  $('#app').hidden = false;
  if (!location.hash || location.hash === '#') history.replaceState(null, '', '#painel');
  render();
  verificarAlertas();
  Pasta.iniciar(s => {
    if (s.novas && s.novas.length === 1) toast(`Pasta criada: Membros › ${s.novas[0]}`, 'ok');
    s.novas = [];
    if (rotaAtual === 'arquivos' || (rotaAtual === 'membro' && rotaSub === 'arquivos' && !s.gravando)) agendarRender();
  }).then(() => { Pasta.agendar(dadosPasta, 500); if (rotaAtual === 'painel') agendarRender(); });
}

/* ---------- Eventos globais ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'), link = e.target.closest('a[href]');
  if (el && link && link !== el && el.contains(link)) return; // link dentro da linha (WhatsApp) abre o link, não a linha
  if (el) { const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el.dataset, el); if (el.closest('#sidebar') && innerWidth <= 900) document.body.classList.remove('menu-open'); return; } }
  const p = $('#notifPanel');
  if (!p.hidden && !e.target.closest('#notifPanel') && !e.target.closest('#bellBtn')) p.hidden = true;
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const fn = FORMS[f.dataset.form]; if (!fn) return;
  const btn = f.querySelector('[type=submit]'); if (btn) btn.disabled = true;
  try { await fn(Object.fromEntries(new FormData(f)), f); }
  catch (err) { console.error(err); toast('Algo deu errado. Tente novamente.', 'err'); }
  finally { if (btn && btn.isConnected) btn.disabled = false; }
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-filter]'); if (!el) return;
  ui.f[el.dataset.filter] = el.value;
  const r = ROTAS[rotaAtual], part = $('#part');
  if (r && r.part && part) part.innerHTML = r.part(); else render();
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirPaleta(); return; }
  if (e.key === 'Escape') { fecharNotif(); document.body.classList.remove('menu-open'); }
  const tag = (e.target.tagName || '').toLowerCase();
  if (e.key === '[' && usuario && !['input', 'textarea', 'select'].includes(tag) && !modal.open) ACT.sidebarMini();
});
addEventListener('hashchange', () => { document.body.classList.remove('menu-open'); fecharNotif(); render(); scrollTo(0, 0); });
$('#backdrop').addEventListener('click', () => document.body.classList.remove('menu-open'));

const verCaps = e => { const c = $('#authCaps'); if (c && e.getModifierState && e.target.closest('.pw')) c.hidden = !e.getModifierState('CapsLock'); };
document.addEventListener('keydown', verCaps); document.addEventListener('keyup', verCaps);

/* ---------- Atualização do aplicativo ---------- */
let ultimaBusca = 0;
async function verAtualizacao(pedido) {
  if (!Atualizar.disponivel()) return;
  ultimaBusca = Date.now();
  let nova;
  try { nova = await Atualizar.procurar(); }
  catch (e) { console.warn('Atualização', e.message); if (pedido) toast('Não consegui verificar agora. Confira a internet e tente de novo.', 'warn'); return; }
  if (!nova) { if (pedido) toast('Você já está na versão mais nova.', 'ok'); return; }
  // Não interrompe quem está preenchendo alguma coisa
  if (!pedido && modal.open) { modal.addEventListener('close', () => setTimeout(() => { if (!modal.open) avisarAtualizacao(nova); }, 600), { once: true }); return; }
  avisarAtualizacao(nova);
}
function avisarAtualizacao(nova) {
  abrirModal({
    titulo: 'Precisa atualizar o aplicativo',
    corpo: `<p>Saiu a versão ${esc(nova.versao)}. O que mudou:</p><ul class="novid">${(nova.novidades || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul><p class="muted">Você continua conectado e não perde nada.</p><progress id="atProg" max="1" value="0" hidden></progress><p id="atErro" class="aviso" role="alert" hidden>Não deu para atualizar agora. Nada mudou no seu aplicativo. Confira a internet e tente de novo.</p>`,
    rodape: '<button type="button" class="btn" data-close>Depois</button><span class="sp"></span><button type="submit" class="btn primary">Atualizar agora</button>',
    aoSalvar: async () => {
      const b = $('#modalFoot [type=submit]'), pr = $('#atProg'); if (b.disabled) return false;
      b.disabled = true; b.textContent = 'Atualizando…'; pr.hidden = false; $('#atErro').hidden = true;
      try { await Atualizar.aplicar(nova, x => { pr.value = x; }); b.textContent = 'Abrindo…'; }
      catch (e) { console.warn('Atualização', e.message); b.disabled = false; b.textContent = 'Tentar de novo'; pr.hidden = true; $('#atErro').hidden = false; }
      return false;
    },
  });
}
if (Atualizar.disponivel()) {
  const talvez = () => { if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - ultimaBusca > 6 * 3600000) verAtualizacao(); };
  setTimeout(() => { if (!ultimaBusca) verAtualizacao(); }, 4000); setInterval(talvez, 1800000); addEventListener('online', talvez); document.addEventListener('visibilitychange', talvez);
}

/* ---------- Início ---------- */
$$('[data-ic]').forEach(el => { el.innerHTML = ic(el.dataset.ic); });
aplicarTema();
aplicarSidebar();
aplicarFotoGuardada();
mostrarAuth('<p class="auth-espera">Conectando…</p>', 'inicio espera');
onAuthStateChanged(auth, user => {
  if (!user) { pararListeners(); usuario = null; db = normalizar({}); telaAuth(); return; }
  entrarComo(user);
});
if (!noAplicativo() && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
setInterval(verificarAlertas, 30000);
Atualizar.abriuBem().catch(e => console.warn('Atualização', e.message));
setInterval(() => { if (usuario && rotaAtual === 'painel' && document.visibilityState === 'visible') agendarRender(); }, 60000);
