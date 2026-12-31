import {test} from 'node:test'
import assert from 'node:assert/strict'
import {searchParts} from '../src/utils/parts.js'

const parts = [
  {part_number:'AB-00513',brand:'Sample',category:null},
  {part_number:'00513',brand:'WIX',description:'Oil filter'},
  {part_number:'M1110A',brand:'Mobil 1',item:'Engine oil filter'},
  {part_number:'5464',brand:'NGK',aliases:['BKR5EIX-11'],description:'Iridium'},
  {part_number:null,brand:'Handmade',description:null}
]
test('exact numbers first, retaining leading zeros',()=>{
  assert.equal(searchParts(parts,'00513')[0],parts[1])
  assert.equal(searchParts(parts,'513').length,2)
})
test('punctuation, words, line codes and alternate numbers',()=>{
  for(const term of ['M1-110A','m1 110a','M1110a','Oil Mobil','Mobil1M1110A'])
    assert.equal(searchParts(parts,term)[0],parts[2])
  for(const term of ['bkr5eix11','NGK 5464','ngk iridium'])
    assert.equal(searchParts(parts,term)[0],parts[3])
  assert.equal(searchParts(parts,'no match').length,0)
})
