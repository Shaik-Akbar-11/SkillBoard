import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request, ApiError } from '../src/features/auth/auth.api.js';
import { roleHome, validatePassword } from '../src/features/auth/auth.validation.js';
test('role destinations are explicit and unknown roles fail closed',()=>{
 assert.equal(roleHome('STUDENT'),'/student'); assert.equal(roleHome('HOD'),'/hod'); assert.equal(roleHome('ADMIN'),'/admin'); assert.equal(roleHome('UNKNOWN'),'/login');
});
test('password length enforces Unicode byte limit',()=>{
 assert.ok(validatePassword('short'));assert.equal(validatePassword('correct horse battery staple'),'');assert.ok(validatePassword('😀'.repeat(19)));
});
test('cookie-bearing mutations include CSRF guard and credentials',async()=>{
 await request('/auth/login',{method:'POST',body:{email:'student@example.edu',password:'example-password'},fetcher:async(url,options)=>{
  assert.equal(url,'/api/v1/auth/login');assert.equal(options.credentials,'include');assert.equal(options.headers['X-SkillBoard-Request'],'1');assert.equal(options.headers['Content-Type'],'application/json');
  return {status:200,ok:true,json:async()=>({accessToken:'example'})};
 }});
});
test('authenticated calls use bearer token',async()=>{
 await request('/student/dashboard',{token:'test-token',fetcher:async(url,options)=>{
 assert.equal(options.headers.Authorization,'Bearer test-token');return {status:200,ok:true,json:async()=>({role:'STUDENT'})};
 }});
});
test('unauthorized and forbidden responses preserve status',async()=>{
 for(const status of [401,403]) await assert.rejects(request('/auth/me',{fetcher:async()=>({status,ok:false,json:async()=>({message:'Denied'})})}),error=>error instanceof ApiError&&error.status===status);
});
test('network outage is not treated as invalid credentials',async()=>{
 await assert.rejects(request('/auth/refresh',{method:'POST',fetcher:async()=>{throw Error('connection');}}),error=>error.status===0);
});
test('logout accepts a revoked session no-content response',async()=>{
 assert.equal(await request('/auth/logout',{method:'POST',fetcher:async()=>({status:204,ok:true})}),null);
});
