// Batch package wave compiler, upstream DocType structural inspector, and applier (PL-023 / PL-024).
// Enforces 10 Platform v0.3.3 compile-time DSL guardrails + Clean-Room upstream structural fidelity
// (sourceAnchor: submittable lifecycle, tree hierarchy, and explicit child-table disposition).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fail = (msg) => { throw new Error(`package-scaffold: ${msg}`); };
const isIdent = (s) => typeof s === 'string' && /^[a-z][a-z0-9_]*$/.test(s);
const isPlainLowerAlnum = (s) => typeof s === 'string' && /^[a-z][a-z0-9]*$/.test(s);
const nonEmpty = (s) => typeof s === 'string' && s.trim() !== '';

export const DEFAULT_ERPNEXT_COMMIT = '8e10a348daaa93853de8c36dc55ec789a440c219';

export const PLATFORM_ICONS = new Set([
  'academic-cap', 'adjustments-horizontal', 'archive-box', 'arrow-trending-up', 'banknotes',
  'beaker', 'bell', 'bolt', 'book-open', 'briefcase', 'building-library', 'building-office-2',
  'building-office', 'building-storefront', 'calculator', 'calendar-days', 'calendar', 'camera',
  'chart-bar', 'chart-pie', 'chat-bubble-bottom-center-text', 'chat-bubble-left-right',
  'check-circle', 'clipboard-document-check', 'clipboard-document-list', 'clipboard-document',
  'clock', 'cog-6-tooth', 'command-line', 'cpu-chip', 'credit-card', 'cube', 'currency-dollar',
  'document-text', 'document', 'envelope', 'film', 'fire', 'flag', 'folder', 'funnel', 'gift',
  'globe-alt', 'hand-raised', 'heart', 'home-modern', 'home', 'identification', 'inbox', 'key',
  'lifebuoy', 'light-bulb', 'list-bullet', 'map-pin', 'map', 'megaphone', 'musical-note',
  'newspaper', 'no-symbol', 'paper-clip', 'pencil-square', 'phone', 'photo',
  'presentation-chart-line', 'puzzle-piece', 'queue-list', 'receipt-percent', 'rectangle-group',
  'rocket-launch', 'scale', 'server', 'shield-check', 'shield-exclamation', 'shopping-bag',
  'shopping-cart', 'sparkles', 'squares-2x2', 'star', 'tag', 'ticket', 'trophy', 'truck',
  'user-circle', 'user-group', 'user-plus', 'user', 'users', 'wallet', 'wrench-screwdriver',
  'x-circle'
]);

export const RESERVED_ACTIONS = new Set([
  'create', 'edit', 'archive', 'publish', 'reverse', 'delete', 'restore'
]);

const FIELD_TYPES = new Set([
  'text', 'longtext', 'integer', 'decimal', 'money', 'quantity',
  'boolean', 'date', 'datetime', 'choice', 'reference', 'member', 'attachment'
]);
const NUMERIC_TYPES = new Set(['integer', 'decimal', 'money']);
const LAYOUT_FIELDTYPES = new Set(['Section Break', 'Column Break', 'Tab Break', 'Fold', 'HTML', 'Button', 'Heading', 'Image']);


export function resolvePinnedPkg(repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) {
  if (process.env.PACKAGE_LOOP_PKG) return process.env.PACKAGE_LOOP_PKG;
  const lockPath = path.join(repoRoot, 'platform.lock');
  if (fs.existsSync(lockPath)) {
    const ver = fs.readFileSync(lockPath, 'utf8').trim();
    const pinned = path.join(repoRoot, '.package-loop', 'toolchains', `pkg-${ver}`);
    if (ver && fs.existsSync(pinned)) return pinned;
  }
  return path.join(process.env.HOME || '', 'bin/pkg');
}

