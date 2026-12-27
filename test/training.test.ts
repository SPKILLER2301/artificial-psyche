import {test} from 'node:test';
import assert from 'node:assert/strict';
import {training} from '../src/training.ts';
import type {Entry} from '../src/studio.ts';

function sample(id:string,text:string):Entry {
  return {id,revision:id,approved:true,source:'test',license:'test',adults:false,dark:0,
    messages:[{role:'user',content:text},{role:'assistant',content:'Em chọn '+id}],
    rejected:'Anh nên đổi '+id,emotion:'',style:'',bond:'',split:'train'};
}

test('Opening and similar prompts stay together, including manual test cases',()=>{
  const a=sample('a','Sáng nay anh vừa đi xem một trận bóng đá với mấy người bạn cũ');
  const b=sample('b','Tối nay anh vừa đi xem một trận bóng đá với mấy người bạn cũ');
  const c=sample('c',b.messages[0]!.content+'!');
  c.split='test';
  c.messages.push({role:'user',content:'Đoán tỉ số đi em'},{role:'assistant',content:'Em chọn 2-1'});
  const {report,splits}=training([a,b,c]);
  assert.deepEqual(splits,['test','test','test']);
  assert.equal(report.warnings.length,2);
  assert.ok(report.terms.some(t=>t.term==='anh nên'&&t.rejected===3));
});

test('SFT and DPO share a reproducible split independent of row order',()=>{
  const rows=Array.from({length:300},(_,i)=>sample(String(i),'Chọn số '+i));
  const {report,splits}=training(rows);
  assert.deepEqual(report.counts,report.dpo);
  assert.ok(Object.values(report.counts).every(n=>n>0));
  assert.deepEqual(training(rows.reverse()).splits.reverse(),splits);
  assert.equal(training([]).report.replies,0);
});
