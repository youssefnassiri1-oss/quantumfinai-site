
// The demo never calls a partner, a payment provider or a production API.
import {methods, validateAmount} from './rewards.js';

const key = 'qf_orbit_demo_v1';
const now = () => new Date().toISOString();
const today = () => now().slice(0,10);
const tasks = [
  {id:'game',category:'games',title:'Finish a tutorial',description:'Try the sample game task and submit a completion note.',points:450},
  {id:'poll',category:'surveys',title:'Share your shopping habits',description:'Try a sample consumer survey.',points:360},
  {id:'app',category:'apps',title:'Explore an app',description:'Preview an app discovery task.',points:250}
];
function seed(name) {
  const credits = [[2450,'Game milestone'],[1800,'App trial'],[4000,'Survey bundle'],[4250,'Partner tasks']];
  return {
    profile:{id:'DEMO-2048',name:name || 'Alex',email:'alex@example.com',status:'normal',created_at:now(),
      email_verified:true,is_admin:false,balance:12500,total_earned:12500},
    history:credits.map(([delta,reason],i)=>({id:i,delta,reason,created_at:new Date(Date.now()-3600000*(1+i*8)).toISOString()})),
    claims:[],paid:[],done:[],day:null,welcome:null
  };
}
let state;
function load() {
  try { return JSON.parse(sessionStorage.getItem(key)) || seed(); } catch { return seed(); }
}
function save() { try { sessionStorage.setItem(key,JSON.stringify(state)); } catch {} }
export function login(name) {
  state = name ? seed(name) : load();
  try { sessionStorage.setItem('qf_demo_active','yes'); } catch {}
  save();
}
export function logout() {
  try { sessionStorage.removeItem('qf_demo_active'); } catch {}
  window.dispatchEvent(new Event('qf:logout'));
}
export async function initMember(){ state ||= load(); }
export async function networks() {
  return ['CPX Research','TheoremReach','Tapjoy','ayeT-Studios','Moonetix','Wannads','PubScale','PixyLabs',
    'Sharklio','Offery','GemiAd','MobiVortex','Mooffers'].map((name,i) => ({
    name, status:'partner',id:i,network_type:i<2?'surveys':i<4?'games':'mixed'
  }));
}
export async function payouts(){ return methods.map(m => ({ ...m,min_points:m.gift ? 5000:1000 })); }
export async function direct(){ return [tasks, state.claims]; }
export async function activity(offset=0){ return state.history.slice(offset,offset+50); }
export async function withdrawals(){ return state.paid; }
const tiers = [{label:'Sample',points:100,probability_bps:10000}];
function welcome(){return {eligible: !state.welcome, reward:state.welcome,tiers};}
function change(delta,reason) {
  state.profile.balance += delta;
  if (delta > 0 && reason !== 'Withdrawal cancelled') state.profile.total_earned += delta;
  state.history.unshift({id:crypto.randomUUID(),delta,reason,created_at:now()});
  save();
}
export function tryPartner(name) {
  if (state.done.includes(name)) throw Error('This sample task is already complete.');
  state.done.push(name);
  change(250, name+' sample task');
}
export function done(name) {return state.done.includes(name);}
export async function rpc(name,args={}) {
  switch (name) {
    case 'my_profile_summary':return {...state.profile,claims_count:state.claims.length};
    case 'my_balance':return state.profile.balance;
    case 'get_user_dashboard_extended':return {
      current_level:{name:'Explorer',min_points:10000},next_level:{name:'Navigator',min_points:20000},
      current_streak:state.day===today()?4:3,checkin_today:state.day===today(),
      lifetime_points:state.profile.total_earned,
      pending_withdrawal_points:state.paid.filter(w=>w.status==='requested').reduce((v,w)=>v+w.points,0),
      total_withdrawn_points:0, min_withdrawal_points:1000, welcome_reward:welcome(),
      achievements:[
        {title:'Explorer',description:'Collect 10,000 points.',unlocked:true},
        {title:'Daily habit',description:'Check in today.',unlocked:state.day===today()},
        {title:'First flight',description:'Complete a sample partner task.',unlocked:state.done.length>0}
      ]
    };
    case 'claim_daily_checkin':
      if (state.day === today()) return {already_claimed:true};
      state.day=today();change(25,'Daily check-in');return {streak_day:4,points:25};
    case 'get_welcome_reward_state':return welcome();
    case 'roll_welcome_reward':
      if (state.welcome?.status === 'claimed') throw Error('Already collected.');
      state.welcome={status:'rolled',points:100};save();return state.welcome;
    case 'claim_welcome_reward':
      if (state.welcome?.status !== 'rolled') throw Error('No reward to claim.');
      state.welcome.status='claimed';change(100,'Welcome bonus');return state.welcome;
    case 'claim_offer': {
      const task=tasks.find(t=>t.id===args.p_offer);
      if (!task || state.claims.some(c=>c.offer_id===task.id)) return false;
      state.claims.unshift({id:crypto.randomUUID(),offer_id:task.id,status:'pending',offers:task,updated_at:now()});
      save();return true;
    }
    case 'submit_claim': {
      const claim=state.claims.find(c=>c.id===args.p_claim && c.status==='pending');
      if (!claim) throw Error('Task already submitted.');
      claim.status='completed';claim.updated_at=now();save();return true;
    }
    case 'request_withdrawal': {
      const m = (await payouts()).find(x=>x.code===args.p_method);
      const p = args.p_points;
      validateAmount(m,p,state.profile.balance);
      const id = 'DEMO-'+String(100+state.paid.length);
      state.paid.unshift({id,method_code:m.code,points:p,status:'requested',created_at:now()});
      change(-p,'Withdrawal hold');return id;
    }
    case 'cancel_withdrawal': {
      const w = state.paid.find(x=>x.id===args.p_id && x.status==='requested');
      if (!w) throw Error('Request cannot be cancelled.');
      w.status='cancelled';change(w.points,'Withdrawal cancelled');return true;
    }
    case 'get_my_referral_summary':return {code:'DEMO',total:0,pending:0,verified:0,earnings_points:0,conversion_rate:0,recent:[]};
    case 'my_privacy_export':return structuredClone(state);
    case 'my_privacy_correct':state.profile.name=args.p_name;save();return true;
    case 'my_privacy_delete':state=null;try {sessionStorage.removeItem(key);} catch {} return true;
    case 'set_currency_preference':return true;
    default:throw Error('This action is only available on the live site.');
  }
}