// Guardrail #12: static expression typing checks (no round(0, N) integer literals, 2-arg coalesce only, no coalesce(choiceField, 'literal'))
export function verifyExpressionTyping(owner, expr, choiceFields = new Set()) {
  if (typeof expr !== 'string' || !expr.trim()) return;
  const masked = expr.replace(/'(?:\\.|[^'\\])*'/g, "''");
  if (/\bround\s*\(\s*-?\d+\s*,/.test(masked)) {
    fail(`${owner}: Guardrail #12 violated — round(<integer>, n) evaluates to null at runtime in Platform (${expr}); use 0 directly outside round()`);
  }
  const re = /\bcoalesce\s*\(/g;
  let m;
  while ((m = re.exec(expr)) !== null) {
    let i = m.index + m[0].length;
    let depth = 1;
    let inStr = false;
    let commas = 0;
    const start = i;
    while (i < expr.length && depth > 0) {
      const ch = expr[i];
      if (inStr) {
        if (ch === "'" && expr[i - 1] !== '\\') inStr = false;
      } else if (ch === "'") {
        inStr = true;
      } else if (ch === '(') {
        depth += 1;
      } else if (ch === ')') {
        depth -= 1;
        if (depth === 0) break;
      } else if (ch === ',' && depth === 1) {
        commas += 1;
      }
      i += 1;
    }
    if (depth !== 0 || commas !== 1) {
      fail(`${owner}: Guardrail #12 violated — coalesce() requires exactly 2 arguments (${expr.slice(m.index, i + 1)})`);
    }
    const inner = expr.slice(start, i);
    // Split on the single top-level comma
    let d = 0, s = false, splitAt = -1;
    for (let j = 0; j < inner.length; j += 1) {
      const c = inner[j];
      if (s) { if (c === "'" && inner[j - 1] !== '\\') s = false; }
      else if (c === "'") s = true;
      else if (c === '(') d += 1;
      else if (c === ')') d -= 1;
      else if (c === ',' && d === 0) { splitAt = j; break; }
    }
    const arg1 = inner.slice(0, splitAt).trim();
    const arg2 = inner.slice(splitAt + 1).trim();
    if (/^'/.test(arg2) && choiceFields.has(arg1)) {
      fail(`${owner}: Guardrail #12 violated — coalesce(${arg1}, ${arg2}) mixes choice field with text literal; compare choice field directly`);
    }
  }
}

// Guardrail #13: ledger balances keys must reference required: true fields
export function verifyLedgerBalances(owner, isLedger, balances, fields) {
  if (!isLedger || !Array.isArray(balances) || balances.length === 0) return;
  const byName = new Map((fields ?? []).map((f) => [f.name, f]));
  for (const bal of balances) {
    for (const key of (bal.keys ?? [])) {
      const f = byName.get(key);
      if (!f || !f.required) {
        fail(`${owner}: Guardrail #13 violated — ledger balance "${bal.name}" key "${key}" must be a required: true field`);
      }
    }
  }
}

function verifyTransaction(owner, tx, refFields = new Map(), siblingObjects = new Map(), choiceFields = new Set()) {
  if (tx?.guard) verifyExpressionTyping(`${owner}.guard`, tx.guard, choiceFields);
  if (!tx || typeof tx !== 'object' || Array.isArray(tx)) {
    fail(`${owner}: Guardrail #1 violated — missing top-level transaction object`);
  }
  if (Object.hasOwn(tx, 'guard')) {
    const validGuard = nonEmpty(tx.guard) || (tx.guard && typeof tx.guard === 'object' && !Array.isArray(tx.guard));
    if (!validGuard) fail(`${owner}: transaction.guard cannot be empty`);
    if (!nonEmpty(tx.message)) {
      fail(`${owner}: Guardrail #1 violated — transaction with guard requires a non-empty message`);
    }
  }
  if (!Array.isArray(tx.steps) || tx.steps.length === 0) {
    fail(`${owner}: transaction.steps must be a non-empty array`);
  }
  let unconditionalSubjectWrites = 0;
  for (const step of tx.steps) {
    if (!step || typeof step !== 'object') fail(`${owner}: invalid transaction step`);
    if (step.target === '$subject' && !step.when) unconditionalSubjectWrites += 1;

    // Guardrail #10: cross-record mutation ($subject.<ref>) cannot set state or readOnly fields
    if (typeof step.target === 'string' && step.target.startsWith('$subject.') && step.kind !== 'reverse') {
      const refFieldName = step.target.slice('$subject.'.length);
      if (step.set && Object.hasOwn(step.set, 'state')) {
        fail(`${owner}: Guardrail #10 violated — step targeting ${step.target} writes state across records; use an inverse set + live rollup and an action on the target object`);
      }
      const targetRef = refFields.get(refFieldName);
      const targetSpec = targetRef ? siblingObjects.get(targetRef) : null;
      if (targetSpec && step.set) {
        for (const writtenField of Object.keys(step.set)) {
          const fDef = (targetSpec.fields ?? []).find((x) => x.name === writtenField);
          if (fDef?.readOnly) {
            fail(`${owner}: Guardrail #10 violated — step targeting ${step.target} writes readOnly field ${writtenField}`);
          }
        }
      }
    }

    if (step.when) verifyExpressionTyping(`${owner}.when`, step.when, choiceFields);
    if (step.set && typeof step.set === 'object') {
      for (const [k, expr] of Object.entries(step.set)) {
        if (typeof expr === 'string') verifyExpressionTyping(`${owner}.set.${k}`, expr, choiceFields);
        if (typeof expr === 'string' && /\$subject\./.test(expr)) {
          fail(`${owner}: Guardrail #6 violated — step.set.${k} references $subject.<field> (${expr}); use bare field name`);
        }
      }
    }
  }
  if (unconditionalSubjectWrites > 1) {
    fail(`${owner}: Guardrail #6 violated — ${unconditionalSubjectWrites} unconditional $subject writes in one transaction; merge into one step`);
  }
}

export function inspectUpstreamDocType(docTypeName, {
  repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../Frappe/erpnext'),
  commit = DEFAULT_ERPNEXT_COMMIT
} = {}) {
  const slug = docTypeName.toLowerCase().replace(/[\s-]+/g, '_');
  const treeList = execFileSync('git', ['-C', repoDir, 'ls-tree', '-r', '--name-only', commit], {
    encoding: 'utf8', timeout: 10000, maxBuffer: 16 * 1024 * 1024
  }).split('\n');
  const jsonPath = treeList.find((p) => p.endsWith(`/doctype/${slug}/${slug}.json`));
  if (!jsonPath) fail(`upstream DocType ${JSON.stringify(docTypeName)} (${slug}) not found at ${commit}`);
  const body = JSON.parse(execFileSync('git', ['-C', repoDir, 'show', `${commit}:${jsonPath}`], { encoding: 'utf8', timeout: 10000 }));
  const pyPath = jsonPath.replace(/\.json$/, '.py');
  let controllerMethods = [];
  if (treeList.includes(pyPath)) {
    const py = execFileSync('git', ['-C', repoDir, 'show', `${commit}:${pyPath}`], { encoding: 'utf8', timeout: 10000 });
    controllerMethods = [...py.matchAll(/^\s*def\s+([a-zA-Z0-9_]+)\s*\(/gm)].map((m) => m[1]).filter((n) => !n.startsWith('__'));
  }
  const dataFields = (body.fields ?? []).filter((f) => !LAYOUT_FIELDTYPES.has(f.fieldtype));
  return {
    docType: body.name,
    module: body.module,
    commit,
    path: jsonPath,
    isSubmittable: Boolean(body.is_submittable),
    isTree: Boolean(body.is_tree),
    isSingle: Boolean(body.issingle),
    autoname: body.autoname ?? body.naming_rule ?? null,
    dataFieldCount: dataFields.length,
    requiredFields: dataFields.filter((f) => f.reqd).map((f) => ({ name: f.fieldname, type: f.fieldtype, options: f.options ?? null })),
    uniqueFields: dataFields.filter((f) => f.unique).map((f) => f.fieldname),
    childTables: dataFields.filter((f) => f.fieldtype === 'Table').map((f) => ({ field: f.fieldname, childDocType: f.options, reqd: Boolean(f.reqd) })),
    linkTargets: [...new Set(dataFields.filter((f) => f.fieldtype === 'Link' && f.options).map((f) => f.options))],
    roles: [...new Set((body.permissions ?? []).map((p) => p.role))],
    controllerMethods: controllerMethods.slice(0, 30)
  };
}

export function verifySourceAnchor(namespace, spec, upstreamLoader = inspectUpstreamDocType) {
  if (!spec.sourceAnchor) return null;
  const anchor = spec.sourceAnchor;
  const info = upstreamLoader(anchor.docType, { repoDir: anchor.repoDir, commit: anchor.commit ?? DEFAULT_ERPNEXT_COMMIT });
  const owner = `${namespace}.${spec.name} (anchored to ${info.docType})`;

  if (info.isSubmittable && !anchor.allowStatelessSubmittable) {
    const stateCount = (spec.states ?? []).length;
    const actionCount = (spec.actionSpecs ?? []).length + (spec.actions ?? []).length;
    if (stateCount < 2 || actionCount < 1) {
      fail(`${owner}: Anti-Distortion — upstream DocType is submittable, so object must model lifecycle states (>=2) and controlled actions (>=1)`);
    }
  }
  if (info.isTree) {
    const selfRef = `${namespace}.${spec.name}`;
    const hasParentRef = (spec.fields ?? []).some((f) => f.type === 'reference' && f.ref === selfRef);
    if (!hasParentRef) {
      fail(`${owner}: Anti-Distortion — upstream DocType is a tree, so object must include a self-referential parent reference (${selfRef})`);
    }
  }
  if (info.childTables.length > 0) {
    const declaredSetCount = Object.keys(spec.sets ?? {}).length;
    const deferred = new Set(anchor.deferredTables ?? []);
    const unaccounted = info.childTables.filter((t) => !deferred.has(t.field));
    if (unaccounted.length > 0 && declaredSetCount === 0) {
      fail(`${owner}: Anti-Distortion — upstream DocType has child tables (${unaccounted.map((t) => t.field).join(', ')}); declare sets or list deferredTables explicitly`);
    }
  }
  return info;
}

export function compileObjectSpec(namespace, spec, siblingObjects = new Map(), upstreamLoader = inspectUpstreamDocType) {
  if (!isIdent(namespace)) fail(`invalid namespace: ${namespace}`);
  if (!spec || !isIdent(spec.name)) fail(`invalid object name: ${spec?.name}`);
  const owner = `${namespace}.${spec.name}`;
  if (!nonEmpty(spec.title) || !nonEmpty(spec.plural)) fail(`${owner}: title and plural are required`);

  // Guardrail #8: icon must be in Platform's 89-icon Heroicon allowlist
  if (spec.icon && !PLATFORM_ICONS.has(spec.icon)) {
    fail(`${owner}: Guardrail #8 violated — icon "${spec.icon}" is not in PLATFORM_ICONS allowlist`);
  }

  verifySourceAnchor(namespace, spec, upstreamLoader);

  const rawFields = Array.isArray(spec.fields) ? structuredClone(spec.fields) : fail(`${owner}: fields array required`);
  const rawConstraints = Array.isArray(spec.constraints) ? structuredClone(spec.constraints) : [];
  const setNames = new Set(Object.keys(spec.sets ?? {}));

  if (spec.detailOf) {
    const { parentRef, parentTitle, inverse } = spec.detailOf;
    if (!nonEmpty(parentRef) || !nonEmpty(parentTitle) || !isIdent(inverse)) {
      fail(`${owner}: detailOf requires parentRef, parentTitle, and inverse`);
    }
    rawFields.unshift(
      { name: 'parent', title: parentTitle, type: 'reference', ref: parentRef, inverse, required: true },
      { name: 'idx', title: 'Row number', type: 'integer', required: true }
    );
    rawConstraints.unshift(
      { name: 'rowposition', kind: 'unique', fields: ['parent', 'idx'], message: 'This row number is already used in the table.' },
      { name: 'positiverow', kind: 'expression', fields: ['idx'], expr: 'idx > 0', message: 'Row number must be positive.' }
    );
  }

  // Guardrail #7: state names must be strictly lowercase letters and digits (no underscores)
  for (const st of (spec.states ?? [])) {
    if (!isPlainLowerAlnum(st.name)) {
      fail(`${owner}: Guardrail #7 violated — state "${st?.name}" must be lowercase letters and digits only (no underscores)`);
    }
  }

  const positiveFields = new Set();
  for (const c of rawConstraints) {
    if (!c || !isIdent(c.name) || !nonEmpty(c.message)) fail(`${owner}: constraint requires name and message`);
    if (c.kind === 'expression' && typeof c.expr === 'string') {
      for (const fname of (c.fields ?? [])) {
        const re = new RegExp(`\\b${fname}\\s*>\\s*0(?:\\.0+)?\\b`);
        if (re.test(c.expr)) positiveFields.add(fname);
      }
    }
  }

  const seenFields = new Set();
  const refFields = new Map();
  const choiceFields = new Set();
  for (const f of rawFields) {
    if (!isPlainLowerAlnum(f.name) || seenFields.has(f.name)) {
      fail(`${owner}: Guardrail #7 violated — duplicate or non-alphanumeric field name "${f?.name}" (underscores not allowed in field names)`);
    }
    seenFields.add(f.name);
    if (!FIELD_TYPES.has(f.type)) fail(`${owner}.${f.name}: unsupported field type ${f.type}`);
    if (!nonEmpty(f.title)) fail(`${owner}.${f.name}: title required`);
    if (f.type === 'reference') {
      if (!nonEmpty(f.ref)) fail(`${owner}.${f.name}: reference requires ref`);
      refFields.set(f.name, f.ref);
    }
    if (f.type === 'choice') {
      if (!nonEmpty(f.choices) && !nonEmpty(f.from)) fail(`${owner}.${f.name}: choice requires choices or from`);
      choiceFields.add(f.name);
    }
    if (NUMERIC_TYPES.has(f.type) && Object.hasOwn(f, 'default') && f.default !== '' && positiveFields.has(f.name)) {
      fail(`${owner}.${f.name}: Guardrail #2 violated — numeric field with > 0 constraint cannot set default (${f.default}); 0 input falls back to default`);
    }
    if (f.type === 'boolean' && Object.hasOwn(f, 'default') && typeof f.default !== 'string') {
      f.default = String(f.default);
    }
  }

  verifyLedgerBalances(owner, Boolean(spec.ledger), spec.balances, rawFields);
  for (const c of rawConstraints) {
    if (typeof c.expr === 'string') verifyExpressionTyping(`${owner}.constraint.${c.name}`, c.expr, choiceFields);
  }
  // Second pass on formulas now that all reference fields and sets are known
  for (const f of rawFields) {
    for (const ek of ['formula', 'live', 'from']) {
      if (typeof f[ek] === 'string') verifyExpressionTyping(`${owner}.${f.name}.${ek}`, f[ek], choiceFields);
    }
    if (typeof f.formula === 'string') {
      const stripped = f.formula.replace(/'[^']*'/g, '');
      const withoutDotState = stripped.replace(/[a-zA-Z0-9_]+\.state\b/g, '');
      if (/\bstate\b/.test(withoutDotState)) {
        fail(`${owner}.${f.name}: Guardrail #3 violated — formula references bare state (${f.formula}); use live so state transitions re-evaluate`);
      }
      // Guardrail #9: stored formula cannot traverse reference dot paths (<refField>.<prop>)
      for (const m of stripped.matchAll(/\b([a-z][a-z0-9]*)\.([a-z][a-z0-9]*)\b/g)) {
        const prefix = m[1];
        if (prefix !== 'item' && !setNames.has(prefix) && refFields.has(prefix)) {
          fail(`${owner}.${f.name}: Guardrail #9 violated — stored formula reads cross-reference path "${m[0]}"; snapshot via a readOnly "from" field or use "live"`);
        }
      }
    }
  }

  if (spec.createTransaction) verifyTransaction(`${owner}.createTransaction`, spec.createTransaction, refFields, siblingObjects, choiceFields);

  const actionFiles = {};
  const actionNames = [];
  for (const act of (spec.actionSpecs ?? [])) {
    if (!isPlainLowerAlnum(act.name)) fail(`${owner}: invalid action name "${act?.name}" (lowercase letters and digits only)`);
    if (RESERVED_ACTIONS.has(act.name)) {
      fail(`${owner}.${act.name}: Guardrail #8 violated — action "${act.name}" is reserved by Platform (${[...RESERVED_ACTIONS].join(', ')})`);
    }
    if (!nonEmpty(act.title)) fail(`${owner}.${act.name}: action title required`);
    if (!Object.hasOwn(act, 'transaction')) {
      fail(`${owner}.${act.name}: Guardrail #1 violated — action must wrap logic in top-level transaction`);
    }
    verifyTransaction(`${owner}.${act.name}`, act.transaction, refFields, siblingObjects, choiceFields);
    const { name, ...body } = act;
    actionNames.push(name);
    actionFiles[`objects/${spec.name}/actions/${name}.yaml`] = JSON.stringify(body, null, 2) + '\n';
  }

  const objDoc = {
    name: spec.name,
    namespace,
    ...(spec.export ? { export: true } : {}),
    ...(spec.extends ? { extends: spec.extends } : {}),
    title: spec.title,
    plural: spec.plural,
    ...(spec.icon ? { icon: spec.icon } : {}),
    display: spec.display ?? (seenFields.has('title') ? 'title' : rawFields[0]?.name),
    ...(spec.naming ? { naming: spec.naming } : {}),
    ...(spec.description ? { description: spec.description } : {}),
    ...(spec.scope ? { scope: spec.scope } : {}),
    ...(spec.ledger ? { ledger: true } : {}),
    ...(spec.balances ? { balances: spec.balances } : {}),
    ...(spec.sets ? { sets: spec.sets } : {}),
    fields: rawFields,
    ...(spec.states ? { states: spec.states } : {}),
    ...(spec.actions || actionNames.length ? { actions: spec.actions ?? actionNames } : {}),
    ...(spec.protocols ? { protocols: spec.protocols } : {}),
    ...(spec.createTransaction ? { createTransaction: spec.createTransaction } : {}),
    ...(rawConstraints.length ? { constraints: rawConstraints } : {}),
    access: spec.access,
    ...(spec.view ? { view: { version: 1, layout: 'table', sort: [], group: 'none', lanes: '', filters: [], search: '', ...spec.view } } : {})
  };

  return {
    files: {
      [`objects/${spec.name}/object.yaml`]: JSON.stringify(objDoc, null, 2) + '\n',
      ...actionFiles
    },
    object: objDoc
  };
}

export function buildContractGroups(contract) {
  const entries = contract.entries;
  const supplemental = contract.supplemental ?? [];
  const groups = [{ title: 'Overview', pages: [] }];
  let group = groups[0];
  const virtualEntry = (e) => e.implementation === 'dashboard' || e.implementation === 'report' || e.implementation === 'workspace' || e.implementation === 'platform-native';
  const noteEntry = (e) => ({ kind: 'note', id: e.target, title: e.title, body: e.body });

  for (const e of entries) {
    if (e.kind === 'group') {
      group = { title: contract.groupTitles?.[e.reference] ?? e.reference, pages: [] };
      groups.push(group);
    } else if (e.implementation === 'shared') {
      (group.entries ??= []).push(noteEntry(e));
    } else if (!virtualEntry(e)) {
      group.pages.push(e.target);
    }
  }
  for (const e of supplemental) {
    const g = groups.find((x) => x.title === e.group);
    if (!g) fail(`unknown supplemental group: ${e.group}`);
    if (e.implementation === 'shared') {
      (g.entries ??= []).push(noteEntry(e));
      continue;
    }
    const idx = e.before ? g.pages.indexOf(e.before) : g.pages.length;
    if (idx < 0) fail(`unknown supplemental position: ${e.before}`);
    g.pages.splice(idx, 0, e.target);
  }
  const extra = contract.additionalGroups ?? [{ title: 'Additional operations', pages: contract.additional }];
  for (const g of groups) {
    const roles = contract.groupRoles?.[g.title];
    if (roles) g.roles = roles;
  }
  groups.push(...extra);
  const pendingTargets = new Set(
    [...entries, ...supplemental].filter((e) => e.implementation === 'pending').map((e) => e.target)
  );
  return contract.navigationMode === 'implemented-only'
    ? groups
        .map((g) => ({ ...g, pages: g.pages.filter((n) => !pendingTargets.has(n)) }))
        .filter((g) => g.pages.length || g.entries?.length)
    : groups;
}

export function verifyReportVisibility(contract, productGroups) {
  const visibleObjectPages = new Set(
    productGroups.filter((g) => g.layout !== 'settings').flatMap((g) => g.pages)
  );
  for (const e of [...contract.entries, ...(contract.supplemental ?? [])]) {
    if (e.kind !== 'page' || e.implementation !== 'report') continue;
    const [type, reportName] = (e.target ?? '').split('--');
    if (!type || !reportName || e.target !== `${type}--${reportName}`) {
      fail(`Guardrail #5 violated — invalid report target syntax: ${e.target}`);
    }
    if (!visibleObjectPages.has(type)) {
      fail(`Guardrail #5 violated — report host object ${type} (for ${e.target}) has no visible non-settings page in app.groups`);
    }
  }
}

export function compilePackageWave(spec, existingContract = null, existingApp = null, existingLocales = {}, upstreamLoader = inspectUpstreamDocType) {
  const namespace = spec.namespace ?? spec.package;
  if (!isIdent(namespace)) fail(`invalid namespace: ${namespace}`);
  const siblingObjects = new Map((spec.objects ?? []).map((o) => [`${namespace}.${o.name}`, o]));
  const files = {};
  for (const objSpec of (spec.objects ?? [])) {
    const compiled = compileObjectSpec(namespace, objSpec, siblingObjects, upstreamLoader);
    Object.assign(files, compiled.files);
  }

  let updatedContract = null;
  let updatedApp = null;
  const removedPages = [];

  if (existingContract) {
    updatedContract = structuredClone(existingContract);
    if (spec.navigationMode) updatedContract.navigationMode = spec.navigationMode;
    const updates = spec.contractUpdates ?? {};
    for (const entry of updatedContract.entries) {
      if (entry.kind !== 'page') continue;
      const key = updates.byTarget?.[entry.target] ? entry.target : updates.byReference?.[entry.reference] ? entry.reference : null;
      const patch = key ? (updates.byTarget?.[entry.target] ?? updates.byReference?.[entry.reference]) : null;
      if (patch) {
        const oldTarget = entry.target;
        Object.assign(entry, patch);
        if (oldTarget && oldTarget.startsWith(`${namespace}.`)) removedPages.push(`pages/${oldTarget}.yaml`);
      }
      if (updatedContract.navigationMode === 'implemented-only' && entry.implementation === 'pending' && entry.target?.startsWith(`${namespace}.`)) {
        removedPages.push(`pages/${entry.target}.yaml`);
      }
    }
    for (const sup of (updatedContract.supplemental ?? [])) {
      const patch = updates.byTarget?.[sup.target] ?? updates.byReference?.[sup.reference];
      if (patch) Object.assign(sup, patch);
      if (updatedContract.navigationMode === 'implemented-only' && sup.implementation === 'pending' && sup.target?.startsWith(`${namespace}.`)) {
        removedPages.push(`pages/${sup.target}.yaml`);
      }
    }
    if (Array.isArray(updates.addSupplemental)) {
      updatedContract.supplemental ??= [];
      for (const item of updates.addSupplemental) {
        if (!updatedContract.supplemental.some((x) => x.target === item.target)) {
          updatedContract.supplemental.push(item);
        }
      }
    }
    if (updates.addAdditionalToGroup && Array.isArray(updatedContract.additionalGroups)) {
      for (const [gTitle, gPages] of Object.entries(updates.addAdditionalToGroup)) {
        const g = updatedContract.additionalGroups.find((x) => x.title === gTitle);
        if (!g) fail(`unknown additionalGroup: ${gTitle}`);
        for (const p of gPages) {
          if (!g.pages.includes(p)) g.pages.push(p);
          updatedContract.additional = updatedContract.additionalGroups.flatMap((x) => x.pages);
        }
      }
    }
    if (Array.isArray(updates.addAdditional)) {
      for (const page of updates.addAdditional) {
        if (!updatedContract.additional.includes(page)) updatedContract.additional.push(page);
      }
    }
    const productGroups = buildContractGroups(updatedContract);
    verifyReportVisibility(updatedContract, productGroups);
    updatedContract.groups = productGroups;

    if (existingApp) {
      updatedApp = structuredClone(existingApp);
      updatedApp.groups = productGroups;
      updatedApp.pages = productGroups.flatMap((g) => g.pages);
      if (Array.isArray(spec.dashboardAdditions)) {
        updatedApp.dashboard ??= [];
        updatedApp.dashboard.push(...spec.dashboardAdditions);
      }
      files[`applications/${namespace}.yaml`] = JSON.stringify(updatedApp, null, 2) + '\n';
    }
  }

  if (spec.locales?.['zh-CN']) {
    const merged = { ...existingLocales, ...spec.locales['zh-CN'] };
    files['locales/zh-CN.yaml'] = JSON.stringify(merged, null, 2) + '\n';
  }

  return { files, updatedContract, updatedApp, removedPages: [...new Set(removedPages)] };
}

export function applyPackageWave(specPath, repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const pkgName = spec.package;
  const namespace = spec.namespace ?? pkgName;
  const pkgDir = path.join(repoRoot, 'packages', pkgName);
  const contractPath = spec.navigationContract ? path.join(repoRoot, spec.navigationContract) : null;
  const appPath = path.join(pkgDir, 'applications', `${namespace}.yaml`);
  const localePath = path.join(pkgDir, 'locales', 'zh-CN.yaml');

  const existingContract = contractPath && fs.existsSync(contractPath) ? JSON.parse(fs.readFileSync(contractPath, 'utf8')) : null;
  const rawAppText = fs.existsSync(appPath) ? fs.readFileSync(appPath, 'utf8') : null;
  const appIsJson = rawAppText ? rawAppText.trimStart().startsWith('{') : true;
  const existingApp = rawAppText ? (appIsJson ? JSON.parse(rawAppText) : { name: namespace }) : null;

  const rawLocText = fs.existsSync(localePath) ? fs.readFileSync(localePath, 'utf8') : '';
  const locIsJson = !rawLocText.trim() || rawLocText.trimStart().startsWith('{');
  const existingLocales = locIsJson && rawLocText.trim() ? JSON.parse(rawLocText) : {};

  const result = compilePackageWave(spec, existingContract, existingApp, existingLocales);
  if (rawAppText && !appIsJson && result.updatedApp) {
    const pagesLine = `pages: ${JSON.stringify(result.updatedApp.pages)}`;
    const groupsBlock = 'groups:\n' + result.updatedApp.groups.map((g) => `  - ${JSON.stringify(g)}`).join('\n');
    let patched = rawAppText.replace(/^pages:.*$/m, pagesLine);
    patched = patched.replace(/^groups:\n(?:  - .*\n|(?:    .*\n)*)+/m, groupsBlock + '\n');
    result.files[`applications/${namespace}.yaml`] = patched;
  }
  if (!locIsJson && spec.locales?.['zh-CN']) {
    const existingKeys = new Set();
    for (const line of rawLocText.split('\n')) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      if (t.startsWith('"')) {
        const m = /^"((?:\\.|[^"\\])*)"\s*:/.exec(t);
        if (m) existingKeys.add(JSON.parse(`"${m[1]}"`));
      } else {
        const idx = t.indexOf(':');
        if (idx > 0) existingKeys.add(t.slice(0, idx).trim());
      }
    }
    const additions = Object.entries(spec.locales['zh-CN'])
      .filter(([k]) => !existingKeys.has(k))
      .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
    result.files['locales/zh-CN.yaml'] = rawLocText.trimEnd() + (additions.length ? '\n' + additions.join('\n') + '\n' : '\n');
  }

  for (const [rel, content] of Object.entries(result.files)) {
    const out = path.join(pkgDir, rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, content);
  }
  for (const rel of result.removedPages) {
    const p = path.join(pkgDir, rel);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  if (spec.removeNavPendingObject) {
    const navPendingDir = path.join(pkgDir, 'objects', 'navpending');
    if (fs.existsSync(navPendingDir)) fs.rmSync(navPendingDir, { recursive: true, force: true });
    const pagesDir = path.join(pkgDir, 'pages');
    if (fs.existsSync(pagesDir) && fs.readdirSync(pagesDir).length === 0) fs.rmdirSync(pagesDir);
  }
  if (contractPath && result.updatedContract) {
    fs.writeFileSync(contractPath, JSON.stringify(result.updatedContract, null, 2) + '\n');
  }
  return {
    package: pkgName,
    writtenFiles: Object.keys(result.files).length,
    removedPages: result.removedPages.length,
    contractUpdated: Boolean(result.updatedContract)
  };
}


