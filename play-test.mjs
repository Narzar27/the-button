import {launch} from './public/dilemma/game.js'
import assert from 'node:assert/strict'
global.location={search:'',origin:'http://localhost'}
let storage={};global.localStorage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v}
let taps=0, votes=0, el={},root={querySelector:()=>el}
let api={live:true,base:'/',hint:()=>'',vote:async(i,pick)=>{votes++;return {mine:pick,a:1,b:2}},tap:async()=>{taps++;return 'ok'}}
const click=a=>root.onclick({target:{closest:()=>({dataset:{a}})}})
for(let option of ['a','b']){
 storage={};let end=launch(root,api)
 for(let i=0;i<3;i++){
 await click(option);assert.match(root.innerHTML,/YOU CHOSE/);assert.match(el.innerHTML,/3 votes/)
 await Promise.all([click('tap'),click('tap')]);assert.match(root.innerHTML,/AFTER THE CREDITS/);await click('next')}
 assert.match(root.innerHTML,/3 of 3/);end();end=launch(root,api);assert.match(root.innerHTML,/AFTER THE CREDITS/);end()
}
assert.equal(taps,6)
storage={};let end=launch(root,{...api,vote:async()=>{throw Error()}});await click('b');assert.match(el.innerHTML,/Retry vote/);assert.match(root.innerHTML,/pull the plug/);end()
console.log('All six outcomes, bonus, refresh, history and offline tests passed')
storage={}
let unlock, blocked=false
const done=launch(root,{...api,locked:()=>blocked,onReward:fn=>{unlock=fn}})
await click('a')
assert.equal(typeof unlock,'function')
assert.doesNotMatch(root.innerHTML,/data-a="tap"/)
blocked=true
await click('next')
assert.match(root.innerHTML,/YOU CHOSE/)
unlock('+1 global egg tap')
assert.equal(unlock,undefined)
assert.match(root.innerHTML,/AFTER THE CREDITS/)
blocked=false
await click('next')
assert.match(root.innerHTML,/Last Seat/)
done()
console.log('Shared egg reveal and navigation passed')
