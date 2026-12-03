import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileObjectSpec, compilePackageWave, verifyExpressionTyping, verifyLedgerBalances } from './package-scaffold.mjs';

function sampleObjectSpec() {
  return {
    name: 'workstation',
    title: 'Workstation',
    plural: 'Workstations',
    icon: 'cpu-chip',
    naming: 'WS-{n:4}',
    fields: [
      { name: 'title', title: 'Workstation name', type: 'text', required: true, search: true },
      { name: 'hourlyrate', title: 'Hourly rate', type: 'decimal', required: true },
      { name: 'activeflag', title: 'Active flag', type: 'boolean', default: true },
      { name: 'openexposure', title: 'Open exposure', type: 'decimal', live: "if(state = 'active', hourlyrate, 0)" }
    ],
    states: [
      { name: 'active', title: 'Active', tone: 'success' },
      { name: 'inactive', title: 'Inactive', tone: 'neutral' }
    ],
    constraints: [
      { name: 'positiverate', kind: 'expression', fields: ['hourlyrate'], expr: 'hourlyrate > 0', message: 'Hourly rate must be positive, greater than zero.' }
    ],
    actionSpecs: [
      {
        name: 'deactivate',
        title: 'Deactivate workstation',
        from: ['active'],
        roles: ['manager'],
        transaction: {
          guard: 'hourlyrate > 0',
          message: 'Workstation rate must remain positive, valid.',
          steps: [{ target: '$subject', set: { state: "'inactive'" } }]
        }
      }
    ],
    access: [
      { role: 'reader', read: 'all' },
      { role: 'manager', read: 'all', create: true, edit: true }
    ],
    view: {
      version: 1,
      layout: 'table',
      columns: ['title', 'hourlyrate', 'state'],
      sort: [{ sortKey: 'title', direction: 'ascending' }],
      group: 'state',
      lanes: '',
      filters: [],
      search: ''
    }
  };
}

test('compiles valid object, detail lines, boolean string default, and comma-safe JSON YAML', () => {
  const res = compileObjectSpec('manufacturing', sampleObjectSpec());
  const obj = JSON.parse(res.files['objects/workstation/object.yaml']);
  assert.equal(obj.fields.find((f) => f.name === 'activeflag').default, 'true');
  const act = JSON.parse(res.files['objects/workstation/actions/deactivate.yaml']);
  assert.equal(act.transaction.message, 'Workstation rate must remain positive, valid.');

  const lineRes = compileObjectSpec('manufacturing', {
    name: 'routingstep',
    title: 'Routing step',
    plural: 'Routing steps',
    detailOf: { parentRef: 'manufacturing.routing', parentTitle: 'Routing', inverse: 'steps' },
    fields: [{ name: 'operation', title: 'Operation', type: 'reference', ref: 'manufacturing.operation', required: true }],
    access: [{ role: 'reader', read: 'all' }]
  });
  const lineObj = JSON.parse(lineRes.files['objects/routingstep/object.yaml']);
  assert.equal(lineObj.fields[0].name, 'parent');
  assert.equal(lineObj.fields[1].name, 'idx');
  assert.equal(lineObj.constraints[0].name, 'rowposition');
  assert.equal(lineObj.constraints[1].expr, 'idx > 0');
});

