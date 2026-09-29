import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
import {loadTypeScript} from './load-typescript.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = readFileSync(new URL('../../src/state/queries/profile.ts', import.meta.url), 'utf8');
const start = source.indexOf('function useProfileUnblockMutation()');
const end = source.indexOf('async function whenAppViewReady(', start);
assert.ok(start >= 0 && end > start, 'production hook boundaries exist');
const hookSource = stripTypeScriptTypes(source.slice(start, end));
const blocked = await loadTypeScript('src/state/queries/my-blocked-accounts.ts', {root, stubs:{
  '@atproto/api': {},
  '@tanstack/react-query': {useInfiniteQuery:()=>{}}, '#/state/session':{useAgent:()=>{}}
}});
function fixture({account={did:'did:actor'}, deleteImpl=async()=>{}}={}) {
  const calls={deletes:[],invalidations:[],resets:[]};
  const queryClient={invalidateQueries:async args=>{calls.invalidations.push(args);}};
  const context={
    useSession:()=>({currentAccount:account}), useQueryClient:()=>queryClient,
    useAgent:()=>({app:{bsky:{graph:{block:{delete:async args=>{calls.deletes.push(args);return deleteImpl(args);}}}}}}),
    useMutation:options=>options,
    AtUri:class {constructor(uri){this.rkey=uri.split('/').at(-1);}},
    RQKEY_MY_BLOCKED:blocked.RQKEY,
    resetProfilePostsQueries:(client,did,delay)=>{assert.equal(client,queryClient);calls.resets.push({did,delay});}
  };
  const mutation=vm.runInNewContext(hookSource+';useProfileUnblockMutation()',context);
  // Model the library lifecycle explicitly; React/TanStack are not mounted.
  const run=async variables=>{const value=await mutation.mutationFn(variables);await mutation.onSuccess(value,variables);};
  return {calls,mutation,run};
}
const variables={did:'did:target',blockUri:'at://did:actor/app.bsky.graph.block/block-1'};
const plain=value=>JSON.parse(JSON.stringify(value));

test('successful unblock deletes the record and invalidates the real blocked-list key',async()=>{
  const f=fixture();await f.run(variables);
  assert.deepEqual(plain(f.calls.deletes),[{repo:'did:actor',rkey:'block-1'}]);
  assert.deepEqual(plain(f.calls.invalidations),[{queryKey:['my-blocked-accounts']}]);
  assert.deepEqual(f.calls.resets,[{did:'did:target',delay:1000}]);
});
test('signed-out mutation rejects before remote deletion or success effects',async()=>{
  const signedOut=fixture({account:null});
  await assert.rejects(signedOut.run(variables),/Not signed in/);
  assert.deepEqual(signedOut.calls,{deletes:[],invalidations:[],resets:[]});
});
test('remote deletion error retains identity and never reaches success invalidation',async()=>{
  const failure=new Error('remote unavailable');const f=fixture({deleteImpl:async()=>{throw failure;}});
  await assert.rejects(f.run(variables),e=>e===failure);
  assert.equal(f.calls.deletes.length,1);assert.deepEqual(f.calls.invalidations,[]);assert.deepEqual(f.calls.resets,[]);
});
test('pending deletion does not publish success and resolves before both cache effects',async()=>{
  let resolve;const pending=new Promise(r=>{resolve=r;});const f=fixture({deleteImpl:()=>pending});
  const operation=f.run(variables);await Promise.resolve();
  assert.equal(f.calls.deletes.length,1);assert.equal(f.calls.invalidations.length,0);assert.equal(f.calls.resets.length,0);
  resolve();await operation;assert.equal(f.calls.invalidations.length,1);assert.equal(f.calls.resets.length,1);
});
