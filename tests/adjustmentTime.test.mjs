import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedClocks, adjustmentIsUnstarted, bangkokMinute, canEditAdjustment, containsPeriod, intersectPeriods, mergePeriods, minimumAdjustmentStart, nextBusinessMinute, unelapsedPeriods } from '../src/components/Organization/Schedule_Shift/adjustmentTime.ts';

const date = '2026-12-28';
const period = (a,b) => ({start_at: date+'T'+a, end_at: date+'T'+b});
test('full-day start includes shift opening but not closing; end is strictly after start', () => {
  const work = [period('08:00','17:00')];
  const starts = allowedClocks(work,date);
  assert.equal(starts[0],'08:00');
  assert.equal(starts.at(-1),'16:59');
  assert.equal(starts.length,540);
  assert.deepEqual(allowedClocks(work,date,''),[]);
  assert.deepEqual(allowedClocks(work,date,date+'T16:59'),['17:00']);
  assert.equal(containsPeriod(work,date+'T12:00',date+'T12:00'),false);
  assert.equal(containsPeriod(work,date+'T12:00',date+'T11:59'),false);
  assert.equal(containsPeriod(work,date+'T07:59',date+'T12:00'),false);
});
test('half day and holidays cannot expose hours outside master', () => {
  const effective = [period('08:00','17:00')];
  const half = intersectPeriods(effective,[period('08:00','11:30')]);
  assert.equal(allowedClocks(half,date).at(-1),'11:29');
  assert.deepEqual(allowedClocks(intersectPeriods(effective,[]),date),[]);
  assert.equal(containsPeriod(half,date+'T11:00',date+'T12:00'),false);
});
test('an adjustment must fit one interval, not bridge an unavailable gap', () => {
  const work = [period('08:00','11:00'),period('13:00','17:00')];
  assert.equal(allowedClocks(work,date).includes('12:00'),false);
  assert.equal(allowedClocks(work,date,date+'T10:50').at(-1),'11:00');
  assert.equal(containsPeriod(work,date+'T10:50',date+'T13:30'),false);
});
test('overnight includes only actual next-day hours', () => {
  const work = [{start_at:date+'T22:00',end_at:'2026-12-29T06:00'}];
  const starts = allowedClocks(work,date);
  assert.equal(starts[0],'22:00');
  assert.equal(starts.at(-1),'29:59');
  assert.deepEqual(allowedClocks(work,date,'2026-12-29T05:59'),['30:00']);
  assert.equal(starts.includes('31:00'),false);
});
test('existing removal may be restored but never expands master', () => {
  const restored=mergePeriods([period('08:00','11:00'),period('11:00','17:00')]);
  const allowed=intersectPeriods(restored,[period('08:00','12:00')]);
  assert.deepEqual(allowed,[period('08:00','12:00')]);
  assert.equal(containsPeriod(allowed,date+'T12:00',date+'T17:00'),false);
});
test('swap uses intersection of both master windows aligned to the source date', () => {
  const source = [period('08:00','17:00')];
  const both=intersectPeriods(source,[period('13:00','16:00')]);
  assert.equal(allowedClocks(both,date)[0],'13:00');
  assert.equal(allowedClocks(both,date).at(-1),'15:59');
  assert.equal(containsPeriod(both,date+'T13:00',date+'T16:00'),true);
});
test('round second-level boundaries inward, never allow an early minute', () => {
  const work=[period('08:00:30','08:03:30')];
  assert.deepEqual(allowedClocks(work,date),['08:01','08:02']);
  assert.equal(containsPeriod(work,date+'T08:00',date+'T08:03'),false);
  assert.deepEqual(allowedClocks(work,date,date+'T08:02'),['08:03']);
});

test('today picker starts at the shared Bangkok clock minute', () => {
  const now = bangkokMinute(new Date('2026-12-28T08:53:47Z'));
  assert.equal(now,date+'T15:53');
  const work=unelapsedPeriods([period('08:00','17:00')],now);
  const starts=allowedClocks(work,date);
  assert.equal(starts[0],'15:53');
  assert.equal(starts.at(-1),'16:59');
  assert.equal(starts.includes('10:08'),false);
  assert.equal(starts.includes('15:52'),false);
  assert.equal(containsPeriod(work,date+'T08:00',date+'T17:00'),false);
  assert.equal(allowedClocks(work,date,date+'T15:53')[0],'15:54');
});
test('today cutoff refreshes with the clock and locks after shift end', () => {
  const work=[period('08:00','17:00')];
  const remaining=unelapsedPeriods(work,date+'T15:54');
  assert.equal(allowedClocks(remaining,date)[0],'15:54');
  assert.equal(containsPeriod(remaining,date+'T15:53',date+'T16:00'),false);
  assert.deepEqual(allowedClocks(unelapsedPeriods(work,date+'T17:00'),date),[]);
});
test('future dates retain the complete working window', () => {
  const next='2026-12-29';
  const work=[{start_at:next+'T08:00',end_at:next+'T17:00'}];
  assert.equal(allowedClocks(unelapsedPeriods(work,date+'T15:53'),next)[0],'08:00');
});
test('swap source and destination must both be in the future', () => {
  const next='2026-12-29', now=date+'T15:53';
  assert.equal(minimumAdjustmentStart(now,next,date),next+'T15:53');
  assert.equal(minimumAdjustmentStart(now,date,next),now);
  assert.equal(minimumAdjustmentStart(now,next,'2026-12-30'),now);
});
test('remaining overnight intervals stay available after midnight', () => {
  const work=[{start_at:date+'T22:00',end_at:'2026-12-29T06:00'}];
  const remaining=unelapsedPeriods(work,'2026-12-29T02:15');
  assert.equal(allowedClocks(remaining,date)[0],'26:15');
  assert.equal(allowedClocks(remaining,date).at(-1),'29:59');
});