export function lintPackage(pkgDir) {
  const objectsRoot = path.join(pkgDir, 'objects');
  if (!fs.existsSync(objectsRoot)) return { package: path.basename(pkgDir), checkedObjects: 0 };
  let checkedObjects = 0;
  for (const objName of fs.readdirSync(objectsRoot).sort()) {
    const objFile = path.join(objectsRoot, objName, 'object.yaml');
    if (!fs.existsSync(objFile)) continue;
    checkedObjects += 1;
    const raw = fs.readFileSync(objFile, 'utf8');
    const owner = `${path.basename(pkgDir)}.${objName}`;
    if (raw.trimStart().startsWith('{')) {
      const doc = JSON.parse(raw);
      if (doc.view && !doc.view.version) fail(`${owner}: Guardrail #11 violated — view.version is missing`);
      const choiceFields = new Set((doc.fields ?? []).filter((f) => f.type === 'choice').map((f) => f.name));
      verifyLedgerBalances(owner, Boolean(doc.ledger), doc.balances, doc.fields);
      for (const f of (doc.fields ?? [])) {
        for (const ek of ['formula', 'live', 'from']) {
          if (typeof f[ek] === 'string') verifyExpressionTyping(`${owner}.${f.name}`, f[ek], choiceFields);
        }
      }
      for (const c of (doc.constraints ?? [])) {
        if (typeof c.expr === 'string') verifyExpressionTyping(`${owner}.${c.name}`, c.expr, choiceFields);
      }
      if (doc.createTransaction) {
        const ctx = { ...doc.createTransaction };
        if (ctx.guard === "") { delete ctx.guard; delete ctx.message; }
        verifyTransaction(`${owner}.createTransaction`, ctx, new Map(), new Map(), choiceFields);
      }
    } else {
      // Scan block-YAML lines for Guardrail #12 expression traps
      for (const [idx, line] of raw.split('\n').entries()) {
        if (/^\s*(formula|live|from|expr|guard|when|debit|credit|net|party|costcenter|cashflowsection):/.test(line)) {
          verifyExpressionTyping(`${owner}:L${idx + 1}`, line);
        }
      }
    }
    const actDir = path.join(objectsRoot, objName, 'actions');
    if (fs.existsSync(actDir)) {
      for (const af of fs.readdirSync(actDir).filter((f) => f.endsWith('.yaml')).sort()) {
        const aRaw = fs.readFileSync(path.join(actDir, af), 'utf8');
        if (aRaw.trimStart().startsWith('{')) {
          const aDoc = JSON.parse(aRaw);
          const tx = aDoc.transaction ? { ...aDoc.transaction } : aDoc.transaction;
          if (tx && tx.guard === "") { delete tx.guard; delete tx.message; }
          verifyTransaction(`${owner}.${af}`, tx);
        } else {
          for (const [idx, line] of aRaw.split('\n').entries()) {
            if (/^\s*(guard|when|party|costcenter|cashflowsection|debit|credit|net|amount):/.test(line)) {
              verifyExpressionTyping(`${owner}.${af}:L${idx + 1}`, line);
            }
          }
        }
      }
    }
  }
  return { package: path.basename(pkgDir), checkedObjects };
}