test('enforces all 10 Platform v0.3.3 DSL guardrails', () => {
  // #1: missing transaction wrapper or missing guard message
  const noTx = sampleObjectSpec();
  delete noTx.actionSpecs[0].transaction;
  assert.throws(() => compileObjectSpec('manufacturing', noTx), /Guardrail #1/);

  const noMsg = sampleObjectSpec();
  noMsg.actionSpecs[0].transaction.message = '';
  assert.throws(() => compileObjectSpec('manufacturing', noMsg), /Guardrail #1/);

  // #2: numeric > 0 constraint with default
  const badDefault = sampleObjectSpec();
  badDefault.fields[1].default = '1';
  assert.throws(() => compileObjectSpec('manufacturing', badDefault), /Guardrail #2/);

  // #3: bare state in formula instead of live
  const badFormula = sampleObjectSpec();
  badFormula.fields[3] = { name: 'openexposure', title: 'Open exposure', type: 'decimal', formula: "if(state = 'active', hourlyrate, 0)" };
  assert.throws(() => compileObjectSpec('manufacturing', badFormula), /Guardrail #3/);

  // #5: report host object invisible in app.groups
  const contract = {
    package: 'demo',
    namespace: 'demo',
    navigationMode: 'implemented-only',
    entries: [{ reference: 'Summary', kind: 'page', target: 'demo.hidden--summary', group: 'Overview', implementation: 'report' }],
    additional: [],
    groups: []
  };
  assert.throws(() => compilePackageWave({ package: 'demo' }, contract, { name: 'demo', pages: [], groups: [] }), /Guardrail #5/);

  // #6: multiple unconditional $subject writes or $subject.<field> in RHS
  const multiWrite = sampleObjectSpec();
  multiWrite.actionSpecs[0].transaction.steps.push({ target: '$subject', set: { title: 'title' } });
  assert.throws(() => compileObjectSpec('manufacturing', multiWrite), /Guardrail #6/);

  // #7: underscores in state or field names
  const badState = sampleObjectSpec();
  badState.states.push({ name: 'materials_sent', title: 'Materials sent', tone: 'info' });
  assert.throws(() => compileObjectSpec('manufacturing', badState), /Guardrail #7/);

  // #8: invalid icon or reserved action name "reverse"
  const badIcon = sampleObjectSpec();
  badIcon.icon = 'check-badge';
  assert.throws(() => compileObjectSpec('manufacturing', badIcon), /Guardrail #8/);

  const badVerb = sampleObjectSpec();
  badVerb.actionSpecs[0].name = 'reverse';
  assert.throws(() => compileObjectSpec('manufacturing', badVerb), /Guardrail #8/);

  // #9: stored formula reading cross-reference path instead of from/live
  const crossRefFormula = sampleObjectSpec();
  crossRefFormula.fields.push(
    { name: 'sbom', title: 'SBOM', type: 'reference', ref: 'manufacturing.sbom' },
    { name: 'totalfee', title: 'Total fee', type: 'decimal', formula: 'hourlyrate * sbom.fee' }
  );
  assert.throws(() => compileObjectSpec('manufacturing', crossRefFormula), /Guardrail #9/);

  // #10: cross-record mutation writing state or readOnly field
  const crossState = sampleObjectSpec();
  crossState.fields.push({ name: 'parentwo', title: 'Parent WO', type: 'reference', ref: 'manufacturing.workorder' });
  crossState.actionSpecs[0].transaction.steps.unshift({ target: '$subject.parentwo', set: { state: "'completed'" } });
  assert.throws(() => compileObjectSpec('manufacturing', crossState), /Guardrail #10/);
});

test('enforces upstream sourceAnchor anti-distortion checks (submittable, tree, childTables)', () => {
  const mockUpstream = (docType) => ({
    docType,
    isSubmittable: docType === 'Asset Movement',
    isTree: docType === 'Department',
    childTables: docType === 'Asset Movement' ? [{ field: 'assets', childDocType: 'Asset Movement Item', reqd: true }] : []
  });

  // Submittable without states/actions is rejected
  const flatMovement = {
    name: 'movement',
    title: 'Asset movement',
    plural: 'Asset movements',
    sourceAnchor: { docType: 'Asset Movement', deferredTables: ['assets'] },
    fields: [{ name: 'title', title: 'Ref', type: 'text', required: true }],
    access: [{ role: 'reader', read: 'all' }]
  };
  assert.throws(() => compileObjectSpec('assets', flatMovement, new Map(), mockUpstream), /Anti-Distortion.*submittable/);

  // Submittable missing child table disposition is rejected
  const missingTable = {
    ...sampleObjectSpec(),
    name: 'movement',
    sourceAnchor: { docType: 'Asset Movement' }
  };
  assert.throws(() => compileObjectSpec('assets', missingTable, new Map(), mockUpstream), /Anti-Distortion.*child tables/);

  // Tree missing self-referential parent is rejected
  const flatDept = {
    ...sampleObjectSpec(),
    name: 'department',
    sourceAnchor: { docType: 'Department' }
  };
  assert.throws(() => compileObjectSpec('hr', flatDept, new Map(), mockUpstream), /Anti-Distortion.*tree/);
});

test('enforces Guardrails #11-#13 (view.version default, round(0,n) / coalesce typing, ledger required keys)', () => {
  const valid = compileObjectSpec('demo', {
    name: 'entry',
    title: 'Entry',
    plural: 'Entries',
    fields: [
      { name: 'title', title: 'Title', type: 'text', required: true },
      { name: 'taxside', title: 'Tax side', type: 'choice', choices: 'credit:Credit,debit:Debit', default: 'credit' }
    ],
    access: [{ role: 'admin', read: 'all', create: true }],
    view: { columns: ['title'] }
  });
  assert.equal(valid.object.view.version, 1);
  assert.equal(valid.object.view.layout, 'table');

  // Guardrail #12a: round(<int>, n)
  assert.throws(() => verifyExpressionTyping('demo', 'if(a > 0, round(a, 2), round(0, 2))'), /Guardrail #12/);
  // Guardrail #12b: 3-arg coalesce
  assert.throws(() => verifyExpressionTyping('demo', "coalesce(a, b, 'c')"), /Guardrail #12/);
  // Guardrail #12c: coalesce(choiceField, 'literal')
  assert.throws(() => verifyExpressionTyping('demo', "coalesce(taxside, 'credit')", new Set(['taxside'])), /Guardrail #12/);

  // Guardrail #13: ledger balance key must be required: true
  assert.throws(() => verifyLedgerBalances('demo.line', true, [{ name: 'partybal', keys: ['party'] }], [{ name: 'party', type: 'text' }]), /Guardrail #13/);
  assert.doesNotThrow(() => verifyLedgerBalances('demo.line', true, [{ name: 'partybal', keys: ['party'] }], [{ name: 'party', type: 'text', required: true }]));
});