const today='2026-12-29';
const leave={from_date:today,from_calendar_item_code:'CI1',from_start_at:today+'T08:10:00',to_date:null,is_used:0,is_editable:true,is_effective:true,adjustment_type:'LEAVE'};
test('same-day leave is editable before actual start but locks at the start minute',()=>{
  assert.equal(canEditAdjustment(leave,today+'T08:06'),true);
  assert.equal(canEditAdjustment(leave,today+'T08:09'),true);
  assert.equal(canEditAdjustment(leave,today+'T08:10'),false);
  assert.equal(canEditAdjustment(leave,today+'T08:11'),false);
});
test('only server dependency/permission and time restrict a prospective record',()=>{
  assert.equal(canEditAdjustment({...leave,is_used:1,is_effective:false},today+'T08:06'),true);
  assert.equal(canEditAdjustment({...leave,is_editable:false},today+'T08:06'),false);
  assert.equal(canEditAdjustment({...leave,is_editable:undefined},today+'T08:06'),false);
});
test('swaps lock when either side starts and require both dates',()=>{
  const next='2026-12-30';
  const swap={...leave,adjustment_type:'TIME_SWAP',to_date:next,to_calendar_item_code:'CI2',to_start_at:next+'T08:10:00'};
  assert.equal(adjustmentIsUnstarted(swap,today+'T08:06'),true);
  assert.equal(adjustmentIsUnstarted(swap,today+'T08:10'),false);
  const incoming={...swap,from_date:next,from_start_at:next+'T08:10',to_date:today,to_start_at:today+'T08:05'};
  assert.equal(adjustmentIsUnstarted(incoming,today+'T08:06'),false);
  assert.equal(adjustmentIsUnstarted({...swap,to_date:null},today+'T08:06'),false);
});
test('unbounded flexible OT and prior calendar dates remain protected',()=>{
  assert.equal(adjustmentIsUnstarted({...leave,from_start_at:null,adjustment_type:'OT_CHANGE',ot_mode:'FLEXIBLE'},today+'T08:06'),false);
  assert.equal(adjustmentIsUnstarted({...leave,from_date:'2026-12-28'},today+'T08:06'),false);
  const fixed={...leave,adjustment_type:'OT_ADD',from_start_at:null,to_calendar_item_code:'CI1',to_date:today,to_start_at:today+'T17:00'};
  assert.equal(adjustmentIsUnstarted(fixed,today+'T08:06'),true);
  assert.equal(adjustmentIsUnstarted({...fixed,ot_mode:'FLEXIBLE'},today+'T08:06'),false);
});
test('an updated record needs a new start after the current minute',()=>{
 assert.equal(nextBusinessMinute(today+'T08:06'),today+'T08:07');
 assert.equal(nextBusinessMinute(today+'T23:59'),'2026-12-30T00:00');
 const work=unelapsedPeriods([{start_at:today+'T08:00',end_at:today+'T17:00'}],nextBusinessMinute(today+'T08:06'));
 assert.equal(allowedClocks(work,today)[0],'08:07');
});

test('independent leave usage does not permanently block HR correction',()=>{
  const row={...leave,independent_leave:true,hr_editable:true,is_used:1,is_effective:false,is_editable:false};
  assert.equal(canEditAdjustment(row,today+'T18:00','hr'),true);
  assert.equal(canEditAdjustment(row,today+'T18:00','team'),false);
  assert.equal(canEditAdjustment({...row,hr_editable:false},today+'T18:00','hr'),false);
});
test('team can change unused future interval even if historical usage is set',()=>{
  const row={...leave,independent_leave:true,hr_editable:true,is_used:1,is_editable:true,is_effective:false};
  assert.equal(canEditAdjustment(row,today+'T08:06','team'),true);
  assert.equal(canEditAdjustment(row,today+'T08:10','team'),false);
  assert.equal(canEditAdjustment({...row,is_editable:false},today+'T08:06','team'),false);
});
test('HR can correct swaps and OT, but cannot bypass dependency protection',()=>{
  for(const kind of ['DAY_SWAP','TIME_SWAP','TIME_CHANGE','OT_ADD','OT_CHANGE','OT_CANCEL','OFF_DAY_SWAP']){
    const row={...leave,adjustment_type:kind,hr_editable:true,is_used:1,is_editable:true};
    assert.equal(canEditAdjustment(row,today+'T18:00','hr'),true);
    assert.equal(canEditAdjustment({...row,hr_editable:false},today+'T18:00','hr'),false);
  }
});