export function extractMissingLocales(pkgDir, pkgBin = resolvePinnedPkg()) {
  const outFile = path.join(process.env.TMPDIR || '/tmp', `scaffold-loc-${process.pid}-${Date.now()}.json`);
  try {
    execFileSync(pkgBin, ['build', '-o', outFile, pkgDir], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { package: path.basename(pkgDir), missing: 0, keys: [], template: {} };
  } catch (err) {
    const stderr = String(err.stderr || err.message || '');
    const m = /has no translation for \d+ texts: \[(.*)\]/s.exec(stderr);
    if (!m) throw err;
    const keys = [...m[1].matchAll(/"((?:\\.|[^"\\])*)"/g)].map((x) => JSON.parse(`"${x[1]}"`));
    return {
      package: path.basename(pkgDir),
      missing: keys.length,
      keys,
      template: Object.fromEntries(keys.map((k) => [k, '']))
    };
  } finally {
    if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'apply' && rest.length === 1) {
    console.log(JSON.stringify(applyPackageWave(path.resolve(rest[0])), null, 2));
  } else if (cmd === 'inspect' && rest.length >= 1) {
    const repoIdx = rest.indexOf('--repo');
    const repoDir = repoIdx >= 0 ? path.resolve(rest[repoIdx + 1]) : undefined;
    const names = repoIdx >= 0 ? rest.filter((_, i) => i !== repoIdx && i !== repoIdx + 1) : rest;
    console.log(JSON.stringify(names.map((n) => inspectUpstreamDocType(n, repoDir ? { repoDir } : {})), null, 2));
  } else if (cmd === 'lint') {
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const targets = rest.length
      ? rest.map((p) => path.resolve(p))
      : fs.readdirSync(path.join(repoRoot, 'packages'))
          .map((n) => path.join(repoRoot, 'packages', n))
          .filter((p) => fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, 'package.yaml')));
    console.log(JSON.stringify(targets.map((p) => lintPackage(p)), null, 2));
  } else if (cmd === 'missing-locales' && rest.length === 1) {
    console.log(JSON.stringify(extractMissingLocales(path.resolve(rest[0])), null, 2));
  } else {
    fail('usage:\n  node scripts/package-scaffold.mjs inspect [--repo <checkout>] <DocType...>\n  node scripts/package-scaffold.mjs apply <spec.json>\n  node scripts/package-scaffold.mjs lint [packages/<id>...]\n  node scripts/package-scaffold.mjs missing-locales packages/<id>');
  }
}
