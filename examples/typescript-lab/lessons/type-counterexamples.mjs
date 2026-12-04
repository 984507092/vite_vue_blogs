import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const project = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(path.join(project, 'lessons/.review-types-'));
const cases = [
  ['valid concrete event and inferred return', true, "import {EventBus} from '../../src/events.js';const bus=new EventBus<{created:{id:string}}>();bus.emit('created',{id:'1'});function head<Value>(items:readonly Value[]):Value|undefined{return items[0]}const result:number|undefined=head([1]);"],
  ['patch cannot expose readonly entity id', false, "import type{ArticlePatch}from'../../src/domain.js';const patch:ArticlePatch={id:'forged'};"],
  ['event payload belongs to its concrete key', false, "import{EventBus}from'../../src/events.js';new EventBus<{created:{id:string}}>().emit('created',3);"],
  ['narrow consumer cannot replace broad consumer', false, "type Animal={name:string};type Dog=Animal&{bark():void};const dog=(value:Dog)=>value.bark();const animal:(value:Animal)=>void=dog;"],
  ['array index may be missing', false, 'const values:number[]=[];values[0].toFixed();'],
  ['strict null cannot be assigned to text', false, 'const value:string=null;'],
  ['exact optional distinguishes omitted from undefined', false, 'const options:{label?:string}={label:undefined};'],
  ['distributed arrays do not allow mixed element branches', false, "type Dist<Value>=Value extends unknown?Value[]:never;const mixed:Dist<string|number>=['a',1];"],
  ['satisfies requires every finite key', false, "const labels={draft:'草稿'} satisfies Record<'draft'|'published',string>;"],
  ['constraint does not permit fabricating an arbitrary subtype', false, "function create<Value extends{id:string}>():Value{return{id:'1'}}"],
  ['readonly tuple cannot be mutated', false, "const point:readonly[number,number]=[1,2];point[0]=3;"],
  ['valid infer and non-distributed never checks', true, "type Head<Value>=Value extends readonly[infer First,...unknown[]]?First:undefined;type Check<Value extends true>=Value;type Tests=[Check<Head<readonly['a',2]> extends 'a'?true:false>,Check<[never]extends[never]?true:false>];"],
];
const config = ts.readConfigFile(path.join(project, 'tsconfig.json'), ts.sys.readFile);
const options = ts.parseJsonConfigFileContent(config.config, ts.sys, project).options;
const failures = [];
try {
  for (let index = 0; index < cases.length; index += 1) {
    const [name, valid, code] = cases[index];
    const filename = path.join(temporary, `case-${index}.ts`);
    await writeFile(filename, code + '\nexport {};\n');
    const program = ts.createProgram([filename], { ...options, types: [], noEmit: true, rootDir: project });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    if ((diagnostics.length === 0) !== valid) failures.push({ name, valid, diagnostics: diagnostics.map(item => ts.flattenDiagnosticMessageText(item.messageText, '\n')) });
    console.log(`${valid ? 'accept' : 'reject'}: ${name} (${diagnostics.length} diagnostics)`);
  }
  console.log(JSON.stringify({ compiler: ts.version, cases: cases.length, accepted: cases.filter(item => item[1]).length, rejected: cases.filter(item => !item[1]).length, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally { await rm(temporary, { recursive: true, force: true }); }
