// Monta dist/Plataforma_PASEP.html: um único arquivo, com bibliotecas e fonte embutidas, que funciona sem
// internet e sem servidor (abre com duplo clique). Fica sem a nuvem: os dados são salvos só no navegador.
//   node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (...p) => fs.readFileSync(path.join(raiz, ...p));
let html = ler('index.html').toString('utf8');

// fora o que só faz sentido no site: manifesto, ícones, Firebase e service worker
const antes = html.length;
html = html.replace(/<!--@WEB-->[\s\S]*?<!--\/@WEB-->\n?/g, '');
if (html.length === antes) throw new Error('blocos <!--@WEB--> ausentes');

// fonte embutida
let nFontes = 0;
html = html.replace(/url\(vendor\/(schibsted-grotesk-latin-\d+-normal\.woff2)\)/g, (t, f) => { nFontes++; return `url(data:font/woff2;base64,${ler('vendor', f).toString('base64')})`; });
if (nFontes !== 4) throw new Error('esperava 4 fontes, achou ' + nFontes);

// bibliotecas embutidas em base64, carregadas só quando usadas
const libs = ['pdf.min.js', 'pdf.worker.min.js', 'exceljs.min.js', 'jspdf.umd.min.js', 'jspdf.plugin.autotable.min.js', 'pdf-lib.min.js', 'qrcode.min.js', 'jsQR.min.js'];
const blocos = libs.map(f => `<script type="application/octet-stream" id="lib:${f}">${ler('vendor', f).toString('base64')}</script>`).join('\n');
if (html.split('<!--@VENDOR@-->').length !== 2) throw new Error('marca ausente: <!--@VENDOR@-->');
html = html.replace('<!--@VENDOR@-->', () => blocos);

fs.mkdirSync(path.join(raiz, 'dist'), { recursive: true });
const saida = path.join(raiz, 'dist', 'Plataforma_PASEP.html');
fs.writeFileSync(saida, html);
console.log(saida, (fs.statSync(saida).size / 1048576).toFixed(2) + ' MB');
