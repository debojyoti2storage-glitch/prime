// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { lockText } from '../src/lib/lock'

export function lockedData(host: string): Plugin {
  return {
    name: 'locked-data',
    apply: 'build',
    enforce: 'pre',
    resolveId(source) {
      const name = /(?:^|\/)data\/(project|unit-types|units)\.json$/.exec(source)?.[1]
      return name ? `\0locked:${name}` : null
    },
    load(id) {
      const name = /^\0locked:(.*)$/.exec(id)?.[1]
      if (!name) return
      const text = lockText(JSON.stringify(JSON.parse(readFileSync(`data/${name}.json`, 'utf8'))), host)
      return `import { openData } from ${JSON.stringify(`${process.cwd().replace(/\\/g, '/')}/src/lib/lock.ts`)}\nexport default openData(${JSON.stringify(text)})`
    },
  }
}

const PUBLIC = /^assets\/(three|react|bn|hi|rolldown-runtime|preload-helper)-/
const OPEN = /assets\/|^\.{0,2}\/|^https?:/
const OPENER =
  '((t,h)=>{let s=2166136261,m=[],p=[],i,j,o={};for(const c of h)s=Math.imul(s^c.charCodeAt(0),16777619);for(i=0;i<95;i++)m[i]=p[i]=String.fromCharCode(32+i);' +
  'for(i=94;i>0;i--){s^=s<<13;s^=s>>>17;s^=s<<5;j=Math.floor((s>>>0)/4294967296*(i+1));[m[i],m[j]]=[m[j],m[i]]}for(i=0;i<95;i++)o[m[i]]=p[i];return t.replace(/[ -~]/g,c=>o[c]).split("\\u0001")})'

const guard = (host: string, home: string) =>
  `{let c=location.hostname!==${JSON.stringify(host)};try{c=c||top!==self&&top.location.host!==location.host}catch{c=true}` +
  `if(c){const p=document.createElement("p"),a=Object.assign(document.createElement("a"),{href:${JSON.stringify(home)},target:"_top",textContent:${JSON.stringify(home)}});` +
  'p.style.cssText="padding:30vh 24px;text-align:center;font:18px/1.6 system-ui";p.append("This is a copy. The real website is at ",a);document.body.replaceChildren(p);throw Error("copy")}}'

interface Node {
  type: string
  start: number
  end: number
  [key: string]: unknown
}

export function hideTexts(code: string, ast: Node, host: string): string {
  const texts = new Map<string, number>()
  const cuts: [number, number, string][] = []
  const name = '__t'
  const hide = (s: string) => {
    if (!texts.has(s)) texts.set(s, texts.size)
    return `${name}[${texts.get(s)}]`
  }
  const fits = (s: unknown): s is string => typeof s === 'string' && s.length > 7 && !OPEN.test(s) && !s.includes('\u0001')
  const walk = (n: Node, parent?: Node, key?: string) => {
    if (/^(Import|ExportAll)/.test(n.type) || n.type === 'TaggedTemplateExpression') return
    const fixed = (key === 'key' && !parent!.computed) || parent?.type === 'ExpressionStatement' || (parent?.type === 'ExportNamedDeclaration' && key === 'source')
    const put = (by: string) => cuts.push([n.start, n.end, (/[\w$]/.test(code[n.start - 1] ?? '') ? ' ' : '') + by])
    if (n.type === 'Literal') {
      if (!fixed && fits(n.value)) put(hide(n.value))
      return
    }
    if (n.type === 'TemplateLiteral') {
      const parts = (n.quasis as { value: { cooked: string } }[]).map((q) => q.value.cooked)
      const inside = n.expressions as Node[]
      if (!inside.length) {
        if (!fixed && fits(parts[0])) put(hide(parts[0]))
        return
      }
      ;(n.quasis as Node[]).forEach((q, i) => fits(parts[i]) && cuts.push([q.start, q.end, `\${${hide(parts[i])}}`]))
      inside.forEach((e) => walk(e, n))
      return
    }
    for (const [k, v] of Object.entries(n)) {
      if (Array.isArray(v)) v.forEach((x: Node | null) => x?.type && walk(x, n, k))
      else if (v && typeof v === 'object' && (v as Node).type) walk(v as Node, n, k)
    }
  }
  walk(ast)
  if (!texts.size) return code
  let out = code
  for (const [from, to, by] of cuts.sort((a, b) => b[0] - a[0])) out = out.slice(0, from) + by + out.slice(to)
  return `const ${name}=${OPENER}(${JSON.stringify(lockText([...texts.keys()].join('\u0001'), host))},location.hostname);${out}`
}

export function hiddenTexts(host: string, home: string, notice: string): Plugin {
  return {
    name: 'hidden-texts',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const f of Object.values(bundle)) if (f.type === 'chunk' && !PUBLIC.test(f.fileName)) f.code = `/*! ${notice} */\n${f.isEntry ? guard(host, home) : ''}${hideTexts(f.code, this.parse(f.code) as unknown as Node, host).replace(`/*! ${notice} */`, '')}`
    },
  }
}
