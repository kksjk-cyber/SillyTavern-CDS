// Derive defaults without changing the original chat. Legacy modes stay explicit.
export const storageKey='cdsCombatV01';
export const quickKeys=['mode','style','banner','engine'];
export function settings(raw={}){
 raw??={};
 const crossMode=raw.crossMode??(raw.crossWorld===true?'shared':raw.crossWorld===false?'local':'auto');
 const evidenceMode=raw.evidenceMode??(raw.evidence===false?'never':'auto');
 return {
  ...raw,
  mode:raw.mode??'off',
  engine:raw.engine??(raw.mode?'local':'open'),
  style:raw.style??'自然',
  banner:raw.banner??(raw.mode?'off':'full'),
  log:raw.log??true,tactics:raw.tactics??true,personal:raw.personal??true,
  detect:raw.detect??true,autoVars:!!raw.autoVars,
  crossMode,crossWorld:crossMode==='shared',
  evidenceMode,evidence:evidenceMode==='auto'?undefined:evidenceMode==='always',
  profile:raw.profile??'',schedule:raw.schedule??'marked',budget:raw.budget??5,
  first:raw.first??'',shareCard:!!raw.shareCard,shareReport:!!raw.shareReport,lore:raw.lore??''
 };
}
export function connectionDraft(q){
 return {engine:q('engine').value,profile:q('profile').value,schedule:q('schedule').value,
  budget:Number(q('budget').value),first:q('first').value.trim(),shareCard:q('shareCard').checked,
  shareReport:q('shareReport').checked,lore:q('lore').value};
}
export function advancedDraft(q,pin){
 return {
  ...connectionDraft(q),crossMode:q('crossWorld').value,sharedScales:q('sharedScales').value,
  banner:q('banner').value,detect:q('detect').checked,autoVars:q('autoVars').checked,
  scales:q('scales').value,bindings:q('bindings').value,evidenceMode:q('evidence').value,
  cardOnly:q('cardOnly').checked,profiles:q('profiles').value,personal:q('personal').checked,
  mode:q('mode').value,style:q('style').value,notes:q('notes').value,log:q('log').checked,
  tactics:q('tactics').checked,pin
 };
}
